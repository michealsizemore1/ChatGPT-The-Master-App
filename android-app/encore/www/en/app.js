/* Encore — the owner's own music player (Dec 24 2026, "similar to Spotify and YouTube Music for my own AI generated
   music"). Library from the app (AndroidApp.library: albums with their songs), playback by MusicService
   (AndroidApp.play/cmd/set/state). Everything else (likes, playlists, recents, settings) is localStorage encore_v1,
   so it's in BeyondStride's all-apps backup. Outside the app (a desktop browser) a small stand-in plays with <audio>. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var A = window.AndroidApp || null;
var KEY = 'encore_v1';
var db = (function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
db.pos = db.pos || {}; db.liked = db.liked || {}; db.likedAl = db.likedAl || {}; db.pl = db.pl || []; db.rec = db.rec || []; db.set = db.set || {}; db.sh = db.sh || [];
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { } }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fmt(ms) { ms = Math.max(0, Math.round((ms || 0) / 1000)); var h = Math.floor(ms / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s; }
function fmtLong(ms) { var m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' hr ' + (m % 60) + ' min' : m + ' min'; }
function toast(t, ms) { var e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(function () { e.style.display = 'none'; }, ms || 2400); }

// ---------- browser stand-in (for testing on a computer) ----------
if (!A) A = (function () {
  var au = new Audio(), q = [], i = 0, rep = 'off', ver = 0, demo = window.ENCORE_DEMO || [];
  au.onended = function () { if (rep === 'one') { au.currentTime = 0; au.play(); return; } if (i + 1 < q.length) { i++; load(true); } else if (rep === 'all') { i = 0; load(true); } fire(); };
  function load(go) { if (!q[i]) return; au.src = q[i].path; if (go) au.play().catch(function () { }); }
  function fire() { setTimeout(function () { window.EN && EN.on({ ev: 'state' }); }, 0); }
  au.onplay = au.onpause = fire;
  return {
    library: function () { return JSON.stringify(demo); }, plays: function () { return localStorage.getItem('enc_plays') || '{}'; },
    play: function (j) { var o = JSON.parse(j); if (o.seek != null) { au.currentTime = o.seek / 1000; return fire(); } if (o.jump != null && !o.queue) { i = o.jump; load(true); return fire(); }
      var cur = q[i] && q[i].key; q = o.queue; i = o.start || 0; ver++; if (o.keep && q[i] && q[i].key === cur) return fire(); load(!o.paused); if (o.ms) au.currentTime = o.ms / 1000; fire(); },
    cmd: function (a) { if (a === 'toggle') au.paused ? au.play() : au.pause(); if (a === 'next' && i + 1 < q.length) { i++; load(true); } if (a === 'prev') { if (au.currentTime > 3 || !i) au.currentTime = 0; else { i--; load(true); } } if (a === 'pause') au.pause(); if (a === 'resume') au.play(); fire(); },
    set: function (j) { var o = JSON.parse(j); if (o.repeat) rep = o.repeat; fire(); },
    state: function () { return JSON.stringify({ active: !!q.length, playing: !au.paused, idx: i, n: q.length, qver: ver, key: q[i] ? q[i].key : '', ms: au.currentTime * 1000, dur: (au.duration || 0) * 1000, repeat: rep, sleepLeft: 0 }); },
    importMusic: function () { toast('Adding music works in the phone app'); }, deleteAlbum: function () { return true; }, deleteTrack: function () { return true; }, saveAlbum: function () { return true; }, setCover: function () { return true; }, shareText: function () { }
  };
})();

// ---------- library ----------
var L = { albums: [], songs: [], byKey: {}, byAlbum: {}, artists: {}, shows: [], eps: [] };
var plays = {};
function loadLib() {
  var al = []; try { al = JSON.parse(A.library() || '[]'); } catch (e) { }
  try { plays = JSON.parse(A.plays() || '{}'); } catch (e) { plays = {}; }
  L = { albums: [], songs: [], byKey: {}, byAlbum: {}, artists: {}, shows: [], eps: [] };
  al.forEach(function (a) {
    if (a.kind === 'podcast') {   // 🎙 a show: its tracks are episodes (kept out of the music lists and mixes)
      a.tracks = a.tracks || []; a.artist = a.artist || ''; a.cov = a.coverUrl || ''; a.dur = 0; a.eps = [];
      a.tracks.forEach(function (t, n) {
        var s = { key: a.id + '/' + t.file, title: t.title || t.file, artist: a.title, album: a.title, albumId: a.id, cov: a.cov, coverPath: a.cover ? a.path + a.cover : '',
          path: (a.path || a.dir || '') + t.file, dur: t.dur || 0, n: n + 1, lyrics: t.lyrics || '', desc: t.desc || t.about || '', date: t.date || '', pod: true, t: t, a: a };
        a.dur += s.dur; a.eps.push(s); L.eps.push(s); L.byKey[s.key] = s;
      });
      L.shows.push(a); L.byAlbum[a.id] = a; return;
    }
    a.tracks = a.tracks || []; a.artist = a.artist || (a.title === 'Singles' ? 'Various artists' : 'Unknown artist');
    a.cov = a.coverUrl || ''; a.dur = 0;
    a.tracks.forEach(function (t, n) {
      var s = { key: a.id + '/' + t.file, title: t.title || t.file, artist: t.artist || a.artist, album: a.title, albumId: a.id, cov: a.cov, coverPath: a.cover ? a.path + a.cover : '',
        path: (a.path || a.dir || '') + t.file, dur: t.dur || 0, n: n + 1, lyrics: t.lyrics || '', t: t, a: a };
      a.dur += s.dur; L.songs.push(s); L.byKey[s.key] = s;
      (L.artists[s.artist] = L.artists[s.artist] || { name: s.artist, songs: [], albums: [] }).songs.push(s);
    });
    (L.artists[a.artist] = L.artists[a.artist] || { name: a.artist, songs: [], albums: [] }).albums.push(a);
    L.albums.push(a); L.byAlbum[a.id] = a;
  });
  L.albums.sort(function (x, y) { return (y.added || 0) - (x.added || 0); });
  L.shows.sort(function (x, y) { return (y.added || 0) - (x.added || 0); });
  // drop likes/playlist entries for songs that are gone? keep them (a re-added album brings them back) but hide.
}
function pc(s) { var p = plays[s.key]; return p ? p.n || 0 : 0; }
function cover(src, cls, ico) { return '<div class="art ' + (cls || '') + '" style="' + (src ? 'background-image:url(&quot;' + esc(src) + '&quot;)' : '') + '">' + (src ? '' : (ico || '♪')) + '</div>'; }
function plCover(p, cls) {
  var cs = []; (p.keys || []).forEach(function (k) { var s = L.byKey[k]; if (s && s.cov && cs.indexOf(s.cov) < 0) cs.push(s.cov); });
  if (p.cover) return cover(p.cover, cls);
  if (cs.length >= 4) return '<div class="art mosaic ' + (cls || '') + '">' + cs.slice(0, 4).map(function (c) { return '<i style="background-image:url(&quot;' + esc(c) + '&quot;)"></i>'; }).join('') + '</div>';
  return cover(cs[0] || '', cls, '♫');
}
function likedSongs() { return Object.keys(db.liked).filter(function (k) { return L.byKey[k]; }).sort(function (a, b) { return db.liked[b] - db.liked[a]; }).map(function (k) { return L.byKey[k]; }); }

// ---------- colour from the cover (tints pages and the player like the big apps) ----------
var tintCache = {};
function tintOf(src, cb) {
  if (!src) return cb('#3a1f4a');
  if (tintCache[src]) return cb(tintCache[src]);
  var im = new Image(); im.onload = function () {
    try { var c = document.createElement('canvas'); c.width = c.height = 24; var x = c.getContext('2d'); x.drawImage(im, 0, 0, 24, 24);
      var d = x.getImageData(0, 0, 24, 24).data, r = 0, g = 0, b = 0, n = 0;
      for (var i = 0; i < d.length; i += 4) { var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); var w = 1 + (mx - mn) / 40; r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; n += w; }
      r /= n; g /= n; b /= n; var k = 110 / Math.max(60, Math.max(r, g, b)); var col = 'rgb(' + Math.round(r * k) + ',' + Math.round(g * k) + ',' + Math.round(b * k) + ')';
      tintCache[src] = col; cb(col);
    } catch (e) { cb('#3a1f4a'); } };
  im.onerror = function () { cb('#3a1f4a'); }; im.src = src;
}

// ---------- playback ----------
var P = { st: {}, queue: [], orig: [], name: '', from: null, shuffle: !!db.set.shuffle };
function toItem(s) { return { key: s.key, path: s.path, title: s.title, artist: s.artist, album: s.album, cover: s.coverPath, dur: s.dur, pod: !!s.pod }; }
function playList(songs, start, name, from, opts) {
  opts = opts || {};
  songs = songs.filter(Boolean); if (!songs.length) return;
  P.orig = songs.slice(); P.name = name || ''; P.from = from || null;
  if (opts.shuffle != null) { P.shuffle = opts.shuffle; db.set.shuffle = P.shuffle; save(); }
  var q, si;
  if (P.shuffle && !songs[0].pod) { var first = start != null ? songs[start] : songs[Math.floor(Math.random() * songs.length)];
    q = [first].concat(shuffled(songs.filter(function (x) { return x !== first; }))); si = 0; }
  else { q = songs.slice(); si = start || 0; }
  P.queue = q;
  A.play(JSON.stringify({ queue: q.map(toItem), start: si, name: P.name, ms: opts.ms || 0 }));
  addRecent(from); db.set.lastFrom = from; db.set.lastName = P.name; save();
  setTimeout(poll, 150);
}
function shuffled(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function sendQueue(start, keep) { A.play(JSON.stringify({ queue: P.queue.map(toItem), start: start, name: P.name, keep: !!keep })); setTimeout(poll, 100); }
function curSong() { return L.byKey[P.st.key] || null; }
function toggleShuffle() {
  P.shuffle = !P.shuffle; db.set.shuffle = P.shuffle; save();
  var cur = curSong(); if (!cur || !P.queue.length) { renderNP(); return toast(P.shuffle ? 'Shuffle on' : 'Shuffle off'); }
  if (P.shuffle) { P.queue = [cur].concat(shuffled(P.orig.filter(function (s) { return s !== cur; }))); sendQueue(0, true); }
  else { var i = P.orig.indexOf(cur); P.queue = P.orig.slice(); sendQueue(i < 0 ? 0 : i, true); }
  toast(P.shuffle ? 'Shuffle on' : 'Shuffle off');
}
function cycleRepeat() { var r = { off: 'all', all: 'one', one: 'off' }[P.st.repeat || db.set.repeat || 'off']; db.set.repeat = r; save(); A.set(JSON.stringify({ repeat: r })); P.st.repeat = r; renderNP(); toast(r === 'off' ? 'Repeat off' : r === 'all' ? 'Repeat all' : 'Repeat this song'); }
function playNext(s) { if (!P.queue.length) return playList([s], 0, s.title, null); P.queue.splice(P.st.idx + 1, 0, s); P.orig.push(s); sendQueue(P.st.idx, true); toast('Plays next'); }
function addQueue(s) { if (!P.queue.length) return playList([s], 0, s.title, null); P.queue.push(s); P.orig.push(s); sendQueue(P.st.idx, true); toast('Added to queue'); }
function addRecent(from) { if (!from) return; db.rec = db.rec.filter(function (r) { return !(r.t === from.t && r.id === from.id); }); db.rec.unshift({ t: from.t, id: from.id, at: Date.now() }); db.rec = db.rec.slice(0, 30); }

// ---------- 🎙 podcasts: where you stopped, played marks, speed, skips ----------
function epPos(s) { return db.pos[s.key] || {}; }
function epDone(s) { return !!epPos(s).done; }
function epLeft(s) { var p = epPos(s); return p.done ? 0 : Math.max(0, (s.dur || 0) - (p.ms || 0)); }
function inProgress() { return L.eps.filter(function (s) { var p = epPos(s); return !p.done && (p.ms || 0) > 15000; }).sort(function (a, b) { return (epPos(b).at || 0) - (epPos(a).at || 0); }); }
function showOrder(a) { var e = a.eps.slice(); if (e.some(function (x) { return x.date; })) e.sort(function (x, y) { return String(x.date).localeCompare(String(y.date)); }); return e; }   // oldest → newest
function playEpisode(s) {
  var order = showOrder(s.a), i = order.indexOf(s);
  var q = [s].concat(order.slice(i + 1).filter(function (x) { return !epDone(x); }));
  var p = epPos(s);
  playList(q, 0, s.a.title, { t: 'show', id: s.albumId }, { ms: p.done ? 0 : Math.max(0, (p.ms || 0) - 3000) });
}
function markPlayed(s, on) { if (on) db.pos[s.key] = { ms: 0, done: 1, at: Date.now() }; else delete db.pos[s.key]; save(); }
var posSaved = 0;
function trackPos() {
  var s = curSong(); if (!s || !s.pod || !P.st.active) return;
  var ms = P.st.ms || 0, d = P.st.dur || s.dur || 0;
  if (d && ms > d - Math.min(30000, d * 0.04) && ms > 0) { if (!epDone(s)) { db.pos[s.key] = { ms: 0, done: 1, at: Date.now() }; save(); } return; }
  if (P.st.playing && Date.now() - posSaved > 5000 && ms > 0) { posSaved = Date.now(); db.pos[s.key] = { ms: ms, at: Date.now() }; save(); }
}
function skip(d) { A.play(JSON.stringify({ seek: Math.max(0, (P.st.ms || 0) + d) })); P.st.ms = Math.max(0, (P.st.ms || 0) + d); renderNPProgress(); setTimeout(poll, 150); }
function speedMenu() {
  var cur = P.st.speed || 1;
  sheet('<h3>Playback speed</h3>' + [0.8, 1, 1.2, 1.5, 1.75, 2].map(function (v) { return '<button class="it" data-sp="' + v + '"><span>' + (Math.abs(v - cur) < .01 ? '✓' : '') + '</span>' + v + '×' + (v === 1 ? ' (normal)' : '') + '</button>'; }).join('') +
    '<div class="pad" style="color:var(--mut);font-size:13px">For podcasts only. Music always plays at normal speed.</div>');
  $('sheet').onclick = function (e) { var b = e.target.closest('[data-sp]'); if (!b) return; A.set(JSON.stringify({ speed: +b.getAttribute('data-sp') })); back(); setTimeout(function () { poll(); renderNP(); }, 150); };
}

// state polling
var lastKey = '', lastQver = -1;
function poll() {
  var st; try { st = JSON.parse(A.state() || '{}'); } catch (e) { st = {}; }
  P.st = st;
  if (st.qver !== lastQver && st.active) { lastQver = st.qver; if (!P.queue.length && db.set.lastQueue) restoreQueue(); }
  if (st.key !== lastKey) { lastKey = st.key; onSong(); }
  trackPos(); renderMini(); if ($('np').classList.contains('open')) renderNPProgress(); if ($('lyrP').classList.contains('open')) lyrFollow();
}
setInterval(function () { if (!document.hidden) poll(); }, 500);
function restoreQueue() { var ks = db.set.lastQueue || []; P.queue = ks.map(function (k) { return L.byKey[k]; }).filter(Boolean); P.orig = P.queue.slice(); P.name = db.set.lastName || ''; P.from = db.set.lastFrom || null; }
function onSong() {
  var s = curSong();
  db.set.lastQueue = P.queue.map(function (x) { return x.key; }); save();
  if (s) tintOf(s.cov, function (c) { document.documentElement.style.setProperty('--ntint', c); document.documentElement.style.setProperty('--mtint', shade(c, .62)); document.documentElement.style.setProperty('--ptint', shade(c, .8)); });
  renderNP(); markNow();
  if ($('queueP').classList.contains('open')) renderQueue();
  if ($('lyrP').classList.contains('open')) renderLyrics();
}
function shade(rgb, f) { var m = /rgb\((\d+),(\d+),(\d+)\)/.exec(rgb); if (!m) return rgb; return 'rgb(' + Math.round(m[1] * f) + ',' + Math.round(m[2] * f) + ',' + Math.round(m[3] * f) + ')'; }
function markNow() { [].forEach.call(document.querySelectorAll('.song[data-k]'), function (e) { var on = e.getAttribute('data-k') === P.st.key; e.classList.toggle('now', on); var q = e.querySelector('.eqs'); if (q) q.innerHTML = on ? '<span class="eq ' + (P.st.playing ? '' : 'off') + '"><i></i><i></i><i></i></span>' : ''; }); }

// ---------- mini player ----------
function renderMini() {
  var s = curSong(), m = $('mini');
  if (!s) { m.classList.remove('on'); return; }
  m.classList.add('on');
  if (m._k !== s.key) { m._k = s.key; $('miniArt').outerHTML = cover(s.cov, '', '♪').replace('class="art ', 'id="miniArt" class="art '); $('miniT').textContent = s.title; $('miniS').textContent = s.artist; }
  $('miniLike').textContent = db.liked[s.key] ? '♥' : '♡'; $('miniLike').style.color = db.liked[s.key] ? 'var(--acc2)' : '';
  $('miniPP').textContent = P.st.playing ? '❚❚' : '▶';
  $('miniBar').style.width = (P.st.dur ? Math.min(100, P.st.ms / P.st.dur * 100) : 0) + '%';
  if (P.st.playing !== m._p) { m._p = P.st.playing; markNow(); }
  var pb = $('vPage').querySelector('.play'); if (pb && curView === 'vPage') { var mine = pageStack.length && P.name && $('vPage').querySelector('h1') && $('vPage').querySelector('h1').textContent === P.name; pb.textContent = mine && P.st.playing ? '❚❚' : '▶'; }
}
$('mini').addEventListener('click', function (e) {
  if (e.target.closest('#miniPP')) { A.cmd('toggle'); setTimeout(poll, 120); return; }
  if (e.target.closest('#miniLike')) { var s = curSong(); if (s) like(s); return; }
  openNP();
});

// ---------- now playing ----------
function openNP() { renderNP(); $('np').classList.add('open'); push('np'); }
function closeNP() { $('np').classList.remove('open'); }
function renderNP() {
  var s = curSong(); if (!s) return;
  var a = $('npArt'); a.style.backgroundImage = s.cov ? 'url("' + s.cov + '")' : ''; a.textContent = s.cov ? '' : '♪';
  $('npT').textContent = s.title; $('npS').textContent = s.artist;
  $('npFrom').textContent = P.name || s.album;
  $('npLike').textContent = db.liked[s.key] ? '♥' : '♡'; $('npLike').classList.toggle('on', !!db.liked[s.key]);
  var pod = !!s.pod; $('np').classList.toggle('pod', pod);
  if (pod) { $('npShuf').innerHTML = '↺<small>15</small>'; $('npShuf').classList.remove('on'); $('npRep').innerHTML = '↻<small>30</small>'; $('npRep').classList.remove('on'); $('npSpeed').style.display = ''; $('npSpeed').textContent = '⏩ ' + (P.st.speed || 1) + '×'; $('npLyr').innerHTML = '📝 Notes'; }
  else { $('npShuf').innerHTML = '⇄'; $('npSpeed').style.display = 'none'; $('npLyr').innerHTML = '📝 Lyrics'; }
  if (!pod) $('npShuf').classList.toggle('on', P.shuffle);
  var r = P.st.repeat || db.set.repeat || 'off'; if (!pod) $('npRep').classList.toggle('on', r !== 'off'); $('npRep').innerHTML = '↻' + (r === 'one' ? '<small>1</small>' : '');
  $('npSleep').classList.toggle('on', !!(P.st.sleepLeft || P.st.sleepEnd));
  renderNPProgress();
}
var seeking = null;
function renderNPProgress() {
  var d = P.st.dur || (curSong() || {}).dur || 0, ms = seeking != null ? seeking : P.st.ms || 0, f = d ? Math.min(1, ms / d) : 0;
  $('npFill').style.width = f * 100 + '%'; $('npKnob').style.left = f * 100 + '%';
  $('npCur').textContent = fmt(ms); $('npDur').textContent = fmt(d);
  $('npPP').textContent = P.st.playing ? '❚❚' : '▶'; $('np').classList.toggle('paused', !P.st.playing);
  if (P.st.sleepLeft) $('npSleep').innerHTML = '🌙 ' + fmt(P.st.sleepLeft); else $('npSleep').innerHTML = P.st.sleepEnd ? '🌙 End of song' : '🌙 Sleep';
}
(function () {
  var el = $('npSeek');
  function at(e) { var r = el.getBoundingClientRect(); var x = (e.touches ? e.touches[0] : e).clientX; return Math.max(0, Math.min(1, (x - r.left) / r.width)) * (P.st.dur || 0); }
  el.addEventListener('pointerdown', function (e) { el.setPointerCapture(e.pointerId); seeking = at(e); renderNPProgress(); });
  el.addEventListener('pointermove', function (e) { if (seeking != null) { seeking = at(e); renderNPProgress(); } });
  el.addEventListener('pointerup', function (e) { if (seeking == null) return; A.play(JSON.stringify({ seek: Math.round(seeking) })); P.st.ms = seeking; seeking = null; setTimeout(poll, 150); });
})();
// swipe the cover left/right = next/previous; swipe down = close
(function () {
  var x0 = 0, y0 = 0, t0 = 0;
  $('np').addEventListener('touchstart', function (e) { if (e.target.closest('#npSeek')) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
  $('np').addEventListener('touchend', function (e) { if (!t0) return; var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; t0 = 0;
    if (dy > 90 && Math.abs(dx) < 60) return back();
    if (e.target.closest('#npArtWrap') && Math.abs(dx) > 70 && Math.abs(dy) < 50) { A.cmd(dx < 0 ? 'next' : 'prev'); setTimeout(poll, 200); } }, { passive: true });
})();
$('npDown').onclick = back;
$('npPP').onclick = function () { A.cmd('toggle'); setTimeout(poll, 120); };
$('npNext').onclick = function () { A.cmd('next'); setTimeout(poll, 200); };
$('npPrev').onclick = function () { A.cmd('prev'); setTimeout(poll, 200); };
$('npShuf').onclick = function () { var s = curSong(); if (s && s.pod) skip(-15000); else toggleShuffle(); };
$('npRep').onclick = function () { var s = curSong(); if (s && s.pod) skip(30000); else cycleRepeat(); };
$('npSpeed').onclick = speedMenu;
$('npLike').onclick = function () { var s = curSong(); if (s) like(s); };
$('npMore').onclick = function () { var s = curSong(); if (s) songMenu(s, true); };
$('npLyr').onclick = function () { openPanel('lyrP'); renderLyrics(); };
$('npQueue').onclick = function () { openPanel('queueP'); renderQueue(); };
$('npSleep').onclick = sleepMenu;
function like(s) {
  if (db.liked[s.key]) { delete db.liked[s.key]; toast('Removed from Liked Songs'); } else { db.liked[s.key] = Date.now(); toast('Added to Liked Songs'); }
  save(); renderNP(); renderMini(); refreshCurrent();
}

// ---------- lyrics ----------
// Lyrics follow the song: sections ([Verse], [Chorus]…) are spread over the song by their length, so the highlighted
// line is an estimate unless the song carries `sync` (line start times in ms).
var LY = { lines: [], key: '' };
function renderLyrics() {
  var s = curSong(), box = $('lyr'); if (!s) return;
  $('lyrT').textContent = s.title; $('lyrS').textContent = s.artist;
  LY.key = s.key; LY.lines = [];
  if (s.pod) { box.innerHTML = '<div style="font-size:17px;line-height:1.6;color:#eee;white-space:pre-wrap">' + esc(s.desc || s.lyrics || 'No show notes for this episode.') + '</div>'; return; }
  var txt = s.lyrics || '';
  if (!txt.trim()) { box.innerHTML = '<div class="none">No lyrics for this song yet.<br><br>Tap ✎ to add them.</div>'; return; }
  var html = '', n = 0, raw = txt.split('\n'), sync = s.t.sync || null;
  raw.forEach(function (l) {
    l = l.trim(); if (!l) return;
    var m = /^\[(.+)\]$/.exec(l);
    if (m) { html += '<div class="tag">' + esc(m[1]) + '</div>'; LY.lines.push({ tag: 1, w: /solo|instrumental|intro|outro|break/i.test(m[1]) ? 18 : 2 }); return; }
    html += '<div class="ln" data-i="' + n + '">' + esc(l) + '</div>'; LY.lines.push({ i: n++, w: Math.max(4, l.length / 3) });
  });
  box.innerHTML = html; box.scrollTop = 0;
  var tot = 0; LY.lines.forEach(function (x) { tot += x.w; }); var acc = 0, d = s.dur || P.st.dur || 1, lead = d * 0.06;
  LY.lines.forEach(function (x, k) { x.at = sync && x.i != null && sync[x.i] != null ? sync[x.i] : lead + acc / tot * (d - lead * 1.6); acc += x.w; });
  lyrFollow(true);
}
function lyrFollow(force) {
  if ((curSong() || {}).pod) return;
  var ms = P.st.ms || 0, cur = -1;
  LY.lines.forEach(function (x) { if (x.i != null && x.at <= ms + 400) cur = x.i; });
  if (cur === LY.cur && !force) return; LY.cur = cur;
  [].forEach.call($('lyr').querySelectorAll('.ln'), function (e) { var i = +e.getAttribute('data-i'); e.classList.toggle('on', i === cur); e.classList.toggle('past', i < cur); });
  var on = $('lyr').querySelector('.ln.on'); if (on && !lyrTouch) $('lyr').scrollTo({ top: on.offsetTop - $('lyr').clientHeight * 0.32, behavior: force ? 'auto' : 'smooth' });
}
var lyrTouch = 0; $('lyr').addEventListener('touchstart', function () { lyrTouch = 1; clearTimeout(lyrTouch.t); }, { passive: true });
$('lyr').addEventListener('touchend', function () { setTimeout(function () { lyrTouch = 0; }, 4000); }, { passive: true });
$('lyr').addEventListener('click', function (e) { var l = e.target.closest('.ln'); if (!l) return; var x = LY.lines.filter(function (y) { return y.i === +l.getAttribute('data-i'); })[0]; if (x) { A.play(JSON.stringify({ seek: Math.round(x.at) })); lyrTouch = 0; setTimeout(poll, 150); } });
$('lyrEdit').onclick = function () { var s = curSong(); if (s) editLyrics(s); };

// ---------- queue ----------
function renderQueue() {
  var box = $('queue'), i = P.st.idx || 0, cur = P.queue[i];
  $('qFrom').textContent = P.name ? 'Playing from ' + P.name : '';
  if (!cur) { box.innerHTML = '<div class="empty">Nothing playing.</div>'; return; }
  var h = '<div class="qh">Now playing</div>' + songRow(cur, { q: i });
  var up = P.queue.slice(i + 1);
  h += '<div class="qh">Next' + (P.name ? ' from ' + esc(P.name) : '') + (P.shuffle ? ' · shuffled' : '') + '</div>';
  h += up.length ? up.map(function (s, k) { return songRow(s, { q: i + 1 + k, qctl: 1 }); }).join('') : '<div class="empty" style="padding:20px">That\'s the end of the queue' + ((P.st.repeat || 'off') === 'all' ? ' (repeat is on)' : '') + '.</div>';
  box.innerHTML = h; markNow();
}
$('queue').addEventListener('click', function (e) {
  var r = e.target.closest('.song'); if (!r) return; var q = +r.getAttribute('data-q');
  if (e.target.closest('[data-up]')) { if (q - 1 > P.st.idx) { var t = P.queue[q]; P.queue[q] = P.queue[q - 1]; P.queue[q - 1] = t; sendQueue(P.st.idx, true); renderQueue(); } return; }
  if (e.target.closest('[data-rm]')) { P.queue.splice(q, 1); sendQueue(P.st.idx, true); renderQueue(); return; }
  if (e.target.closest('.more')) return songMenu(P.queue[q]);
  A.play(JSON.stringify({ jump: q })); setTimeout(function () { poll(); renderQueue(); }, 250);
});
$('qClear').onclick = function () { P.queue = P.queue.slice(0, (P.st.idx || 0) + 1); sendQueue(P.st.idx, true); renderQueue(); toast('Cleared up next'); };

// ---------- panels / sheets / back ----------
var stack = [];
function push(x) { stack.push(x); }
function openPanel(id) { $(id).classList.add('open'); push(id); }
[].forEach.call(document.querySelectorAll('[data-close]'), function (b) { b.onclick = back; });
function sheet(html) { $('sheet').innerHTML = '<div class="grab"></div>' + html; $('sheetW').classList.add('open'); push('sheet'); }
function closeSheet() { $('sheetW').classList.remove('open'); }
$('sheetW').addEventListener('click', function (e) { if (e.target === $('sheetW')) back(); });
function back() {
  var t = stack.pop();
  if (!t) { if (curView === 'vPage' && pageStack.length) { pageStack.pop(); if (pageStack.length) { var p = pageStack.pop(); openPage(p.t, p.id, true); } else showView(lastTab); return true; } if (curView !== 'vHome') { tab('vHome'); return true; } return false; }
  if (t === 'np') closeNP(); else if (t === 'sheet') closeSheet(); else $(t).classList.remove('open');
  return true;
}
window.handleAndroidBack = function () { return back(); };

// ---------- song rows + menus ----------
function songRow(s, o) {
  o = o || {};
  var meta = (o.noArt ? '' : '') + (db.liked[s.key] ? '<span class="lk">♥</span>' : '') + esc(o.showAlbum ? s.artist + ' · ' + s.album : s.artist) + (o.plays ? ' · ' + pc(s) + ' play' + (pc(s) === 1 ? '' : 's') : '');
  return '<div class="song" data-k="' + esc(s.key) + '"' + (o.q != null ? ' data-q="' + o.q + '"' : '') + (o.i != null ? ' data-i="' + o.i + '"' : '') + '>' +
    (o.no ? '<div class="no">' + o.no + '</div>' : cover(s.cov, '', '♪')) +
    '<div class="m"><div class="t"><span class="eqs"></span>' + esc(s.title) + '</div><div class="s">' + meta + '</div></div>' +
    (o.qctl ? '<button class="more" data-up title="Move up">↑</button><button class="more" data-rm title="Remove">✕</button>' : '<button class="more">⋮</button>') + '</div>';
}
function songMenu(s, fromNP) {
  if (s.pod) return epMenu(s, fromNP);
  var pls = db.pl;
  sheet('<div class="hd">' + cover(s.cov) + '<div><div class="t">' + esc(s.title) + '</div><div class="s">' + esc(s.artist) + ' · ' + esc(s.album) + ' · ' + fmt(s.dur) + '</div></div></div>' +
    '<button class="it" data-a="like"><span>' + (db.liked[s.key] ? '♥' : '♡') + '</span>' + (db.liked[s.key] ? 'Remove from Liked Songs' : 'Add to Liked Songs') + '</button>' +
    (fromNP ? '' : '<button class="it" data-a="next"><span>⤵</span>Play next</button><button class="it" data-a="queue"><span>☰</span>Add to queue</button>') +
    '<button class="it" data-a="pl"><span>＋</span>Add to playlist</button>' +
    '<button class="it" data-a="radio"><span>📻</span>Start a mix from this song</button>' +
    '<button class="it" data-a="album"><span>💿</span>Go to album</button>' +
    '<button class="it" data-a="artist"><span>🎤</span>Go to artist</button>' +
    '<button class="it" data-a="lyrics"><span>📝</span>' + (s.lyrics ? 'Lyrics' : 'Add lyrics') + '</button>' +
    '<button class="it" data-a="rename"><span>✎</span>Rename song</button>' +
    '<button class="it" data-a="share"><span>↗</span>Share lyrics</button>' +
    '<button class="it" data-a="info"><span>ℹ</span>Details · played ' + pc(s) + ' time' + (pc(s) === 1 ? '' : 's') + '</button>' +
    '<button class="it" data-a="del" style="color:#ff7a8a"><span>🗑</span>Remove from this phone</button>');
  $('sheet').onclick = function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
    if (a === 'like') { back(); like(s); }
    if (a === 'next') { back(); playNext(s); }
    if (a === 'queue') { back(); addQueue(s); }
    if (a === 'pl') { back(); setTimeout(function () { pickPlaylist([s]); }, 50); }
    if (a === 'radio') { back(); playList(mixFrom(s), 0, s.title + ' mix', null); }
    if (a === 'album') { back(); if (fromNP) back(); openPage('album', s.albumId); }
    if (a === 'artist') { back(); if (fromNP) back(); openPage('artist', s.artist); }
    if (a === 'lyrics') { back(); if (s.lyrics) { if (P.st.key !== s.key) { lyricsOnly(s); } else { openPanel('lyrP'); renderLyrics(); } } else editLyrics(s); }
    if (a === 'rename') { back(); setTimeout(function () { renameSong(s); }, 50); }
    if (a === 'share') { back(); A.shareText && A.shareText(s.title, s.title + ' — ' + s.artist + '\n\n' + (s.lyrics || '').replace(/^\[.*\]$/gm, '').replace(/\n{3,}/g, '\n\n').trim()); }
    if (a === 'info') { back(); setTimeout(function () { info(s); }, 50); }
    if (a === 'del') { if (b._sure) { back(); A.deleteTrack(s.albumId, s.t.file); delete db.liked[s.key]; save(); reload(); toast('Removed'); } else { b._sure = 1; b.lastChild.textContent = 'Tap again to remove it'; } }
  };
}
function epMenu(s, fromNP) {
  sheet('<div class="hd">' + cover(s.cov, '', '🎙') + '<div><div class="t">' + esc(s.title) + '</div><div class="s">' + esc(s.a.title) + (s.date ? ' · ' + esc(s.date) : '') + ' · ' + fmt(s.dur) + '</div></div></div>' +
    '<button class="it" data-a="played"><span>' + (epDone(s) ? '○' : '✓') + '</span>' + (epDone(s) ? 'Mark as unplayed' : 'Mark as played') + '</button>' +
    (fromNP ? '' : '<button class="it" data-a="next"><span>⤵</span>Play next</button><button class="it" data-a="queue"><span>☰</span>Add to queue</button>') +
    '<button class="it" data-a="notes"><span>📝</span>Show notes</button><button class="it" data-a="show"><span>🎙</span>Go to show</button><button class="it" data-a="rename"><span>✎</span>Rename episode</button>' +
    '<button class="it" data-a="editnotes"><span>✎</span>Edit show notes</button><button class="it" data-a="del" style="color:#ff7a8a"><span>🗑</span>Remove from this phone</button>');
  $('sheet').onclick = function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
    if (a === 'played') { back(); markPlayed(s, !epDone(s)); refreshCurrent(); }
    if (a === 'next') { back(); playNext(s); } if (a === 'queue') { back(); addQueue(s); }
    if (a === 'notes') { back(); setTimeout(function () { sheet('<h3>' + esc(s.title) + '</h3><div class="pad" style="white-space:pre-wrap;line-height:1.6;color:#ddd">' + esc(s.desc || 'No show notes for this episode.') + '</div>'); }, 50); }
    if (a === 'show') { back(); if (fromNP) back(); openPage('show', s.albumId); }
    if (a === 'rename') { back(); setTimeout(function () { renameSong(s); }, 50); }
    if (a === 'editnotes') { back(); setTimeout(function () { sheet('<h3>Show notes</h3><div class="pad"><textarea class="field" id="enBox">' + esc(s.desc) + '</textarea><div class="btns"><button class="btn" data-b="x">Cancel</button><button class="btn acc" data-b="ok">Save</button></div></div>');
      $('sheet').onclick = function (e2) { var c = e2.target.closest('[data-b]'); if (!c) return; if (c.getAttribute('data-b') === 'ok') { s.t.desc = $('enBox').value; saveAlbum(s.a); reload(); } back(); }; }, 50); }
    if (a === 'del') { if (b._sure) { back(); A.deleteTrack(s.albumId, s.t.file); delete db.pos[s.key]; save(); reload(); toast('Removed'); } else { b._sure = 1; b.lastChild.textContent = 'Tap again to remove it'; } }
  };
}
function epRow(s, i) {
  var p = epPos(s), f = s.dur ? Math.min(1, (p.ms || 0) / s.dur) : 0;
  var meta = (s.date ? esc(s.date) + ' · ' : '') + (p.done ? '✓ Played' : f > 0.01 ? fmt(epLeft(s)) + ' left' : fmt(s.dur));
  return '<div class="song ep" data-k="' + esc(s.key) + '" data-i="' + i + '" style="align-items:flex-start;padding:12px 8px;border-bottom:1px solid var(--line);border-radius:0' + (p.done ? ';opacity:.6' : '') + '">' +
    '<div class="m"><div class="t" style="white-space:normal;font-weight:600"><span class="eqs"></span>' + esc(s.title) + '</div>' +
    (s.desc ? '<div class="s" style="white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;margin-top:3px">' + esc(s.desc) + '</div>' : '') +
    '<div class="s" style="margin-top:6px;display:flex;align-items:center;gap:8px"><span class="play" style="width:30px;height:30px;font-size:12px;box-shadow:none">▶</span>' + meta +
    (f > 0.01 && !p.done ? '<i style="flex:0 0 60px;height:3px;background:#ffffff22;border-radius:2px;overflow:hidden"><b style="display:block;height:100%;width:' + (f * 100) + '%;background:var(--acc)"></b></i>' : '') + '</div></div>' +
    '<button class="more">⋮</button></div>';
}
function tileShow(a) { return '<div class="tile" data-open="show:' + esc(a.id) + '">' + cover(a.cov, '', '🎙') + '<div class="t">' + esc(a.title) + '</div><div class="s">' + esc(a.artist ? a.artist + ' · ' : '') + a.eps.length + ' episodes</div></div>'; }
function tileEp(s) { var f = s.dur ? Math.min(1, (epPos(s).ms || 0) / s.dur) : 0;
  return '<div class="tile" data-ep="' + esc(s.key) + '">' + cover(s.cov, '', '🎙').replace(/<\/div>$/, '<i style="position:absolute;left:8px;right:8px;bottom:8px;height:4px;background:#0008;border-radius:2px"><b style="display:block;height:100%;width:' + f * 100 + '%;background:var(--acc);border-radius:2px"></b></i></div>') +
    '<div class="t">' + esc(s.title) + '</div><div class="s">' + fmt(epLeft(s)) + ' left · ' + esc(s.a.title) + '</div></div>'; }
document.addEventListener('click', function (e) { var t = e.target.closest('[data-ep]'); if (t && !e.target.closest('.sheet')) { var s = L.byKey[t.getAttribute('data-ep')]; if (s) { playEpisode(s); openNP(); } } });
function lyricsOnly(s) {
  sheet('<h3>' + esc(s.title) + '</h3><div class="pad" style="white-space:pre-wrap;line-height:1.6;color:#ddd">' + esc((s.lyrics || '').replace(/\n{3,}/g, '\n\n')) + '</div>' +
    '<div class="pad btns"><button class="btn" data-a="edit">✎ Edit</button><button class="btn acc" data-a="play">▶ Play</button></div>');
  $('sheet').onclick = function (e) { var b = e.target.closest('[data-a]'); if (!b) return; back(); if (b.getAttribute('data-a') === 'edit') editLyrics(s); else { playList([s].concat(L.byAlbum[s.albumId].tracks.map(function (t) { return L.byKey[s.albumId + '/' + t.file]; }).filter(function (x) { return x !== s; })), 0, s.album, { t: 'album', id: s.albumId }); openNP(); } };
}
function info(s) {
  var p = plays[s.key] || {};
  sheet('<h3>Song details</h3><div class="pad" style="line-height:1.9;color:#ddd">' +
    '<b>' + esc(s.title) + '</b><br>Artist: ' + esc(s.artist) + '<br>Album: ' + esc(s.album) + ' (track ' + s.n + ')<br>Length: ' + fmt(s.dur) +
    '<br>Plays: ' + (p.n || 0) + (p.at ? '<br>Last played: ' + new Date(p.at).toLocaleString() : '') + (db.liked[s.key] ? '<br>Liked: ' + new Date(db.liked[s.key]).toLocaleDateString() : '') +
    (s.t.style ? '<br><br><span style="color:var(--mut)">Made with: ' + esc(s.t.style) + '</span>' : '') + '<br><span style="color:var(--mut);font-size:12px">File: ' + esc(s.t.file) + '</span></div>');
}
function editLyrics(s) {
  sheet('<h3>Lyrics · ' + esc(s.title) + '</h3><div class="pad"><label class="l">Lines in [brackets] are section names</label><textarea class="field" id="lyrBox" placeholder="[Verse 1]&#10;…">' + esc(s.lyrics) + '</textarea>' +
    '<div class="btns"><button class="btn" data-a="x">Cancel</button><button class="btn acc" data-a="ok">Save</button></div></div>');
  $('sheet').onclick = function (e) { var b = e.target.closest('[data-a]'); if (!b) return; if (b.getAttribute('data-a') === 'ok') { s.t.lyrics = $('lyrBox').value; saveAlbum(s.a); reload(); toast('Lyrics saved'); if ($('lyrP').classList.contains('open')) setTimeout(renderLyrics, 100); } back(); };
}
function renameSong(s) {
  sheet('<h3>Rename song</h3><div class="pad"><input class="field" id="rnBox" value="' + esc(s.title) + '"><div class="btns"><button class="btn" data-a="x">Cancel</button><button class="btn acc" data-a="ok">Save</button></div></div>');
  $('sheet').onclick = function (e) { var b = e.target.closest('[data-a]'); if (!b) return; if (b.getAttribute('data-a') === 'ok' && $('rnBox').value.trim()) { s.t.title = $('rnBox').value.trim(); saveAlbum(s.a); reload(); } back(); };
}
function saveAlbum(a) {
  var o = {}; for (var k in a) if (['tracks', 'cov', 'dur', 'dir', 'path', 'coverUrl', 'eps'].indexOf(k) < 0) o[k] = a[k];
  o.tracks = a.tracks.map(function (t) { return t; });
  A.saveAlbum(a.id, JSON.stringify(o));
}
function mixFrom(s) {
  var same = L.songs.filter(function (x) { return x !== s && (x.artist === s.artist || x.albumId === s.albumId); }), other = L.songs.filter(function (x) { return x !== s && same.indexOf(x) < 0; });
  var liked = other.filter(function (x) { return db.liked[x.key]; });
  return [s].concat(shuffled(same).slice(0, 15), shuffled(liked).slice(0, 8), shuffled(other).slice(0, 8)).slice(0, 30);
}
function sleepMenu() {
  var on = P.st.sleepLeft || P.st.sleepEnd;
  sheet('<h3>Sleep timer</h3>' + (on ? '<button class="it" data-m="0"><span>✕</span>Turn off the timer</button>' : '') +
    [5, 10, 15, 30, 45, 60].map(function (m) { return '<button class="it" data-m="' + m + '"><span>🌙</span>' + m + ' minutes</button>'; }).join('') +
    '<button class="it" data-m="-1"><span>⏹</span>End of this song</button>');
  $('sheet').onclick = function (e) { var b = e.target.closest('[data-m]'); if (!b) return; var m = +b.getAttribute('data-m'); A.set(JSON.stringify({ sleep: m })); back(); toast(m === 0 ? 'Sleep timer off' : m < 0 ? 'Stops at the end of this song' : 'Stops in ' + m + ' minutes (fades out)'); setTimeout(poll, 150); };
}

// ---------- playlists ----------
function newPlaylist(name, keys) { var p = { id: 'pl' + Date.now().toString(36), name: name, keys: keys || [], at: Date.now(), desc: '' }; db.pl.unshift(p); save(); return p; }
function pickPlaylist(songs) {
  sheet('<h3>Add to playlist</h3><button class="it" data-p="+"><span>＋</span>New playlist</button><button class="it" data-p="liked"><span>♥</span>Liked Songs</button>' +
    db.pl.map(function (p) { return '<button class="it" data-p="' + p.id + '"><span>♫</span>' + esc(p.name) + ' <small style="color:var(--mut)">· ' + p.keys.length + '</small></button>'; }).join(''));
  $('sheet').onclick = function (e) {
    var b = e.target.closest('[data-p]'); if (!b) return; var id = b.getAttribute('data-p'); back();
    if (id === 'liked') { songs.forEach(function (s) { db.liked[s.key] = db.liked[s.key] || Date.now(); }); save(); toast('Added to Liked Songs'); refreshCurrent(); return; }
    if (id === '+') return setTimeout(function () { namePlaylist(null, function (p) { addTo(p, songs); }); }, 50);
    addTo(db.pl.filter(function (p) { return p.id === id; })[0], songs);
  };
}
function addTo(p, songs) { var n = 0; songs.forEach(function (s) { if (p.keys.indexOf(s.key) < 0) { p.keys.push(s.key); n++; } }); p.at = Date.now(); save(); toast(n ? 'Added to ' + p.name : 'Already in ' + p.name); refreshCurrent(); }
function namePlaylist(p, done) {
  sheet('<h3>' + (p ? 'Edit playlist' : 'New playlist') + '</h3><div class="pad"><label class="l">Name</label><input class="field" id="plName" value="' + esc(p ? p.name : 'My playlist #' + (db.pl.length + 1)) + '">' +
    '<label class="l">Description</label><input class="field" id="plDesc" value="' + esc(p ? p.desc || '' : '') + '"><div class="btns"><button class="btn" data-a="x">Cancel</button><button class="btn acc" data-a="ok">' + (p ? 'Save' : 'Create') + '</button></div></div>');
  setTimeout(function () { var i = $('plName'); i.focus(); i.select(); }, 250);
  $('sheet').onclick = function (e) { var b = e.target.closest('[data-a]'); if (!b) return; if (b.getAttribute('data-a') === 'ok') { var n = $('plName').value.trim() || 'My playlist';
    if (p) { p.name = n; p.desc = $('plDesc').value.trim(); save(); back(); refreshCurrent(); return; }
    back(); var np = newPlaylist(n); np.desc = $('plDesc').value.trim(); save(); if (done) done(np); else openPage('pl', np.id); return; } back(); };
}

// ---------- views ----------
var curView = 'vHome', lastTab = 'vHome', pageStack = [];
function showView(v) { [].forEach.call(document.querySelectorAll('.view'), function (e) { e.classList.toggle('hidden', e.id !== v); }); curView = v; markNow(); }
function tab(v) { lastTab = v; pageStack = []; [].forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === v); }); render(v); showView(v); $(v).scrollTop = 0; }
[].forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.onclick = function () { var v = b.getAttribute('data-tab'); if (v === curView) { $(v).scrollTop = 0; if (v === 'vSearch') { var i = $('q'); if (i) i.focus(); } } else tab(v); }; });
function render(v) { if (v === 'vHome') renderHome(); if (v === 'vSearch') renderSearch(); if (v === 'vLib') renderLib(); }
function refreshCurrent() { if (curView === 'vPage' && pageStack.length) { var p = pageStack[pageStack.length - 1]; var y = $('vPage').scrollTop; openPage(p.t, p.id, true, true); $('vPage').scrollTop = y; } else { var y2 = $(curView).scrollTop; render(curView); $(curView).scrollTop = y2; } markNow(); }

function greet() { var h = new Date().getHours(); return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function tileAlbum(a) { return '<div class="tile" data-open="album:' + esc(a.id) + '">' + cover(a.cov, '', '💿') + '<div class="t">' + esc(a.title) + '</div><div class="s">' + esc(a.year ? a.year + ' · ' : '') + esc(a.artist) + '</div></div>'; }
function tilePl(p) { return '<div class="tile" data-open="pl:' + p.id + '">' + plCover(p) + '<div class="t">' + esc(p.name) + '</div><div class="s">Playlist · ' + p.keys.length + ' songs</div></div>'; }
function tileArtist(r) { var c = (r.albums[0] || {}).cov || (r.songs[0] || {}).cov; return '<div class="tile round" data-open="artist:' + esc(r.name) + '">' + cover(c, '', '🎤') + '<div class="t" style="text-align:center">' + esc(r.name) + '</div><div class="s" style="text-align:center">Artist</div></div>'; }
function quickOf(r) {
  if (r.t === 'album') { var a = L.byAlbum[r.id]; if (!a) return ''; return '<div class="quick" data-open="album:' + esc(a.id) + '">' + cover(a.cov, '', '💿') + '<span>' + esc(a.title) + '</span></div>'; }
  if (r.t === 'pl') { var p = db.pl.filter(function (x) { return x.id === r.id; })[0]; if (!p) return ''; return '<div class="quick" data-open="pl:' + p.id + '">' + plCover(p) + '<span>' + esc(p.name) + '</span></div>'; }
  if (r.t === 'show') { var sh = L.byAlbum[r.id]; if (!sh) return ''; return '<div class="quick" data-open="show:' + esc(sh.id) + '">' + cover(sh.cov, '', '🎙') + '<span>' + esc(sh.title) + '</span></div>'; }
  if (r.t === 'liked') return '<div class="quick" data-open="liked:"><div class="art" style="background:linear-gradient(135deg,#5b2bd6,#c9a8ff);color:#fff;font-size:22px">♥</div><span>Liked Songs</span></div>';
  if (r.t === 'artist') { var ar = L.artists[r.id]; if (!ar) return ''; return '<div class="quick" data-open="artist:' + esc(r.id) + '">' + cover((ar.albums[0] || ar.songs[0] || {}).cov, '', '🎤').replace('class="art ', 'class="art " style="border-radius:50%" x="') + '<span>' + esc(r.id) + '</span></div>'; }
  if (r.t === 'mix') return '<div class="quick" data-open="mix:' + esc(r.id) + '"><div class="art" style="background:linear-gradient(135deg,#ff5c8a,#ffb86b);color:#fff;font-size:22px">📻</div><span>' + esc(r.id) + '</span></div>';
  return '';
}
function renderHome() {
  var v = $('vHome');
  var h = '<header><h1>' + greet() + '</h1><button class="ib" id="hAdd" title="Add music">＋</button><button class="ib" id="hStats" title="Your listening">📊</button></header>';
  if (!L.songs.length && !L.eps.length) {
    h += '<div class="empty"><b>🎸</b>Your music lives here.<br><br>Tap <b style="display:inline;font-size:inherit">＋</b> to add an <b style="display:inline;font-size:inherit">.album</b> file or songs from your phone (mp3, m4a, wav, flac).<br><br>Podcasts too: a .podcast file, or any album you mark as a podcast.<br><br>You can also open or share music files to Encore from Files or Downloads.<br><br><button class="btn acc" id="hAdd2">＋ Add music</button></div>';
    v.innerHTML = h; bindHome(); return;
  }
  var q = []; if (likedSongs().length) q.push({ t: 'liked' });
  db.rec.forEach(function (r) { if (q.length < 8 && !(r.t === 'liked')) q.push(r); });
  L.albums.forEach(function (a) { if (q.length < 6 && !q.some(function (r) { return r.t === 'album' && r.id === a.id; })) q.push({ t: 'album', id: a.id }); });
  var qh = q.map(quickOf).filter(Boolean).slice(0, 8);
  if (qh.length) h += '<div class="grid2" style="margin-top:6px">' + qh.join('') + '</div>';
  var prog = inProgress();
  if (prog.length) h += '<div class="sec"><h2>Continue listening</h2></div><div class="row">' + prog.slice(0, 10).map(tileEp).join('') + '</div>';
  var recentAl = db.rec.filter(function (r) { return r.t === 'album' && L.byAlbum[r.id]; }).map(function (r) { return L.byAlbum[r.id]; });
  if (recentAl.length) h += '<div class="sec"><h2>Jump back in</h2></div><div class="row">' + recentAl.slice(0, 10).map(tileAlbum).join('') + '</div>';
  // mixes
  var mixes = [{ n: 'Shuffle everything', s: L.songs.length + ' songs' }];
  if (likedSongs().length >= 3) mixes.push({ n: 'Liked mix', s: 'Songs you love' });
  var top = L.songs.filter(function (s) { return pc(s) > 0; }).sort(function (a, b) { return pc(b) - pc(a); });
  if (top.length >= 3) mixes.push({ n: 'On repeat', s: 'Your most played' });
  var fresh = L.songs.filter(function (s) { return !pc(s); }); if (fresh.length >= 3) mixes.push({ n: 'Not heard yet', s: fresh.length + ' songs' });
  Object.keys(L.artists).forEach(function (n) { if (L.artists[n].songs.length >= 4 && mixes.length < 7) mixes.push({ n: n + ' mix', s: 'Artist mix' }); });
  h += '<div class="sec"><h2>Made for you</h2></div><div class="row">' + mixes.map(function (m, k) {
    var g = ['#d14bff,#5b2bd6', '#ff5c8a,#ffb86b', '#2dd4bf,#2563eb', '#f59e0b,#ef4444', '#84cc16,#0ea5e9', '#a855f7,#ec4899', '#14b8a6,#a3e635'][k % 7];
    return '<div class="tile" data-open="mix:' + esc(m.n) + '"><div class="art" style="background:linear-gradient(135deg,' + g + ');color:#fff;font-size:15px;font-weight:800;padding:12px;text-align:left;align-items:end;justify-items:start">' + esc(m.n) + '</div><div class="t">' + esc(m.n) + '</div><div class="s">' + esc(m.s) + '</div></div>'; }).join('') + '</div>';
  if (top.length) h += '<div class="sec"><h2>Your top songs</h2><a data-open="mix:On repeat">Play all</a></div><div class="list">' + top.slice(0, 5).map(function (s, k) { return songRow(s, { i: k, plays: 1 }); }).join('') + '</div>';
  h += '<div class="sec"><h2>Recently added</h2></div><div class="row">' + L.albums.slice(0, 12).map(tileAlbum).join('') + '</div>';
  if (L.shows.length) h += '<div class="sec"><h2>Your podcasts</h2></div><div class="row">' + L.shows.map(tileShow).join('') + '</div>';
  if (db.pl.length) h += '<div class="sec"><h2>Your playlists</h2></div><div class="row">' + db.pl.slice(0, 12).map(tilePl).join('') + '</div>';
  var ars = Object.keys(L.artists).map(function (n) { return L.artists[n]; }).filter(function (r) { return r.albums.length; });
  if (ars.length) h += '<div class="sec"><h2>Your artists</h2></div><div class="row">' + ars.map(tileArtist).join('') + '</div>';
  v.innerHTML = h; bindHome(); bindLists(v, top.slice(0, 5), 'On repeat', { t: 'mix', id: 'On repeat' });
}
function bindHome() {
  var a = $('hAdd'), b = $('hAdd2'); if (a) a.onclick = addMusic; if (b) b.onclick = addMusic;
  var st = $('hStats'); if (st) st.onclick = stats;
  // the App (updates/lock/backup) button goes in the home header
  var ab = $('appMenuBtn'), hd = $('vHome').querySelector('header'); if (ab && hd && ab.parentNode !== hd) hd.appendChild(ab);
}
function addMusic() { A.importMusic(); }
function mixSongs(name) {
  if (name === 'Shuffle everything') return shuffled(L.songs);
  if (name === 'Liked mix') return shuffled(likedSongs());
  if (name === 'On repeat') return L.songs.filter(function (s) { return pc(s) > 0; }).sort(function (a, b) { return pc(b) - pc(a); }).slice(0, 50);
  if (name === 'Not heard yet') return shuffled(L.songs.filter(function (s) { return !pc(s); }));
  var ar = L.artists[name.replace(/ mix$/, '')]; if (ar) return shuffled(ar.songs);
  return shuffled(L.songs);
}

// tap handling for tiles / rows anywhere
document.addEventListener('click', function (e) {
  var o = e.target.closest('[data-open]');
  if (o && !e.target.closest('.sheet')) { var v = o.getAttribute('data-open'), i = v.indexOf(':'); var t = v.slice(0, i), id = v.slice(i + 1);
    if (t === 'mix') { openPage('mix', id); return; }
    if (t === 'show') addRecent({ t: 'show', id: id });
    openPage(t, id); return; }
});
function bindLists(root, songs, name, from) {
  root.onclick = function (e) {
    var r = e.target.closest('.song[data-i]'); if (!r || !root.contains(r)) return;
    var s = songs[+r.getAttribute('data-i')]; if (!s) return;
    if (e.target.closest('.more')) return songMenu(s);
    if (s.pod) { if (P.st.key === s.key) { if (e.target.closest('.play')) { A.cmd('toggle'); setTimeout(poll, 120); } else openNP(); } else playEpisode(s); return; }
    if (P.st.key === s.key && P.name === name) { openNP(); return; }
    playList(songs, +r.getAttribute('data-i'), name, from);
  };
}

// ---------- album / playlist / artist / liked / mix pages ----------
function openPage(t, id, replace, keepScroll) {
  if (!replace) pageStack.push({ t: t, id: id }); else if (!pageStack.length || pageStack[pageStack.length - 1].id !== id) pageStack.push({ t: t, id: id });
  var v = $('vPage'), songs = [], h = '', name = '', from = { t: t, id: id }, tintSrc = '';
  var backBtn = '<button class="ib back" data-back style="background:#0006">‹</button>';
  if (t === 'album') {
    var a = L.byAlbum[id]; if (!a) { pageStack.pop(); return toast('That album is gone'); }
    songs = a.tracks.map(function (x) { return L.byKey[a.id + '/' + x.file]; }); name = a.title; tintSrc = a.cov;
    h = '<div class="hero"><div class="bg"></div>' + backBtn + cover(a.cov, 'big', '💿') + '<h1>' + esc(a.title) + '</h1><div class="by" data-open="artist:' + esc(a.artist) + '">' + esc(a.artist) + '</div><div class="info">Album' + (a.year ? ' · ' + esc(a.year) : '') + (a.genre ? ' · ' + esc(a.genre) : '') + ' · ' + songs.length + ' songs, ' + fmtLong(a.dur) + '</div>' + (a.about ? '<div class="desc">' + esc(a.about) + '</div>' : '') + '</div>' +
      '<div class="acts"><button class="ab ' + (db.likedAl[a.id] ? 'on' : '') + '" data-act="likeal">' + (db.likedAl[a.id] ? '♥' : '♡') + '</button><button class="ab" data-act="almore">⋯</button><div class="sp"></div><button class="shuf ' + (P.shuffle ? 'on' : '') + '" data-act="shuf">🔀 Shuffle<span class="st">' + (P.shuffle ? 'on' : 'off') + '</span></button><button class="play" data-act="play">▶</button></div>' +
      '<div class="list">' + songs.map(function (s, k) { return songRow(s, { i: k, no: k + 1 }); }).join('') + '</div>';
  } else if (t === 'pl') {
    var p = db.pl.filter(function (x) { return x.id === id; })[0]; if (!p) { pageStack.pop(); return; }
    songs = p.keys.map(function (k) { return L.byKey[k]; }).filter(Boolean); name = p.name; tintSrc = (songs[0] || {}).cov;
    var d = 0; songs.forEach(function (s) { d += s.dur; });
    h = '<div class="hero"><div class="bg"></div>' + backBtn + plCover(p, 'big') + '<h1>' + esc(p.name) + '</h1>' + (p.desc ? '<div class="desc">' + esc(p.desc) + '</div>' : '') + '<div class="info">Playlist · ' + songs.length + ' songs' + (d ? ', ' + fmtLong(d) : '') + '</div></div>' +
      '<div class="acts"><button class="ab" data-act="plmore">⋯</button><button class="ab" data-act="pladd">＋</button><div class="sp"></div><button class="shuf ' + (P.shuffle ? 'on' : '') + '" data-act="shuf">🔀 Shuffle<span class="st">' + (P.shuffle ? 'on' : 'off') + '</span></button><button class="play" data-act="play">▶</button></div>' +
      (songs.length ? '<div class="list">' + songs.map(function (s, k) { return songRow(s, { i: k, showAlbum: 1 }); }).join('') + '</div>' : '<div class="empty">Nothing here yet.<br>Tap ＋ to add songs, or use ⋮ → Add to playlist on any song.</div>');
  } else if (t === 'liked') {
    songs = likedSongs(); name = 'Liked Songs';
    h = '<div class="hero"><div class="bg" style="background:linear-gradient(180deg,#4b2aa8,var(--bg))"></div>' + backBtn + '<div class="art big" style="background:linear-gradient(135deg,#5b2bd6,#c9a8ff);color:#fff">♥</div><h1>Liked Songs</h1><div class="info">' + songs.length + ' songs</div></div>' +
      '<div class="acts"><div class="sp"></div><button class="shuf ' + (P.shuffle ? 'on' : '') + '" data-act="shuf">🔀 Shuffle<span class="st">' + (P.shuffle ? 'on' : 'off') + '</span></button><button class="play" data-act="play">▶</button></div>' +
      (songs.length ? '<div class="list">' + songs.map(function (s, k) { return songRow(s, { i: k, showAlbum: 1 }); }).join('') + '</div>' : '<div class="empty">Songs you like (♡) show up here.</div>');
  } else if (t === 'artist') {
    var r = L.artists[id]; if (!r) { pageStack.pop(); return; }
    songs = r.songs.slice().sort(function (a, b) { return pc(b) - pc(a); }); name = id; tintSrc = (r.albums[0] || r.songs[0] || {}).cov;
    var tot = 0; r.songs.forEach(function (s) { tot += pc(s); });
    h = '<div class="hero"><div class="bg"></div>' + backBtn + cover(tintSrc, 'big', '🎤').replace('class="art big"', 'class="art big" style="border-radius:50%;background-image:' + (tintSrc ? 'url(&quot;' + esc(tintSrc) + '&quot;)' : 'none') + '"') + '<h1 style="text-align:center">' + esc(id) + '</h1><div class="info" style="text-align:center">' + r.songs.length + ' songs · ' + tot + ' plays</div></div>' +
      '<div class="acts"><div class="sp"></div><button class="shuf ' + (P.shuffle ? 'on' : '') + '" data-act="shuf">🔀 Shuffle<span class="st">' + (P.shuffle ? 'on' : 'off') + '</span></button><button class="play" data-act="play">▶</button></div>' +
      '<div class="sec"><h2>Popular</h2></div><div class="list">' + songs.slice(0, 10).map(function (s, k) { return songRow(s, { i: k, plays: 1 }); }).join('') + '</div>' +
      (r.albums.length ? '<div class="sec"><h2>Albums</h2></div><div class="row">' + r.albums.map(tileAlbum).join('') + '</div>' : '');
  } else if (t === 'show') {
    var sh = L.byAlbum[id]; if (!sh) { pageStack.pop(); return; }
    var order = showOrder(sh); songs = order.slice().reverse(); name = sh.title; tintSrc = sh.cov;
    var nextUp = order.filter(function (x) { return !epDone(x); })[0], left = order.filter(function (x) { return !epDone(x); }).length;
    var resume = nextUp && (epPos(nextUp).ms || 0) > 15000;
    h = '<div class="hero"><div class="bg"></div>' + backBtn + cover(sh.cov, 'big', '🎙') + '<h1>' + esc(sh.title) + '</h1>' + (sh.artist ? '<div class="by">' + esc(sh.artist) + '</div>' : '') + '<div class="info">Podcast · ' + order.length + ' episodes · ' + (left ? left + ' unplayed' : 'all played') + '</div>' + (sh.about ? '<div class="desc">' + esc(sh.about) + '</div>' : '') + '</div>' +
      '<div class="acts"><button class="ab" data-act="almore">⋯</button><div class="sp"></div>' + (nextUp ? '<button class="btn acc" data-act="epnext" style="padding:12px 18px">▶ ' + (resume ? 'Continue' : 'Play') + ' · ' + esc(nextUp.title.length > 26 ? nextUp.title.slice(0, 24) + '…' : nextUp.title) + '</button>' : '') + '</div>' +
      '<div class="list">' + songs.map(function (s, k) { return epRow(s, k); }).join('') + '</div>';
  } else if (t === 'mix') {
    songs = mixSongs(id); name = id;
    h = '<div class="hero"><div class="bg" style="background:linear-gradient(180deg,#6b2f5a,var(--bg))"></div>' + backBtn + '<div class="art big" style="background:linear-gradient(135deg,#ff5c8a,#d14bff);color:#fff;font-size:26px;font-weight:800;padding:20px;text-align:center">' + esc(id) + '</div><h1>' + esc(id) + '</h1><div class="info">Mix · ' + songs.length + ' songs · new order each time</div></div>' +
      '<div class="acts"><button class="ab" data-act="mixsave" title="Save as a playlist">＋</button><div class="sp"></div><button class="play" data-act="play">▶</button></div>' +
      '<div class="list">' + songs.map(function (s, k) { return songRow(s, { i: k, showAlbum: 1 }); }).join('') + '</div>';
  }
  v.innerHTML = h; showView('vPage'); if (!keepScroll) v.scrollTop = 0;
  tintOf(tintSrc, function (c) { var bg = v.querySelector('.hero .bg'); if (bg && !bg.style.background) bg.style.background = 'linear-gradient(180deg,' + c + ' 0%,var(--bg) 100%)'; });
  bindLists(v, songs, name, from);
  var bb = v.querySelector('[data-back]'); if (bb) bb.onclick = function (e) { e.stopPropagation(); back(); };
  [].forEach.call(v.querySelectorAll('[data-act]'), function (b) { b.onclick = function (e) {
    e.stopPropagation(); var act = b.getAttribute('data-act');
    if (act === 'play') { if (P.name === name && P.st.active && P.queue.length) { A.cmd('toggle'); setTimeout(poll, 120); } else playList(songs, P.shuffle ? null : 0, name, from); }
    if (act === 'shuf') { if (P.name === name && P.queue.length) toggleShuffle(); else playList(songs, null, name, from, { shuffle: true }); b.classList.toggle('on', P.shuffle); var st = b.querySelector('.st'); if (st) st.textContent = P.shuffle ? 'on' : 'off'; }
    if (act === 'epnext') { var o2 = showOrder(L.byAlbum[id]).filter(function (x) { return !epDone(x); })[0]; if (o2) { playEpisode(o2); openNP(); } }
    if (act === 'likeal') { if (db.likedAl[id]) delete db.likedAl[id]; else db.likedAl[id] = Date.now(); save(); refreshCurrent(); toast(db.likedAl[id] ? 'Saved to Your Library' : 'Removed from Your Library'); }
    if (act === 'almore') albumMenu(L.byAlbum[id]);
    if (act === 'plmore') plMenu(db.pl.filter(function (x) { return x.id === id; })[0]);
    if (act === 'pladd') addSongsTo(db.pl.filter(function (x) { return x.id === id; })[0]);
    if (act === 'mixsave') namePlaylist(null, function (p) { addTo(p, songs); });
  }; });
}
function albumMenu(a) {
  var songs = a.tracks.map(function (x) { return L.byKey[a.id + '/' + x.file]; });
  if (a.kind === 'podcast') songs = a.eps;
  sheet('<div class="hd">' + cover(a.cov, '', '💿') + '<div><div class="t">' + esc(a.title) + '</div><div class="s">' + esc(a.artist) + '</div></div></div>' +
    '<button class="it" data-a="queue"><span>☰</span>Add to queue</button><button class="it" data-a="pl"><span>＋</span>Add to playlist</button>' +
    '<button class="it" data-a="kind"><span>🎙</span>' + (a.kind === 'podcast' ? 'Treat as music (not a podcast)' : 'Treat as a podcast') + '</button>' +
    '<button class="it" data-a="edit"><span>✎</span>Edit details</button><button class="it" data-a="cover"><span>🖼</span>Change cover picture</button>' +
    '<button class="it" data-a="share"><span>↗</span>Share the track list</button>' + (A && A.watchSend ? '<button class="it" data-a="watch"><span>⌚</span>Send to watch</button>' : '') +
    '<button class="it" data-a="del" style="color:#ff7a8a"><span>🗑</span>Remove album from this phone</button>');
  $('sheet').onclick = function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return; var x = b.getAttribute('data-a');
    if (x === 'queue') { back(); songs.forEach(function (s, k) { if (!P.queue.length && !k) playList([s], 0, a.title); else { P.queue.push(s); P.orig.push(s); } }); sendQueue(P.st.idx || 0, true); toast('Added to queue'); }
    if (x === 'pl') { back(); setTimeout(function () { pickPlaylist(songs); }, 50); }
    if (x === 'edit') { back(); setTimeout(function () { editAlbum(a); }, 50); }
    if (x === 'kind') { back(); if (a.kind === 'podcast') delete a.kind; else a.kind = 'podcast'; saveAlbum(a); reload(); back(); toast(a.kind ? 'Now in your podcasts' : 'Now in your music'); }
    if (x === 'cover') { back(); pickCover(a); }
    if (x === 'share') { back(); A.shareText && A.shareText(a.title, a.title + ' — ' + a.artist + (a.year ? ' (' + a.year + ')' : '') + '\n\n' + songs.map(function (s, k) { return (k + 1) + '. ' + s.title + '  ' + fmt(s.dur); }).join('\n')); }
    if (x === 'watch') { back(); setTimeout(function () { toWatch({ id: a.id, title: a.title, artist: a.artist, kind: a.kind || '', cover: a.cover ? a.id + '/' + a.cover : '', tracks: songs.map(function (s) { return { title: s.title, src: s.albumId + '/' + s.t.file }; }) }); }, 50); }
    if (x === 'del') { if (b._sure) { back(); A.deleteAlbum(a.id); reload(); back(); toast('Removed ' + a.title); } else { b._sure = 1; b.lastChild.textContent = 'Tap again to remove "' + a.title + '"'; } }
  };
}
// ⌚ Encore watch app (Dec 26 2026): send an album, podcast or playlist to the watch (MainActivity/WatchLink.java); see what's on it, remove things.
var WS = { watch: null, installed: false, sending: null, pct: 0, albums: null, err: '' };
window.ENW = { on: function (o) {
  if (o.t === 'status') { WS.watch = o.watch; WS.installed = o.installed; WS.sending = o.sending; WS.pct = o.pct || 0; WS.err = o.error || ''; }
  if (o.t === 'listed') WS.albums = o.albums || [];
  if (o.t === 'prog') { WS.sending = o.id; WS.pct = o.pct; }
  if (o.t === 'done') { WS.sending = null; WS.pct = 0; toast('⌚ On your watch now'); A.watchStatus(); }
  if (o.t === 'err') { WS.sending = null; WS.err = o.msg || ''; if (!o.cancel) toast(o.msg || 'Sending failed'); }
  if ($('wsheet')) watchDraw();
} };
function toWatch(man) {
  var e = A.watchSend(JSON.stringify(man));
  if (e) { toast(e); return; }
  WS.sending = man.id; WS.pct = 0; WS.err = ''; watchSheet();
}
window.watchSheet = watchSheet;
function watchSheet() { sheet('<div id="wsheet"></div>'); watchDraw(); A.watchStatus(); }
function watchDraw() {
  var w = $('wsheet'); if (!w) return; var h = '<h3>⌚ Encore on your watch</h3><div class="pad">';
  if (WS.sending) h += '<div class="s">Sending… ' + WS.pct + '%</div><div style="height:8px;border-radius:4px;background:#333;margin:8px 0"><div style="height:8px;border-radius:4px;background:#1ed760;width:' + WS.pct + '%"></div></div><button class="btn" data-w="cancel">Stop sending</button>';
  if (WS.watch === null && !WS.sending) h += '<div class="s">' + esc(WS.err || 'No watch connected. Make sure the watch is paired and nearby.') + '</div>';
  else if (WS.watch && !WS.installed) h += '<div class="s">' + esc(WS.watch) + ' is connected, but the Encore watch app isn\'t on it yet. Install Encore-Watch.apk on the watch with Wear Installer.</div>';
  else if (WS.watch) h += '<div class="s">' + esc(WS.watch) + '</div>';
  if (WS.albums) {
    h += '<label class="l">On the watch</label>' + (WS.albums.length ? '' : '<div class="s">Nothing yet.</div>');
    WS.albums.forEach(function (x) { h += '<div class="song"><div class="m"><div class="t">' + esc(x.title) + '</div><div class="s">' + esc(x.artist || '') + ' · ' + (x.n || 0) + ' · ' + Math.round((x.bytes || 0) / 1048576) + ' MB</div></div><button class="more" data-wdel="' + esc(x.id) + '">🗑</button></div>'; });
  }
  w.innerHTML = h + '<div class="s" style="margin-top:12px;opacity:.7">Tip: on the watch, turn the crown for volume. Pair your earbuds with the watch to listen without the phone.</div></div>';
  w.onclick = function (e) { if (e.target.closest('[data-w="cancel"]')) { A.watchCancel(); return; } var d = e.target.closest('[data-wdel]'); if (!d) return;
    if (d._sure) { A.watchDelete(d.getAttribute('data-wdel')); WS.albums = WS.albums.filter(function (x) { return x.id !== d.getAttribute('data-wdel'); }); watchDraw(); setTimeout(function () { A.watchStatus(); }, 1500); } else { d._sure = 1; d.textContent = 'Tap again'; } };
}
function editAlbum(a) {
  sheet('<h3>Album details</h3><div class="pad"><label class="l">Title</label><input class="field" id="eaT" value="' + esc(a.title) + '"><label class="l">Artist</label><input class="field" id="eaA" value="' + esc(a.artist) + '">' +
    '<label class="l">Year</label><input class="field" id="eaY" value="' + esc(a.year || '') + '"><label class="l">Genre</label><input class="field" id="eaG" value="' + esc(a.genre || '') + '"><label class="l">About</label><textarea class="field" id="eaB" style="min-height:90px">' + esc(a.about || '') + '</textarea>' +
    '<div class="btns"><button class="btn" data-a="x">Cancel</button><button class="btn acc" data-a="ok">Save</button></div></div>');
  $('sheet').onclick = function (e) { var b = e.target.closest('[data-a]'); if (!b) return; if (b.getAttribute('data-a') === 'ok') { a.title = $('eaT').value.trim() || a.title; a.artist = $('eaA').value.trim(); a.year = $('eaY').value.trim(); a.genre = $('eaG').value.trim(); a.about = $('eaB').value.trim(); saveAlbum(a); reload(); } back(); };
}
function pickCover(a) {
  var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = function () { var f = i.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { var im = new Image(); im.onload = function () {
    var c = document.createElement('canvas'), s = Math.min(1000, Math.min(im.width, im.height)); c.width = c.height = s; var x = c.getContext('2d'), m = Math.min(im.width, im.height);
    x.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, s, s); A.setCover(a.id, c.toDataURL('image/jpeg', .9).split(',')[1]); reload(); toast('Cover changed'); }; im.src = r.result; }; r.readAsDataURL(f); };
  i.click();
}
function plMenu(p) {
  sheet('<div class="hd">' + plCover(p) + '<div><div class="t">' + esc(p.name) + '</div><div class="s">' + p.keys.length + ' songs</div></div></div>' +
    '<button class="it" data-a="add"><span>＋</span>Add songs</button><button class="it" data-a="edit"><span>✎</span>Rename / description</button>' +
    '<button class="it" data-a="order"><span>↕</span>Reorder / remove songs</button><button class="it" data-a="queue"><span>☰</span>Add to queue</button>' +
    '<button class="it" data-a="share"><span>↗</span>Share the list</button>' + (A && A.watchSend ? '<button class="it" data-a="watch"><span>⌚</span>Send to watch</button>' : '') + '<button class="it" data-a="del" style="color:#ff7a8a"><span>🗑</span>Delete playlist</button>');
  $('sheet').onclick = function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return; var x = b.getAttribute('data-a'); var songs = p.keys.map(function (k) { return L.byKey[k]; }).filter(Boolean);
    if (x === 'add') { back(); setTimeout(function () { addSongsTo(p); }, 50); }
    if (x === 'edit') { back(); setTimeout(function () { namePlaylist(p); }, 50); }
    if (x === 'order') { back(); setTimeout(function () { reorder(p); }, 50); }
    if (x === 'queue') { back(); songs.forEach(function (s) { addQueue(s); }); }
    if (x === 'share') { back(); A.shareText && A.shareText(p.name, p.name + '\n\n' + songs.map(function (s, k) { return (k + 1) + '. ' + s.title + ' — ' + s.artist; }).join('\n')); }
    if (x === 'watch') { back(); var f = songs[0]; setTimeout(function () { toWatch({ id: 'pl-' + String(p.id || p.name).replace(/[^a-zA-Z0-9_-]/g, ''), title: p.name, artist: 'Playlist', kind: '', cover: f && f.a && f.a.cover ? f.albumId + '/' + f.a.cover : '', tracks: songs.map(function (s) { return { title: s.title, src: s.albumId + '/' + s.t.file }; }) }); }, 50); }
    if (x === 'del') { if (b._sure) { db.pl = db.pl.filter(function (y) { return y !== p; }); save(); back(); back(); toast('Playlist deleted'); } else { b._sure = 1; b.lastChild.textContent = 'Tap again to delete "' + p.name + '"'; } }
  };
}
function reorder(p) {
  function draw() {
    var songs = p.keys.map(function (k) { return L.byKey[k]; });
    sheet('<h3>' + esc(p.name) + '</h3><div class="list">' + songs.map(function (s, k) { return s ? '<div class="song" data-r="' + k + '">' + cover(s.cov) + '<div class="m"><div class="t">' + esc(s.title) + '</div><div class="s">' + esc(s.artist) + '</div></div><button class="more" data-u>↑</button><button class="more" data-d>↓</button><button class="more" data-x>✕</button></div>' : ''; }).join('') + '</div><div class="pad btns"><button class="btn acc" data-done>Done</button></div>');
    $('sheet').onclick = function (e) { if (e.target.closest('[data-done]')) { back(); refreshCurrent(); return; } var r = e.target.closest('[data-r]'); if (!r) return; var k = +r.getAttribute('data-r');
      if (e.target.closest('[data-u]') && k > 0) { p.keys.splice(k - 1, 0, p.keys.splice(k, 1)[0]); }
      else if (e.target.closest('[data-d]') && k < p.keys.length - 1) { p.keys.splice(k + 1, 0, p.keys.splice(k, 1)[0]); }
      else if (e.target.closest('[data-x]')) p.keys.splice(k, 1); else return;
      save(); stack.pop(); var y = $('sheet').scrollTop; draw(); $('sheet').scrollTop = y; };
  }
  draw();
}
function addSongsTo(p) {
  var pick = {};
  function draw(f) {
    var ls = L.songs.filter(function (s) { return !f || (s.title + ' ' + s.artist + ' ' + s.album).toLowerCase().indexOf(f) >= 0; });
    return ls.map(function (s) { var inn = p.keys.indexOf(s.key) >= 0; return '<div class="song" data-k2="' + esc(s.key) + '">' + cover(s.cov) + '<div class="m"><div class="t">' + esc(s.title) + '</div><div class="s">' + esc(s.artist) + ' · ' + esc(s.album) + '</div></div><button class="more" style="color:' + (inn || pick[s.key] ? 'var(--acc)' : '') + '">' + (inn ? '✓' : pick[s.key] ? '●' : '＋') + '</button></div>'; }).join('');
  }
  sheet('<h3>Add to ' + esc(p.name) + '</h3><div class="pad"><input class="field" id="asF" placeholder="Find songs"></div><div class="list" id="asL">' + draw('') + '</div><div class="pad btns"><button class="btn acc" data-done>Add</button></div>');
  $('asF').oninput = function () { $('asL').innerHTML = draw(this.value.toLowerCase()); };
  $('sheet').onclick = function (e) { if (e.target.closest('[data-done]')) { var ks = Object.keys(pick); back(); addTo(p, ks.map(function (k) { return L.byKey[k]; })); return; }
    var r = e.target.closest('[data-k2]'); if (!r) return; var k = r.getAttribute('data-k2'); if (p.keys.indexOf(k) >= 0) return; if (pick[k]) delete pick[k]; else pick[k] = 1; $('asL').innerHTML = draw($('asF').value.toLowerCase()); };
}

// ---------- search ----------
function renderSearch() {
  var v = $('vSearch');
  v.innerHTML = '<header><h1>Search</h1></header><div class="searchbox"><span>⌕</span><input id="q" placeholder="Songs, albums, artists, podcasts, lyrics" autocomplete="off"><button id="qx" style="color:#666;display:none">✕</button></div><div id="sres"></div>';
  var q = $('q'); q.oninput = function () { $('qx').style.display = q.value ? '' : 'none'; doSearch(q.value); };
  $('qx').onclick = function () { q.value = ''; q.oninput(); q.focus(); };
  q.onkeydown = function (e) { if (e.key === 'Enter' && q.value.trim()) { db.sh = [q.value.trim()].concat(db.sh.filter(function (x) { return x !== q.value.trim(); })).slice(0, 8); save(); q.blur(); } };
  doSearch('');
}
function doSearch(t) {
  var box = $('sres'); t = t.trim().toLowerCase();
  if (!t) {
    var h = '';
    if (db.sh.length) h += '<div class="sec"><h2>Recent searches</h2><a id="shClear">Clear</a></div><div class="chips" style="flex-wrap:wrap">' + db.sh.map(function (s) { return '<button class="chip" data-sh="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>';
    var genres = {}; L.albums.forEach(function (a) { if (a.genre) genres[a.genre] = 1; });
    h += '<div class="sec"><h2>Browse</h2></div><div class="grid2">' + ['Shuffle everything', 'On repeat', 'Not heard yet', 'Liked mix'].concat(Object.keys(genres)).map(function (g, k) {
      var c = ['#d14bff', '#ff5c8a', '#2dd4bf', '#f59e0b', '#84cc16', '#6366f1', '#ec4899', '#14b8a6'][k % 8];
      return '<div class="quick" data-open="' + (k < 4 ? 'mix:' : 'genre:') + esc(g) + '" style="background:' + c + ';color:#fff;padding-left:14px;height:70px;font-size:15px;font-weight:700"><span>' + esc(g) + '</span></div>'; }).join('') + '</div>';
    box.innerHTML = h;
    [].forEach.call(box.querySelectorAll('[data-sh]'), function (b) { b.onclick = function () { $('q').value = b.getAttribute('data-sh'); $('q').oninput(); }; });
    var c = $('shClear'); if (c) c.onclick = function () { db.sh = []; save(); doSearch(''); };
    [].forEach.call(box.querySelectorAll('[data-open^="genre:"]'), function (b) { b.removeAttribute('data-open'); b.onclick = function () { $('q').value = b.textContent; $('q').oninput(); }; });
    return;
  }
  function has(s) { return String(s || '').toLowerCase().indexOf(t) >= 0; }
  var songs = L.songs.filter(function (s) { return has(s.title) || has(s.artist) || has(s.album); });
  var lyr = L.songs.filter(function (s) { return songs.indexOf(s) < 0 && has(s.lyrics); });
  var als = L.albums.filter(function (a) { return has(a.title) || has(a.artist) || has(a.genre) || has(a.year); });
  var ars = Object.keys(L.artists).filter(has).map(function (n) { return L.artists[n]; });
  var pls = db.pl.filter(function (p) { return has(p.name); });
  var shs = L.shows.filter(function (a) { return has(a.title) || has(a.artist) || has(a.about); });
  var eps = L.eps.filter(function (s) { return has(s.title) || has(s.desc); });
  var all = songs.concat(lyr), h = '';
  if (!all.length && !als.length && !ars.length && !pls.length && !shs.length && !eps.length) { box.innerHTML = '<div class="empty">Nothing found for "' + esc(t) + '"</div>'; return; }
  if (ars.length) h += '<div class="row" style="margin-top:6px">' + ars.map(tileArtist).join('') + '</div>';
  if (songs.length) h += '<div class="sec"><h2>Songs</h2></div><div class="list">' + songs.slice(0, 30).map(function (s, k) { return songRow(s, { i: k, showAlbum: 1 }); }).join('') + '</div>';
  if (lyr.length) h += '<div class="sec"><h2>In the lyrics</h2></div><div class="list">' + lyr.slice(0, 20).map(function (s, k) {
    var line = (s.lyrics.split('\n').filter(function (l) { return l.toLowerCase().indexOf(t) >= 0; })[0] || '').trim();
    return songRow(s, { i: songs.length + k }).replace('<div class="s">', '<div class="s">“' + esc(line) + '” · '); }).join('') + '</div>';
  if (als.length) h += '<div class="sec"><h2>Albums</h2></div><div class="row">' + als.map(tileAlbum).join('') + '</div>';
  if (shs.length) h += '<div class="sec"><h2>Podcasts</h2></div><div class="row">' + shs.map(tileShow).join('') + '</div>';
  if (eps.length) h += '<div class="sec"><h2>Episodes</h2></div><div class="row">' + eps.slice(0, 12).map(function (s) { return '<div class="tile" data-ep="' + esc(s.key) + '">' + cover(s.cov, '', '🎙') + '<div class="t">' + esc(s.title) + '</div><div class="s">' + esc(s.a.title) + '</div></div>'; }).join('') + '</div>';
  if (pls.length) h += '<div class="sec"><h2>Playlists</h2></div><div class="row">' + pls.map(tilePl).join('') + '</div>';
  box.innerHTML = h; bindLists(box, all, 'Search: ' + t, null); markNow();
}

// ---------- library ----------
function renderLib() {
  var v = $('vLib'), f = db.set.libf || 'all', sort = db.set.libs || 'recent';
  var h = '<header><h1>Your Library</h1><button class="ib" id="lAddPl" title="New playlist">＋</button><button class="ib" id="lAdd" title="Add music">⇪</button></header>' +
    '<div class="chips">' + [['all', 'All'], ['pl', 'Playlists'], ['al', 'Albums'], ['pc', 'Podcasts'], ['ar', 'Artists'], ['so', 'Songs']].map(function (c) { return '<button class="chip ' + (f === c[0] ? 'on' : '') + '" data-f="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' +
    '<div class="sec" style="padding-top:0"><a id="lSort">⇅ ' + { recent: 'Recents', alpha: 'Alphabetical', added: 'Recently added', plays: 'Most played' }[sort] + '</a></div><div class="list" id="lList">';
  var items = [];
  if (f === 'all' || f === 'pl') { items.push({ k: 'liked', name: 'Liked Songs', at: Infinity, html: '<div class="song" data-open="liked:"><div class="art" style="background:linear-gradient(135deg,#5b2bd6,#c9a8ff);color:#fff;font-size:20px">♥</div><div class="m"><div class="t">Liked Songs</div><div class="s">📌 Playlist · ' + likedSongs().length + ' songs</div></div></div>' });
    db.pl.forEach(function (p) { items.push({ name: p.name, at: recAt('pl', p.id) || p.at, added: p.at, plays: 0, html: '<div class="song" data-open="pl:' + p.id + '">' + plCover(p) + '<div class="m"><div class="t">' + esc(p.name) + '</div><div class="s">Playlist · ' + p.keys.length + ' songs</div></div></div>' }); }); }
  if (f === 'all' || f === 'al') L.albums.forEach(function (a) { var pl = 0; a.tracks.forEach(function (t) { var s = L.byKey[a.id + '/' + t.file]; if (s) pl += pc(s); });
    items.push({ name: a.title, at: recAt('album', a.id) || a.added || 0, added: a.added || 0, plays: pl, html: '<div class="song" data-open="album:' + esc(a.id) + '">' + cover(a.cov, '', '💿') + '<div class="m"><div class="t">' + esc(a.title) + '</div><div class="s">' + (db.likedAl[a.id] ? '<span class="lk">♥</span>' : '') + 'Album · ' + esc(a.artist) + '</div></div></div>' }); });
  if (f === 'all' || f === 'pc') L.shows.forEach(function (a) { var un = a.eps.filter(function (x) { return !epDone(x); }).length;
    items.push({ name: a.title, at: recAt('show', a.id) || a.added || 0, added: a.added || 0, plays: 0, html: '<div class="song" data-open="show:' + esc(a.id) + '">' + cover(a.cov, '', '🎙') + '<div class="m"><div class="t">' + esc(a.title) + '</div><div class="s">Podcast · ' + (un ? un + ' unplayed' : 'all played') + '</div></div></div>' }); });
  if (f === 'all' || f === 'ar') Object.keys(L.artists).forEach(function (n) { var r = L.artists[n]; if (!r.albums.length && f === 'all') return; var pl = 0; r.songs.forEach(function (s) { pl += pc(s); });
    items.push({ name: n, at: recAt('artist', n), added: 0, plays: pl, html: '<div class="song" data-open="artist:' + esc(n) + '">' + cover((r.albums[0] || r.songs[0] || {}).cov, '', '🎤').replace('class="art ', 'style="border-radius:50%" class="art ') + '<div class="m"><div class="t">' + esc(n) + '</div><div class="s">Artist · ' + r.songs.length + ' songs</div></div></div>' }); });
  var songsList = null;
  if (f === 'so') { songsList = L.songs.slice(); if (sort === 'alpha') songsList.sort(function (a, b) { return a.title.localeCompare(b.title); }); else if (sort === 'plays') songsList.sort(function (a, b) { return pc(b) - pc(a); }); else if (sort === 'recent') songsList.sort(function (a, b) { return ((plays[b.key] || {}).at || 0) - ((plays[a.key] || {}).at || 0); });
    h += songsList.map(function (s, k) { return songRow(s, { i: k, showAlbum: 1, plays: sort === 'plays' }); }).join(''); }
  else {
    items.sort(function (a, b) { if (a.k === 'liked') return -1; if (b.k === 'liked') return 1; return sort === 'alpha' ? a.name.localeCompare(b.name) : sort === 'added' ? (b.added || 0) - (a.added || 0) : sort === 'plays' ? (b.plays || 0) - (a.plays || 0) : (b.at || 0) - (a.at || 0); });
    h += items.map(function (i) { return i.html; }).join('');
  }
  h += '</div>';
  if (!L.songs.length && !L.eps.length) h += '<div class="empty"><b>📚</b>Nothing here yet.<br><br><button class="btn acc" id="lAdd2">＋ Add music</button></div>';
  v.innerHTML = h;
  [].forEach.call(v.querySelectorAll('[data-f]'), function (b) { b.onclick = function () { db.set.libf = b.getAttribute('data-f'); save(); renderLib(); }; });
  $('lSort').onclick = function () { var o = ['recent', 'added', 'alpha', 'plays']; db.set.libs = o[(o.indexOf(sort) + 1) % o.length]; save(); renderLib(); };
  $('lAddPl').onclick = function () { namePlaylist(null); };
  $('lAdd').onclick = addMusic; var a2 = $('lAdd2'); if (a2) a2.onclick = addMusic;
  if (songsList) bindLists(v, songsList, 'Your songs', null); else v.onclick = null;
  markNow();
}
function recAt(t, id) { var r = db.rec.filter(function (x) { return x.t === t && x.id === id; })[0]; return r ? r.at : 0; }

// ---------- listening stats ----------
function stats() {
  var tot = 0, ms = 0, songsPlayed = 0; L.songs.forEach(function (s) { var n = pc(s); tot += n; ms += n * s.dur; if (n) songsPlayed++; });
  var top = L.songs.filter(function (s) { return pc(s); }).sort(function (a, b) { return pc(b) - pc(a); }).slice(0, 10);
  var ar = Object.keys(L.artists).map(function (n) { var c = 0; L.artists[n].songs.forEach(function (s) { c += pc(s); }); return [n, c]; }).filter(function (x) { return x[1]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
  sheet('<h3>Your listening</h3><div class="stat"><div><b>' + tot + '</b><span>plays</span></div><div><b>' + fmtLong(ms) + '</b><span>listened</span></div><div><b>' + songsPlayed + '/' + L.songs.length + '</b><span>songs heard</span></div></div>' +
    '<div class="stat" style="margin-top:8px"><div><b>' + L.albums.length + '</b><span>albums</span></div><div><b>' + Object.keys(db.liked).length + '</b><span>liked</span></div><div><b>' + db.pl.length + '</b><span>playlists</span></div></div>' +
    (top.length ? '<h3 style="margin-top:18px">Top songs</h3><div class="list">' + top.map(function (s, k) { return '<div class="song">' + '<div class="no">' + (k + 1) + '</div>' + cover(s.cov) + '<div class="m"><div class="t">' + esc(s.title) + '</div><div class="s">' + esc(s.artist) + ' · ' + pc(s) + ' plays</div></div></div>'; }).join('') + '</div>' : '<div class="pad" style="color:var(--mut)">Play some songs and your top songs show up here (a play counts after 30 seconds).</div>') +
    (ar.length ? '<h3 style="margin-top:14px">Top artists</h3><div class="pad" style="line-height:1.9">' + ar.map(function (x, k) { return (k + 1) + '. ' + esc(x[0]) + ' <span style="color:var(--mut)">· ' + x[1] + ' plays</span>'; }).join('<br>') + '</div>' : ''));
}

// ---------- app hooks ----------
function reload() { loadLib(); P.queue = P.queue.map(function (s) { return L.byKey[s.key] || s; }); P.orig = P.orig.map(function (s) { return L.byKey[s.key] || s; }); refreshCurrent(); renderMini(); renderNP(); }
window.EN = {
  on: function (e) { if (e.ev === 'error') toast(e.msg, 3500); poll(); },
  importing: function () { },
  imported: function (r) { if (r && r.ok) { reload(); if (curView !== 'vPage') render(curView); } },
  resume: function () { try { plays = JSON.parse(A.plays() || '{}'); } catch (e) { } poll(); refreshCurrent(); }
};
loadLib(); restoreQueue(); tab('vHome'); poll();
if (db.set.repeat && A.set) A.set(JSON.stringify({ repeat: db.set.repeat }));
})();
