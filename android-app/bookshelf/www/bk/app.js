/* 📚 Bookshelf — library + reader + listen-along (Dec 15 2026).
   Native side (AndroidApp): books(), bookJson(id), bookDir(id), importBook(), deleteBook(id),
   audioPlay(json), audioCmd(a), audioState(); events come back to BKA.on(state) and BK.imported(result).
   Book format (book.json inside a .book zip): {id,title,author,series,subtitle,cover,narrator,
   front:[{kind:'cast',title,photos:[[img,caption]],rows:[[name,role]]}],
   chapters:[{label,title,blocks:[{t:'p',h:html}|{t:'break'}],audio:'audio/01.mp3',sync:[[ 'h' | paragraphIndex, ms ],...]}],
   back:[{kind:'text',label,title,blocks}]}
   Positions are {s: section, w: word index in the section}; highlights are word ranges, so they survive font changes. */
(function () {
'use strict';
var A = window.AndroidApp;
var KEY = 'bookshelf_v1';
var db = load();
function load() { try { var d = JSON.parse(localStorage.getItem(KEY) || '{}'); d.books = d.books || {}; d.set = Object.assign({ size: 20, font: 'serif', lh: 1.6, mar: 22, theme: 'sepia', justify: true, follow: true, words: true, voice: 'rec', rate: 1, wpm: 230, bot: 'chap', two: true, vol: false, bright: -1, warm: 0, autoNight: false, keepOn: '10', bold: false, sort: 'recent' }, d.set || {}); return d; } catch (e) { return { books: {}, set: {} }; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { } }
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function plain(h) { var d = document.createElement('div'); d.innerHTML = h; return d.textContent; }
function toast(t, ms) { var e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(function () { e.style.display = 'none'; }, ms || 2600); }
function bk(id) { return db.books[id] || (db.books[id] = { pos: { s: 0, w: 0 }, hl: [], bm: [] }); }

// ================= Library =================
var list = [];
function books() { try { return JSON.parse(A ? A.books() : '[]'); } catch (e) { return []; } }
function pct(id) { var b = db.books[id]; return b && b.pct ? b.pct : 0; }
function shelfOf(b) { var o = (db.books[b.id] || {}).shelf || b.shelf; return o === 'complete' || o === 'short' ? o : (b.nch >= 13 ? 'complete' : 'short'); }
// 🏷 Book categories: your choice (db.books[id].cat), else book.json "category"/"genre", else worked out from the series/title.
var CAT_FIRST = ['Murder Mystery', 'Christmas'];
function catOf(b) {
  var o = (db.books[b.id] || {}).cat || b.category; if (o) return o;
  var t = [b.series, b.subtitle, b.title].join(' ').toLowerCase();
  if (/christmas|holiday|advent/.test(t)) return 'Christmas';
  if (/myster|murder|detective|crime/.test(t)) return 'Murder Mystery';
  return 'Other books';
}
function catIcon(c) { return c === 'Murder Mystery' ? '🔎' : c === 'Christmas' ? '🎄' : c === 'Other books' ? '📘' : '🏷'; }
function catOrder(ks) { return ks.sort(function (a, b) { var ia = CAT_FIRST.indexOf(a), ib = CAT_FIRST.indexOf(b); if (a === 'Other books') return 1; if (b === 'Other books') return -1; return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b); }); }
function allCats() { var o = {}; CAT_FIRST.forEach(function (c) { o[c] = 1; }); (list || []).forEach(function (b) { o[catOf(b)] = 1; }); o['Other books'] = 1; return catOrder(Object.keys(o)); }
function snumSheet(b) {
  var now = seriesInfo(b).idx, n = [];
  for (var i = 1; i <= 12; i++) n.push('<button class="chip' + (i === now ? ' on' : '') + '" data-a="n:' + i + '">Book ' + i + '</button>');
  sheet('<h2>🔢 Number in the series<button class="x">×</button></h2><div class="m" style="color:#9aa6bf;margin-bottom:8px">' + esc(b.title) + ' · ' + esc(seriesInfo(b).name) + '</div><div class="row">' + n.join('') +
    '<button class="chip" data-a="n:0">No number</button></div>', function (a) {
      if (a.indexOf('n:') !== 0) return;
      bk(b.id).sidx = +a.slice(2); save(); closeSheet(); renderLib(); toast(b.title + (+a.slice(2) ? ' → Book ' + a.slice(2) : ' → no number'));
    });
}
function catSheet(b) {
  var now = catOf(b);
  sheet('<h2>🏷 Category<button class="x">×</button></h2><div class="m" style="color:#9aa6bf;margin-bottom:8px">' + esc(b.title) + '</div><div class="row">' +
    allCats().map(function (c) { return '<button class="chip' + (c === now ? ' on' : '') + '" data-a="c:' + esc(c) + '">' + catIcon(c) + ' ' + esc(c) + '</button>'; }).join('') + '</div>' +
    '<h3>New category</h3><div class="row"><input id="catNew" placeholder="e.g. Romance, Bible, Kids" style="flex:1;min-width:0;background:#0f1729;border:1px solid #2a3550;color:#eef1f7;border-radius:10px;padding:9px 11px;font:inherit"><button class="pill" data-a="new">Add</button></div>', function (a) {
      var c = a.indexOf('c:') === 0 ? a.slice(2) : a === 'new' ? ($('catNew').value || '').trim().replace(/\s+/g, ' ') : '';
      if (!c) return;
      bk(b.id).cat = c; save(); closeSheet(); renderLib(); toast(b.title + ' → ' + c);
    });
}
function renderLib() {
  list = sortBooks(books());
  var q = (($('libQ') || {}).value || '').trim().toLowerCase();
  $('libTools').classList.toggle('hide', !list.length);
  $('libSort').textContent = '↕ ' + SORTS[db.set.sort || 'recent'];
  var g = $('grid'), h = '';
  // 📚 Two shelves (Dec 23 2026, owner): Complete books (the whole collection in one, e.g. Nothing Covered) and Short books (one book of stories).
  // book.json "shelf": "complete"|"short" wins; otherwise 13+ chapters = complete; long-press → Move to the other shelf (db.books[id].shelf).
  var groups = { complete: [], short: [] };
  list.forEach(function (b) { groups[shelfOf(b)].push(b); });
  // Tabs side by side (Dec 23 2026, owner): only the chosen shelf's books show; the choice is kept in db.set.shelf.
  var cur = db.set.shelf === 'short' || db.set.shelf === 'complete' ? db.set.shelf : 'short';
  if (!groups[cur].length && groups[cur === 'complete' ? 'short' : 'complete'].length) cur = cur === 'complete' ? 'short' : 'complete';
  if (list.length) h += '<div class="shelfTabs">' + [['short', '📖 Short books'], ['complete', '📚 Complete books']].map(function (gr) {
    return '<button class="stab' + (gr[0] === cur ? ' on' : '') + '" data-shelf="' + gr[0] + '">' + gr[1] + ' <span>' + groups[gr[0]].length + '</span></button>';
  }).join('') + '</div>';
  if (q) {
    var hits = list.filter(function (b) { return [b.title, b.author, b.series, b.subtitle].join(' ').toLowerCase().indexOf(q) >= 0; });
    h += '<div class="libnote">' + (hits.length ? hits.length + ' of your books match “' + esc(q) + '”' : 'No books match “' + esc(q) + '”.') + '</div>';
    hits.forEach(card);
  } else {
    // 🏷 Categories inside each tab (Dec 23 2026, owner: "a murder mystery section and a Christmas section")
    var cats = {}; groups[cur].forEach(function (b) { var c = catOf(b); (cats[c] = cats[c] || []).push(b); });
    catOrder(Object.keys(cats)).forEach(function (c) { h += '<div class="libnote ser">' + esc(catIcon(c) + ' ' + c) + ' <span>' + cats[c].length + '</span></div>'; cats[c].forEach(card); });
  }
  function card(b) {
    var p = Math.round(pct(b.id) * 100), done = (db.books[b.id] || {}).done && p >= 90;
    h += '<div class="bk" data-id="' + esc(b.id) + '"><div class="cv">' + (b.cover ? '<img src="' + esc(vu(b.cover, b.added)) + '" alt="">' : '<div class="ph">' + esc(b.title) + '</div>') +
      (b.audio ? '<span class="badge">🎧</span>' : '') + '</div><div class="bar"><i style="width:' + p + '%"></i></div>' +
      '<div class="t">' + esc(b.title) + '</div><div class="a">' + (db.set.sort === 'series' && seriesInfo(b).idx ? 'Book ' + seriesInfo(b).idx + ' · ' : '') + esc(b.author || (b.kind === 'pdf' ? 'PDF' : '')) + (b.pending ? ' · Preparing…' : done ? ' · ✓ Finished' : p ? ' · ' + p + '%' : ' · New') + '</div>' +
      (b.trailer ? '<button class="trl" data-trailer="' + esc(b.id) + '">▶ Trailer</button>' : '') + '</div>';
  }
  h += '<div class="bk add" id="addCard"><div class="cv"><b>＋</b>Add a book</div></div>';
  g.innerHTML = h;
  $('empty').classList.toggle('hide', list.length > 0);
  var last = list.filter(function (b) { return db.books[b.id] && db.books[b.id].at; }).sort(function (a, b) { return db.books[b.id].at - db.books[a.id].at; })[0];
  var c = $('cont');
  if (last) {
    var st = db.books[last.id], sec = st.secLabel || '';
    c.innerHTML = (last.cover ? '<img src="' + esc(vu(last.cover, last.added)) + '" alt="">' : '') + '<div style="flex:1;min-width:0"><div class="k">Continue</div><div class="t">' + esc(last.title) + '</div>' +
      '<div class="s">' + esc(sec) + ' · ' + Math.round(pct(last.id) * 100) + '%</div><div class="bar"><i style="width:' + Math.round(pct(last.id) * 100) + '%"></i></div>' +
      '<div id="contBtns"><button class="pill" data-go="read">Read</button>' + (last.audio ? '<button class="pill ghost" data-go="listen">🎧 Listen</button>' : '') + (last.trailer ? '<button class="pill ghost" data-go="trailer">▶ Trailer</button>' : '') + '</div></div>';
    c.dataset.id = last.id; c.classList.remove('hide');
  } else c.classList.add('hide');
}
$('grid').addEventListener('click', function (e) {
  var sh = e.target.closest('[data-shelf]'); if (sh) { db.set.shelf = sh.dataset.shelf; save(); renderLib(); return; }
  var tr = e.target.closest('[data-trailer]'); if (tr) { e.stopPropagation(); playTrailer(tr.dataset.trailer); return; }
  var el = e.target.closest('.bk'); if (!el) return;
  if (el.id === 'addCard') { addBook(); return; }
  openBook(el.dataset.id);
});
$('grid').addEventListener('contextmenu', function (e) { var el = e.target.closest('.bk[data-id]'); if (!el) return; e.preventDefault(); bookMenu(el.dataset.id); });
var lp; $('grid').addEventListener('touchstart', function (e) { var el = e.target.closest('.bk[data-id]'); if (!el) return; lp = setTimeout(function () { lp = 0; bookMenu(el.dataset.id); }, 650); }, { passive: true });
$('grid').addEventListener('touchend', function () { if (lp) clearTimeout(lp); });
$('grid').addEventListener('touchmove', function () { if (lp) clearTimeout(lp); }, { passive: true });
$('cont').addEventListener('click', function (e) { var go = e.target.dataset && e.target.dataset.go; if (go === 'trailer') { playTrailer($('cont').dataset.id); return; } openBook($('cont').dataset.id, go === 'listen'); });
$('libAdd').addEventListener('click', addBook);

// ================= 💡 Ideas for upcoming books (Dec 21 2026, owner: "a spot for me to add ideas for upcoming books") =================
// db.ideas = [{id, t title, kind, book (which book it's for), st status, n notes, pin, c created, at updated}], kept in
// bookshelf_v1 like everything else, so it's in the all-apps backup. Never leaves the phone except through 📤 Share.
var KINDS = ['Book', 'Story', 'Character', 'Setting', 'Plot twist', 'Title', 'Scene', 'Note'];
var STS = [['idea', '💭 Idea'], ['plan', '📝 Planning'], ['write', '✍️ Writing'], ['used', '✅ Used']];
var idFilter = 'all';
function ideas() { return db.ideas || (db.ideas = []); }
function stName(k) { var x = STS.filter(function (s) { return s[0] === k; })[0]; return x ? x[1] : STS[0][1]; }
function fmtD(t) { var d = new Date(t); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); }
function showIdeas(on) { $('ideas').classList.toggle('hide', !on); if (on) renderIdeas(); }
function renderIdeas() {
  var f = '<button class="chip' + (idFilter === 'all' ? ' on' : '') + '" data-f="all">All</button>';
  STS.forEach(function (s) { f += '<button class="chip' + (idFilter === s[0] ? ' on' : '') + '" data-f="' + s[0] + '">' + s[1] + '</button>'; });
  $('idFil').innerHTML = f;
  var q = ($('idQ').value || '').toLowerCase().trim();
  var L = ideas().filter(function (x) { return (idFilter === 'all' || (x.st || 'idea') === idFilter) && (!q || [x.t, x.n, x.kind, x.book].join(' ').toLowerCase().indexOf(q) >= 0); })
    .sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at; });
  var h = '';
  L.forEach(function (x) {
    h += '<div class="idc" data-id="' + x.id + '">' + (x.pin ? '<span class="pin">📌</span>' : '') + '<div class="k">' + esc(x.kind || 'Note') + (x.book ? ' · ' + esc(x.book) : '') + '</div>' +
      '<div class="t">' + esc(x.t || 'Untitled idea') + '</div>' + (x.n ? '<div class="n">' + esc(x.n) + '</div>' : '') +
      '<div class="m">' + stName(x.st) + ' · ' + fmtD(x.at) + '</div></div>';
  });
  $('idList').innerHTML = h || '<div class="idempty">' + (ideas().length ? 'No ideas match.' : 'Nothing here yet. Type an idea above and tap <b>＋ Save idea</b> — a plot, a character, a place, a title, a line you overheard. Tap an idea later to add details or mark it as used.') + '</div>';
}
function quickAdd() {
  var v = $('idNew').value.trim(); if (!v) { toast('Type an idea first'); return; }
  var lines = v.split('\n'), first = lines[0].trim(), t = first.length > 90 ? first.slice(0, 87).replace(/\s+\S*$/, '') + '…' : first, n = first.length > 90 ? v : lines.slice(1).join('\n').trim();
  var now = Date.now(); ideas().push({ id: 'i' + now, t: t, n: n, kind: 'Note', st: 'idea', c: now, at: now });
  save(); $('idNew').value = ''; renderIdeas(); toast('Idea saved');
}
function editIdea(id) {
  var x = id ? ideas().filter(function (i) { return i.id === id; })[0] : null, isNew = !x;
  if (isNew) { var now = Date.now(); x = { id: 'i' + now, t: '', n: $('idNew').value.trim(), kind: 'Book', st: 'idea', c: now, at: now }; }
  var h = '<h2>' + (isNew ? 'New idea' : 'Idea') + '<button class="x">×</button></h2>' +
    '<h3>Title</h3><input class="fld" id="ieT" placeholder="Working title or one-line summary" value="' + esc(x.t) + '">' +
    '<h3>Kind</h3><div class="row" id="ieK">' + KINDS.map(function (k) { return '<button class="chip' + (x.kind === k ? ' on' : '') + '" data-k="' + k + '">' + k + '</button>'; }).join('') + '</div>' +
    '<h3>For which book</h3><input class="fld" id="ieB" placeholder="e.g. Book Five, a stand-alone, not sure yet" value="' + esc(x.book || '') + '">' +
    '<h3>Status</h3><div class="row" id="ieS">' + STS.map(function (s) { return '<button class="chip' + ((x.st || 'idea') === s[0] ? ' on' : '') + '" data-s="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
    '<h3>Notes</h3><textarea class="big" id="ieN" placeholder="Plot, characters, setting, the twist, how it ends…">' + esc(x.n || '') + '</textarea>' +
    '<div class="row" style="margin-top:14px"><button class="pill" data-a="save">Save</button><button class="chip" data-a="pin">' + (x.pin ? '📌 Unpin' : '📌 Pin to top') + '</button>' +
    (isNew ? '' : '<button class="chip" data-a="share">📤 Share</button><button class="chip" data-a="del" id="ieDel">🗑 Delete</button>') + '</div>' +
    (isNew ? '' : '<div class="m" style="color:#9aa6bf;font-size:12.5px;margin-top:10px">Added ' + fmtD(x.c) + (x.at !== x.c ? ' · changed ' + fmtD(x.at) : '') + '</div>');
  var kind = x.kind, stv = x.st || 'idea', pin = !!x.pin, delArm = 0;
  sheet(h, function (a) {
    var cur = { t: $('ieT').value.trim(), book: $('ieB').value.trim(), n: $('ieN').value.replace(/\s+$/, ''), kind: kind, st: stv, pin: pin };
    if (a === 'save') {
      if (!cur.t && !cur.n) { toast('Add a title or some notes'); return; }
      if (!cur.t) cur.t = cur.n.split('\n')[0].slice(0, 90);
      Object.assign(x, cur); x.at = Date.now(); if (isNew) { ideas().push(x); $('idNew').value = ''; }
      save(); closeSheet(); renderIdeas(); toast('Idea saved');
    } else if (a === 'pin') { pin = !pin; var b = $('sheet').querySelector('[data-a="pin"]'); b.textContent = pin ? '📌 Unpin' : '📌 Pin to top'; }
    else if (a === 'share') { var t = ideaText(Object.assign({}, x, cur)); if (A && A.shareText) A.shareText('Book idea: ' + (cur.t || 'Untitled'), t); else { copy(t); toast('Copied'); } }
    else if (a === 'del') {
      if (Date.now() - delArm > 4000) { delArm = Date.now(); $('ieDel').textContent = 'Tap again to delete'; setTimeout(function () { var e = $('ieDel'); if (e) e.textContent = '🗑 Delete'; }, 4000); return; }
      db.ideas = ideas().filter(function (i) { return i.id !== x.id; }); save(); closeSheet(); renderIdeas(); toast('Idea deleted');
    }
  });
  $('ieK').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (!b) return; kind = b.dataset.k; [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === b); }); });
  $('ieS').addEventListener('click', function (e) { var b = e.target.closest('[data-s]'); if (!b) return; stv = b.dataset.s; [].forEach.call(this.children, function (c) { c.classList.toggle('on', c === b); }); });
  if (isNew) setTimeout(function () { var a = document.activeElement; if (!a || a === document.body) $('ieT').focus(); }, 80);
}
function ideaText(x) { return (x.t || 'Untitled idea') + '\n' + [x.kind, x.book, stName(x.st)].filter(Boolean).join(' · ') + (x.n ? '\n\n' + x.n : ''); }
$('libIdeas').addEventListener('click', function () { showIdeas(true); });
$('idBack').addEventListener('click', function () { showIdeas(false); });
$('idAdd').addEventListener('click', quickAdd);
$('idFull').addEventListener('click', function () { editIdea(null); });
$('idQ').addEventListener('input', renderIdeas);
$('idFil').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; idFilter = b.dataset.f; renderIdeas(); });
$('idList').addEventListener('click', function (e) { var c = e.target.closest('.idc'); if (c) editIdea(c.dataset.id); });
$('idShare').addEventListener('click', function () {
  var L = ideas().slice().sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at; });
  if (!L.length) { toast('No ideas yet'); return; }
  var t = 'Book ideas (' + L.length + ')\n\n' + L.map(function (x, i) { return (i + 1) + '. ' + ideaText(x); }).join('\n\n———\n\n');
  if (A && A.shareText) A.shareText('Book ideas', t); else { copy(t); toast('Copied all ideas'); }
});
function addBook() { if (A && A.importBook) A.importBook(); else toast('Open Bookshelf on the phone to add books.'); }
function bookMenu(id) {
  var b = list.filter(function (x) { return x.id === id; })[0]; if (!b) return;
  sheet('<h2>' + esc(b.title) + '<button class="x">×</button></h2><div class="m" style="color:#9aa6bf;margin-bottom:10px">' + esc(b.author) + (b.series ? ' · ' + esc(seriesInfo(b).name) + (seriesInfo(b).idx ? ' — Book ' + seriesInfo(b).idx : '') : '') + (b.kind === 'epub' ? ' · EPUB' : b.kind === 'pdf' ? ' · PDF' : '') + '</div>' +
    '<button class="li" data-a="open">📖 Open</button>' + (b.trailer ? '<button class="li" data-a="trailer">▶ Watch the trailer</button>' : '') + '<button class="li" data-a="cat">🏷 Category: ' + esc(catOf(b)) + ' <div class="m">Tap to change</div></button><button class="li" data-a="shelf">' + (shelfOf(b) === 'complete' ? '📖 Move to Short books' : '📚 Move to Complete books') + '</button>' + (seriesInfo(b).name ? '<button class="li" data-a="snum">🔢 Number in the series: ' + (seriesInfo(b).idx ? 'Book ' + seriesInfo(b).idx : 'none') + ' <div class="m">' + esc(seriesInfo(b).name) + ' · tap to change</div></button>' : '') + + (db.books[id] && db.books[id].pct ? '<button class="li" data-a="restart">↺ Start over from the beginning</button>' : '') +
    (b.audio && A && A.watchSend ? '<button class="li" data-a="watch">⌚ Send to watch <div class="m">Listen on your watch with earbuds, no phone needed</div></button>' : '') +
    '<button class="li" data-a="del" style="color:#e57373">🗑 Remove from this phone <div class="m">Your highlights and notes stay. Add the .book file again to read it.</div></button>', function (a) {
      if (a === 'open') { closeSheet(); openBook(id); }
      if (a === 'trailer') { closeSheet(); playTrailer(id); }
      if (a === 'cat') { catSheet(b); return; }
      if (a === 'snum') { snumSheet(b); return; }
      if (a === 'shelf') { bk(id).shelf = shelfOf(b) === 'complete' ? 'short' : 'complete'; save(); closeSheet(); renderLib(); }
      if (a === 'watch') { watchPick(b); return; }
      if (a === 'restart') { bk(id).pos = { s: 0, w: 0 }; bk(id).pct = 0; bk(id).done = false; save(); closeSheet(); renderLib(); }
      if (a === 'del') { if (A.deleteBook(id)) { closeSheet(); toast('Removed ' + b.title); renderLib(); } }
    });
}
// ⌚ Watch (Dec 24 2026, owner: "create a watch app for my books, audio only"). The Bookshelf watch app plays a
// book's recording on the watch (earbuds over Bluetooth, no phone needed). A book is sent from here: long-press →
// ⌚ Send to watch (pick the narration if there are several) → WatchLink.java streams the cover and the story MP3s.
// The 📚 header's ⌚ button opens the watch sheet: what's on the watch, a book on its way, remove.
var WT = { st: null, books: null, prog: null, err: '' };
window.BKW = { on: function (e) {
  if (e.t === 'status') { WT.st = e; if (e.sending) WT.prog = { id: e.sending, pct: e.pct || 0 }; else if (WT.prog && WT.prog.pct >= 100) { } }
  if (e.t === 'listed') {
    WT.books = e.books || [];
    // the watch's "done" message can be missed (Dec 24 2026): the book showing up in the watch's list means it arrived
    if (WT.prog && WT.prog.pct >= 100 && WT.books.some(function (w) { return w.id === WT.prog.id; })) { toast('⌚ “' + titleOf(WT.prog.id) + '” is on your watch'); WT.prog = null; }
  }
  if (e.t === 'wpos') { watchSpots(e.list || []); return; }
  if (e.t === 'prog') { WT.prog = { id: e.id, pct: e.pct }; WT.err = ''; }
  if (e.t === 'done') { var t = titleOf(e.id); WT.prog = null; toast('⌚ “' + t + '” is on your watch'); A.watchStatus(); }
  if (e.t === 'err') { WT.prog = null; WT.err = e.cancel ? '' : e.msg; if (!e.cancel) toast('⌚ ' + e.msg, 4500); }
  if ($('sheet').querySelector('.wsheet')) watchSheet(true);
} };
function titleOf(id) { var b = list.filter(function (x) { return x.id === id; })[0]; return b ? b.title : id; }
function watchPick(b) {
  var j; try { j = JSON.parse(A.bookJson(b.id)); } catch (e) { toast("Couldn't read this book"); return; }
  var nars = (j.narrations && j.narrations.length) ? j.narrations : [{ id: 'cast', name: j.narrator || 'Narrator' }];
  if (nars.length < 2) return watchSend(b, j, nars[0], 0);
  sheet('<h2>⌚ Send to watch<button class="x">×</button></h2><div class="m" style="color:#9aa6bf;margin-bottom:8px">Which narration?</div>' +
    nars.map(function (n, i) { return '<button class="li" data-a="n' + i + '">🎙 ' + esc(n.name) + '</button>'; }).join(''),
    function (a) { var i = +a.slice(1); watchSend(b, j, nars[i], i); });
}
function watchSend(b, j, nar, ni) {
  var ch = [];
  (j.chapters || []).forEach(function (c, ci) {
    var au = ni === 0 ? c.audio : (c.voices && c.voices[nar.id] && c.voices[nar.id].audio);
    if (au) ch.push({ label: c.label || '', title: c.title || '', audio: au, ci: ci });
  });
  if (!ch.length) { toast('This book has no recording to send'); return; }
  var r = A.watchSend(JSON.stringify({ id: b.id, title: j.title, author: j.author || '', narrator: nar.name || '', nar: nar.id, cover: j.cover || '', chapters: ch }));
  if (r) { toast('⌚ ' + r, 4500); return; }
  bk(b.id).watch = { nar: nar.id }; save();
  // the watch starts where you are on the phone
  setTimeout(function () { var a = audioFromSpot(j, bk(b.id).pos || { s: 0, w: 0 }, nar.id); if (a) A.watchPos(b.id, JSON.stringify({ id: b.id, ci: a.ci, ms: a.ms, at: bk(b.id).at || Date.now(), pct: Math.round((bk(b.id).pct || 0) * 100) })); }, 20000);
  WT.prog = { id: b.id, pct: 0 }; WT.err = ''; watchSheet();
}
function watchSheet(refresh) {
  var st = WT.st, h = '<div class="wsheet"></div><h2>⌚ Your watch<button class="x">×</button></h2>';
  if (!st) h += '<div class="m" style="color:#9aa6bf">Looking for your watch…</div>';
  else if (st.error) h += '<div class="m" style="color:#e57373">' + esc(st.error) + '</div>';
  else if (!st.watch) h += '<div class="m" style="color:#9aa6bf">No watch is connected to this phone right now.</div>';
  else if (!st.installed) h += '<div class="m" style="color:#9aa6bf">' + esc(st.watch) + ' is connected, but the Bookshelf watch app isn’t on it yet. Install <b>Bookshelf-Watch.apk</b> on the watch with Wear Installer (the same way as BeyondStride’s watch app).</div>';
  else h += '<div class="m" style="color:#9aa6bf">' + esc(st.watch) + ' · Bookshelf is installed</div>';
  if (WT.prog) h += '<div style="margin:12px 0 4px">Sending “' + esc(titleOf(WT.prog.id)) + '” · ' + WT.prog.pct + '%' + (WT.prog.pct >= 100 ? ' · the watch is saving it…' : '') + '</div><div style="height:6px;background:#22304f;border-radius:3px"><div style="height:6px;border-radius:3px;background:#e8b04b;width:' + WT.prog.pct + '%"></div></div><button class="li" data-a="cancel" style="color:#e57373">Stop sending</button>';
  if (WT.err) h += '<div class="m" style="color:#e57373;margin-top:8px">' + esc(WT.err) + '</div>';
  if (st && st.installed) {
    h += '<h3 style="margin-top:14px">On the watch</h3>';
    if (!WT.books) h += '<div class="m" style="color:#9aa6bf">Asking the watch…</div>';
    else if (!WT.books.length) h += '<div class="m" style="color:#9aa6bf">No books yet. Long-press a book here → ⌚ Send to watch.</div>';
    else h += WT.books.map(function (w) { return '<button class="li" data-a="del:' + esc(w.id) + '">' + esc(w.title) + '<div class="m">' + (w.narrator ? esc(w.narrator) + ' · ' : '') + Math.round((w.bytes || 0) / 1048576) + ' MB' + (w.pct ? ' · ' + w.pct + '% listened' : '') + ' · tap to remove from the watch</div></button>'; }).join('');
  }
  var sc = refresh ? $('sheet').scrollTop : 0;
  sheet(h, function (a) {
    if (a === 'cancel') { A.watchCancel(); return; }
    if (a.indexOf('del:') === 0) { var id = a.slice(4); if (watchSheet.del !== id) { watchSheet.del = id; toast('Tap again to remove it from the watch'); setTimeout(function () { watchSheet.del = null; }, 4000); return; } watchSheet.del = null; A.watchDelete(id); toast('Removing from the watch…'); }
  });
  if (refresh) $('sheet').scrollTop = sc; else { WT.books = null; A.watchStatus(); }
  // while the watch is saving a book, ask it again every few seconds until the book shows in its list
  clearTimeout(watchSheet.t);
  if (WT.prog && WT.prog.pct >= 100) watchSheet.t = setTimeout(function () { if ($('sheet').querySelector('.wsheet')) A.watchStatus(); }, 4000);
}
// 🔄 Listening spot sync (Dec 24 2026, owner: "add syncing"). The watch keeps its spot as {story file, ms}; the phone
// as {section, word}. The book's timings (chapter.sync = paragraph start times, chapter.wt = word start times, per
// narration in chapter.voices[id]) convert one to the other. Each side sends its spot through the Wear OS data layer
// ("/bk/wpos/<id>" from the watch, "/bk/ppos/<id>" from here, delivered whenever the two are next in touch) and the
// newer one wins: a newer watch spot is kept in bk(id).wpos and applied when the book opens (or at once if it's open
// and not playing). The phone sends only when you've actually moved (not just by opening a book), a few seconds after.
function narTimes(j, c, narId) { var first = (j.narrations && j.narrations[0] && j.narrations[0].id) || 'cast'; return (narId && narId !== first && c.voices && c.voices[narId]) || c; }
function chOffset(j) { return (j.cover ? 1 : 0) + (j.front || []).length; }
function parasOf(c) { var out = []; (c.blocks || []).forEach(function (b) { if (b.t === 'p') out.push(plain(b.h)); }); return out; }
function wordStarts(t) { var r = [], re = /\S+/g, m; while ((m = re.exec(t))) r.push(m.index); return r; }
function spotFromAudio(j, ci, ms, narId) {
  var c = (j.chapters || [])[ci]; if (!c) return null;
  var V = narTimes(j, c, narId), sync = V.sync || [], mark = 'h', t0 = 0, t1 = null;
  for (var i = 0; i < sync.length; i++) { if (sync[i][1] <= ms) { mark = sync[i][0]; t0 = sync[i][1]; t1 = i + 1 < sync.length ? sync[i + 1][1] : null; } else break; }
  var s = chOffset(j) + ci; if (mark === 'h') return { s: s, w: 0 };
  var ps = parasOf(c), before = 0; for (var p = 0; p < mark && p < ps.length; p++) before += wordStarts(ps[p]).length;
  var txt = ps[mark] || '', ws = wordStarts(txt), o = 0, wt = V.wt && V.wt[mark];
  if (wt && wt.length) { for (var k = 0; k < wt.length; k++) if (wt[k][1] <= ms) o = wt[k][0]; }
  else if (t1 && t1 > t0) o = Math.round(txt.length * Math.min(1, (ms - t0) / (t1 - t0)));
  var n = 0; for (var q = 0; q < ws.length; q++) if (ws[q] <= o) n = q;
  return { s: s, w: before + n };
}
function audioFromSpot(j, pos, narId) {
  var chs = j.chapters || [], ci = (pos.s || 0) - chOffset(j);
  if (ci < 0) return { ci: 0, ms: 0 };
  if (ci >= chs.length) return { ci: chs.length - 1, ms: 99999999 };
  var c = chs[ci], V = narTimes(j, c, narId), sync = V.sync || [], ps = parasOf(c), w = pos.w || 0, p = -1, o = 0, acc = 0;
  for (var i = 0; i < ps.length; i++) { var ws = wordStarts(ps[i]); if (w < acc + ws.length) { p = i; o = ws[w - acc]; break; } acc += ws.length; }
  if (p < 0) return { ci: ci, ms: sync.length ? sync[0][1] : 0 };
  var wt = V.wt && V.wt[p];
  if (wt && wt.length) { var ms = wt[0][1]; for (var k = 0; k < wt.length; k++) if (wt[k][0] <= o) ms = wt[k][1]; return { ci: ci, ms: ms }; }
  for (var q = 0; q < sync.length; q++) if (sync[q][0] === p) return { ci: ci, ms: sync[q][1] };
  return { ci: ci, ms: 0 };
}
function watchSpots(listIn) {
  var changed = false;
  listIn.forEach(function (it) {
    if (!it || !it.id || !list.some(function (x) { return x.id === it.id; })) return;
    var st = bk(it.id);
    if (!st.watch) st.watch = { nar: it.nar || null };
    if (!(it.at > (st.at || 0) + 1500)) return;
    st.wpos = it; st.at = it.at; st.pct = Math.min(1, (it.pct || 0) / 100); st.done = st.pct >= 0.9; changed = true;
    if (book === it.id && B && !playing()) {
      var sp = spotFromAudio(B, it.ci, it.ms, it.nar || st.watch.nar); delete st.wpos;
      if (sp) { st.pos = sp; showSec(Math.min(sp.s, secs.length - 1), sp.w); watchOpenSpot = JSON.stringify(st.pos); toast('⌚ Moved to where you left off on the watch', 3500); }
    }
  });
  if (changed) { save(); if ($('rd').classList.contains('hide')) renderLib(); }
}
var watchPushT = 0, watchOpenSpot = '';
function watchPushSoon() {
  if (!A || !A.watchPos || !book || flip) return;
  var st = bk(book); if (!st.watch || JSON.stringify(st.pos) === watchOpenSpot) return;
  clearTimeout(watchPushT);
  watchPushT = setTimeout(function () {
    if (!B || !st.pos) return;
    var a = audioFromSpot(B, st.pos, st.watch.nar); if (!a) return;
    A.watchPos(book, JSON.stringify({ id: book, ci: a.ci, ms: a.ms, at: st.at || Date.now(), pct: Math.round((st.pct || 0) * 100) }));
  }, 3000);
}
window.BK = {
  importing: function () { $('busyT').textContent = 'Adding the book…'; $('busy').classList.add('on'); },
  progress: function (m) { $('busyT').textContent = 'Drawing the PDF’s pages… ' + m; },
  imported: function (r) {
    if (r.sync) { $('busy').classList.remove('on'); return; }
    if (r.ok && r.epub) {
      $('busyT').textContent = 'Preparing “' + r.title + '”…';
      convertEpub(r.id, function (ok, err) { $('busy').classList.remove('on'); if (ok) toast('Added “' + r.title + '”'); else toast("Couldn't read that EPUB: " + err, 5000); renderLib(); });
      return;
    }
    $('busy').classList.remove('on');
    if (r.cancel) return;
    if (!r.ok) { toast(r.error || "Couldn't add that book", 4000); return; }
    toast('Added “' + r.title + '”'); renderLib();
  },
  syncIn: function (d) { syncIn(d); },
  refresh: function () { if ($('rd').classList.contains('hide')) renderLib(); }
};

// ================= Reader =================
// Pictures carry the import time (?v=) so a re-added book shows its new pictures: the WebView kept the old cover
// for the same file path (owner, Dec 16 2026: new cover added, the old one still showed).
var imgVer = '';
function vu(u, v) { return u && v ? u + (u.indexOf('?') < 0 ? '?v=' : '&v=') + v : u; }
function iu(p) { return vu(dir + p, imgVer); }
var book = null, B = null, secs = [], cur = { s: 0, page: 0, pages: 1 }, dir = '', totalWords = 1, secWords = [];
var VW = 0, PAGEW = 0;
function openBook(id, listen) {
  // Dec 20 2026 (owner: no voice after switching books): the player still held the last book's recording, so ▶ in a
  // new book replayed the old one (silently, if its file was gone). Opening a different book stops the old playlist.
  if (A && playBook && playBook !== id) { try { cmd('stop'); } catch (e) { } playBook = null; try { showPlayer(false); } catch (e) { } }
  var raw = A ? A.bookJson(id) : ''; if (!raw) { toast("Couldn't open that book."); return; }
  B = JSON.parse(raw); book = id; var bd = A.bookDir(id); dir = /^(file|https?):/.test(bd) ? bd : 'file://' + bd;
  if (B.epub && !(B.chapters || []).length) { $('busyT').textContent = 'Preparing “' + B.title + '”…'; $('busy').classList.add('on'); convertEpub(id, function (ok, err) { $('busy').classList.remove('on'); if (ok) openBook(id, listen); else toast("Couldn't read that EPUB: " + err, 5000); }); return; }
  people = null; jumpFrom = null; $('jumpBack').classList.remove('on');
  imgVer = ((books().filter(function (x) { return x.id === id; })[0]) || {}).added || '';
  secs = [];
  if (B.cover) secs.push({ kind: 'cover', label: '', title: 'Cover', d: {} });   // the book's cover is its first page (owner, Dec 15 2026)
  (B.front || []).forEach(function (f) { secs.push({ kind: f.kind, label: f.label || '', title: f.title || '', d: f }); });
  (B.chapters || []).forEach(function (c, i) { secs.push({ kind: 'ch', ci: i, label: c.label || '', title: c.title || '', d: c }); });
  (B.back || []).forEach(function (f) { secs.push({ kind: f.kind || 'text', label: f.label || '', title: f.title || '', d: f }); });
  applyLocks(bk(id));
  secWords = secs.map(function (s) { var n = 0; (s.d.blocks || []).forEach(function (b) { if (b.t === 'p') n += plain(b.h).split(/\s+/).filter(Boolean).length; else if (b.t === 'img' && b.pdf) n += 250; }); return n + 4; });
  totalWords = secWords.reduce(function (a, b) { return a + b; }, 0);
  db.last = id; var st = bk(id); st.at = Date.now();
  if (B.cover && !st.cv) {   // saved spots, highlights and bookmarks were counted before the cover page existed: move them one on
    if (st.pos && (st.pos.s || st.pos.w)) st.pos.s++;
    (st.hl || []).forEach(function (h) { h.s++; }); (st.bm || []).forEach(function (m) { m.s++; });
  }
  if (B.cover) st.cv = 1;
  if (st.wpos) {   // ⌚ the watch has a newer spot for this book
    var wsp = null; try { wsp = spotFromAudio(B, st.wpos.ci, st.wpos.ms, st.wpos.nar || (st.watch && st.watch.nar)); } catch (e) { }
    delete st.wpos; if (wsp) { st.pos = wsp; setTimeout(function () { toast('⌚ Picked up where you left off on the watch', 3500); }, 400); }
  }
  watchOpenSpot = JSON.stringify(st.pos || {});
  save();
  $('lib').classList.add('hide'); $('rd').classList.remove('hide');
  $('topT').textContent = B.title; $('cTitle').textContent = B.title; $('cCast').style.display = castSecs().length ? '' : 'none';
  applySet();
  showSec(Math.min(st.pos.s, secs.length - 1), st.pos.w || 0);
  watchOpenSpot = JSON.stringify(bk(id).pos || {});   // only a real move afterwards is sent to the watch
  buildItems();
  if (listen) { startListen(); openPlayer(); }
  volSync(); keepAwake(true); lastTurn = 0;
}
// 🔒 One book at a time (Dec 22 2026, owner: Nothing Covered is a gift for his wife, who "cannot read more than 1 book
// at a time"). book.json may carry locks [{id, name, after, from, to}] (chapter indexes, inclusive): a locked range shows
// only its first chapter, as a page with the Part's cover and a lock; its stories are left out of the contents, search,
// the player and the cast groups named after it. A lock opens by itself when the reader reaches the last page of the
// chapter just before it (or the narration of everything before it finishes), and stays open (bk().unl).
function lockedList(st) { return (B.locks || []).filter(function (L) { return !(st.unl || {})[L.id]; }); }
function applyLocks(st) {
  var open = {}; lockedList(st).forEach(function (L) { open[L.id] = L; });
  secs.forEach(function (S) {
    S.lock = null; S.hide = false;
    if (S.kind !== 'ch') return;
    (B.locks || []).forEach(function (L) { if (open[L.id] && S.ci >= L.from && S.ci <= L.to) { S.lock = L; S.hide = S.ci !== L.from; } });
  });
}
function lockFirst(s) { var S = secs[s]; if (!S || !S.hide) return s; for (var i = 0; i < secs.length; i++) if (secs[i].lock === S.lock && !secs[i].hide) return i; return s; }
function nextVis(s) { for (var i = s + 1; i < secs.length; i++) if (!secs[i].hide) return i; return -1; }
function prevVis(s) { for (var i = s - 1; i >= 0; i--) if (!secs[i].hide) return i; return -1; }
function unlock(L, quiet) {
  var st = bk(book); st.unl = st.unl || {}; if (st.unl[L.id]) return; st.unl[L.id] = Date.now(); save();
  var keep = cur.s; applyLocks(st); buildItems(); secCache = {};
  if (!quiet) toast('🔓 ' + L.name + ' is open. Enjoy!');
  if (secs[keep] && secs[keep].kind === 'ch' && secs[keep].ci === L.from && !$('rd').classList.contains('hide')) showSec(keep, 0);
}
function checkUnlock() {
  var S = secs[cur.s]; if (!S || S.kind !== 'ch' || S.lock || cur.page < cur.pages - 1 || flip) return;
  lockedList(bk(book)).forEach(function (L) { if (L.from - 1 === S.ci) unlock(L); });
}
function lockedCastGroups() { var names = lockedList(bk(book)).map(function (L) { return L.name; }); return names; }
// Dec 21 2026 (owner: make the book covers on Nothing Covered's Part pages larger; the title shows twice): a tall chapter
// picture is a book cover that already carries the title, so it gets most of the page and the typed title is hidden
// (the Part label stays). Wide story scenes are unchanged.
function tallArt(im) {
  var fig = im.parentNode; if (!fig || !fig.classList || !fig.classList.contains('art')) return;
  var tall = im.naturalHeight > im.naturalWidth * 1.15;
  fig.classList.toggle('tall', tall); var hd = $('hd'); if (hd) hd.classList.toggle('cvart', tall);
}
function closeBook() {
  if (flip) flipEnd(false);
  if (playing()) { /* keep the narration going; the notification controls it */ }
  $('rd').classList.add('hide'); $('lib').classList.remove('hide'); chrome(false); hideSel(); selBarY = null; $('jumpBack').classList.remove('on'); renderLib(); volSync(); keepAwake(false);
}
function applySet() {
  var s = db.set, rd = $('rd'), f = $('flow');
  ['white', 'gray', 'night'].forEach(function (c) { rd.classList.remove(c); });
  var th = themeNow(); if (th !== 'sepia') rd.classList.add(th);
  f.style.fontSize = s.size + 'px'; f.style.lineHeight = s.lh;
  f.style.fontFamily = FONTS[s.font] || FONTS.serif;
  f.style.fontWeight = s.bold ? '600' : '';
  f.classList.toggle('justify', !!s.justify);
  $('warm').style.opacity = Math.min(0.55, (s.warm || 0) / 100 * 0.55);
  applyBright();
}
function measure() {
  var vp = $('vp'), f = $('flow'); VW = vp.clientWidth; var M = db.set.mar;
  // 📖📖 Two pages side by side when the phone is turned sideways (Dec 23 2026); a page stride is still the screen width.
  var two = db.set.two && !(B && B.pdf) && VW > vp.clientHeight * 1.15 && VW >= 560;
  f.style.width = VW + 'px'; f.style.padding = '0 ' + M + 'px'; f.style.columnGap = (2 * M) + 'px';
  f.style.columnWidth = Math.floor(two ? (VW - 4 * M) / 2 - 1 : VW - 2 * M) + 'px'; f.style.columnCount = two ? '2' : 'auto';
  f.style.setProperty('--vph', vp.clientHeight + 'px');
  PAGEW = VW;
}
function secHtml(s) {
  var S = secs[s], d = S.d, h = '';
  if (S.kind === 'cover') {
    var hgt = Math.max(200, $('vp').clientHeight - 8);
    return '<div class="coverpg" style="height:' + hgt + 'px"><img src="' + esc(iu(B.cover)) + '" alt="Cover of ' + esc(B.title) + '">' + (B.trailer ? '<button class="trlBtn" data-trailer="' + esc(book) + '">▶ Watch the trailer</button>' : '') + '</div>';
  }
  if (S.kind === 'cast') {
    h += '<div class="opener" id="hd" style="padding-top:2vh"><div class="tt">' + esc(S.title || 'The Cast') + '</div></div>';
    if (d.photos && d.photos.length) h += '<div class="ph">' + d.photos.map(function (p) { return '<figure><img src="' + esc(iu(p[0])) + '" alt=""><figcaption>' + esc(p[1]) + '</figcaption></figure>'; }).join('') + '</div>';
    h += castTable(d);
    return h;
  }
  if (S.lock) {
    h += '<div class="opener" id="hd"><div class="lb">' + esc(S.label) + '</div><div class="tt">' + esc(S.lock.name) + '</div></div>';
    if (d.art) h += '<figure class="art lockart"><img src="' + esc(iu(d.art)) + '" alt=""></figure>';
    return h + '<div class="lockbox"><div class="lk">🔒</div><div>' + esc(S.lock.name) + ' opens when you finish ' + esc(S.lock.after || 'the part before it') + '.</div></div>';
  }
  if (!B.pdf) h += '<div class="opener" id="hd"><div class="lb">' + esc(S.label) + '</div><div class="tt">' + esc(S.title) + '</div><div class="lb" style="letter-spacing:.6em">✦</div></div>';
  if (d.art) h += '<figure class="art"><img src="' + esc(iu(d.art)) + '" alt=""></figure>';   // story-opening illustration
  var pi = 0, first = true;
  (d.blocks || []).forEach(function (b) {
    if (b.t === 'break') { h += '<p class="orn">✦ ✦ ✦</p>'; first = true; return; }
    if (b.t === 'img') { h += '<figure class="pimg' + (b.pdf ? ' pdfpg' : '') + '"><img src="' + esc(iu(b.src)) + '" alt="' + esc(b.alt || '') + '"></figure>'; first = true; return; }
    h += '<p data-p="' + (pi++) + '"' + (first ? ' class="first"' : '') + '>' + b.h + '</p>'; first = false;
  });
  if (s === secs.length - 1) h += (B.pdf ? '' : '<div class="theend">THE END</div>') + nextSeriesHtml();
  return h;
}
// The cast table (shared by the cast page and the 👥 Cast pop-up).
function castTable(d) {
  var h = '';
    var av = (d.rows || []).some(function (r) { return r[2]; });   // a third item = a portrait (or a list of portraits) for that row
  var two = (d.rows || []).some(function (r) { return Array.isArray(r[2]) && r[2].length > 1; });
  var lk = B && B.locks ? lockedCastGroups() : [], skip = false;
  d = { rows: (d.rows || []).filter(function (r) { if (r.length === 1 || (!r[1] && !r[2])) skip = lk.some(function (n) { return r[0].indexOf(n) === 0; }); return !skip; }) };
  h += '<table class="cast' + (av ? ' withav' : '') + (two ? ' withav2' : '') + '">' + (d.rows || []).map(function (r) {
    if (r.length === 1) return '<tr class="grp"><td colspan="' + (av ? 3 : 2) + '">' + esc(r[0]) + '</td></tr>';   // a one-item row = a group heading (Book Three: The Idaho party / On Palmetto Key / Elsewhere)
    var pics = r[2] ? [].concat(r[2]) : [];
    return '<tr>' + (av ? '<td class="av">' + (pics.length ? '<div class="two' + (pics.length > 2 ? ' n3' : '') + '">' + pics.map(function (p) { return '<img src="' + esc(iu(p)) + '" alt="">'; }).join('') + '</div>' : '') + '</td>' : '') + '<td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>';
  return h;
}
// 👥 Cast without leaving the page (owner, Dec 19 2026: "see who is talking without going to the cast page").
function castSecs() { return secs.filter(function (S) { return S.kind === 'cast'; }); }
function castSheet() {
  var cs = castSecs(); if (!cs.length) { toast('This book has no cast page.'); return; }
  var here = secs[cur.s] && secs[cur.s].kind === 'ch' ? peopleHere() : [];
  var h = '<h2>👥 ' + esc(cs[0].title || 'The Cast') + '<button class="x">×</button></h2>' + (here.length ? '<div class="xhere"><div class="k">In this chapter · tap for X-Ray</div><div class="row">' + here.map(function (x, i) { return '<button class="chip" data-a="xp:' + people.indexOf(x[0]) + '">' + esc(x[0].name.replace(/\s*\([^)]*\)/, '')) + ' <span style="opacity:.6">' + x[1] + '</span></button>'; }).join('') + '</div></div>' : '') +
    '<div class="castpop"><input class="cs" id="castQ" placeholder="Find a name" autocomplete="off"><div class="cbody">';
  cs.forEach(function (S) { h += castTable(S.d); });
  sheet(h + '</div><div class="m" style="color:#9aa6bf;font-size:12.5px;margin-top:6px">Tap a name for X-Ray: every place they appear.</div></div>', function (a) { if (a.indexOf('xp:') === 0) { if (!people) buildPeople(); var p = people[+a.slice(3)]; if (p) xraySheet(p); } });
  var q = $('castQ'); if (q) q.oninput = function () {
    var v = q.value.trim().toLowerCase(), rows = $('sheet').querySelectorAll('table.cast tr');
    rows.forEach(function (tr) { tr.style.display = !v || tr.classList.contains('grp') || tr.textContent.toLowerCase().indexOf(v) >= 0 ? '' : 'none'; });
    var g = null, any = false, fin = function () { if (g) g.style.display = !v || any ? '' : 'none'; };   // hide group headings with no match
    rows.forEach(function (tr) { if (tr.classList.contains('grp')) { fin(); g = tr; any = false; } else if (tr.style.display !== 'none') any = true; }); fin();
  };
}
$('cCast').onclick = function () { chrome(false); castSheet(); };
$('sheet').addEventListener('click', function (e) {
  var im = e.target.closest('.castpop td.av img');
  if (!im) { var tr0 = e.target.closest('.castpop table.cast tr:not(.grp)'); if (tr0 && !e.target.closest('td.av')) { var tds0 = tr0.querySelectorAll('td'), nmTd = tr0.querySelector('td.av') ? tds0[1] : tds0[0]; if (!people) buildPeople(); var nm = nmTd ? nmTd.textContent : ''; var pp = people.filter(function (x) { return x.name === nm; })[0]; if (pp) xraySheet(pp); } return; }
  var tr = im.closest('tr'), tds = tr.querySelectorAll('td');
  $('castBig').innerHTML = '<img src="' + im.getAttribute('src') + '" alt=""><div>' + esc(tds[1] ? tds[1].textContent : '') + '<br><span style="font-weight:400;font-size:.85em;opacity:.8">' + esc(tds[2] ? tds[2].textContent : '') + '</span></div>';
  $('castBig').classList.add('on');
});
$('castBig').onclick = function () { this.classList.remove('on'); };
// Wraps every word of every paragraph in <span class="w" data-i (index in section) data-o (char offset in the paragraph)>.
function wrapWords(root) {
  var n = 0;
  root.querySelectorAll('p[data-p]').forEach(function (p) {
    var off = 0, walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), nodes = [], t;
    while ((t = walker.nextNode())) nodes.push(t);
    nodes.forEach(function (tn) {
      var txt = tn.nodeValue, frag = document.createDocumentFragment(), re = /\S+/g, m, last = 0;
      while ((m = re.exec(txt))) {
        if (m.index > last) frag.appendChild(document.createTextNode(txt.slice(last, m.index)));
        var sp = document.createElement('span'); sp.className = 'w'; sp.dataset.i = n++; sp.dataset.o = off + m.index; sp.textContent = m[0];
        frag.appendChild(sp); last = m.index + m[0].length;
      }
      if (last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
      off += txt.length; tn.parentNode.replaceChild(frag, tn);
    });
  });
  return n;
}
var W = [];   // word spans of the shown section
function showSec(s, w, keepPage) {
  s = lockFirst(s); cur.s = s; measure();
  var f = $('flow'); f.classList.add('noanim'); f.innerHTML = secHtml(s); wrapWords(f);
  W = Array.prototype.slice.call(f.querySelectorAll('.w'));
  paintHl();
  var imgs = f.querySelectorAll('img'); imgs.forEach(function (im) { im.onload = function () { tallArt(im); relayout(); }; if (im.complete && im.naturalWidth) tallArt(im); });
  relayout(w || 0);
  requestAnimationFrame(function () { f.classList.remove('noanim'); });
  speakMark();
}
function relayout(w) {
  if (w == null) w = firstWordOnPage();
  measure(); var f = $('flow');
  var end = document.createElement('span'); f.appendChild(end);
  var fr = f.getBoundingClientRect(), er = end.getBoundingClientRect(); end.remove();
  cur.pages = Math.max(1, Math.floor((er.left - fr.left - 1) / PAGEW) + 1);
  goPage(w > 0 ? pageOfWord(w) : 0, true);
}
function pageOfWord(i) { var sp = W[i]; if (!sp) return 0; var fr = $('flow').getBoundingClientRect(); return Math.max(0, Math.min(cur.pages - 1, Math.floor((sp.getBoundingClientRect().left - fr.left) / PAGEW))); }
function firstWordOnPage() {
  var fr = $('flow').getBoundingClientRect(), x0 = cur.page * PAGEW;
  for (var i = 0; i < W.length; i++) { var x = W[i].getBoundingClientRect().left - fr.left; if (x >= x0 - 2) return i; }
  return 0;
}
function goPage(p, instant) {
  if (noSlide) instant = true; var f = $('flow'); if (instant) f.classList.add('noanim');
  cur.page = Math.max(0, Math.min(cur.pages - 1, p));
  f.style.transform = 'translateX(' + (-cur.page * PAGEW) + 'px)';
  if (instant) requestAnimationFrame(function () { f.classList.remove('noanim'); });
  afterTurn();
}
function afterTurn() {
  var S = secs[cur.s], st = flip ? JSON.parse(JSON.stringify(bk(book))) : bk(book), w = firstWordOnPage();   // flipping: work on a copy so the reading spot isn't moved
  st.pos = { s: cur.s, w: w }; st.at = Date.now(); st.secLabel = (S.label ? S.label + ' · ' : '') + S.title;
  var before = 0; for (var i = 0; i < cur.s; i++) before += secWords[i];
  st.pct = Math.min(1, (before + (W.length || cur.pages > 1 ? secWords[cur.s] * (cur.page + 1) / cur.pages : secWords[cur.s])) / totalWords);
  if (cur.s === secs.length - 1 && cur.page === cur.pages - 1) st.done = true; else if (st.done && st.pct < 0.9) st.done = false;   // jumped back (e.g. contents → the end, then to the start): not finished
  save();
  $('topT').textContent = S.kind === 'cover' ? '' : S.kind === 'ch' ? (S.label ? S.label + ' · ' : '') + S.title : B.title;
  var left = Math.max(0, cur.pages - cur.page - 1), wpm = Math.max(80, db.set.wpm || 230), bp = bookPageInfo();
  $('botL').textContent = Math.round(st.pct * 100) + '%';
  $('botR').textContent = S.kind === 'cover' ? '' : bottomText(S, left, wpm, st.pct, bp);
  $('cbL').textContent = st.secLabel; $('cbR').textContent = 'Page ' + bp.n + ' of ' + bp.total;
  if (st.done && !flip && !(db.stats && db.stats.fin && db.stats.fin[book])) { stats().fin[book] = { d: today(), t: B.title }; }
  keepAwake(true);
  $('scrub').value = Math.round(st.pct * 1000);
  $('bm').classList.toggle('on', !!bmHere()); $('cBm').classList.toggle('on', !!bmHere());
  if (S.lock) { $('topT').textContent = (S.label ? S.label + ' · ' : '') + '🔒'; $('botR').textContent = ''; $('cbL').textContent = S.label || ''; }
  if (B.locks) checkUnlock();
  if (!flip) watchPushSoon();
}
function next() { turnStat(); var n = nextVis(cur.s), c = curlOn() && (cur.page < cur.pages - 1 || n >= 0) ? snapPage() : null; if (c) noSlide = 1; if (cur.page < cur.pages - 1) goPage(cur.page + 1); else if (n >= 0) { showSec(n, 0); } else toast('The end. 📕'); noSlide = 0; if (c) curlRun(c, 1); userMoved(); }
function prev() { lastAct = Date.now(); jumpTurns++; if (jumpTurns > 3) $('jumpBack').classList.remove('on'); var n = prevVis(cur.s), c = curlOn() && (cur.page > 0 || n >= 0) ? snapPage() : null; if (c) noSlide = 1; if (cur.page > 0) goPage(cur.page - 1); else if (n >= 0) { showSec(n, 0); goPage(cur.pages - 1, true); } noSlide = 0; if (c) curlRun(c, -1, snapPage()); userMoved(); }
// 📄 Page curl (Dec 24 2026, owner: "animate the pages as they turn" — a test on Murder on Jekyll Island; same day: "make it
// look like a page is actually being turned"). A paper fold: the bottom-right corner is lifted and carried across to the
// spine; the fold line is the perpendicular bisector of corner→lifted point. The part past the fold is cut away (the page
// underneath shows) and drawn as the back of the sheet, mirrored across the fold (paper colour with the print faintly
// showing through), with shadows in a canvas on top. Going back runs the same fold in reverse with the earlier page.
// The real #flow moves instantly (`noSlide`); per book in Aa → Page turn (bk().turn); with no choice only Jekyll Island curls.
var noSlide = 0, curlN = 0;
function curlOn() { var t = book && bk(book).turn; if (t) return t === 'curl'; return /jekyll/i.test((B && B.title) || ''); }
function snapPage() {
  var c = document.createElement('div'), f = $('flow').cloneNode(true); c.className = 'curlpg';
  f.classList.add('noanim'); f.style.transform = 'translateX(' + (-cur.page * PAGEW) + 'px)'; c.appendChild(f); return c;   // same id so the #flow styles apply; it sits after the real #flow, so $('flow') still finds the real one
}
function curlClear() { document.querySelectorAll('.curlpg,.curlflap,.curlcv').forEach(function (x) { x.remove(); }); }
function clipHalf(poly, M, n, keep) {   // Sutherland–Hodgman: keep = +1 → (x−M)·n ≥ 0, −1 → ≤ 0
  var out = [], side = function (q) { return keep * ((q[0] - M[0]) * n[0] + (q[1] - M[1]) * n[1]); };
  for (var i = 0; i < poly.length; i++) {
    var A = poly[i], Bp = poly[(i + 1) % poly.length], sa = side(A), sb = side(Bp);
    if (sa >= 0) out.push(A);
    if ((sa >= 0) !== (sb >= 0)) { var t = sa / (sa - sb); out.push([A[0] + t * (Bp[0] - A[0]), A[1] + t * (Bp[1] - A[1])]); }
  }
  return out;
}
function polyCss(P) { return P.length < 3 ? 'polygon(0 0,0 0,0 0)' : 'polygon(' + P.map(function (q) { return q[0].toFixed(1) + 'px ' + q[1].toFixed(1) + 'px'; }).join(',') + ')'; }
function curlRun(a, dir, b) {
  curlClear();
  var vp = $('vp'), W = vp.clientWidth, H = vp.clientHeight, k = ++curlN, dpr = window.devicePixelRatio || 1;
  var paper = getComputedStyle($('rd')).backgroundColor, night = $('rd').classList.contains('night') || $('rd').classList.contains('gray');
  // a = the page that was showing; b (going back) = the earlier page now underneath in #flow too.
  // Forward: a turns away (front clipped to the near side), #flow shows the next page. Back: b turns in; a stays visible past the fold.
  var turning = dir > 0 ? a : b;
  vp.appendChild(a);
  var flap = document.createElement('div'); flap.className = 'curlflap'; flap.style.background = paper;
  var ghost = turning.firstChild.cloneNode(true); ghost.classList.add('ghost'); flap.appendChild(ghost);   // print showing through, mirrored by the flap's transform
  var sh = document.createElement('i'); flap.appendChild(sh);
  vp.appendChild(flap);
  var cv = document.createElement('canvas'); cv.className = 'curlcv'; cv.width = W * dpr; cv.height = H * dpr; vp.appendChild(cv);
  var ctx = cv.getContext('2d'), rect = [[0, 0], [W, 0], [W, H], [0, H]], T = 680, t0 = performance.now();
  function ease(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function frame(now) {
    if (k !== curlN) return;
    var x = Math.min(1, (now - t0) / T), e = ease(x), u = dir > 0 ? e : 1 - e;   // u: 0 = flat page, 1 = turned over
    if (x >= 1) { curlClear(); return; }
    // the lifted corner: starts at the bottom-right, swings up a little and comes down past the spine
    var px = W - u * 2 * W, py = H - Math.sin(Math.PI * u) * H * 0.16;
    var dx = px, dy = py - H, dl = Math.sqrt(dx * dx + dy * dy); if (dl > W) { px = dx / dl * W; py = H + dy / dl * W; }   // paper doesn't stretch: corner stays within a page width of the bottom of the spine
    var C = [W, H], vx = C[0] - px, vy = C[1] - py, d = Math.sqrt(vx * vx + vy * vy);
    if (d < 0.5) { a.style.clipPath = dir > 0 ? 'none' : polyCss([]); flap.style.clipPath = polyCss([]); ctx.clearRect(0, 0, cv.width, cv.height); return requestAnimationFrame(frame); }
    var n = [vx / d, vy / d], M = [(C[0] + px) / 2, (C[1] + py) / 2];
    var near = clipHalf(rect, M, n, -1), far = clipHalf(rect, M, n, 1);
    a.style.clipPath = polyCss(dir > 0 ? near : far);
    var nx = n[0], ny = n[1], md = 2 * (M[0] * nx + M[1] * ny);
    flap.style.transform = 'matrix(' + [1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny, md * nx, md * ny].map(function (v) { return v.toFixed(5); }).join(',') + ')';
    flap.style.clipPath = polyCss(far);
    var refl = function (q) { var s2 = 2 * ((q[0] - M[0]) * nx + (q[1] - M[1]) * ny); return [q[0] - s2 * nx, q[1] - s2 * ny]; };
    var fl = far.map(refl), lift = Math.sin(Math.PI * Math.min(1, u * 1.15));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    function path(P) { ctx.moveTo(P[0][0], P[0][1]); for (var i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); ctx.closePath(); }
    if (far.length > 2) {
      // shadow the turning sheet casts on the page below, darkest right at the fold
      ctx.save(); ctx.beginPath(); path(far); ctx.clip();
      var g = ctx.createLinearGradient(M[0], M[1], M[0] + nx * Math.min(d, 90), M[1] + ny * Math.min(d, 90));
      g.addColorStop(0, 'rgba(0,0,0,' + (0.42 * lift + 0.08) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
      // soft drop shadow of the flap on the page it lies over
      ctx.save(); ctx.beginPath(); path(near); path(fl); ctx.clip('evenodd');
      ctx.shadowColor = 'rgba(0,0,0,' + (0.38 * lift) + ')'; ctx.shadowBlur = 22; ctx.shadowOffsetX = -10000 - 6 * nx * lift; ctx.shadowOffsetY = 4;
      ctx.translate(10000, 0); ctx.beginPath(); path(fl); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
      // the back of the sheet: bright where it rolls over at the fold, shading off toward the lifted corner
      ctx.save(); ctx.beginPath(); path(fl); ctx.clip();
      var fd = Math.max(20, d * 0.55), g2 = ctx.createLinearGradient(M[0], M[1], M[0] - nx * fd, M[1] - ny * fd);
      g2.addColorStop(0, night ? 'rgba(0,0,0,.35)' : 'rgba(0,0,0,.22)'); g2.addColorStop(0.12, night ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.35)');
      g2.addColorStop(0.55, 'rgba(255,255,255,0)'); g2.addColorStop(1, night ? 'rgba(0,0,0,.3)' : 'rgba(0,0,0,.16)');
      ctx.fillStyle = g2; ctx.fillRect(-W, -H, 3 * W, 3 * H);
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; ctx.beginPath(); path(fl); ctx.stroke(); ctx.restore();
    }
    requestAnimationFrame(frame);
  }
  frame(t0);
}

// taps and swipes
// pinch with two fingers = text size (Dec 15 2026)
var pinch = null, pinchEnd = 0;
function dist(t) { var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY; return Math.sqrt(dx * dx + dy * dy); }
$('vp').addEventListener('touchstart', function (e) { if (e.touches.length === 2) pinch = { d0: dist(e.touches), size: db.set.size, r: 1 }; }, { passive: true });
$('vp').addEventListener('touchmove', function (e) {
  if (!pinch || e.touches.length !== 2) return; pinch.r = dist(e.touches) / pinch.d0;
  var n = Math.max(14, Math.min(34, Math.round(pinch.size * pinch.r))); toast('Text size ' + n, 700);
}, { passive: true });
$('vp').addEventListener('touchend', function (e) {
  if (!pinch || e.touches.length) return;
  var n = Math.max(14, Math.min(34, Math.round(pinch.size * pinch.r))); pinch = null; moved = true; pinchEnd = Date.now();
  if (n !== db.set.size) { var w = firstWordOnPage(); db.set.size = n; save(); applySet(); relayout(w); speakMark(); }
}, { passive: true });
var tx = 0, ty = 0, tt = 0, moved = false;
$('vp').addEventListener('touchstart', function (e) { if (e.touches.length > 1) return; var t = e.touches[0]; tx = t.clientX; ty = t.clientY; tt = Date.now(); moved = false; }, { passive: true });
$('vp').addEventListener('touchend', function (e) {
  var t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty;
  if (!pinch && e.touches.length === 0 && Date.now() - pinchEnd > 400 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4 && !selText()) { moved = true; if (dx < 0) next(); else prev(); }
}, { passive: true });
$('vp').addEventListener('click', function (e) {
  if (moved) { moved = false; return; }
  var tb = e.target.closest && e.target.closest('[data-trailer]'); if (tb) { playTrailer(tb.dataset.trailer); return; }
  var nb = e.target.closest && e.target.closest('[data-nextbook]'); if (nb) { openBook(nb.dataset.nextbook); return; }
  lastAct = Date.now();
  if (selText()) return;
  if ($('chrome').classList.contains('on')) { chrome(false); return; }
  var x = e.clientX / window.innerWidth;
  if (flip) { if (x < 0.3) prev(); else if (x > 0.7) next(); else flipEnd(true); return; }
  var w = e.target.closest && e.target.closest('.w');
  if (w && /\bh[ybpgf]\b/.test(w.className)) { hlMenu(+w.dataset.i); return; }
  if (x < 0.3) prev(); else if (x > 0.7) next();
  else if (midTap) { clearTimeout(midTap); midTap = 0; flipStart(); }   // double tap in the middle
  else midTap = setTimeout(function () { midTap = 0; chrome(true); }, 260);
});
// 📖 Page flip (owner, Dec 20 2026: "like a Kindle, scroll through pages forward and backward"): double-tap the middle
// of the page (or 📖 Flip in the menu) to browse pages without losing your place. The reading spot isn't saved and the
// narration doesn't follow; ↩ Back returns to where you were, a tap in the middle (or Stay here) keeps the new page.
var midTap = 0, flip = null;
function flipStart() {
  if (flip) return; chrome(false); hideSel();
  var S = secs[cur.s];
  flip = { s: cur.s, w: firstWordOnPage(), label: (S.label || S.title || '') + (S.kind === 'ch' ? ', page ' + (cur.page + 1) : '') };
  $('flipBack').textContent = '↩ Back to ' + flip.label;
  $('rd').classList.add('flipping'); afterTurn();
}
function flipEnd(stay) {
  if (!flip) return; var f = flip; flip = null; $('rd').classList.remove('flipping');
  if (stay) { afterTurn(); userMoved(); toast('Your place is now here'); return; }
  if (f.s !== cur.s) showSec(f.s, f.w); else goPage(pageOfWord(f.w), true);
}
$('flipBack').onclick = function (e) { e.stopPropagation(); flipEnd(false); };
$('flipStay').onclick = function (e) { e.stopPropagation(); flipEnd(true); };
$('cFlip').onclick = function () { flipStart(); };
document.addEventListener('keydown', function (e) { if ($('rd').classList.contains('hide')) return; if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') next(); if (e.key === 'ArrowLeft' || e.key === 'PageUp') prev(); });
window.addEventListener('resize', function () { if (!$('rd').classList.contains('hide')) relayout(); });
function chrome(on) { $('chrome').classList.toggle('on', on); $('rd').classList.toggle('chromeon', on); if (on) { hideSel(); afterTurn(); $('cListen').innerHTML = playing() ? '<i>⏸</i><b>Pause</b>' : '<i>▶</i><b>Listen</b>'; } }
$('cBack').onclick = function () { closeBook(); };
$('cPrevCh').onclick = function () { var n = prevVis(cur.s); if (n >= 0) showSec(n, 0); userMoved(); };
$('cNextCh').onclick = function () { var n = nextVis(cur.s); if (n >= 0) showSec(n, 0); userMoved(); };
$('scrub').addEventListener('input', function () {   // while dragging: where you'd land
  var target = this.value / 1000 * totalWords, acc = 0;
  for (var s = 0; s < secs.length; s++) { if (acc + secWords[s] >= target || s === secs.length - 1) { var S = secs[s]; $('cbL').textContent = '→ ' + (S.label ? S.label + ' · ' : '') + (S.lock ? '🔒' : S.title); $('cbR').textContent = 'Page ' + Math.max(1, Math.round(target / Math.max(40, db.set.wpp || 260))); break; } acc += secWords[s]; }
});
$('scrub').addEventListener('change', function () {
  markJump(); setTimeout(showJumpBack, 60);
  var target = this.value / 1000 * totalWords, acc = 0;
  for (var s = 0; s < secs.length; s++) { if (acc + secWords[s] >= target || s === secs.length - 1) { var frac = (target - acc) / secWords[s]; showSec(s, 0); goPage(Math.floor(frac * cur.pages), true); break; } acc += secWords[s]; }
  userMoved();
});
$('cListen').onclick = function () { chrome(false); if (B && B.pdf) { toast('A PDF is shown as pictures of its pages, so it can’t be read aloud.'); return; } if (playing()) cmd('pause'); else startListen(); };

// ================= Highlights, notes, bookmarks =================
var COLORS = [['y', '#f9e07a', 'Yellow'], ['b', '#8ec5ff', 'Blue'], ['p', '#ffa7c4', 'Pink'], ['g', '#a8e6a3', 'Green']];
function selText() { var s = window.getSelection(); return s && !s.isCollapsed ? s.toString().trim() : ''; }
function wordOf(node, end) {
  var el = node && (node.nodeType === 1 ? node : node.parentNode);
  var w = el && el.closest && el.closest('.w'); if (w) return +w.dataset.i;
  // in the space between words: look for the nearest word
  var p = el && el.closest && el.closest('p[data-p]'); if (!p) return -1;
  var ws = p.querySelectorAll('.w'); if (!ws.length) return -1;
  return +(end ? ws[ws.length - 1] : ws[0]).dataset.i;
}
var selRange = null;
document.addEventListener('selectionchange', function () {
  clearTimeout(selRange && selRange.t);
  var t = setTimeout(function () {
    var s = window.getSelection();
    if (!s || s.isCollapsed || $('rd').classList.contains('hide')) { hideSel(); return; }
    if (!$('flow').contains(s.anchorNode)) return;
    var a = wordOf(s.anchorNode, false), b = wordOf(s.focusNode, true);
    if (a < 0 || b < 0) return;
    if (a > b) { var x = a; a = b; b = x; }
    selRange = { a: a, b: b }; showSel();
  }, 350);
  selRange = selRange || {}; selRange.t = t;
});
function showSel() {
  var h = COLORS.map(function (c) { return '<button class="c" data-c="' + c[0] + '" style="background:' + c[1] + '" title="' + c[2] + '"></button>'; }).join('') +
    '<button data-a="fix" title="Correction: something to change in the story">✏️ Fix</button><button data-a="note" title="Add a note">✎</button><button data-a="copy" title="Copy">⧉</button>' + (canListen() ? '<button data-a="listen" title="Listen from here">🔊</button>' : '') +
    (selRange && selRange.b - selRange.a < 3 ? '<button data-a="define" title="Dictionary">📖</button>' : '') + (selPerson() ? '<button data-a="xray" title="X-Ray: who is this?">👤</button>' : '') + '<button data-a="quote" title="Share as a picture">🖼</button>';
  var bar = $('selbar'); bar.innerHTML = '<span class="grip" title="Drag to move">⠿</span>' + h; bar.classList.add('on');
  // Keep the bar away from the chosen words (owner, Dec 15 2026): at the top of the screen when they're low on the page, at the bottom otherwise;
  // a bar dragged by its ⠿ grip stays where it was put until the reader is closed.
  var y = selBarY;
  if (y == null) {
    var r = null; try { r = window.getSelection().getRangeAt(0).getBoundingClientRect(); } catch (e) { }
    var H = window.innerHeight, bh = bar.offsetHeight || 56;
    y = r && r.bottom > H * 0.55 ? 36 : H - bh - 64;   // top of the screen for low words (the phone's own Copy menu sits just above them)
  }
  bar.style.top = y + 'px'; bar.style.bottom = 'auto';
}
var selBarY = null;
(function () {   // drag the bar up or down by its grip
  var bar = $('selbar'), dy = null;
  bar.addEventListener('touchstart', function (e) { if (!e.target.classList.contains('grip')) return; dy = e.touches[0].clientY - bar.getBoundingClientRect().top; }, { passive: true });
  bar.addEventListener('touchmove', function (e) {
    if (dy == null) return; e.preventDefault();
    selBarY = Math.max(8, Math.min(window.innerHeight - bar.offsetHeight - 8, e.touches[0].clientY - dy)); bar.style.top = selBarY + 'px';
  }, { passive: false });
  bar.addEventListener('touchend', function () { dy = null; });
  bar.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' || !e.target.classList.contains('grip')) return; dy = e.clientY - bar.getBoundingClientRect().top;
    function mv(ev) { selBarY = Math.max(8, Math.min(window.innerHeight - bar.offsetHeight - 8, ev.clientY - dy)); bar.style.top = selBarY + 'px'; }
    function up() { dy = null; window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  });
})();
function hideSel() { $('selbar').classList.remove('on'); }
$('selbar').addEventListener('mousedown', function (e) { e.preventDefault(); });
$('selbar').addEventListener('click', function (e) {
  var btn = e.target.closest('button'); if (!btn || !selRange) return;
  var r = selRange, txt = W.slice(r.a, r.b + 1).map(function (w) { return w.textContent; }).join(' ');
  if (btn.dataset.c) { addHl(r.a, r.b, btn.dataset.c, '', txt); }
  else if (btn.dataset.a === 'note') { noteEditor(null, r.a, r.b, txt); }
  else if (btn.dataset.a === 'fix') { noteEditor(null, r.a, r.b, txt, true); }
  else if (btn.dataset.a === 'copy') { copy(txt); toast('Copied'); }
  else if (btn.dataset.a === 'listen') { startListen(W[r.a]); }
  else if (btn.dataset.a === 'define') { define(txt); }
  else if (btn.dataset.a === 'xray') { var pp = selPerson(); if (pp) xraySheet(pp); }
  else if (btn.dataset.a === 'quote') { quoteImage(txt); }
  window.getSelection().removeAllRanges(); hideSel();
});
function copy(t) { try { navigator.clipboard.writeText(t); } catch (e) { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } }
function addHl(a, b, c, note, text) {
  var st = bk(book);
  st.hl = st.hl.filter(function (h) { return !(h.s === cur.s && h.a <= b && h.b >= a); });   // a new highlight replaces overlapping ones
  st.hl.push({ id: Date.now(), s: cur.s, a: a, b: b, c: c || 'y', note: note || '', text: text, at: Date.now() });
  save(); paintHl();
}
function paintHl() {
  W.forEach(function (w) { w.classList.remove('hy', 'hb', 'hp', 'hg', 'hf', 'note'); });
  (bk(book).hl || []).forEach(function (h) {
    if (h.s !== cur.s) return;
    for (var i = h.a; i <= h.b && i < W.length; i++) W[i].classList.add('h' + h.c);
    if (h.note && W[h.b]) W[h.b].classList.add('note');
  });
}
function hlAt(i) { return (bk(book).hl || []).filter(function (h) { return h.s === cur.s && i >= h.a && i <= h.b; })[0]; }
function hlMenu(i) {
  var h = hlAt(i); if (!h) return;
  if (h.c === 'f') {
    sheet('<h2>✏️ Correction<button class="x">×</button></h2><div style="font-family:Georgia,serif;margin-bottom:8px">“' + esc(h.text) + '”</div>' +
      '<div class="m" style="background:#0f1729;border-radius:10px;padding:10px;margin-bottom:8px">' + (h.note ? esc(h.note) : '<i>No details yet</i>') + '</div>' +
      '<button class="li" data-a="edit">✎ Edit</button><button class="li" data-a="del" style="color:#e57373">🗑 Remove correction</button>', function (a) {
        if (a === 'edit') noteEditor(h);
        if (a === 'del') { var st = bk(book); st.hl = st.hl.filter(function (x) { return x !== h; }); save(); paintHl(); closeSheet(); }
      });
    return;
  }
  sheet('<h2>Highlight<button class="x">×</button></h2><div style="font-family:Georgia,serif;margin-bottom:8px">“' + esc(h.text) + '”</div>' +
    (h.note ? '<div class="m" style="background:#0f1729;border-radius:10px;padding:10px;margin-bottom:8px">✎ ' + esc(h.note) + '</div>' : '') +
    '<div class="row">' + COLORS.map(function (c) { return '<button class="chip' + (h.c === c[0] ? ' on' : '') + '" data-a="c' + c[0] + '"><span class="sw" style="background:' + c[1] + '"></span>' + c[2] + '</button>'; }).join('') + '</div>' +
    '<h3>More</h3><button class="li" data-a="note">✎ ' + (h.note ? 'Edit note' : 'Add a note') + '</button><button class="li" data-a="copy">⧉ Copy</button>' +
    (canListen() ? '<button class="li" data-a="listen">🔊 Listen from here</button>' : '') + '<button class="li" data-a="del" style="color:#e57373">🗑 Remove highlight</button>', function (a) {
      if (a[0] === 'c' && a.length === 2) { h.c = a[1]; save(); paintHl(); closeSheet(); }
      if (a === 'note') noteEditor(h);
      if (a === 'copy') { copy(h.text); toast('Copied'); closeSheet(); }
      if (a === 'listen') { closeSheet(); startListen(W[h.a]); }
      if (a === 'del') { var st = bk(book); st.hl = st.hl.filter(function (x) { return x !== h; }); save(); paintHl(); closeSheet(); }
    });
}
function noteEditor(h, a, b, text, fix) {
  fix = fix || (h && h.c === 'f');
  sheet('<h2>' + (fix ? '✏️ Correction' : 'Note') + '<button class="x">×</button></h2><div style="font-family:Georgia,serif;margin-bottom:8px;color:#9aa6bf">“' + esc(h ? h.text : text) + '”</div>' +
    (fix ? '<div class="m" style="color:#9aa6bf;margin-bottom:6px">What\'s wrong, or what should it say? These go on your corrections list for the next edition.</div>' : '') +
    '<textarea id="noteT" placeholder="' + (fix ? 'e.g. Holly is a white Maltese, not a collie mix' : 'Your note') + '">' + esc(h ? h.note : '') + '</textarea>' +
    '<div class="row" style="margin-top:10px"><button class="pill" data-a="save">Save</button></div>', function (x) {
      if (x !== 'save') return;
      var v = $('noteT').value.trim();
      if (h) { h.note = v; save(); paintHl(); } else { addHl(a, b, fix ? 'f' : 'y', v, text); var nh = fix && bk(book).hl[bk(book).hl.length - 1]; if (nh && nh.c === 'f' && narList().length > 1) { nh.nar = useRec() ? narName() : 'Phone voice'; save(); } }
      closeSheet(); if (fix) toast('Saved to your corrections');
    });
  setTimeout(function () { var t = $('noteT'); if (t) t.focus(); }, 150);
}
function bmHere() { var st = bk(book), w0 = firstWordOnPage(), w1 = cur.page < cur.pages - 1 ? firstWordOfPage(cur.page + 1) - 1 : 1e9; return (st.bm || []).filter(function (m) { return m.s === cur.s && m.w >= w0 && m.w <= w1; })[0]; }
function firstWordOfPage(p) { var fr = $('flow').getBoundingClientRect(); for (var i = 0; i < W.length; i++) if (W[i].getBoundingClientRect().left - fr.left >= p * PAGEW - 2) return i; return W.length; }
$('cBm').onclick = function () {
  var st = bk(book), m = bmHere();
  if (m) { st.bm = st.bm.filter(function (x) { return x !== m; }); toast('Bookmark removed'); }
  else { var w = firstWordOnPage(); st.bm.push({ s: cur.s, w: w, text: W.slice(w, w + 12).map(function (x) { return x.textContent; }).join(' '), at: Date.now() }); toast('Bookmarked'); }
  save(); afterTurn();
};
function go(s, w) { if (s !== cur.s) showSec(s, w); else goPage(pageOfWord(w), true); userMoved(); }
$('cNotes').onclick = function () { chrome(false); notesSheet(bk(book).hl.some(function (h) { return h.c === 'f'; }) ? 'fix' : 'hl'); };
function notesSheet(tab) {
  var st = bk(book), fixes = st.hl.filter(function (h) { return h.c === 'f'; }), hls = st.hl.filter(function (h) { return h.c !== 'f'; });
  var h = '<h2>Notes &amp; highlights<button class="x">×</button></h2><div class="row" style="margin-bottom:6px">' +
    '<button class="chip' + (tab === 'fix' ? ' on' : '') + '" data-a="tab:fix">✏️ Corrections (' + fixes.length + ')</button>' +
    '<button class="chip' + (tab === 'hl' ? ' on' : '') + '" data-a="tab:hl">Highlights (' + hls.length + ')</button>' +
    '<button class="chip' + (tab === 'bm' ? ' on' : '') + '" data-a="tab:bm">Bookmarks (' + st.bm.length + ')</button>' +
    '<button class="chip' + (tab === 'clips' ? ' on' : '') + '" data-a="tab:clips">🎧 Moments (' + (st.clips || []).length + ')</button></div>';
  if (tab === 'fix') h += '<div class="row" style="margin-bottom:6px"><button class="chip" data-a="pagefix">＋ Correction on this page</button>' + (fixes.length ? '<button class="chip" data-a="sharefix">📤 Share corrections</button><button class="chip" data-a="delfix" id="delFix">🗑 Delete all</button>' : '') + '</div>';
  else if (tab === 'hl') h += '<div class="row" style="margin-bottom:6px"><button class="chip" data-a="export">⇩ Save as text</button></div>';
  var items = (tab === 'fix' ? fixes : tab === 'hl' ? hls : tab === 'clips' ? (st.clips || []) : st.bm).slice().sort(function (x, y) { return x.s - y.s || (x.t != null ? x.t - y.t : x.a != null ? x.a - y.a : x.w - y.w); });
  if (!items.length && tab === 'clips') h += '<div class="m" style="color:#9aa6bf;padding:14px 2px">Nothing yet. While listening, tap 🔖 in the player to save the moment, with a note if you like.</div>';
  else if (!items.length) h += '<div class="m" style="color:#9aa6bf;padding:14px 2px">' + (tab === 'fix' ? 'No corrections yet. Press and hold a word, drag over the wrong part, then tap ✏️ Fix — or use ＋ Correction on this page.' : tab === 'hl' ? 'Nothing yet. Press and hold a word, drag to choose the text, then pick a color.' : 'Nothing yet. Tap the middle of a page, then 🔖.') + '</div>';
  items.forEach(function (m, i) {
    var S = secs[m.s] || {}, col = m.c && m.c !== 'f' ? COLORS.filter(function (c) { return c[0] === m.c; })[0][1] : null;
    if (tab === 'clips') { h += '<button class="li" data-a="go:' + i + '"><div class="k">' + esc(S.label || S.title || '') + (m.t ? ' · ' + fmtT(m.t) : '') + '</div>🎧 “' + esc(String(m.text).replace(/^[“"]/, '')) + '…”' + (m.note ? '<div class="m">✎ ' + esc(m.note) + '</div>' : '') + '</button>'; return; }
    h += '<button class="li" data-a="go:' + i + '"><div class="k">' + esc(S.label || S.title || '') + '</div>' + (m.c === 'f' ? '✏️ ' : col ? '<span class="sw" style="background:' + col + '"></span>' : '🔖 ') + '“' + esc(m.text) + '”' + (m.note ? '<div class="m">' + (m.c === 'f' ? '→ ' : '✎ ') + esc(m.note) + '</div>' : '') + '</button>';
  });
  sheet(h, function (a) {
    if (a.indexOf('tab:') === 0) return notesSheet(a.slice(4));
    if (a === 'export') return exportNotes();
    if (a === 'sharefix') return shareFixes();
    // 🗑 Delete all corrections in this book (owner, Dec 20 2026: clear the fixed ones at once). Two taps, so one slip can't wipe them.
    if (a === 'delfix') {
      var b = $('delFix');
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to delete ' + fixes.length; b.style.background = '#b4532a'; b.style.color = '#fff'; setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.textContent = '🗑 Delete all'; b.style.background = b.style.color = ''; } }, 4000); return; }
      st.hl = st.hl.filter(function (x) { return x.c !== 'f'; }); save(); paintHl(); toast('Deleted ' + fixes.length + ' correction' + (fixes.length === 1 ? '' : 's')); return notesSheet('fix');
    }
    if (a === 'pagefix') { var w = firstWordOnPage(), e = Math.min(W.length - 1, w + 11); if (!W.length) { toast('Turn to a page with story text first'); return; } return noteEditor(null, w, e, W.slice(w, e + 1).map(function (x) { return x.textContent; }).join(' ') + '…', true); }
    if (a.indexOf('go:') === 0) { var m = items[+a.slice(3)]; if (tab === 'clips') { clipNote(m, false); return; } closeSheet(); goJump(m.s, m.a != null ? m.a : m.w); }
  });
}
function fixesText() {
  var st = bk(book), out = 'Corrections for “' + B.title + '”\n\n', n = 0;
  st.hl.filter(function (h) { return h.c === 'f'; }).sort(function (x, y) { return x.s - y.s || x.a - y.a; }).forEach(function (h) {
    var S = secs[h.s] || {}; n++;
    out += n + '. [' + (S.label ? S.label + ' · ' : '') + (S.title || '') + ']\n   Text: “' + h.text + '”\n   Change: ' + (h.note || '(no details)') + (h.nar ? '\n   Narration: ' + h.nar : '') + '\n\n';
  });
  return out;
}
function shareFixes() {
  var t = fixesText();
  if (A && A.shareText) A.shareText('Corrections: ' + B.title, t); else { copy(t); toast('Copied the corrections'); }
}
function exportNotes() {
  var st = bk(book), out = B.title + ' — notes and highlights\n' + (B.author || '') + '\n\n';
  st.hl.slice().sort(function (x, y) { return x.s - y.s || x.a - y.a; }).forEach(function (h) { var S = secs[h.s] || {}; out += '[' + (S.label || S.title) + '] “' + h.text + '”' + (h.note ? '\n   Note: ' + h.note : '') + '\n\n'; });
  download(new Blob([out], { type: 'text/plain' }), B.title + ' - notes.txt');
}
function download(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

// ================= Contents, search, text settings =================
$('cToc').onclick = function () {
  chrome(false);
  var h = '<h2>Contents<button class="x">×</button></h2>';
  secs.forEach(function (S, i) { if (S.hide) return; h += '<button class="li' + (i === cur.s ? ' cur' : '') + '" data-a="' + i + '">' + (S.label ? '<div class="k">' + esc(S.label) + '</div>' : '') + esc(S.lock ? '🔒 Opens when you finish ' + (S.lock.after || 'the part before it') : S.title) + '</button>'; });
  sheet(h, function (a) { closeSheet(); markJump(); showSec(+a, 0); showJumpBack(); userMoved(); });
};
var secCache = {};
function secTextWords(s) {
  if (secCache[s]) return secCache[s];
  var d = document.createElement('div'); d.innerHTML = secHtml(s); wrapWords(d);
  return (secCache[s] = Array.prototype.map.call(d.querySelectorAll('.w'), function (w) { return w.textContent; }));
}
$('cSearch').onclick = function () {
  chrome(false);
  sheet('<h2>Search this book<button class="x">×</button></h2><input type="search" id="q" placeholder="A word or phrase" enterkeyhint="search"><div id="qr" style="margin-top:8px"></div>', function (a) {
    if (a.indexOf('r:') === 0) { var p = a.slice(2).split(','); closeSheet(); goJump(+p[0], +p[1]); setTimeout(function () { var w = W[+p[1]]; if (w) { w.classList.add('found'); setTimeout(function () { w.classList.remove('found'); }, 2500); } }, 350); }
  });
  var q = $('q'); setTimeout(function () { q.focus(); }, 150);
  q.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
  q.addEventListener('search', run);
  function norm(t) { return t.toLowerCase().replace(/[“”"’'.,!?;:()—–-]/g, ''); }
  function run() {
    var terms = norm(q.value).split(/\s+/).filter(Boolean); if (!terms.length) return;
    var res = [], h = '', phrase = terms.join(' ');
    for (var s = 0; s < secs.length && res.length < 150; s++) {
      if (secs[s].lock) continue;
      var ws = secTextWords(s), nw = ws.map(norm);
      for (var i = 0; i + terms.length <= ws.length; i++) {
        var ok = nw.slice(i, i + terms.length).join(' ').indexOf(phrase) >= 0;
        if (ok) res.push([s, i]);
      }
    }
    res.slice(0, 150).forEach(function (r) {
      var ws = secTextWords(r[0]), S = secs[r[0]];
      var snip = esc(ws.slice(Math.max(0, r[1] - 7), r[1]).join(' ')) + ' <mark class="sr">' + esc(ws.slice(r[1], r[1] + terms.length).join(' ')) + '</mark> ' + esc(ws.slice(r[1] + terms.length, r[1] + terms.length + 9).join(' '));
      h += '<button class="li" data-a="r:' + r[0] + ',' + r[1] + '"><div class="k">' + esc(S.label || S.title) + '</div>…' + snip + '…</button>';
    });
    $('qr').innerHTML = res.length ? '<div class="m" style="color:#9aa6bf">' + res.length + (res.length >= 150 ? '+' : '') + ' found</div>' + h : '<div class="m" style="color:#9aa6bf">Nothing found.</div>';
  }
};
$('cAa').onclick = function () { chrome(false); aaSheet(); };
function aaSheet() {
  var s = db.set;
  function chips(key, opts) { return '<div class="row">' + opts.map(function (o) { return '<button class="chip' + (s[key] === o[0] ? ' on' : '') + '" data-a="' + key + ':' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
  var br = s.bright == null || s.bright < 0 ? -1 : s.bright;
  sheet('<h2>Text &amp; display<button class="x">×</button></h2>' +
    '<h3>Size</h3><div class="row"><button class="chip" data-a="size:-">A−</button><div style="flex:1;text-align:center;font-weight:700">' + s.size + '</div><button class="chip" data-a="size:+">A+</button></div>' +
    '<h3>Page color</h3>' + chips('theme', [['white', 'White'], ['sepia', 'Sepia'], ['gray', 'Gray'], ['night', 'Night']]) +
    '<div style="height:6px"></div>' + chips('autoNight', [[false, 'Keep this color'], [true, '🌙 Night after sunset']]) +
    '<h3>Font</h3><div class="row fonts">' + [['serif', 'Georgia'], ['literata', 'Literata'], ['sans', 'Clean'], ['atkinson', 'Hyperlegible'], ['dyslexic', 'OpenDyslexic']].map(function (o) { return '<button class="chip' + (s.font === o[0] ? ' on' : '') + '" data-a="font:' + o[0] + '" style="font-family:' + FONTS[o[0]].replace(/"/g, '&quot;') + '">' + o[1] + '</button>'; }).join('') + '</div>' +
    '<div style="height:6px"></div>' + chips('bold', [[false, 'Regular'], [true, '<b>Bold</b>']]) +
    '<h3>Line spacing</h3>' + chips('lh', [[1.4, 'Tight'], [1.6, 'Normal'], [1.85, 'Loose'], [2.1, 'Extra']]) +
    '<h3>Margins</h3>' + chips('mar', [[14, 'Narrow'], [22, 'Normal'], [34, 'Wide']]) +
    '<h3>Layout</h3>' + chips('justify', [[true, 'Justified'], [false, 'Ragged right']]) + '<div style="height:6px"></div>' + chips('two', [[true, '📖📖 Two pages when sideways'], [false, 'One page']]) +
    '<h3>Brightness</h3><div class="row"><button class="chip' + (br < 0 ? ' on' : '') + '" data-a="bright:auto">Phone setting</button><input type="range" id="aaBr" min="1" max="100" value="' + (br < 0 ? 60 : Math.round(br * 100)) + '" style="flex:1"></div>' +
    '<h3>Warm light</h3><div class="row"><span style="font-size:13px;color:#9aa6bf">Off</span><input type="range" id="aaWarm" min="0" max="100" value="' + (s.warm || 0) + '" style="flex:1"><span style="font-size:13px;color:#e8a04b">Warm</span></div>' +
    '<h3>Screen</h3>' + chips('keepOn', [['sys', 'Phone setting'], ['10', 'Stay on 10 min'], ['30', 'Stay on 30 min'], ['always', 'Always on']]) +
    '<h3>Page turn · this book</h3><div class="row">' + [['curl', '📄 Page curl'], ['slide', '➡️ Slide']].map(function (o) { return '<button class="chip' + ((curlOn() ? 'curl' : 'slide') === o[0] ? ' on' : '') + '" data-a="turn:' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
    '<h3>Turning pages</h3>' + chips('vol', [[false, 'Tap or swipe'], [true, '🔊 Volume buttons too']]) +
    '<h3>Bottom of the page</h3>' + chips('bot', [['chap', 'Time left in chapter'], ['book', 'Time left in book'], ['page', 'Page number'], ['off', 'Nothing']]) +
    '<h3>While listening</h3>' + chips('words', [[true, 'Highlight each word'], [false, 'Highlight the paragraph']]) + '<div style="height:6px"></div>' + chips('follow', [[true, 'Turn pages with the voice'], [false, "Don't turn pages"]]),
    function (a) {
      var p = a.split(':'), k = p[0], v = p[1];
      if (k === 'turn') { bk(book).turn = v; save(); var sc0 = $('sheet').scrollTop; aaSheet(); $('sheet').scrollTop = sc0; return; }
      if (k === 'size') s.size = Math.max(14, Math.min(34, s.size + (v === '+' ? 1 : -1)));
      else if (k === 'bright') { s.bright = -1; }
      else if (k === 'lh' || k === 'mar') s[k] = +v; else if (k === 'justify' || k === 'follow' || k === 'words' || k === 'two' || k === 'vol' || k === 'bold' || k === 'autoNight') s[k] = v === 'true'; else s[k] = v;
      save(); var w = firstWordOnPage(); applySet(); relayout(w); speakMark(); volSync(); keepAwake(true); var sc = $('sheet').scrollTop; aaSheet(); $('sheet').scrollTop = sc;
    });
  $('aaBr').oninput = function () { s.bright = this.value / 100; applyBright(); var c = $('sheet').querySelector('[data-a="bright:auto"]'); if (c) c.classList.remove('on'); };
  $('aaBr').onchange = function () { save(); };
  $('aaWarm').oninput = function () { s.warm = +this.value; $('warm').style.opacity = Math.min(0.55, s.warm / 100 * 0.55); };
  $('aaWarm').onchange = function () { save(); };
}

// ================= Sheets =================
var sheetCb = null;
function sheet(html, cb) { $('sheet').innerHTML = html; sheetCb = cb; $('sheetWrap').classList.add('open'); }
function closeSheet() { $('sheetWrap').classList.remove('open'); sheetCb = null; }
$('sheetWrap').addEventListener('click', function (e) {
  if (e.target === this || e.target.classList.contains('x')) { closeSheet(); return; }
  var b = e.target.closest('[data-a]'); if (b && sheetCb) sheetCb(b.dataset.a);
});
window.handleAndroidBack = function () {
  if (flip && !$('sheetWrap').classList.contains('open')) { flipEnd(false); return true; }
  if ($('castBig').classList.contains('on')) { $('castBig').classList.remove('on'); return true; }
  var app = document.getElementById('appSheetWrap'); if (app && app.classList.contains('open')) { app.classList.remove('open'); return true; }
  if ($('sheetWrap').classList.contains('open')) { closeSheet(); return true; }
  if ($('tv').classList.contains('on')) { closeTrailer(); return true; }
  if ($('lm').classList.contains('on')) { closePlayer(); return true; }
  if ($('selbar').classList.contains('on')) { window.getSelection().removeAllRanges(); hideSel(); return true; }
  if ($('chrome').classList.contains('on')) { chrome(false); return true; }
  if (!$('rd').classList.contains('hide')) { closeBook(); return true; }
  if (!$('ideas').classList.contains('hide')) { showIdeas(false); return true; }
  return false;
};

// ================= Listening (with follow-along) =================
// Items = what the voice reads, in order: [id "s:h" (chapter heading) or "s:p" (paragraph p of section s), text].
// Recorded narration also has, per item, the chapter file and the time it starts there.
var items = [], itemIdx = {}, rec = null, st = { active: false }, poll = 0, suspendUntil = 0, sleepMode = 0;
// 🎙 Narrations (Dec 19 2026, owner: "give the listener options: Mike's voice alone, a female voice alone, or all the
// character voices"): book.json may list B.narrations = [{id, name}], the first being the chapters' own audio (full
// cast); a chapter carries the others in chapter.voices[id] = {audio, sync, wt}. The choice is kept per book (bk().nar).
function narList() { return (B && B.narrations && B.narrations.length) ? B.narrations : [{ id: 'cast', name: (B && B.narrator) || 'Narrator' }]; }
function nar() { var n = narList(), id = book && bk(book).nar; return n.some(function (x) { return x.id === id; }) ? id : n[0].id; }
function narName() { var id = nar(); return (narList().filter(function (x) { return x.id === id; })[0] || {}).name || 'Narrator'; }
function AV(S) { var d = (S && S.d) || {}, id = nar(); return (id !== narList()[0].id && d.voices && d.voices[id] && d.voices[id].audio) ? d.voices[id] : d; }
function hasAudio() { return (B.chapters || []).some(function (c) { return c.audio && c.sync && c.sync.length; }); }
function canListen() { return !!B && !B.pdf; }
// Dec 20 2026 (owner: "remove the phone voice, it will never be used"): a book with a recording always plays a recording;
// the phone voice is only the fallback for a book that has none.
function useRec() { return hasAudio(); }
function buildItems() {
  items = []; itemIdx = {}; rec = null;
  var paraText = function (s) { var out = [], pi = 0; (secs[s].d.blocks || []).forEach(function (b) { if (b.t === 'p') out[pi++] = plain(b.h); }); return out; };
  if (useRec()) {
    rec = { files: [], fidx: [], times: [] };
    secs.forEach(function (S, s) {
      var V = AV(S);
      if (S.kind !== 'ch' || S.lock || !V.audio || !V.sync) return;
      var f = rec.files.length; rec.files.push(A.bookDir(book) + V.audio);
      var pt = paraText(s), seenP = false;
      V.sync.forEach(function (x) {
        var m = x[0], id = s + ':' + (m === 'h' ? (seenP ? 'end' : 'h') : m);
        if (m !== 'h') seenP = true;
        items.push([id, m === 'h' ? S.title : (pt[m] || '')]); rec.fidx.push(f); rec.times.push(x[1]);
      });
    });
  } else {
    secs.forEach(function (S, s) {
      if (S.kind === 'cast' || S.kind === 'cover' || S.lock) return;
      items.push([s + ':h', (S.label ? S.label + '. ' : '') + S.title + '.']);
      paraText(s).forEach(function (t, p) { items.push([s + ':' + p, t]); });
    });
  }
  items.forEach(function (it, i) { if (itemIdx[it[0]] == null) itemIdx[it[0]] = i; });
}
function startFrom(spanOrNull) {
  var s = cur.s, p = null;
  var w = spanOrNull || W[firstWordOnPage()];
  var para = w && w.closest('p[data-p]'); if (para) p = +para.dataset.p;
  if (p == null) { var fp = $('flow').querySelector('p[data-p]'); p = cur.page === 0 ? 'h' : fp ? +fp.dataset.p : 'h'; }
  if (cur.page === 0 && !spanOrNull) p = 'h';
  var k = itemIdx[s + ':' + p];
  if (k == null) { for (var i = 0; i < items.length; i++) if (+items[i][0].split(':')[0] >= s) { k = i; break; } }
  return k == null ? 0 : k;
}
var playBook = null;
function startListen(span, startK) {
  if (!A) return;
  if (B && B.pdf) { toast('A PDF can’t be read aloud.'); return; }
  playBook = book;
  buildItems();
  if (!items.length) { toast('Nothing to read in this book.'); return; }
  var k = startK != null ? startK : startFrom(span), S = secs[+items[k][0].split(':')[0]];
  var o = { items: items, start: k, title: B.title, sub: (S.label ? S.label + ' · ' : '') + S.title, rate: db.set.rate, gap: 250, book: book, cover: B.cover ? A.bookDir(book) + B.cover : '' };
  if (rec) { o.files = rec.files; o.fidx = rec.fidx; o.times = rec.times; }
  A.audioPlay(JSON.stringify(o));
  suspendUntil = 0; showPlayer(true); startPoll();
}
function cmd(a) { if (A) A.audioCmd(a); }
function playing() { return !!(st && st.active && st.playing); }
function showPlayer(on) {
  $('pl').classList.toggle('on', on); $('rd').classList.toggle('listening', on);
  if (!on) return;
  $('plT').textContent = B ? B.title : '';
  $('plRate').textContent = (db.set.rate || 1) + '×';
  $('plVoice').textContent = useRec() ? '🎙 ' + narName() : '📱 Phone voice';
  $('plVoice').style.display = useRec() && narList().length < 2 ? 'none' : '';   // one narrator: nothing to switch
  $('plSleep').textContent = sleepMode === 0 ? '🌙 Sleep' : sleepMode === -1 ? '🌙 End of chapter' : '🌙 ' + sleepMode + ' min';
  $('plFollow').textContent = db.set.follow ? '👁 Follow: on' : '👁 Follow: off';
}
$('plP').onclick = function () { cmd(playing() ? 'pause' : 'resume'); };
$('plB').onclick = function () { cmd('back15'); };
$('plF').onclick = function () { cmd('fwd15'); };
$('plClip').onclick = function () { saveClip(); };
$('lmClip').onclick = function () { saveClip(); };
$('plX').onclick = function () { cmd('stop'); showPlayer(false); clearSpeak(); };
$('plRate').onclick = function () { var r = [0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2], i = r.indexOf(db.set.rate); db.set.rate = r[(i + 1) % r.length]; save(); if (A) A.audioPlay(JSON.stringify({ rate: db.set.rate })); showPlayer(true); };
$('plVoice').onclick = function () {
  if (!hasAudio()) { toast('This book has no recording, so the phone reads it.'); return; }
  // cycle through the book's recorded narrations
  var n = narList(), i = n.map(function (x) { return x.id; }).indexOf(nar());
  if (n.length < 2) { toast('This book has one narrator.'); return; }
  bk(book).nar = n[(i + 1) % n.length].id; db.set.voice = 'rec';
  save();
  var was = playing(); var at = W[firstWordOnPage()];
  if (speakEl) at = speakEl.querySelector ? speakEl.querySelector('.w') || at : at;
  if (st.active) { startListen(at); if (!was) cmd('pause'); }
  showPlayer(true); toast(useRec() ? 'Narrator: ' + narName() : 'Phone voice');
};
$('plSleep').onclick = function () {
  var opts = [0, 15, 30, 45, 60, -1], i = opts.indexOf(sleepMode); sleepMode = opts[(i + 1) % opts.length];
  if (A) A.audioPlay(JSON.stringify({ sleep: sleepMode > 0 ? sleepMode : 0 }));
  showPlayer(true); toast(sleepMode === 0 ? 'Sleep timer off' : sleepMode === -1 ? 'Stops at the end of this chapter' : 'Stops in ' + sleepMode + ' minutes. Shake the phone to start the timer over.', 3500);
};
$('plFollow').onclick = function () { db.set.follow = !db.set.follow; save(); showPlayer(true); if (db.set.follow) { suspendUntil = 0; followNow(); } };
$('back2').onclick = function () { suspendUntil = 0; $('back2').classList.remove('on'); followNow(); };
// Turning the page while listening moves the voice to the new page (owner, Dec 15 2026).
var moveT = 0;
var wantIdx = null, wantUntil = 0;
function userMoved() {
  if (flip || !playing()) return;
  suspendUntil = Date.now() + 4000; $('back2').classList.remove('on');
  clearTimeout(moveT); moveT = setTimeout(audioToPage, 450);
}
function audioToPage() {
  if (!playing() || !items.length) return;
  var w = firstWordOnPage(), sp = W[w], s = cur.s, k = null, ms = 0;
  var para = sp && sp.closest('p[data-p]');
  if (cur.page === 0 || !para) k = itemIdx[s + ':h'];
  if (k == null && para) {
    var p = +para.dataset.p, first = +para.querySelector('.w').dataset.i;
    k = itemIdx[s + ':' + p];
    if (k != null && w > first) {
      var wt = rec ? wtOf(k) : null;
      if (wt) { var o = +sp.dataset.o; ms = 0; for (var j = 0; j < wt.length; j++) if (wt[j][0] <= o) ms = Math.max(0, wt[j][1] - rec.times[k]); }
      else if (rec) {   // start part-way into the paragraph, at this page's first word
        var t0 = rec.times[k], t1 = (k + 1 < rec.times.length && rec.fidx[k + 1] === rec.fidx[k]) ? rec.times[k + 1] - 550 : t0 + items[k][1].length * 62;
        ms = Math.max(0, Math.round((t1 - t0) * (+sp.dataset.o) / Math.max(1, items[k][1].length)));
      } else {     // phone voice reads whole paragraphs: take the next one if it starts on this page
        var nx = para.nextElementSibling; while (nx && !nx.matches('p[data-p]')) nx = nx.nextElementSibling;
        if (nx && pageOfWord(+nx.querySelector('.w').dataset.i) === cur.page) k = itemIdx[s + ':' + nx.dataset.p];
      }
    }
  }
  if (k == null) {   // a page with nothing read aloud (cover, cast): keep reading where the voice is; it waits for you to come back
    suspendUntil = Date.now() + 3600000; $('back2').classList.add('on'); return;
  }
  wantIdx = k; wantUntil = Date.now() + 5000; suspendUntil = Date.now() + 5000;
  if (A) A.audioPlay(JSON.stringify({ seek: k, ms: ms }));
}

var speakEl = null, readEl = null, atWord = null, lastSec = -1;
function clearSpeak() { if (speakEl) speakEl.classList.remove('speak'); if (readEl) readEl.classList.remove('read'); speakEl = readEl = atWord = null; }
function curItem() { return st && st.active && st.idx != null ? items[st.idx] : null; }
function speakMark() {
  clearSpeak();
  var it = curItem(); if (!it) return;
  var p = it[0].split(':'), s = +p[0]; if (s !== cur.s) return;
  speakEl = p[1] === 'h' ? $('hd') : p[1] === 'end' ? null : $('flow').querySelector('p[data-p="' + p[1] + '"]');
  if (speakEl) speakEl.classList.add('speak');
  markWord();
}
// Word start times per paragraph, when the book has them (chapter.wt = {paragraph: [[char offset, ms in the chapter file], …]}).
function wtOf(k) {
  var it = items[k]; if (!it) return null; var p = it[0].split(':'), S = secs[+p[0]];
  var wt = S && S.d && AV(S).wt; return wt && wt[p[1]] && wt[p[1]].length ? wt[p[1]] : null;
}
function markWord() {
  if (readEl) { readEl.classList.remove('read'); readEl = null; }
  atWord = null;
  // the spoken word is worked out even when only the paragraph is highlighted, so pages still turn mid-paragraph (Dec 27 2026)
  if (!speakEl || speakEl.id === 'hd') return;
  var ws = speakEl.querySelectorAll('.w'); if (!ws.length) return;
  var ch = -1, it = curItem(), len = it ? it[1].length : 0;
  var wt = st.rec && st.ms >= 0 && rec ? wtOf(st.idx) : null;
  if (wt) {   // exact word times from the recording check: last word that has started
    ch = wt[0][0]; for (var j = 0; j < wt.length; j++) { if (wt[j][1] <= st.ms + 80) ch = wt[j][0]; else break; }
  } else if (st.rec && st.ms >= 0 && rec) {
    var k = st.idx, t0 = rec.times[k], t1 = null;
    if (k + 1 < rec.times.length && rec.fidx[k + 1] === rec.fidx[k]) t1 = rec.times[k + 1] - 550;
    if (t1 == null || t1 <= t0) t1 = t0 + len * 62;
    ch = Math.max(0, Math.min(1, (st.ms - t0) / (t1 - t0))) * len;
  } else if (st.word >= 0) ch = st.word;
  if (ch < 0) return;
  var pick = ws[0];
  for (var i = 0; i < ws.length; i++) { if (+ws[i].dataset.o <= ch + 0.5) pick = ws[i]; else break; }
  atWord = pick;
  if (db.set.words) { readEl = pick; readEl.classList.add('read'); }
}
function followNow() {
  if (flip) return;
  if (wantIdx != null) { if (st && st.idx === wantIdx) { wantIdx = null; suspendUntil = 0; } else if (Date.now() < wantUntil) return; else { wantIdx = null; suspendUntil = Date.now() + 3600000; $('back2').classList.add('on'); return; } }
  var it = curItem(); if (!it || !db.set.follow || Date.now() < suspendUntil) return;
  $('back2').classList.remove('on');
  var s = +it[0].split(':')[0];
  if (s !== cur.s) { showSec(s, 0); }
  var el = atWord || readEl || speakEl; if (!el) return;
  var target = el.classList.contains('w') ? +el.dataset.i : (el.querySelector && el.querySelector('.w') ? +el.querySelector('.w').dataset.i : 0);
  var pg = pageOfWord(target); if (pg !== cur.page) goPage(pg);
}
window.BKA = {
  on: function (o) {
    st = o;
    if (o.ev === 'stopped' || o.ev === 'done') { clearSpeak(); showPlayer(false); stopPoll(); $('back2').classList.remove('on'); setTimeout(volSync, 50); if (o.ev === 'done' && book && B) stats().fin[book] = stats().fin[book] || { d: today(), t: B.title }; if (o.ev === 'done') { var L0 = B && B.locks && lockedList(bk(book))[0]; if (L0) unlock(L0); else toast('Finished reading. 📕'); } return; }
    if (o.ev === 'error' && o.msg) toast(o.msg, 3500);
    if (o.ev === 'sleep') toast('Sleep timer: paused. Shake the phone within a minute to keep listening.', 4000);
    if (o.ev === 'sleepext') toast('📳 Sleep timer started over');
    volSync();
    $('plP').textContent = o.playing ? '⏸' : '▶';
    var it = curItem();
    if (it) {
      var s = +it[0].split(':')[0], S = secs[s];
      $('plS').textContent = (S.label ? S.label + ' · ' : '') + S.title;
      if (lastSec >= 0 && s !== lastSec) {
        if (A) A.audioPlay(JSON.stringify({ sub: (S.label ? S.label + ' · ' : '') + S.title }));
        if (sleepMode === -1 && o.playing) { cmd('pause'); sleepMode = 0; showPlayer(true); toast('End of chapter: paused'); }
      }
      lastSec = s;
    }
    if (!$('rd').classList.contains('hide')) {
      if (it && +it[0].split(':')[0] === cur.s) speakMark(); else if (it && db.set.follow && !flip && wantIdx == null && Date.now() >= suspendUntil) { showSec(+it[0].split(':')[0], 0); }
      followNow();
    }
    if (o.playing) startPoll();
  }
};
function startPoll() { if (poll) return; poll = setInterval(function () { if (!A) return; try { var o = JSON.parse(A.audioState()); if (!o.active) { stopPoll(); return; } o.ev = 'tick'; var changed = !st || o.idx !== st.idx; st = o; $('plP').textContent = o.playing ? '⏸' : '▶'; if ($('rd').classList.contains('hide')) return; if (changed) BKA.on(o); else { markWord(); followNow(); } } catch (e) { } }, 250); }
function stopPoll() { clearInterval(poll); poll = 0; }

// ================= 🎧 Listening only (owner, Dec 16 2026: "just listen to the audiobook without the words") =================
var lmT = 0, lmDrag = false;
function fmtT(ms) { ms = Math.max(0, ms | 0); var s2 = Math.round(ms / 1000), h = Math.floor(s2 / 3600), m = Math.floor(s2 / 60) % 60, x = s2 % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
function openPlayer() {
  if (!B) return;
  var cov = B.cover ? iu(B.cover) : '';
  $('lmCover').src = cov; $('lmBg').style.backgroundImage = cov ? 'url("' + cov + '")' : 'none';
  $('lmTitle').textContent = B.title; $('lm').classList.add('on'); chrome(false); lmTick();
  clearInterval(lmT); lmT = setInterval(lmTick, 500);
  try { if (A && A.keepScreenOn) A.keepScreenOn(false); } catch (e) { }
}
function closePlayer() { $('lm').classList.remove('on'); clearInterval(lmT); lmT = 0; }
function lmTick() {
  var o = st; try { if (A) o = JSON.parse(A.audioState()); } catch (e) { }
  var it = o && o.active && o.idx != null ? items[o.idx] : null, S = it ? secs[+it[0].split(':')[0]] : null;
  $('lmCh').textContent = S ? (S.label ? S.label + ' · ' : '') + S.title : (o && o.active ? '' : 'Tap ▶ to start');
  $('lmPlay').textContent = o && o.active && o.playing ? '⏸' : '▶';
  $('lmRate').textContent = (db.set.rate || 1) + '×';
  $('lmSleep').textContent = o && o.sleepLeft > 0 ? '🌙 ' + Math.ceil(o.sleepLeft / 60000) + ' min' : sleepMode === -1 ? '🌙 End of story' : '🌙 Sleep';
  var dur = o && o.dur > 0 ? o.dur : 0, ms = o && o.ms >= 0 ? o.ms : 0;
  $('lmScrub').disabled = !dur;
  if (dur) { if (!lmDrag) $('lmScrub').value = Math.round(ms / dur * 1000); $('lmEl').textContent = fmtT(ms); $('lmLeft').textContent = '−' + fmtT(dur - ms); }
  else if (o && o.active && o.n) { $('lmScrub').value = Math.round(o.idx / o.n * 1000); $('lmEl').textContent = 'Paragraph ' + (o.idx + 1); $('lmLeft').textContent = 'of ' + o.n; }
  else { $('lmEl').textContent = ''; $('lmLeft').textContent = ''; }
}
function storyStarts() { var r = []; items.forEach(function (it, k) { var s0 = +it[0].split(':')[0]; if (!r.length || +items[r[r.length - 1]][0].split(':')[0] !== s0) r.push(k); }); return r; }
function jumpStory(dir1) {
  if (!st || !st.active) { startListen(); return; }
  var starts = storyStarts(), cur0 = 0; for (var i = 0; i < starts.length; i++) if (starts[i] <= st.idx) cur0 = i;
  var t = dir1 < 0 ? (st.ms > 0 && rec && st.ms - rec.times[starts[cur0]] > 8000 ? cur0 : cur0 - 1) : cur0 + 1;   // ⏮ = start of this story, or the one before if just started
  if (t < 0 || t >= starts.length) return;
  A.audioPlay(JSON.stringify({ seek: starts[t] })); setTimeout(lmTick, 400);
}
$('lmBack').onclick = closePlayer;
$('lmRead').onclick = function () { closePlayer(); suspendUntil = 0; wantIdx = null; followNow(); };
$('lmPlay').onclick = function () { if (st && st.active) cmd(playing() ? 'pause' : 'resume'); else startListen(); setTimeout(lmTick, 300); };
$('lmB15').onclick = function () { cmd('back15'); setTimeout(lmTick, 300); };
$('lmF15').onclick = function () { cmd('fwd15'); setTimeout(lmTick, 300); };
$('lmPrev').onclick = function () { jumpStory(-1); };
$('lmNext').onclick = function () { jumpStory(1); };
$('lmRate').onclick = function () { $('plRate').onclick(); lmTick(); };
$('lmSleep').onclick = function () { $('plSleep').onclick(); lmTick(); };
$('lmScrub').addEventListener('input', function () { lmDrag = true; });
$('lmScrub').addEventListener('change', function () {
  lmDrag = false; var o = JSON.parse(A.audioState()); if (o.dur > 0) A.audioPlay(JSON.stringify({ seekMs: Math.round(this.value / 1000 * o.dur) })); setTimeout(lmTick, 300);
});
$('lmToc').onclick = function () {
  var starts = storyStarts(), h = '<h2>Stories<button class="x">×</button></h2>';
  starts.forEach(function (k, i) { var S = secs[+items[k][0].split(':')[0]]; h += '<button class="li" data-a="' + k + '">' + (S.label ? '<div class="k">' + esc(S.label) + '</div>' : '') + esc(S.title) + '</button>'; });
  sheet(h, function (a) { closeSheet(); if (st && st.active) A.audioPlay(JSON.stringify({ seek: +a })); else { playBook = book; buildItems(); var o = { items: items, start: +a, title: B.title, sub: '', rate: db.set.rate, gap: 250, book: book, cover: B.cover ? A.bookDir(book) + B.cover : '' }; if (rec) { o.files = rec.files; o.fidx = rec.fidx; o.times = rec.times; } A.audioPlay(JSON.stringify(o)); showPlayer(true); startPoll(); } setTimeout(lmTick, 400); });
};
$('cPlayer').onclick = function () { if (!(st && st.active)) startListen(); openPlayer(); };

// ================= Backup of notes and positions (App menu) =================
window.HR = { exportJson: function () { download(new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' }), 'bookshelf-notes-' + new Date().toISOString().slice(0, 10) + '.json'); } };
$('importFile').addEventListener('change', function () {
  var f = this.files[0]; if (!f) return; var r = new FileReader();
  r.onload = function () { try { var d = JSON.parse(r.result); if (!d.books) throw 0; db.books = Object.assign(db.books, d.books); db.set = Object.assign(db.set, d.set || {}); save(); renderLib(); toast('Notes and reading spots restored'); } catch (e) { toast("That isn't a Bookshelf backup"); } };
  r.readAsText(f); this.value = '';
});

// ================= ✨ Kindle-style extras (Dec 23 2026, owner: "add them all") =================
// Library sort/search and series; time left, book page numbers, jump back; two pages sideways; volume keys; fonts,
// brightness, warm light, night after sunset, keep the screen on; dictionary; X-Ray; audio moments; reading stats;
// quote pictures; phone-to-phone sync; EPUB and PDF books.

// ---- Library: sort, search, series ----
var SORTS = { recent: 'Recent', title: 'Title', author: 'Author', series: 'Series' };
var NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
var SERIES_NUM = { 'murder-at-the-village': 1, 'commonplace-book': 2, 'storm-wall': 3, 'false-witness': 4 };
function seriesInfo(b) {
  var s = (b.series || '').trim(), idx = parseFloat(b.seriesIndex) || 0, name = s;
  var m = s.match(/^(.*?)\s*[—–-]+\s*Books?\s+(.+)$/i);
  if (m) { name = m[1].trim(); if (!idx) { var w = m[2].trim().toLowerCase(); idx = /,|\band\b/.test(w) ? 0 : (NUMW[w] || parseFloat(w) || 0); } }
  // The book number you pick (long-press → 🔢 Number in the series) wins, then the known order of the Cindy Sizemore books
  // (Dec 24 2026, owner: "The Storm Wall is the next book in the series" — some .book files carried an old number).
  var o = db.books && db.books[b.id] && db.books[b.id].sidx;
  if (o != null) idx = +o || 0; else if (name && SERIES_NUM[b.id]) idx = SERIES_NUM[b.id];
  return { name: name, idx: idx };
}
function sortKeyTitle(t) { return String(t || '').toLowerCase().replace(/^(the|a|an)\s+/, ''); }
function sortBooks(L) {
  var m = db.set.sort || 'recent', at = function (b) { return (db.books[b.id] || {}).at || b.added || 0; };
  return L.sort(function (a, b) {
    if (m === 'title') return sortKeyTitle(a.title).localeCompare(sortKeyTitle(b.title));
    if (m === 'author') { var la = String(a.author || '~').split(/\s+/).pop().toLowerCase(), lb = String(b.author || '~').split(/\s+/).pop().toLowerCase(); return la.localeCompare(lb) || sortKeyTitle(a.title).localeCompare(sortKeyTitle(b.title)); }
    if (m === 'series') { var sa = seriesInfo(a), sb = seriesInfo(b); return (sa.name ? 0 : 1) - (sb.name ? 0 : 1) || sa.name.localeCompare(sb.name) || (sa.idx || 99) - (sb.idx || 99) || sortKeyTitle(a.title).localeCompare(sortKeyTitle(b.title)); }
    return at(b) - at(a);
  });
}
$('libQ').addEventListener('input', renderLib);
$('libSort').addEventListener('click', function () {
  var k = Object.keys(SORTS), i = k.indexOf(db.set.sort || 'recent'); db.set.sort = k[(i + 1) % k.length]; save(); renderLib();
  toast('Sorted by ' + SORTS[db.set.sort].toLowerCase());
});
function nextSeriesHtml() {
  if (!B) return ''; var me = seriesInfo(B); if (!me.name || !me.idx) return '';
  var nx = books().filter(function (b) { var si = seriesInfo(b); return b.id !== book && si.name === me.name && si.idx > me.idx; }).sort(function (a, b) { return seriesInfo(a).idx - seriesInfo(b).idx; })[0];
  if (!nx) return '';
  return '<div class="nextser" data-nextbook="' + esc(nx.id) + '">' + (nx.cover ? '<img src="' + esc(vu(nx.cover, nx.added)) + '" alt="">' : '') +
    '<div><div class="k">Next in the series · Book ' + seriesInfo(nx).idx + '</div><div class="t">' + esc(nx.title) + '</div><span class="pill">Open ›</span></div></div>';
}

// ---- Fonts, theme after sunset, brightness, warm light ----
var FONTS = { serif: 'Georgia,"Noto Serif","Droid Serif",serif', literata: 'Literata,Georgia,serif', sans: 'system-ui,Roboto,sans-serif', atkinson: '"Atkinson Hyperlegible",system-ui,sans-serif', dyslexic: 'OpenDyslexic,system-ui,sans-serif' };
// Sunrise/sunset (NOAA's simple method) for Meridian, Idaho; good to a few minutes, which is all the night theme needs.
function sunTimes(d) {
  var lat = 43.61, lng = -116.39, rad = Math.PI / 180;
  var start = new Date(d.getFullYear(), 0, 0), N = Math.floor((d - start) / 86400000);
  function calc(rise) {
    var lngHour = lng / 15, t = N + ((rise ? 6 : 18) - lngHour) / 24, M = 0.9856 * t - 3.289;
    var L = (M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634 + 360) % 360;
    var RA = (Math.atan(0.91764 * Math.tan(L * rad)) / rad + 360) % 360; RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
    var sinDec = 0.39782 * Math.sin(L * rad), cosDec = Math.cos(Math.asin(sinDec));
    var cosH = (Math.cos(90.833 * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad)); if (cosH > 1 || cosH < -1) return null;
    var H = (rise ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad) / 15, T = H + RA - 0.06571 * t - 6.622, UT = ((T - lngHour) % 24 + 24) % 24;
    var r = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0)); r.setUTCMinutes(Math.round(UT * 60));
    if (r.getDate() !== d.getDate()) r.setDate(d.getDate()); return r;
  }
  return { rise: calc(true), set: calc(false) };
}
function isDark() { var now = new Date(), t = sunTimes(now); if (!t.rise || !t.set) return false; return now < t.rise || now > t.set; }
function themeNow() { return db.set.autoNight && isDark() ? 'night' : db.set.theme; }
setInterval(function () { if (!$('rd').classList.contains('hide') && db.set.autoNight) { var want = themeNow(), rd = $('rd'); if ((want === 'sepia' ? rd.classList.contains('night') || rd.classList.contains('gray') || rd.classList.contains('white') : !rd.classList.contains(want))) applySet(); } }, 60000);
function applyBright() { try { if (A && A.setBrightness) A.setBrightness(db.set.bright == null ? -1 : +db.set.bright); } catch (e) { } }

// ---- Keep the screen on while reading ----
var awakeT = 0, awakeOn = false;
function keepAwake(reading) {
  var m = db.set.keepOn || '10', want = reading && m !== 'sys';
  if (want !== awakeOn) { awakeOn = want; try { if (A && A.keepScreenOn) A.keepScreenOn(want); } catch (e) { } }
  clearTimeout(awakeT);
  if (want && m !== 'always') awakeT = setTimeout(function () { awakeOn = false; try { if (A && A.keepScreenOn) A.keepScreenOn(false); } catch (e) { } }, (+m || 10) * 60000);
}

// ---- Volume buttons turn pages (only in the reader, and not while the book is being read aloud) ----
window.BKV = function (d) { if ($('rd').classList.contains('hide') || $('sheetWrap').classList.contains('open')) return; if (d > 0) next(); else prev(); };
function volSync() { try { if (A && A.setVolumeKeys) A.setVolumeKeys(!!(db.set.vol && !$('rd').classList.contains('hide') && !playing())); } catch (e) { } }

// ---- Page numbers, time left, reading speed ----
var lastTurn = 0, lastAct = 0, jumpTurns = 0;
function bookPageInfo() {
  if (B && B.pdf) { var n0 = 0; for (var i0 = 0; i0 < cur.s; i0++) n0 += (secs[i0].d.blocks || []).length; return { n: Math.min(B.pages || 1, n0 + cur.page + 1), total: B.pages || 1 }; }
  var wpp = cur.pages > 2 && W.length ? Math.max(40, (secWords[cur.s] - 4) / cur.pages) : (db.set.wpp || 260);
  if (cur.pages > 2 && W.length) db.set.wpp = Math.round(wpp);
  var before = 0; for (var i = 0; i < cur.s; i++) before += secWords[i];
  var total = Math.max(1, Math.round(totalWords / wpp));
  return { n: Math.max(1, Math.min(total, Math.floor((before + firstWordOnPage()) / wpp) + 1)), total: total };
}
function minsTxt(m) { m = Math.max(0, Math.round(m)); if (m < 1) return 'Less than a minute'; if (m < 60) return m + ' min'; var h = Math.floor(m / 60), r = m % 60; return h + ' h' + (r ? ' ' + r + ' min' : ''); }
var BOTS = ['chap', 'book', 'page', 'off'], BOTN = { chap: 'time left in the chapter', book: 'time left in the book', page: 'page number', off: 'nothing' };
function bottomText(S, left, wpm, pct, bp) {
  var m = db.set.bot || 'chap';
  if (S.lock) return '';
  if (m === 'off') return '';
  if (m === 'page' || (B && B.pdf)) return 'Page ' + bp.n + ' of ' + bp.total;
  if (m === 'book') { var wl = totalWords * (1 - pct); return pct >= 0.999 ? 'Last page' : minsTxt(wl / wpm) + ' left in book'; }
  if (left === 0) return cur.s < secs.length - 1 ? 'Last page in chapter' : 'Last page';
  return minsTxt((secWords[cur.s] - 4) * (left / cur.pages) / wpm) + ' left in chapter';
}
$('bot').addEventListener('click', function () {
  var i = BOTS.indexOf(db.set.bot || 'chap'); db.set.bot = BOTS[(i + 1) % BOTS.length]; save(); afterTurn();
  toast('Bottom of the page shows the ' + BOTN[db.set.bot], 1600);
});
function turnStat() {
  var now = Date.now(); lastAct = now; jumpTurns++; if (jumpTurns > 3) $('jumpBack').classList.remove('on');
  if (!flip && !playing() && lastTurn && W.length && cur.pages) {
    var dt = (now - lastTurn) / 60000, wp = (secWords[cur.s] - 4) / cur.pages, smp = wp / dt;
    if (dt > 0.05 && dt < 6 && smp > 60 && smp < 1000) db.set.wpm = Math.round((db.set.wpm || 230) * 0.9 + smp * 0.1);
  }
  lastTurn = now; statDay().p++;
}

// ---- Jump and come back (contents, search, notes, the slider, X-Ray) ----
var jumpFrom = null, jumpT = 0;
function markJump() { if (!B) return; jumpFrom = { s: cur.s, w: firstWordOnPage(), pg: bookPageInfo().n }; jumpTurns = 0; }
function showJumpBack() {
  if (!jumpFrom) return; var b = $('jumpBack'); b.textContent = '↩ Back to page ' + jumpFrom.pg; b.classList.add('on');
  clearTimeout(jumpT); jumpT = setTimeout(function () { b.classList.remove('on'); }, 20000);
}
function goJump(s, w) { markJump(); go(s, w); showJumpBack(); }
$('jumpBack').onclick = function (e) { e.stopPropagation(); var j = jumpFrom; if (!j) return; markJump(); go(j.s, j.w); showJumpBack(); };

// ---- 📖 Dictionary (looked up online at dictionaryapi.dev, remembered on the phone) ----
function dictCache() { try { return JSON.parse(localStorage.getItem('bk_dict') || '{}'); } catch (e) { return {}; } }
function dictPut(k, v) { try { var c = dictCache(); c[k] = v; var ks = Object.keys(c); if (ks.length > 400) ks.slice(0, ks.length - 400).forEach(function (x) { delete c[x]; }); localStorage.setItem('bk_dict', JSON.stringify(c)); } catch (e) { } }
function fetchDef(w) {
  var tries = [w]; if (/ies$/.test(w)) tries.push(w.replace(/ies$/, 'y')); if (/es$/.test(w)) tries.push(w.slice(0, -2)); if (/s$/.test(w)) tries.push(w.slice(0, -1));
  if (/ed$/.test(w)) { tries.push(w.slice(0, -2)); tries.push(w.slice(0, -1)); } if (/ing$/.test(w)) { tries.push(w.slice(0, -3)); tries.push(w.slice(0, -3) + 'e'); } if (/ly$/.test(w)) tries.push(w.slice(0, -2));
  var c = dictCache(); for (var i = 0; i < tries.length; i++) if (c[tries[i]]) return Promise.resolve(c[tries[i]]);
  function one(i) {
    if (i >= tries.length) return Promise.resolve(null);
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    return fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(tries[i]), ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(t); return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.length) { dictPut(w, j); return j; } return one(i + 1); });
  }
  return one(0);
}
function define(raw) {
  var w = String(raw).trim().replace(/^[“”"‘’'(\[—–-]+|[“”"‘’'.,!?;:)\]—–…-]+$/g, '').replace(/['’]s$/i, '');
  if (!w) return; var key = w.toLowerCase(), who = personFor(w);
  sheet('<h2>' + esc(w) + '<button class="x">×</button></h2>' + (who ? '<button class="li xrayrow" data-a="xray"><div class="k">👤 In this book</div><b>' + esc(who.name) + '</b>' + (who.role ? ' — ' + esc(who.role) : '') + '<div class="m">See X-Ray ›</div></button>' : '') +
    '<div id="dictB" class="dict"><div class="m" style="color:#9aa6bf">Looking it up…</div></div>' +
    '<div class="row" style="margin-top:12px"><button class="chip" data-a="say">🔊 Say it</button><button class="chip" data-a="wiki">Wikipedia ↗</button><button class="chip" data-a="web">Search the web ↗</button></div>', function (a) {
      if (a === 'xray' && who) xraySheet(who);
      if (a === 'say') { var au = $('sheet').dataset.audio; if (au) { try { new Audio(au).play(); return; } catch (e) { } } if (A && A.ttsSpeak) A.ttsSpeak(w, 0.9); }
      if (a === 'wiki') location.href = 'https://en.wikipedia.org/wiki/Special:Search?search=' + encodeURIComponent(w);
      if (a === 'web') location.href = 'https://www.google.com/search?q=' + encodeURIComponent('define ' + w);
    });
  $('sheet').dataset.audio = '';
  fetchDef(key).then(function (j) {
    var el = $('dictB'); if (!el) return;
    if (!j) { el.innerHTML = '<div class="m" style="color:#9aa6bf">No dictionary entry for “' + esc(w) + '”' + (who ? '' : '. It may be a name or a place — try Wikipedia.') + '</div>'; return; }
    var h = '', ph = '';
    j.forEach(function (e) { if (!ph && e.phonetic) ph = e.phonetic; (e.phonetics || []).forEach(function (p) { if (!ph && p.text) ph = p.text; if (p.audio && !$('sheet').dataset.audio) $('sheet').dataset.audio = p.audio; }); });
    if (ph) h += '<div class="ph">' + esc(ph) + '</div>';
    var seen = 0;
    j.forEach(function (e) { (e.meanings || []).forEach(function (m) {
      if (seen >= 5) return; seen++;
      h += '<div class="pos">' + esc(m.partOfSpeech || '') + '</div><ol>' + (m.definitions || []).slice(0, 3).map(function (d) { return '<li>' + esc(d.definition) + (d.example ? '<div class="ex">“' + esc(d.example) + '”</div>' : '') + '</li>'; }).join('') + '</ol>';
      if (m.synonyms && m.synonyms.length) h += '<div class="syn">Similar: ' + esc(m.synonyms.slice(0, 6).join(', ')) + '</div>';
    }); });
    el.innerHTML = h;
  }).catch(function () { var el = $('dictB'); if (el) el.innerHTML = '<div class="m" style="color:#9aa6bf">Couldn’t reach the dictionary. Check your connection and try again.</div>'; });
}

// ---- 👤 X-Ray: who's who, from the book's cast page, and every place they're mentioned ----
var people = null;
var TITLES = { dr: 1, mr: 1, mrs: 1, ms: 1, miss: 1, detective: 1, det: 1, sheriff: 1, deputy: 1, officer: 1, pastor: 1, father: 1, aunt: 1, uncle: 1, the: 1, a: 1, captain: 1, sergeant: 1, sgt: 1, judge: 1, nurse: 1, chief: 1, agent: 1, lieutenant: 1, lt: 1, sister: 1, brother: 1, grandma: 1, grandpa: 1, mom: 1, dad: 1, and: 1, of: 1, jr: 1, sr: 1 };
function normW(x) { return String(x).toLowerCase().replace(/['’]s$/, '').replace(/[^a-z0-9\u00c0-\u024f-]/g, '').replace(/^-+|-+$/g, ''); }
function buildPeople() {
  people = []; var count = {};
  castSecs().forEach(function (S) { (S.d.rows || []).forEach(function (r) {
    if (r.length < 2) return;
    var base = String(r[0]).replace(/\([^)]*\)/g, ' ').replace(/[“”"]/g, ''), keys = [];
    base.split(/\s*(?:,|&|\band\b|\/)\s*/i).forEach(function (part) {
      var raw = part.split(/\s+/).filter(function (x) { return x && !TITLES[normW(x)]; }), t = raw.map(normW).filter(Boolean);
      if (!t.length) return;
      keys.push(t);
      if (t.length > 1) raw.forEach(function (x) { var n = normW(x); if (n.length >= 3 && /^[A-Z\u00c0-\u024f]/.test(x)) keys.push([n]); });   // a first or last name on its own, only if it's capitalized (a real name)
    });
    var p = { name: r[0], role: r[1] || '', pics: r[2] ? [].concat(r[2]) : [], keys: keys };
    keys.forEach(function (k) { if (k.length === 1) count[k[0]] = (count[k[0]] || 0) + 1; });
    people.push(p);
  }); });
  people.forEach(function (p) { p.keys = p.keys.filter(function (k) { return k.length > 1 || count[k[0]] === 1 || p.keys.length === 1; }); });   // a first or last name two people share only counts as the full name
  return people;
}
function hasKey(nw, k, i) { for (var j = 0; j < k.length; j++) if (nw[i + j] !== k[j]) return false; return true; }
function personFor(text) {
  if (!people) buildPeople(); if (!people.length) return null;
  var nw = String(text).split(/\s+/).map(normW).filter(Boolean), best = null, bl = 0;
  people.forEach(function (p) { p.keys.forEach(function (k) { for (var i = 0; i + k.length <= nw.length; i++) if (hasKey(nw, k, i) && k.length > bl) { best = p; bl = k.length; } }); });
  return best;
}
function selPerson() { if (!selRange || !W.length) return null; return personFor(W.slice(selRange.a, selRange.b + 1).map(function (w) { return w.textContent; }).join(' ')); }
function mentions(p, onlySec) {
  var out = [];
  for (var s = 0; s < secs.length; s++) {
    var S = secs[s]; if (S.lock || S.kind === 'cast' || S.kind === 'cover' || (onlySec != null && s !== onlySec)) continue;
    var nw = secTextWords(s).map(normW), last = -9;
    for (var i = 0; i < nw.length; i++) { for (var j = 0; j < p.keys.length; j++) { if (hasKey(nw, p.keys[j], i)) { if (i > last + 1) out.push([s, i, p.keys[j].length]); last = i + p.keys[j].length - 1; break; } } }
  }
  return out;
}
function xraySheet(p) {
  var all = mentions(p), here = all.filter(function (m) { return m[0] === cur.s; }).length, chs = {};
  all.forEach(function (m) { chs[m[0]] = (chs[m[0]] || 0) + 1; });
  var h = '<h2>👤 X-Ray<button class="x">×</button></h2><div class="xr">' + (p.pics.length ? '<div class="xp">' + p.pics.slice(0, 3).map(function (x) { return '<img src="' + esc(iu(x)) + '" alt="">'; }).join('') + '</div>' : '') +
    '<div><div class="xn">' + esc(p.name) + '</div><div class="xd">' + esc(p.role) + '</div><div class="m">Mentioned ' + all.length + ' time' + (all.length === 1 ? '' : 's') + ' in ' + Object.keys(chs).length + ' chapter' + (Object.keys(chs).length === 1 ? '' : 's') + (here ? ' · ' + here + ' in this chapter' : '') + '</div></div></div>';
  var lastS = -1;
  all.slice(0, 120).forEach(function (m) {
    var ws = secTextWords(m[0]), S = secs[m[0]];
    if (m[0] !== lastS) { h += '<div class="xch">' + esc((S.label ? S.label + ' · ' : '') + S.title) + ' <span>' + chs[m[0]] + '</span></div>'; lastS = m[0]; }
    h += '<button class="li" data-a="r:' + m[0] + ',' + m[1] + '">…' + esc(ws.slice(Math.max(0, m[1] - 8), m[1]).join(' ')) + ' <mark class="sr">' + esc(ws.slice(m[1], m[1] + m[2]).join(' ')) + '</mark> ' + esc(ws.slice(m[1] + m[2], m[1] + m[2] + 10).join(' ')) + '…</button>';
  });
  if (all.length > 120) h += '<div class="m" style="color:#9aa6bf;padding:8px 2px">…and ' + (all.length - 120) + ' more</div>';
  sheet(h, function (a) { if (a.indexOf('r:') === 0) { var q = a.slice(2).split(','); closeSheet(); goJump(+q[0], +q[1]); setTimeout(function () { var w = W[+q[1]]; if (w) { w.classList.add('found'); setTimeout(function () { w.classList.remove('found'); }, 2500); } }, 350); } });
}
function peopleHere() {
  if (!people) buildPeople();
  return people.map(function (p) { return [p, mentions(p, cur.s).length]; }).filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 14);
}

// ---- 📊 Reading stats ----
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function today(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function stats() { var s = db.stats || (db.stats = {}); s.days = s.days || {}; s.fin = s.fin || {}; s.goal = s.goal || 12; return s; }
function statDay(k) { var s = stats(); k = k || today(); return s.days[k] || (s.days[k] = { r: 0, l: 0, p: 0 }); }
var lastTick = Date.now();
setInterval(function () {
  var now = Date.now(), dt = Math.min(30, (now - lastTick) / 1000); lastTick = now;
  if (document.hidden || playing()) return;   // listening time is counted by the player itself, even with the screen off
  if (!$('rd').classList.contains('hide') && now - lastAct < 150000) { statDay().r += dt; save(); }
}, 15000);
function listenDays() { try { return A && A.listenDays ? JSON.parse(A.listenDays()) : {}; } catch (e) { return {}; } }
function dayTotals(k, L) { var d = stats().days[k] || { r: 0, l: 0, p: 0 }; return { r: d.r || 0, l: Math.max(d.l || 0, L[k] || 0), p: d.p || 0 }; }
function statsSheet() {
  var s = stats(), L = listenDays(), now = new Date(), t = dayTotals(today(), L), yr = String(now.getFullYear());
  var bars = '', maxM = 1, week = [];
  for (var i = 6; i >= 0; i--) { var d = new Date(now); d.setDate(d.getDate() - i); var k = today(d), x = dayTotals(k, L); week.push([d, x]); maxM = Math.max(maxM, (x.r + x.l) / 60); }
  week.forEach(function (w) { var r = w[1].r / 60, l = w[1].l / 60; bars += '<div class="sb"><div class="sbs"><i class="l" style="height:' + (l / maxM * 100) + '%"></i><i class="r" style="height:' + (r / maxM * 100) + '%"></i></div><div class="sbl">' + 'SMTWTFS'[w[0].getDay()] + '</div><div class="sbn">' + (r + l >= 1 ? Math.round(r + l) : '') + '</div></div>'; });
  var keys = {}; Object.keys(s.days).forEach(function (k) { keys[k] = 1; }); Object.keys(L).forEach(function (k) { keys[k] = 1; });
  var active = function (k) { var x = dayTotals(k, L); return x.r + x.l >= 60; };
  var streak = 0, d0 = new Date(now); if (!active(today(d0))) d0.setDate(d0.getDate() - 1);
  while (active(today(d0))) { streak++; d0.setDate(d0.getDate() - 1); }
  var best = 0, run = 0, prev = null; Object.keys(keys).sort().forEach(function (k) { if (!active(k)) return; var dd = new Date(k + 'T12:00:00'); run = prev && Math.round((dd - prev) / 86400000) === 1 ? run + 1 : 1; prev = dd; best = Math.max(best, run); });
  var yR = 0, yL = 0; Object.keys(keys).forEach(function (k) { if (k.indexOf(yr) === 0) { var x = dayTotals(k, L); yR += x.r; yL += x.l; } });
  var fin = Object.keys(s.fin).map(function (id) { var f = s.fin[id]; return typeof f === 'string' ? { d: f, t: id } : f; }).filter(function (f) { return f.d && f.d.indexOf(yr) === 0; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  var h = '<h2>📊 Your reading<button class="x">×</button></h2>' +
    '<div class="st3"><div><b>' + minsTxt((t.r) / 60).replace('Less than a minute', '0 min') + '</b>read today</div><div><b>' + minsTxt(t.l / 60).replace('Less than a minute', '0 min') + '</b>listened today</div><div><b>' + streak + '</b>day streak' + (best > streak ? ' · best ' + best : '') + '</div></div>' +
    '<h3>Last 7 days (minutes)</h3><div class="sbars">' + bars + '</div><div class="m" style="color:#9aa6bf;font-size:12px"><span class="key r"></span>Reading <span class="key l"></span>Listening</div>' +
    '<h3>' + yr + '</h3><div class="m">📚 ' + fin.length + ' of ' + s.goal + ' books finished</div><div class="bar" style="margin:6px 0 10px"><i style="width:' + Math.min(100, fin.length / s.goal * 100) + '%"></i></div>' +
    '<div class="m">⏱ ' + minsTxt(yR / 60).replace('Less than a minute', '0 min') + ' reading · 🎧 ' + minsTxt(yL / 60).replace('Less than a minute', '0 min') + ' listening</div>' +
    '<div class="m">⚡ About ' + Math.round(db.set.wpm || 230) + ' words a minute when you read</div>' +
    '<h3>Yearly goal</h3><div class="row">' + [6, 12, 24, 36, 52].map(function (g) { return '<button class="chip' + (s.goal === g ? ' on' : '') + '" data-a="goal:' + g + '">' + g + ' books</button>'; }).join('') + '</div>' +
    (fin.length ? '<h3>Finished this year</h3>' + fin.map(function (f) { return '<div class="m">✓ ' + esc(f.t) + ' <span style="color:#9aa6bf">· ' + esc(f.d.slice(5).replace('-', '/')) + '</span></div>'; }).join('') : '') +
    '<h3>Your other phone</h3><div class="m" style="color:#9aa6bf">Send your reading spots, highlights, notes, moments and ideas to your other phone. On that phone, open the file with Bookshelf (or tap ＋ and pick it). Nothing is removed on either phone.</div>' +
    '<div class="row" style="margin-top:8px"><button class="pill" data-a="sync">📤 Send to my other phone</button></div>';
  sheet(h, function (a) { if (a.indexOf('goal:') === 0) { s.goal = +a.slice(5); save(); statsSheet(); } if (a === 'sync') sendSync(); });
}
$('libStats').addEventListener('click', statsSheet);
if (A && A.watchPositions) { A.watchPositions(); document.addEventListener('visibilitychange', function () { if (!document.hidden) A.watchPositions(); }); }
if (A && A.watchStatus) { $('libWatch').style.display = ''; $('libWatch').addEventListener('click', function () { watchSheet(); }); }

// ---- 🔖 Audio moments ----
function saveClip() {
  if (!st || !st.active || st.idx == null || !items[st.idx]) { toast('Start listening first'); return; }
  var it = items[st.idx], s = +it[0].split(':')[0];
  var off = rec && st.rec && st.ms >= 0 ? Math.max(0, st.ms - rec.times[st.idx]) : 0;
  var c = { id: Date.now(), k: it[0], off: off, s: s, t: st.rec && st.ms >= 0 ? st.ms : 0, text: String(it[1]).slice(0, 140), nar: nar(), at: Date.now() };
  var b = bk(book); (b.clips = b.clips || []).push(c); save(); clipNote(c, true);
}
function clipNote(c, isNew) {
  var S = secs[c.s] || {};
  sheet('<h2>🔖 ' + (isNew ? 'Moment saved' : 'Moment') + '<button class="x">×</button></h2><div class="k" style="font:700 11px system-ui;letter-spacing:.12em;color:#e8b04b;text-transform:uppercase">' + esc((S.label ? S.label + ' · ' : '') + (S.title || '')) + (c.t ? ' · ' + fmtT(c.t) : '') + '</div>' +
    '<div style="font-family:Georgia,serif;margin:6px 0 10px;color:#cdd5e6">“' + esc(String(c.text).replace(/^[“"]/, '')) + '…”</div><textarea id="clipN" placeholder="Add a note (optional)">' + esc(c.note || '') + '</textarea>' +
    '<div class="row" style="margin-top:10px"><button class="pill" data-a="save">Save</button><button class="chip" data-a="play">▶ Play from here</button>' + (isNew ? '' : '<button class="chip" data-a="del" id="clipDel">🗑 Delete</button>') + '</div>', function (a) {
      var n = $('clipN') ? $('clipN').value.trim() : '';
      if (a === 'save') { c.note = n; save(); closeSheet(); toast('Saved'); }
      if (a === 'play') { c.note = n; save(); closeSheet(); playClip(c); }
      if (a === 'del') { var b0 = $('clipDel'); if (!b0.dataset.sure) { b0.dataset.sure = 1; b0.textContent = 'Tap again to delete'; return; } var b = bk(book); b.clips = (b.clips || []).filter(function (x) { return x.id !== c.id; }); save(); closeSheet(); toast('Deleted'); }
    });
}
function playClip(c) {
  if (c.nar && c.nar !== nar() && narList().some(function (x) { return x.id === c.nar; })) { bk(book).nar = c.nar; save(); }
  buildItems(); var k = itemIdx[c.k]; if (k == null) { toast('Couldn’t find that spot in the book.'); return; }
  suspendUntil = 0; wantIdx = null;
  if (st && st.active && playBook === book) { A.audioPlay(JSON.stringify({ seek: k, ms: c.off || 0 })); cmd('resume'); }
  else { startListen(null, k); if (c.off) setTimeout(function () { A.audioPlay(JSON.stringify({ seek: k, ms: c.off })); }, 700); }
  showPlayer(true);
}

// ---- 🖼 Share a passage as a picture ----
function wrapLines(ctx, text, maxW) {
  var words = text.split(/\s+/), lines = [], line = '';
  words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
  if (line) lines.push(line); return lines;
}
function quoteImage(text) {
  var cv = document.createElement('canvas'), W0 = 1080, H0 = 1350; cv.width = W0; cv.height = H0; var x = cv.getContext('2d');
  function draw(withCover, done) {
    var g = x.createLinearGradient(0, 0, 0, H0); g.addColorStop(0, '#1a2440'); g.addColorStop(1, '#0c1222'); x.fillStyle = g; x.fillRect(0, 0, W0, H0);
    x.strokeStyle = 'rgba(232,176,75,.55)'; x.lineWidth = 3; x.strokeRect(46, 46, W0 - 92, H0 - 92);
    x.fillStyle = '#e8b04b'; x.font = 'bold 220px Georgia,serif'; x.textBaseline = 'top'; x.fillText('“', 90, 60);
    var size = 62, lines; x.fillStyle = '#f3ecdc';
    do { x.font = 'italic ' + size + 'px Georgia,serif'; lines = wrapLines(x, text, W0 - 220); size -= 3; } while (lines.length * size * 1.42 > 760 && size > 30);
    size += 3; var y = 300 + Math.max(0, (760 - lines.length * size * 1.42) / 2);
    lines.forEach(function (l) { x.fillText(l, 110, y); y += size * 1.42; });
    x.fillStyle = '#e8b04b'; x.font = 'bold 40px Georgia,serif'; x.fillText('— ' + (B.title || ''), 110, H0 - 230);
    x.fillStyle = '#9aa6bf'; x.font = '34px system-ui,sans-serif'; x.fillText(B.author || '', 110, H0 - 175);
    if (withCover) { try { var r = withCover.naturalWidth / withCover.naturalHeight, ch = 210, cw = ch * r; x.drawImage(withCover, W0 - 110 - cw, H0 - 110 - ch, cw, ch); } catch (e) { } }
    done();
  }
  function out() {
    var data; try { data = cv.toDataURL('image/jpeg', 0.9); } catch (e) { draw(null, out); return; }
    var b64 = data.split(',')[1], name = 'Quote from ' + (B.title || 'a book').replace(/[^\w ]+/g, '') + '.jpg';
    if (A && A.shareFile) A.shareFile(name, 'image/jpeg', b64, '“' + text + '” — ' + B.title);
    else { var a = document.createElement('a'); a.href = data; a.download = name; a.click(); }
  }
  if (B.cover) { var im = new Image(); im.onload = function () { draw(im, out); }; im.onerror = function () { draw(null, out); }; im.src = iu(B.cover); } else draw(null, out);
}

// ---- 🔄 Phone-to-phone sync file (a tiny zip holding bookshelf-sync.json) ----
var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipOne(name, text) {
  var data = new TextEncoder().encode(text), nm = new TextEncoder().encode(name), crc = crc32(data), n = data.length;
  var lh = new Uint8Array(30 + nm.length), cd = new Uint8Array(46 + nm.length), end = new Uint8Array(22);
  var dv = new DataView(lh.buffer); dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint32(14, crc, true); dv.setUint32(18, n, true); dv.setUint32(22, n, true); dv.setUint16(26, nm.length, true); lh.set(nm, 30);
  var dc = new DataView(cd.buffer); dc.setUint32(0, 0x02014b50, true); dc.setUint16(4, 20, true); dc.setUint16(6, 20, true); dc.setUint32(16, crc, true); dc.setUint32(20, n, true); dc.setUint32(24, n, true); dc.setUint16(28, nm.length, true); cd.set(nm, 46);
  var de = new DataView(end.buffer); de.setUint32(0, 0x06054b50, true); de.setUint16(8, 1, true); de.setUint16(10, 1, true); de.setUint32(12, cd.length, true); de.setUint32(16, lh.length + n, true);
  var all = new Uint8Array(lh.length + n + cd.length + 22); all.set(lh, 0); all.set(data, lh.length); all.set(cd, lh.length + n); all.set(end, lh.length + n + cd.length);
  var s = '', CH = 0x8000; for (var i = 0; i < all.length; i += CH) s += String.fromCharCode.apply(null, all.subarray(i, i + CH));
  return btoa(s);
}
function sendSync() {
  var d = { v: 1, at: Date.now(), books: db.books, ideas: db.ideas || [], stats: db.stats || {} };
  var b64 = zipOne('bookshelf-sync.json', JSON.stringify(d)), name = 'Bookshelf sync ' + today() + '.zip';
  if (A && A.shareFile) A.shareFile(name, 'application/zip', b64, 'Open this with Bookshelf on your other phone to bring over your reading spots and notes.');
  else { var a = document.createElement('a'); a.href = 'data:application/zip;base64,' + b64; a.download = name; a.click(); }
}
function unionBy(a, b, key) { var out = (a || []).slice(), seen = {}; out.forEach(function (x) { seen[key(x)] = 1; }); (b || []).forEach(function (x) { if (!seen[key(x)]) { out.push(x); seen[key(x)] = 1; } }); return out; }
function syncIn(d) {
  if (!d || !d.books) { toast('That isn’t a Bookshelf sync file'); return; }
  var n = 0;
  Object.keys(d.books).forEach(function (id) {
    var o = d.books[id], m = db.books[id];
    if (!m) { db.books[id] = o; n++; return; }
    if ((o.at || 0) > (m.at || 0) && (!!o.cv === !!m.cv)) { m.pos = o.pos; m.pct = o.pct; m.secLabel = o.secLabel; m.at = o.at; m.done = o.done; n++; }
    var hl0 = (m.hl || []).length, bm0 = (m.bm || []).length, cl0 = (m.clips || []).length;
    m.hl = unionBy(m.hl, o.hl, function (h) { return String(h.id || (h.s + ':' + h.a + ':' + h.b + ':' + h.c)); });
    m.bm = unionBy(m.bm, o.bm, function (x) { return x.s + ':' + x.w; });
    m.clips = unionBy(m.clips, o.clips, function (x) { return String(x.id); });
    m.unl = Object.assign({}, o.unl || {}, m.unl || {});
    if (m.hl.length !== hl0 || m.bm.length !== bm0 || m.clips.length !== cl0) n++;
  });
  var mine = {}; (db.ideas || []).forEach(function (x) { mine[x.id] = x; });
  (d.ideas || []).forEach(function (x) { if (!mine[x.id] || (x.at || 0) > (mine[x.id].at || 0)) mine[x.id] = x; });
  db.ideas = Object.keys(mine).map(function (k) { return mine[k]; });
  var s = stats(), os = d.stats || {};
  Object.keys(os.days || {}).forEach(function (k) { var a = s.days[k] || (s.days[k] = { r: 0, l: 0, p: 0 }), b = os.days[k]; a.r = Math.max(a.r || 0, b.r || 0); a.l = Math.max(a.l || 0, b.l || 0); a.p = Math.max(a.p || 0, b.p || 0); });
  Object.keys(os.fin || {}).forEach(function (k) { if (!s.fin[k]) s.fin[k] = os.fin[k]; });
  save(); renderLib(); toast(n ? '🔄 Brought over your reading spots and notes (' + n + ' update' + (n === 1 ? '' : 's') + ')' : '🔄 Already up to date', 4000);
}

// ---- 📗 EPUB books: unpacked by the phone, turned into Bookshelf's book.json here ----
function xget(url) { return new Promise(function (res, rej) { var x = new XMLHttpRequest(); x.open('GET', url); x.onload = function () { if (x.status === 0 || x.status === 200) res(x.responseText); else rej(new Error('HTTP ' + x.status)); }; x.onerror = function () { rej(new Error('couldn’t read ' + url.split('/').pop())); }; x.send(); }); }
function parseX(t, type) { var d = new DOMParser().parseFromString(t, type || 'application/xhtml+xml'); if (d.getElementsByTagName('parsererror').length) d = new DOMParser().parseFromString(t, 'text/html'); return d; }
function epubPath(base, href) { var u = new URL(href, 'file:///R/' + base); return u.pathname.replace(/^\/R\//, ''); }
var INLINE = { a: 1, abbr: 1, b: 1, bdi: 1, bdo: 1, br: 1, cite: 1, code: 1, em: 1, i: 1, kbd: 1, mark: 1, q: 1, s: 1, samp: 1, small: 1, span: 1, strong: 1, sub: 1, sup: 1, time: 1, u: 1, 'var': 1, wbr: 1, font: 1, big: 1, del: 1, ins: 1, strike: 1, tt: 1 };
var KEEP = { b: 'b', strong: 'b', i: 'i', em: 'i', cite: 'i', u: 'u', sup: 'sup', sub: 'sub', small: 'small', br: 'br' };
function inlineOnly(el) { for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && !INLINE[c.localName.toLowerCase()]) return false; return true; }
function cleanInline(el) {
  var h = '';
  for (var c = el.firstChild; c; c = c.nextSibling) {
    if (c.nodeType === 3) h += esc(c.nodeValue.replace(/\s+/g, ' '));
    else if (c.nodeType === 1) { var t = c.localName.toLowerCase(); if (t === 'script' || t === 'style' || t === 'img' || t === 'svg') continue; var k = KEEP[t]; if (k === 'br') h += '<br>'; else if (k) { var inner = cleanInline(c); if (inner.trim()) h += '<' + k + '>' + inner + '</' + k + '>'; } else h += cleanInline(c); }
  }
  return h;
}
function convertEpub(id, cb) {
  var stub; try { stub = JSON.parse(A.bookJson(id)); } catch (e) { cb(false, 'no book file'); return; }
  var bd = A.bookDir(id), root = /^file:/.test(bd) ? bd : 'file://' + bd, opfPath = stub.epub, opfDir = opfPath.indexOf('/') >= 0 ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
  var url = function (p) { return root + p.split('/').map(function (x) { return encodeURIComponent(decodeURIComponent(x)); }).join('/'); };
  var NS = function (doc, tag) { return Array.prototype.slice.call(doc.getElementsByTagNameNS('*', tag)); };
  xget(url(opfPath)).then(function (t) {
    var opf = parseX(t, 'application/xml'), man = {}, items = NS(opf, 'item');
    items.forEach(function (it) { man[it.getAttribute('id')] = { href: epubPath(opfDir, it.getAttribute('href')), type: it.getAttribute('media-type') || '', props: it.getAttribute('properties') || '' }; });
    var title = (NS(opf, 'title')[0] || {}).textContent || stub.title, author = (NS(opf, 'creator')[0] || {}).textContent || stub.author || '';
    var cover = '', metas = NS(opf, 'meta'), series = '', sidx = '';
    metas.forEach(function (m) { var n = m.getAttribute('name'); if (n === 'cover' && man[m.getAttribute('content')]) cover = man[m.getAttribute('content')].href; if (n === 'calibre:series') series = m.getAttribute('content'); if (n === 'calibre:series_index') sidx = m.getAttribute('content'); });
    if (!cover) Object.keys(man).forEach(function (k) { if (!cover && /cover-image/.test(man[k].props)) cover = man[k].href; });
    if (!cover) Object.keys(man).forEach(function (k) { if (!cover && /cover/i.test(k + man[k].href) && /^image\//.test(man[k].type)) cover = man[k].href; });
    var spineEl = NS(opf, 'spine')[0], spine = NS(opf, 'itemref').filter(function (r) { return r.getAttribute('linear') !== 'no'; }).map(function (r) { return man[r.getAttribute('idref')]; }).filter(Boolean);
    var navItem = Object.keys(man).map(function (k) { return man[k]; }).filter(function (m) { return /\bnav\b/.test(m.props); })[0];
    var ncx = spineEl && spineEl.getAttribute('toc') && man[spineEl.getAttribute('toc')];
    var labels = {};
    var tocP = navItem ? xget(url(navItem.href)).then(function (nt) {
      var nd = parseX(nt), navs = NS(nd, 'nav'), nav = navs.filter(function (n) { return /toc/.test(n.getAttribute('epub:type') || n.getAttributeNS('http://www.idpf.org/2007/ops', 'type') || ''); })[0] || navs[0];
      if (nav) NS(nav, 'a').forEach(function (a) { var h = a.getAttribute('href'); if (!h) return; var p = epubPath(navItem.href.slice(0, navItem.href.lastIndexOf('/') + 1), h.split('#')[0]); if (!labels[p]) labels[p] = a.textContent.replace(/\s+/g, ' ').trim(); });
    }).catch(function () { }) : ncx ? xget(url(ncx.href)).then(function (nt) {
      var nd = parseX(nt, 'application/xml'); NS(nd, 'navPoint').forEach(function (np) { var c = NS(np, 'content')[0], l = NS(np, 'text')[0]; if (!c || !l) return; var p = epubPath(ncx.href.slice(0, ncx.href.lastIndexOf('/') + 1), c.getAttribute('src').split('#')[0]); if (!labels[p]) labels[p] = l.textContent.replace(/\s+/g, ' ').trim(); });
    }).catch(function () { }) : Promise.resolve();
    return tocP.then(function () {
      var chapters = [], n = 0;
      return spine.reduce(function (pr, it) {
        return pr.then(function () {
          if (!/html|xml/.test(it.type)) return;
          return xget(url(it.href)).then(function (ht) {
            var doc = parseX(ht), body = doc.body || doc.getElementsByTagName('body')[0]; if (!body) return;
            var dirOf = it.href.slice(0, it.href.lastIndexOf('/') + 1), blocks = [], heading = '', imgs = 0;
            var addImg = function (src) { if (!src) return; var p = epubPath(dirOf, src); if (p === cover && !blocks.length) return; blocks.push({ t: 'img', src: p }); imgs++; };
            var para = function (el, prefix) { var h = cleanInline(el).replace(/^\s+|\s+$/g, ''); if (h && h.replace(/<[^>]+>/g, '').trim()) blocks.push({ t: 'p', h: (prefix || '') + h }); el.querySelectorAll && Array.prototype.forEach.call(el.querySelectorAll('img'), function (im) { addImg(im.getAttribute('src')); }); };
            var walk = function (el) {
              for (var c = el.firstChild; c; c = c.nextSibling) {
                if (c.nodeType === 3) { if (c.nodeValue.trim()) blocks.push({ t: 'p', h: esc(c.nodeValue.replace(/\s+/g, ' ').trim()) }); continue; }
                if (c.nodeType !== 1) continue;
                var tg = c.localName.toLowerCase();
                if (tg === 'script' || tg === 'style' || tg === 'head' || tg === 'nav') continue;
                if (/^h[1-6]$/.test(tg)) { var tx = c.textContent.replace(/\s+/g, ' ').trim(); if (!tx) continue; if (!heading && !blocks.filter(function (b) { return b.t === 'p'; }).length) heading = tx; else blocks.push({ t: 'p', h: '<b>' + esc(tx) + '</b>' }); continue; }
                if (tg === 'hr') { if (blocks.length) blocks.push({ t: 'break' }); continue; }
                if (tg === 'img') { addImg(c.getAttribute('src')); continue; }
                if (tg === 'svg') { var im = NS(c, 'image')[0]; if (im) addImg(im.getAttribute('xlink:href') || im.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || im.getAttribute('href')); continue; }
                if (tg === 'table') { Array.prototype.forEach.call(c.querySelectorAll('tr'), function (tr) { var cells = Array.prototype.map.call(tr.children, function (td) { return td.textContent.replace(/\s+/g, ' ').trim(); }).filter(Boolean); if (cells.length) blocks.push({ t: 'p', h: esc(cells.join(' · ')) }); }); continue; }
                if (INLINE[tg]) { para(c); continue; }
                if (tg === 'li') { if (inlineOnly(c)) para(c, '• '); else walk(c); continue; }
                if (inlineOnly(c)) para(c); else walk(c);
              }
            };
            walk(body);
            if (!blocks.filter(function (b) { return b.t === 'p'; }).length && !imgs) return;
            n++;
            var lab = labels[it.href] || '';
            var ttl = lab || heading || 'Section ' + n;
            if (heading && lab && lab.toLowerCase().indexOf(heading.toLowerCase()) < 0) blocks.unshift({ t: 'p', h: '<b>' + esc(heading) + '</b>' });
            chapters.push({ label: '', title: ttl, blocks: blocks });
          }).catch(function () { });
        });
      }, Promise.resolve()).then(function () {
        if (!chapters.length) throw new Error('no readable text in it');
        var outB = { id: id, title: title.trim(), author: author.trim(), chapters: chapters, shelf: 'short', source: 'epub' };
        if (cover) outB.cover = cover;
        if (series) { outB.series = series + (sidx ? ' — Book ' + sidx : ''); if (sidx) outB.seriesIndex = +sidx; }
        if (!A.writeBookJson(id, JSON.stringify(outB))) throw new Error('couldn’t save it');
        cb(true);
      });
    });
  }).catch(function (e) { cb(false, e && e.message || 'unknown problem'); });
}

// ================= Start =================
renderLib();
if (A) { try { var s0 = JSON.parse(A.audioState()); if (s0.active) { st = s0; } } catch (e) { } }
document.addEventListener('visibilitychange', function () { if (!document.hidden) { if ($('rd').classList.contains('hide')) renderLib(); if (A) { try { var o = JSON.parse(A.audioState()); if (o.active) { o.ev = 'tick'; BKA.on(o); } } catch (e) { } } } });
window.BKS = { open: openBook, state: function () { return { cur: cur, words: W.length, items: items.length }; } };   // test hook
// ================= ▶ Trailer (owner, Dec 16 2026: "a Trailer button on the book") =================
// A book may carry "trailer": "trailer.mp4" (a tall video). Shown on its library card, the Continue card, the long-press menu
// and under the cover page. Playing it pauses the audiobook (it doesn't resume by itself).
function playTrailer(id) {
  var b = books().filter(function (x) { return x.id === id; })[0]; if (!b || !b.trailer) { toast('No trailer for this book.'); return; }
  if (playing()) cmd('pause');
  var v = $('tvV'); v.src = vu(b.trailer, b.added); $('tv').classList.add('on');
  try { v.currentTime = 0; var p = v.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { }
}
function closeTrailer() { var v = $('tvV'); try { v.pause(); } catch (e) { } v.removeAttribute('src'); v.load(); $('tv').classList.remove('on'); }
$('tvX').onclick = closeTrailer;
$('tvV').addEventListener('ended', function () { setTimeout(closeTrailer, 600); });

})();

