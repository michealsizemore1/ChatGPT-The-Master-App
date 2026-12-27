/* Premiere — the owner's own streaming app for his AI movies, series and video podcasts (Dec 24 2026, "create a video
   streaming app for my AI generated movies"). Library from the app (AndroidApp.library: titles with seasons/episodes);
   the page plays the videos in a <video> element. Watch progress, My List, ratings and settings are localStorage
   premiere_v1 (BeyondStride's all-apps backup). In a desktop browser, window.PREMIERE_DEMO stands in for the library. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var A = window.AndroidApp || {
  library: function () { return JSON.stringify(window.PREMIERE_DEMO || []); }, importVideos: function () { toast('Adding videos works in the phone app'); },
  deleteTitle: function () { return true; }, deleteFiles: function () { return true; }, saveTitle: function () { return true; }, setImage: function () { return true; }, fullscreen: function () { }, setBrightness: function () { }, setPip: function () { }, shareText: function () { }
};
var KEY = 'premiere_v1';
var db = (function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
db.prog = db.prog || {}; db.list = db.list || {}; db.rate = db.rate || {}; db.set = db.set || {}; db.sh = db.sh || [];
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { } }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fmt(s) { s = Math.max(0, Math.round(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
function runtime(ms) { var m = Math.round((ms || 0) / 60000); return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + 'm'; }
function toast(t, ms) { var e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(function () { e.style.display = 'none'; }, ms || 2400); }

// ---------- library ----------
var T = [], byId = {};
function load() {
  try { T = JSON.parse(A.library() || '[]'); } catch (e) { T = []; }
  byId = {};
  T.forEach(function (t) {
    t.kind = t.kind || (t.seasons ? 'series' : 'movie');
    var v = '?v=' + (t.v || t.added || 1);
    t.bd = t.backdrop ? t.dir + t.backdrop + v : t.poster ? t.dir + t.poster + v : '';
    t.po = t.poster ? t.dir + t.poster + v : '';
    t.eps = [];
    if (t.kind === 'movie') t.eps.push({ key: t.id, file: t.dir + t.file, title: t.title, dur: t.dur || 0, t: t, s: 0, n: 0, desc: t.desc, thumb: t.bd, sub: t.subs ? t.dir + t.subs : '' , intro: t.intro });
    // Season 0 = Specials (a prequel), always listed first (Dec 25 2026: Harrow Hall before The Calloway Files)
    if (t.seasons) { t.seasons.forEach(function (s, si) { if (s.n == null) s.n = si + 1; }); t.seasons.sort(function (a, b) { return a.n - b.n; }); }
    if (t.kind !== 'movie') (t.seasons || []).forEach(function (s, si) { (s.episodes || []).forEach(function (e, k) {
      t.eps.push({ key: t.id + '/' + e.file, file: t.dir + e.file, title: e.title || ('Episode ' + (k + 1)), dur: e.dur || 0, t: t, s: s.n, n: e.n || k + 1, desc: e.desc || '', thumb: e.thumb ? t.dir + e.thumb + v : t.bd, sub: e.subs ? t.dir + e.subs : '', intro: e.intro, raw: e, season: s });
    }); });
    byId[t.id] = t;
  });
  T.sort(function (a, b) { return (b.added || 0) - (a.added || 0); });
}
function pr(e) { return db.prog[e.key] || {}; }
function frac(e) { var p = pr(e), d = (p.d || e.dur / 1000 || 0); return p.done ? 1 : d ? Math.min(1, (p.t || 0) / d) : 0; }
function started(e) { var p = pr(e); return !p.done && (p.t || 0) > 20; }
/** The episode to play next for a title: one in progress, else the first unwatched, else the first. */
function nextOf(t) {
  var best = null, at = 0;
  t.eps.forEach(function (e) { var p = pr(e); if (started(e) && (p.at || 0) > at) { best = e; at = p.at; } });
  if (best) return best;
  var lastDone = -1; t.eps.forEach(function (e, i) { if (pr(e).done && (pr(e).at || 0) >= at) { at = pr(e).at || 0; lastDone = i; } });
  if (lastDone >= 0 && lastDone + 1 < t.eps.length) return t.eps[lastDone + 1];
  return t.eps.filter(function (e) { return !pr(e).done; })[0] || t.eps[0];
}
function epLabel(e) { return e.t.kind === 'movie' ? '' : e.s === 0 ? 'Special' : 'S' + e.s + ':E' + e.n; }
function seasonName(t, n) { var s = (t.seasons || []).filter(function (x) { return x.n == n; })[0]; return n == 0 ? (s && s.title || 'Specials') : 'Season ' + n; }
function continueList() {
  var out = [];
  T.forEach(function (t) { var e = null, at = 0; t.eps.forEach(function (x) { var p = pr(x); if (started(x) && (p.at || 0) > at) { e = x; at = p.at; } });
    if (!e && t.kind !== 'movie') { var n = nextOf(t); var anyDone = t.eps.some(function (x) { return pr(x).done; }); if (anyDone && n && !pr(n).done) { e = n; at = Math.max.apply(null, t.eps.map(function (x) { return pr(x).at || 0; })); } }
    if (e) out.push({ e: e, at: at }); });
  return out.sort(function (a, b) { return b.at - a.at; }).map(function (x) { return x.e; });
}

// ---------- cards ----------
function card(t, o) {
  o = o || {};
  var e = o.e, f = e ? frac(e) : 0, pic = e ? e.thumb || t.bd : (o.poster && t.po) || t.bd;
  return '<div class="card' + (o.poster && t.po ? ' poster' : '') + '" data-' + (e ? 'play="' + esc(e.key) + '"' : 'open="' + esc(t.id) + '"') + '>' +
    '<div class="pic" style="' + (pic ? 'background-image:url(&quot;' + esc(pic) + '&quot;)' : 'background:linear-gradient(135deg,#3b2a12,#1a1420)') + '">' +
    (t.kind === 'series' && !e ? '<span class="badge">SERIES</span>' : t.kind === 'podcast' && !e ? '<span class="badge">PODCAST</span>' : '') +
    (!(o.poster && t.po) ? '<div class="nm">' + esc(t.title) + '</div>' : '') + (e ? '<div class="pb"><i style="width:' + (f * 100) + '%"></i></div>' : '') + '</div>' +
    (e ? '<div class="t">' + esc(e.t.kind === 'movie' ? t.title : epLabel(e) + ' ' + e.title) + '</div><div class="s">' + fmt(Math.max(0, (pr(e).d || e.dur / 1000) - (pr(e).t || 0))) + ' left</div>' : '') + '</div>';
}
function row(title, items, more) { return items.length ? '<div class="sec">' + esc(title) + (more || '') + '</div><div class="row">' + items.join('') + '</div>' : ''; }

// ---------- home ----------
function renderHome() {
  var v = $('vHome');
  var h = '<header><div class="logo">PREMIERE</div><button class="ib" id="hAdd" title="Add videos">＋</button></header>';
  if (!T.length) {
    v.innerHTML = h + '<div class="empty"><b>🎬</b>Your movies live here.<br><br>Tap ＋ to add a <b style="display:inline;font-size:inherit">.movie</b> or <b style="display:inline;font-size:inherit">.show</b> file, or any videos from your phone. A file named like "My Show S01E02 Title" joins that series.<br><br><button class="btn acc" id="hAdd2">＋ Add videos</button></div>';
    bindHome(); return;
  }
  var cont = continueList(), feat = (cont[0] && cont[0].t) || T[0], fe = nextOf(feat);
  // the billboard is taller than wide: show the whole poster (its painted title included) over a dimmed backdrop, so nothing is cut off (Dec 27 2026)
  var billBg = feat.po ? 'background:url(&quot;' + esc(feat.po) + '&quot;) center top/auto 100% no-repeat,linear-gradient(#000b,#000b),url(&quot;' + esc(feat.bd || feat.po) + '&quot;) center/cover no-repeat' : 'background-image:url(&quot;' + esc(feat.bd) + '&quot;)';
  h += '<div class="bill" style="' + billBg + '"><div class="in"><h2>' + esc(feat.title) + '</h2><div class="tags">' + esc([feat.kind === 'series' ? 'Series' : feat.kind === 'podcast' ? 'Video podcast' : 'Movie', feat.genre, feat.year].filter(Boolean).join(' · ')) + '</div>' +
    '<div class="acts"><button class="btn w" data-play="' + esc(fe.key) + '">▶ ' + (started(fe) ? 'Resume' : 'Play') + (feat.kind !== 'movie' ? ' ' + epLabel(fe) : '') + '</button><button class="btn" data-list="' + esc(feat.id) + '">' + (db.list[feat.id] ? '✓' : '＋') + ' My List</button><button class="btn" data-open="' + esc(feat.id) + '">ⓘ</button></div></div></div>';
  h += row('Continue Watching', cont.map(function (e) { return card(e.t, { e: e }); }));
  var mine = T.filter(function (t) { return db.list[t.id]; }); h += row('My List', mine.map(function (t) { return card(t, { poster: 1 }); }));
  h += row('New on your phone', T.slice(0, 12).map(function (t) { return card(t); }));
  var mv = T.filter(function (t) { return t.kind === 'movie'; }), se = T.filter(function (t) { return t.kind === 'series'; }), pc = T.filter(function (t) { return t.kind === 'podcast'; });
  h += row('Movies', mv.map(function (t) { return card(t, { poster: 1 }); }));
  h += row('Series', se.map(function (t) { return card(t, { poster: 1 }); }));
  h += row('Video podcasts', pc.map(function (t) { return card(t); }));
  var gs = {}; T.forEach(function (t) { (t.genre || '').split(/[,/]/).forEach(function (g) { g = g.trim(); if (g) (gs[g] = gs[g] || []).push(t); }); });
  Object.keys(gs).sort().forEach(function (g) { if (gs[g].length >= 1) h += row(g, gs[g].map(function (t) { return card(t); })); });
  var liked = T.filter(function (t) { return db.rate[t.id] > 0; }); h += row('Because you liked these', liked.map(function (t) { return card(t); }));
  v.innerHTML = h + '<div style="height:20px"></div>'; bindHome();
}
function bindHome() {
  var a = $('hAdd'), b = $('hAdd2'); if (a) a.onclick = add; if (b) b.onclick = add;
  var ab = $('appMenuBtn'), hd = $('vHome').querySelector('header'); if (ab && hd && ab.parentNode !== hd) hd.appendChild(ab);
}
function add() { A.importVideos(); }
document.addEventListener('click', function (e) {
  if (e.target.closest('.sheet') || e.target.closest('#pl')) return;
  var p = e.target.closest('[data-play]'); if (p) { var ep = findEp(p.getAttribute('data-play')); if (ep) play(ep); return; }
  var l = e.target.closest('[data-list]'); if (l) { toggleList(l.getAttribute('data-list')); return; }
  var o = e.target.closest('[data-open]'); if (o) { openTitle(o.getAttribute('data-open')); return; }
});
function findEp(k) { for (var i = 0; i < T.length; i++) for (var j = 0; j < T[i].eps.length; j++) if (T[i].eps[j].key === k) return T[i].eps[j]; return null; }
function toggleList(id) { if (db.list[id]) delete db.list[id]; else db.list[id] = Date.now(); save(); toast(db.list[id] ? 'Added to My List' : 'Removed from My List'); refresh(); }

// ---------- title page ----------
var curTitle = null, curSeason = null;
function openTitle(id, keep) {
  var t = byId[id]; if (!t) return; curTitle = t;
  var e = nextOf(t), f = frac(e), seasons = (t.seasons || []).map(function (s, i) { return s.n != null ? s.n : i + 1; });
  if (!keep || curSeason == null) curSeason = e.s || seasons[0];
  var meta = [t.year, t.rating ? '<span class="r">' + esc(t.rating) + '</span>' : '', t.kind === 'movie' ? runtime(t.dur) : seasons.filter(function (n) { return n > 0; }).length > 1 ? seasons.filter(function (n) { return n > 0; }).length + ' Seasons' : t.eps.length + ' Episodes', t.genre].filter(Boolean);
  var h = '<div class="hero" style="background-image:url(&quot;' + esc(t.bd) + '&quot;)"><button class="ib x" id="tpX">✕</button>' + (t.trailer ? '<button class="btn sm trl" id="tpTrl">▶ Trailer</button>' : '') + '</div><div class="body">' +
    '<h2>' + esc(t.title) + '</h2><div class="meta">' + meta.map(function (m) { return typeof m === 'number' ? m : m; }).join(' · ').replace(/ · <span/g, ' <span') + '</div>' +
    '<button class="btn w bigplay" data-play="' + esc(e.key) + '">▶ ' + (started(e) ? 'Resume' : pr(e).done && t.kind === 'movie' ? 'Play again' : 'Play') + (t.kind !== 'movie' ? ' ' + epLabel(e) : '') + '</button>' +
    (started(e) ? '<div class="pbar"><i style="width:' + f * 100 + '%"></i></div><div class="left">' + fmt((pr(e).d || e.dur / 1000) - (pr(e).t || 0)) + ' left' + (t.kind !== 'movie' ? ' · ' + esc(e.title) : '') + '</div>' : '') +
    (t.desc ? '<div class="desc">' + esc(t.desc) + '</div>' : '') +
    (t.cast ? '<div class="left" style="margin-top:-6px">Starring: ' + esc(t.cast) + '</div>' : '') +
    '<div class="iconrow"><button id="tpList" class="' + (db.list[t.id] ? 'on' : '') + '"><b>' + (db.list[t.id] ? '✓' : '＋') + '</b>My List</button><button id="tpUp" class="' + (db.rate[t.id] > 0 ? 'on' : '') + '"><b>👍</b>Like</button><button id="tpDown" class="' + (db.rate[t.id] < 0 ? 'on' : '') + '"><b>👎</b>Not for me</button><button id="tpShare"><b>↗</b>Share</button><button id="tpMore"><b>⋯</b>More</button></div>';
  if (t.kind !== 'movie') {
    if (seasons.length > 1) h += '<select class="seasons" id="tpSeason">' + seasons.map(function (n) { return '<option value="' + n + '"' + (n == curSeason ? ' selected' : '') + '>' + esc(seasonName(t, n)) + '</option>'; }).join('') + '</select>';
    h += t.eps.filter(function (x) { return seasons.length < 2 || x.s == curSeason; }).map(function (x) {
      var p = pr(x), fx = frac(x);
      return '<div class="ep' + (p.done ? ' done' : '') + '" data-play="' + esc(x.key) + '"><div class="th" style="background-image:url(&quot;' + esc(x.thumb) + '&quot;)">' + (fx > 0.01 ? '<div class="pb"><i style="width:' + fx * 100 + '%"></i></div>' : '') + '</div>' +
        '<div class="m"><div class="t">' + x.n + '. ' + esc(x.title) + '</div><div class="s">' + runtime(x.dur) + (p.done ? ' · ✓ Watched' : started(x) ? ' · ' + fmt((p.d || x.dur / 1000) - p.t) + ' left' : '') + '</div>' + (x.desc ? '<div class="d">' + esc(x.desc) + '</div>' : '') + '</div><button class="more" data-epm="' + esc(x.key) + '">⋮</button></div>';
    }).join('');
  }
  var same = T.filter(function (x) { return x !== t && (x.kind === t.kind || (t.genre && x.genre && x.genre.split(',')[0] === t.genre.split(',')[0])); }).slice(0, 10);
  if (same.length) h += '<div class="sec" style="padding-left:0">More like this</div><div class="row" style="padding:0">' + same.map(function (x) { return card(x); }).join('') + '</div>';
  h += '</div>';
  var tp = $('tp'); var y = keep ? tp.scrollTop : 0; tp.innerHTML = h; tp.scrollTop = y;
  if (!tp.classList.contains('open')) { tp.classList.add('open'); push('tp'); }
  $('tpX').onclick = back;
  $('tpList').onclick = function () { toggleList(t.id); openTitle(t.id, 1); };
  $('tpUp').onclick = function () { db.rate[t.id] = db.rate[t.id] > 0 ? 0 : 1; save(); openTitle(t.id, 1); };
  $('tpDown').onclick = function () { db.rate[t.id] = db.rate[t.id] < 0 ? 0 : -1; save(); openTitle(t.id, 1); };
  $('tpShare').onclick = function () { A.shareText && A.shareText(t.title, t.title + (t.year ? ' (' + t.year + ')' : '') + (t.desc ? '\n\n' + t.desc : '')); };
  $('tpMore').onclick = function () { titleMenu(t); };
  var sel = $('tpSeason'); if (sel) sel.onchange = function () { curSeason = +sel.value; openTitle(t.id, 1); };
  var tr = $('tpTrl'); if (tr) tr.onclick = function () { play({ key: t.id + '#trailer', file: t.dir + t.trailer, title: t.title + ' · Trailer', dur: 0, t: t, s: 0, n: 0, trailer: true }); };
  tp.onclick = function (ev) { var m = ev.target.closest('[data-epm]'); if (m) { ev.stopPropagation(); epMenu(findEp(m.getAttribute('data-epm'))); return; }
    var p = ev.target.closest('[data-play]'); if (p) { ev.stopPropagation(); var x = findEp(p.getAttribute('data-play')); if (x) play(x); return; }
    var o = ev.target.closest('[data-open]'); if (o) { ev.stopPropagation(); openTitle(o.getAttribute('data-open')); } };
}
function epMenu(e) {
  var p = pr(e);
  sheet('<h3>' + esc(epLabel(e) + ' ' + e.title) + '</h3>' +
    '<button class="it" data-a="watched"><span>' + (p.done ? '○' : '✓') + '</span>' + (p.done ? 'Mark as not watched' : 'Mark as watched') + '</button>' +
    '<button class="it" data-a="start"><span>⏮</span>Play from the beginning</button>' +
    '<button class="it" data-a="rename"><span>✎</span>Rename / description</button>' +
    '<button class="it" data-a="before"><span>✓</span>Mark this and earlier as watched</button>' +
    '<button class="it" data-a="rmep" style="color:#ff7a70"><span>🗑</span>Remove this episode from the phone</button>');
  $('sheet').onclick = function (ev) { var b = ev.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
    if (a === 'rmep') { if (!b._sure) { b._sure = 1; b.lastChild.textContent = 'Tap again to remove "' + e.title + '"'; return; } back(); removeEp(e); return; }
    back();
    if (a === 'watched') { if (p.done) delete db.prog[e.key]; else db.prog[e.key] = { t: 0, d: e.dur / 1000, done: 1, at: Date.now() }; save(); refresh(); }
    if (a === 'start') { delete db.prog[e.key]; save(); play(e); }
    if (a === 'before') { var i = e.t.eps.indexOf(e); e.t.eps.slice(0, i + 1).forEach(function (x) { db.prog[x.key] = { t: 0, d: x.dur / 1000, done: 1, at: Date.now() - (i - e.t.eps.indexOf(x)) }; }); save(); refresh(); }
    if (a === 'rename') setTimeout(function () { editEp(e); }, 50);
  };
}
// 🗑 Remove one episode (Dec 25 2026, owner: no delete on an episode's ⋮): drops it from title.json and deletes its files; the last episode removes the whole title
function removeEp(e) {
  var t = e.t; delete db.prog[e.key]; save();
  if (t.eps.length <= 1) { A.deleteTitle(t.id); delete db.list[t.id]; reload(); back(); toast('Removed ' + t.title); return; }
  var L = e.season && e.season.episodes; if (L) { var i = L.indexOf(e.raw); if (i >= 0) L.splice(i, 1); }
  if (t.seasons) t.seasons = t.seasons.filter(function (x) { return !x.episodes || x.episodes.length; });
  saveTitle(t);
  var gone = [e.raw.file, e.raw.thumb, e.raw.subs].filter(Boolean);
  if (A.deleteFiles) A.deleteFiles(t.id, JSON.stringify(gone));
  toast('Removed ' + e.title);
}
function editEp(e) {
  sheet('<h3>Episode</h3><div class="pad"><label class="l">Title</label><input class="field" id="eeT" value="' + esc(e.title) + '"><label class="l">Description</label><textarea class="field" id="eeD">' + esc(e.desc) + '</textarea><div class="btns"><button class="btn" data-b="x">Cancel</button><button class="btn acc" data-b="ok">Save</button></div></div>');
  $('sheet').onclick = function (ev) { var b = ev.target.closest('[data-b]'); if (!b) return; if (b.getAttribute('data-b') === 'ok' && e.raw) { e.raw.title = $('eeT').value.trim() || e.raw.title; e.raw.desc = $('eeD').value; saveTitle(e.t); } back(); };
}
function titleMenu(t) {
  sheet('<h3>' + esc(t.title) + '</h3><button class="it" data-a="edit"><span>✎</span>Edit details</button>' +
    '<button class="it" data-a="poster"><span>🖼</span>Change poster (tall picture)</button><button class="it" data-a="bd"><span>🌄</span>Change banner picture (wide)</button>' +
    '<button class="it" data-a="reset"><span>↺</span>Clear watch progress</button>' +
    '<button class="it" data-a="del" style="color:#ff7a70"><span>🗑</span>Remove from this phone</button>');
  $('sheet').onclick = function (ev) { var b = ev.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
    if (a === 'edit') { back(); setTimeout(function () { editTitle(t); }, 50); }
    if (a === 'poster' || a === 'bd') { back(); pickImage(t, a === 'poster' ? 'poster.jpg' : 'backdrop.jpg', a === 'poster' ? 2 / 3 : 16 / 9); }
    if (a === 'reset') { back(); t.eps.forEach(function (e) { delete db.prog[e.key]; }); save(); refresh(); toast('Progress cleared'); }
    if (a === 'del') { if (b._sure) { back(); A.deleteTitle(t.id); delete db.list[t.id]; save(); reload(); back(); toast('Removed ' + t.title); } else { b._sure = 1; b.lastChild.textContent = 'Tap again to remove "' + t.title + '"'; } }
  };
}
function editTitle(t) {
  sheet('<h3>Details</h3><div class="pad"><label class="l">Title</label><input class="field" id="etT" value="' + esc(t.title) + '">' +
    '<label class="l">Kind</label><select class="field" id="etK"><option value="movie"' + (t.kind === 'movie' ? ' selected' : '') + ' ' + (t.kind !== 'movie' ? 'disabled' : '') + '>Movie</option><option value="series"' + (t.kind === 'series' ? ' selected' : '') + ' ' + (t.kind === 'movie' ? 'disabled' : '') + '>Series</option><option value="podcast"' + (t.kind === 'podcast' ? ' selected' : '') + ' ' + (t.kind === 'movie' ? 'disabled' : '') + '>Video podcast</option></select>' +
    '<label class="l">Year</label><input class="field" id="etY" value="' + esc(t.year || '') + '"><label class="l">Genre (comma-separated)</label><input class="field" id="etG" value="' + esc(t.genre || '') + '">' +
    '<label class="l">Rating</label><input class="field" id="etR" value="' + esc(t.rating || '') + '" placeholder="PG, PG-13…"><label class="l">Starring</label><input class="field" id="etC" value="' + esc(t.cast || '') + '">' +
    '<label class="l">Description</label><textarea class="field" id="etD">' + esc(t.desc || '') + '</textarea><div class="btns"><button class="btn" data-b="x">Cancel</button><button class="btn acc" data-b="ok">Save</button></div></div>');
  $('sheet').onclick = function (ev) { var b = ev.target.closest('[data-b]'); if (!b) return; if (b.getAttribute('data-b') === 'ok') {
    t.title = $('etT').value.trim() || t.title; t.kind = $('etK').value; t.year = $('etY').value.trim(); t.genre = $('etG').value.trim(); t.rating = $('etR').value.trim(); t.cast = $('etC').value.trim(); t.desc = $('etD').value; saveTitle(t); } back(); };
}
function saveTitle(t) {
  var o = {}; for (var k in t) if (['eps', 'bd', 'po', 'dir', 'v'].indexOf(k) < 0) o[k] = t[k];
  A.saveTitle(t.id, JSON.stringify(o)); reload();
}
function pickImage(t, name, ratio) {
  var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = function () { var f = i.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { var im = new Image(); im.onload = function () {
    var w = im.width, h = im.height, cw = w, ch = Math.round(w / ratio); if (ch > h) { ch = h; cw = Math.round(h * ratio); }
    var c = document.createElement('canvas'), sc = Math.min(1, 1400 / cw); c.width = Math.round(cw * sc); c.height = Math.round(ch * sc);
    c.getContext('2d').drawImage(im, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, c.width, c.height);
    A.setImage(t.id, name, c.toDataURL('image/jpeg', .88).split(',')[1]); reload(); toast('Picture changed'); }; im.src = r.result; }; r.readAsDataURL(f); };
  i.click();
}

// ---------- player ----------
var V = $('vid'), cur = null, hideT = 0, nextTimer = 0, lastSave = 0;
function play(e) {
  cur = e; var pl = $('pl'); pl.classList.add('open'); push('pl');
  A.fullscreen(true); A.setPip(true);
  $('pT').textContent = e.t.kind === 'movie' || e.trailer ? e.title : e.t.title; $('pS').textContent = e.t.kind === 'movie' || e.trailer ? '' : epLabel(e) + ' · ' + e.title;
  $('pEps').style.display = e.t.kind !== 'movie' && !e.trailer ? '' : 'none';
  $('pNextB').style.display = nextEp(e) ? '' : 'none';
  $('nextEp').style.display = 'none'; $('skipIntro').style.display = 'none'; clearInterval(nextTimer);
  [].slice.call(V.querySelectorAll('track')).forEach(function (x) { x.remove(); });
  if (e.sub) { var tr = document.createElement('track'); tr.kind = 'subtitles'; tr.src = e.sub; tr.srclang = 'en'; tr.label = 'English'; tr.default = !!db.set.subs; V.appendChild(tr); $('pSub').style.display = ''; } else $('pSub').style.display = 'none';
  V.src = e.file; V.playbackRate = 1; $('pSpeed').textContent = '⏱ 1×';
  var p = pr(e); var start = !e.trailer && started(e) ? Math.max(0, p.t - 4) : 0;
  V.onloadedmetadata = function () { if (start) V.currentTime = start; V.play().catch(function () { }); };
  showCtl();
  if (!e.trailer) { db.prog[e.key] = Object.assign(p, { at: Date.now() }); save(); }
}
function nextEp(e) { if (!e || e.t.kind === 'movie' || e.trailer) return null; var i = e.t.eps.indexOf(e); return e.t.eps[i + 1] || null; }
function closePlayer() {
  saveProg(true); V.pause(); V.removeAttribute('src'); V.load(); clearInterval(nextTimer);
  $('pl').classList.remove('open', 'locked', 'fill'); A.fullscreen(false); A.setPip(false); A.setBrightness(-1);
  cur = null; refresh();
}
function saveProg(force) {
  if (!cur || cur.trailer || !V.duration || isNaN(V.duration)) return;
  if (!force && Date.now() - lastSave < 4000) return; lastSave = Date.now();
  var d = V.duration, t = V.currentTime, done = t > d - Math.min(90, d * 0.05) || (cur.t.credits && t > cur.t.credits);
  db.prog[cur.key] = { t: done ? 0 : t, d: d, done: done ? 1 : 0, at: Date.now() }; save();
}
V.addEventListener('timeupdate', function () { saveProg(false); drawProg(); introCheck(); nearEnd(); });
V.addEventListener('progress', drawProg);
V.addEventListener('play', function () { $('pPP').textContent = '❚❚'; schedHide(); });
V.addEventListener('pause', function () { $('pPP').textContent = '▶'; showCtl(true); saveProg(true); });
V.addEventListener('ended', function () { saveProg(true); var n = nextEp(cur); if (n && db.set.autoplay !== false) play(n); else if (!n) { showCtl(true); msg(cur.trailer ? '' : '🎬 The end'); } });
V.addEventListener('error', function () { if (cur) msg('This video can\'t be played on this phone.'); });
V.addEventListener('waiting', function () { msg('…', 1); }); V.addEventListener('playing', function () { $('plMsg').style.display = 'none'; });
function msg(t, quick) { var m = $('plMsg'); if (!t) { m.style.display = 'none'; return; } m.textContent = t; m.style.display = 'block'; clearTimeout(msg.t); if (!quick) msg.t = setTimeout(function () { m.style.display = 'none'; }, 2500); }
function drawProg() {
  var d = V.duration || 0, t = seekAt != null ? seekAt : V.currentTime, f = d ? t / d : 0;
  $('pFi').style.width = f * 100 + '%'; $('pKn').style.left = f * 100 + '%';
  try { if (V.buffered.length) $('pBf').style.width = (V.buffered.end(V.buffered.length - 1) / d * 100) + '%'; } catch (e) { }
  $('pTm').textContent = fmt(t) + ' / ' + fmt(d) + (d ? '  ·  ' + fmt(d - t) + ' left' : '');
}
function introCheck() { var i = cur && cur.intro; $('skipIntro').style.display = i && V.currentTime >= i[0] && V.currentTime < i[1] - 1 ? 'block' : 'none'; }
function nearEnd() {
  var n = nextEp(cur), d = V.duration || 0; if (!n || !d) return;
  var from = cur.t.credits || (d - Math.min(20, d * 0.08));
  var show = V.currentTime >= from && !V.paused; var b = $('nextEp');
  if (show && b.style.display !== 'flex') { b.style.display = 'flex'; b.querySelector('.lbl').textContent = '▶ Next: ' + epLabel(n); var t0 = Date.now(); clearInterval(nextTimer);
    nextTimer = setInterval(function () { var k = (Date.now() - t0) / 10000; $('nextCd').style.width = Math.min(100, k * 100) + '%'; if (k >= 1 && db.set.autoplay !== false) { clearInterval(nextTimer); saveProg(true); db.prog[cur.key] = { t: 0, d: d, done: 1, at: Date.now() }; save(); play(n); } }, 200); }
  if (!show && V.currentTime < from && b.style.display === 'flex') { b.style.display = 'none'; clearInterval(nextTimer); }
}
$('nextEp').onclick = function (e) { e.stopPropagation(); var n = nextEp(cur); if (n) { db.prog[cur.key] = { t: 0, d: V.duration, done: 1, at: Date.now() }; save(); play(n); } };
$('pNextB').onclick = function (e) { e.stopPropagation(); var n = nextEp(cur); if (n) play(n); };
$('skipIntro').onclick = function (e) { e.stopPropagation(); V.currentTime = cur.intro[1]; };
$('pPP').onclick = function (e) { e.stopPropagation(); if (V.paused) V.play(); else V.pause(); };
$('pRw').onclick = function (e) { e.stopPropagation(); jump(-10); };
$('pFw').onclick = function (e) { e.stopPropagation(); jump(10); };
$('pBack').onclick = function (e) { e.stopPropagation(); back(); };
$('pFit').onclick = function (e) { e.stopPropagation(); $('pl').classList.toggle('fill'); };
$('pLock').onclick = function (e) { e.stopPropagation(); $('pl').classList.add('locked'); };
$('lockBar').onclick = function (e) { e.stopPropagation(); $('pl').classList.remove('locked'); showCtl(); };
$('pSpeed').onclick = function (e) { e.stopPropagation(); var s = [0.75, 1, 1.25, 1.5, 2], i = (s.indexOf(V.playbackRate) + 1) % s.length; V.playbackRate = s[i]; this.textContent = '⏱ ' + s[i] + '×'; showCtl(); };
$('pSub').onclick = function (e) { e.stopPropagation(); var tr = V.textTracks[0]; if (!tr) return; var on = tr.mode !== 'showing'; tr.mode = on ? 'showing' : 'hidden'; db.set.subs = on; save(); toast(on ? 'Subtitles on' : 'Subtitles off'); };
$('pEps').onclick = function (e) { e.stopPropagation(); V.pause(); var t = cur.t;
  sheet('<h3>' + esc(t.title) + '</h3>' + t.eps.map(function (x) { return '<button class="it" data-k="' + esc(x.key) + '"><span>' + (x === cur ? '▶' : pr(x).done ? '✓' : '') + '</span>' + esc(epLabel(x) + ' ' + x.title) + '</button>'; }).join(''));
  $('sheet').onclick = function (ev) { var b = ev.target.closest('[data-k]'); if (!b) return; back(); var x = findEp(b.getAttribute('data-k')); if (x) play(x); }; };
function jump(d) { V.currentTime = Math.max(0, Math.min((V.duration || 0) - 0.5, V.currentTime + d)); var el = $(d < 0 ? 'tapL' : 'tapR'); el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('on'); }, 500); showCtl(); }
function showCtl(stay) { $('pl').classList.remove('hide'); clearTimeout(hideT); if (!stay) schedHide(); }
function schedHide() { clearTimeout(hideT); hideT = setTimeout(function () { if (!V.paused && seekAt == null) $('pl').classList.add('hide'); }, 3200); }
// taps: one tap shows/hides the controls; a double tap on the left/right side jumps 10 s; drag up/down on the left = brightness
(function () {
  var lastTap = 0, lastX = 0, single = 0, bStart = null, br = db.set.br || 0.6;
  $('pc').addEventListener('click', function (e) { if (e.target.closest('button') || e.target.closest('.sk')) return; tap(e); });
  $('pl').addEventListener('click', function (e) { if (e.target === V || e.target.id === 'tapL' || e.target.id === 'tapR') tap(e); });
  function tap(e) {
    if ($('pl').classList.contains('locked')) return;
    var now = Date.now(), w = window.innerWidth, x = e.clientX;
    if (now - lastTap < 300 && Math.abs(x - lastX) < 80 && (x < w * 0.38 || x > w * 0.62)) { clearTimeout(single); jump(x < w / 2 ? -10 : 10); lastTap = 0; return; }
    lastTap = now; lastX = x; clearTimeout(single);
    single = setTimeout(function () { if ($('pl').classList.contains('hide')) showCtl(); else if (!V.paused) $('pl').classList.add('hide'); }, 280);
  }
  $('pl').addEventListener('touchstart', function (e) { var t = e.touches[0]; if (t.clientX < window.innerWidth * 0.25 && !e.target.closest('button') && !e.target.closest('.sk')) bStart = { y: t.clientY, b: br }; }, { passive: true });
  $('pl').addEventListener('touchmove', function (e) { if (!bStart) return; var dy = bStart.y - e.touches[0].clientY; if (Math.abs(dy) < 12) return;
    br = Math.max(0.02, Math.min(1, bStart.b + dy / 260)); A.setBrightness(br); var b = $('bright'); b.style.display = 'block'; b.firstChild.style.height = br * 100 + '%'; clearTimeout(b._t); b._t = setTimeout(function () { b.style.display = 'none'; }, 900); }, { passive: true });
  $('pl').addEventListener('touchend', function () { if (bStart) { db.set.br = br; save(); } bStart = null; }, { passive: true });
})();
var seekAt = null;
(function () {
  var el = $('pSk');
  function at(e) { var r = el.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (V.duration || 0); }
  el.addEventListener('pointerdown', function (e) { el.setPointerCapture(e.pointerId); seekAt = at(e); tip(); drawProg(); showCtl(true); });
  el.addEventListener('pointermove', function (e) { if (seekAt != null) { seekAt = at(e); tip(); drawProg(); } });
  el.addEventListener('pointerup', function () { if (seekAt == null) return; V.currentTime = seekAt; seekAt = null; $('pTip').style.display = 'none'; schedHide(); });
  function tip() { var t = $('pTip'); t.style.display = 'block'; t.textContent = fmt(seekAt); t.style.left = (seekAt / (V.duration || 1) * 100) + '%'; }
})();

// ---------- search & my list ----------
function renderSearch() {
  var v = $('vSearch');
  v.innerHTML = '<header><h1>Search</h1></header><div class="searchbox"><span>⌕</span><input id="q" placeholder="Movies, series, episodes, genres" autocomplete="off"></div><div id="sres"></div>';
  $('q').oninput = function () { doSearch(this.value); }; doSearch('');
}
function doSearch(q) {
  q = q.trim().toLowerCase(); var box = $('sres');
  if (!q) { box.innerHTML = T.length ? '<div class="sec">Everything</div><div class="grid">' + T.map(function (t) { return card(t); }).join('') + '</div>' : '<div class="empty">Nothing added yet.</div>'; return; }
  function has(s) { return String(s || '').toLowerCase().indexOf(q) >= 0; }
  var ts = T.filter(function (t) { return has(t.title) || has(t.genre) || has(t.desc) || has(t.cast) || has(t.year); });
  var es = []; T.forEach(function (t) { if (t.kind === 'movie') return; t.eps.forEach(function (e) { if (has(e.title) || has(e.desc)) es.push(e); }); });
  var h = ts.length ? '<div class="sec">Titles</div><div class="grid">' + ts.map(function (t) { return card(t); }).join('') + '</div>' : '';
  h += es.length ? '<div class="sec">Episodes</div><div class="grid">' + es.map(function (e) { return card(e.t, { e: e }); }).join('') + '</div>' : '';
  box.innerHTML = h || '<div class="empty">Nothing found for "' + esc(q) + '"</div>';
}
function renderList() {
  var v = $('vList'), mine = T.filter(function (t) { return db.list[t.id]; }).sort(function (a, b) { return db.list[b.id] - db.list[a.id]; });
  var watched = T.filter(function (t) { return t.eps.length && t.eps.every(function (e) { return pr(e).done; }); });
  v.innerHTML = '<header><h1>My List</h1><button class="ib" id="lSet" title="Settings">⚙</button></header>' +
    (mine.length ? '<div class="grid">' + mine.map(function (t) { return card(t); }).join('') + '</div>' : '<div class="empty"><b>✓</b>Tap ＋ My List on anything you want to watch later.</div>') +
    (watched.length ? '<div class="sec">Watched</div><div class="grid">' + watched.map(function (t) { return card(t); }).join('') + '</div>' : '') + '<div style="height:20px"></div>';
  $('lSet').onclick = settings;
}
function settings() {
  sheet('<h3>Playback</h3><button class="it" data-s="autoplay"><span>' + (db.set.autoplay !== false ? '✓' : '○') + '</span>Play the next episode automatically</button>' +
    '<button class="it" data-s="subs"><span>' + (db.set.subs ? '✓' : '○') + '</span>Subtitles on by default (when a video has them)</button>' +
    '<div class="pad" style="color:var(--mut);font-size:13px;line-height:1.5">While a video plays: double-tap the left or right side to jump 10 seconds, drag up or down on the left edge for brightness, 🔒 locks the screen against stray taps, and leaving the app keeps the video in a small window.</div>');
  $('sheet').onclick = function (e) { var b = e.target.closest('[data-s]'); if (!b) return; var k = b.getAttribute('data-s'); if (k === 'autoplay') db.set.autoplay = db.set.autoplay === false; else db.set.subs = !db.set.subs; save(); back(); setTimeout(settings, 50); };
}

// ---------- navigation ----------
var stack = [], curView = 'vHome';
function push(x) { stack.push(x); }
function sheet(html) { $('sheet').innerHTML = '<div class="grab"></div>' + html; $('sheetW').classList.add('open'); push('sheet'); }
$('sheetW').addEventListener('click', function (e) { if (e.target === $('sheetW')) back(); });
function back() {
  var t = stack.pop();
  if (!t) { if (curView !== 'vHome') { tab('vHome'); return true; } return false; }
  if (t === 'sheet') $('sheetW').classList.remove('open');
  else if (t === 'pl') closePlayer();
  else if (t === 'tp') { $('tp').classList.remove('open'); curTitle = null; }
  return true;
}
window.handleAndroidBack = function () { return back(); };
function tab(v) { curView = v; [].forEach.call(document.querySelectorAll('.view'), function (e) { e.classList.toggle('hidden', e.id !== v); }); [].forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === v); }); render(v); }
[].forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.onclick = function () { tab(b.getAttribute('data-tab')); }; });
function render(v) { if (v === 'vHome') renderHome(); if (v === 'vSearch') renderSearch(); if (v === 'vList') renderList(); }
function refresh() { var y = $(curView).scrollTop; render(curView); $(curView).scrollTop = y; if (curTitle && $('tp').classList.contains('open')) openTitle(curTitle.id, 1); }
function reload() { load(); if (curTitle) curTitle = byId[curTitle.id] || null; refresh(); }
window.PR = {
  importing: function () { }, imported: function (r) { if (r && r.ok) reload(); },
  resume: function () { refresh(); },
  pip: function (on) { $('pl').classList.toggle('pip', !!on); if (on) $('pl').classList.add('hide'); }
};
document.addEventListener('visibilitychange', function () { if (document.hidden) saveProg(true); });
load(); tab('vHome');
})();

/* Dec 25 2026 (owner's screenshot: the PREMIERE title sat on top of the rows): once a page is scrolled its header turns solid. */
document.addEventListener('scroll', function (ev) { var v = ev.target; if (!v.classList || !v.classList.contains('view')) return;
  var hd = v.querySelector('header'); if (hd) hd.classList.toggle('solid', v.scrollTop > 8); }, true);
