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
function load() { try { var d = JSON.parse(localStorage.getItem(KEY) || '{}'); d.books = d.books || {}; d.set = Object.assign({ size: 20, font: 'serif', lh: 1.6, mar: 22, theme: 'sepia', justify: true, follow: true, words: true, voice: 'rec', rate: 1 }, d.set || {}); return d; } catch (e) { return { books: {}, set: {} }; } }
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
function renderLib() {
  list = books().sort(function (a, b) { return ((db.books[b.id] || {}).at || b.added || 0) - ((db.books[a.id] || {}).at || a.added || 0); });
  var g = $('grid'), h = '';
  // 📚 Two shelves (Dec 23 2026, owner): Complete books (the whole collection in one, e.g. Nothing Covered) and Short books (one book of stories).
  // book.json "shelf": "complete"|"short" wins; otherwise 13+ chapters = complete; long-press → Move to the other shelf (db.books[id].shelf).
  var groups = { complete: [], short: [] };
  list.forEach(function (b) { groups[shelfOf(b)].push(b); });
  // Tabs side by side (Dec 23 2026, owner): only the chosen shelf's books show; the choice is kept in db.set.shelf.
  var cur = db.set.shelf === 'short' || db.set.shelf === 'complete' ? db.set.shelf : 'complete';
  if (!groups[cur].length && groups[cur === 'complete' ? 'short' : 'complete'].length) cur = cur === 'complete' ? 'short' : 'complete';
  if (list.length) h += '<div class="shelfTabs">' + [['complete', '📚 Complete books'], ['short', '📖 Short books']].map(function (gr) {
    return '<button class="stab' + (gr[0] === cur ? ' on' : '') + '" data-shelf="' + gr[0] + '">' + gr[1] + ' <span>' + groups[gr[0]].length + '</span></button>';
  }).join('') + '</div>';
  groups[cur].forEach(card);
  function card(b) {
    var p = Math.round(pct(b.id) * 100), done = (db.books[b.id] || {}).done && p >= 90;
    h += '<div class="bk" data-id="' + esc(b.id) + '"><div class="cv">' + (b.cover ? '<img src="' + esc(vu(b.cover, b.added)) + '" alt="">' : '<div class="ph">' + esc(b.title) + '</div>') +
      (b.audio ? '<span class="badge">🎧</span>' : '') + '</div><div class="bar"><i style="width:' + p + '%"></i></div>' +
      '<div class="t">' + esc(b.title) + '</div><div class="a">' + esc(b.author) + (done ? ' · ✓ Finished' : p ? ' · ' + p + '%' : ' · New') + '</div>' +
      (b.trailer ? '<button class="trl" data-trailer="' + esc(b.id) + '">▶ Trailer</button>' : '') + '</div>';
  }
  h += '<div class="bk add" id="addCard"><div class="cv"><b>＋</b>Add a book</div></div>';
  g.innerHTML = h;
  $('empty').classList.toggle('hide', list.length > 0);
  var last = list.filter(function (b) { return db.books[b.id] && db.books[b.id].at; })[0];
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
  sheet('<h2>' + esc(b.title) + '<button class="x">×</button></h2><div class="m" style="color:#9aa6bf;margin-bottom:10px">' + esc(b.author) + (b.series ? ' · ' + esc(b.series) : '') + '</div>' +
    '<button class="li" data-a="open">📖 Open</button>' + (b.trailer ? '<button class="li" data-a="trailer">▶ Watch the trailer</button>' : '') + '<button class="li" data-a="shelf">' + (shelfOf(b) === 'complete' ? '📖 Move to Short books' : '📚 Move to Complete books') + '</button>' + (db.books[id] && db.books[id].pct ? '<button class="li" data-a="restart">↺ Start over from the beginning</button>' : '') +
    '<button class="li" data-a="del" style="color:#e57373">🗑 Remove from this phone <div class="m">Your highlights and notes stay. Add the .book file again to read it.</div></button>', function (a) {
      if (a === 'open') { closeSheet(); openBook(id); }
      if (a === 'trailer') { closeSheet(); playTrailer(id); }
      if (a === 'shelf') { bk(id).shelf = shelfOf(b) === 'complete' ? 'short' : 'complete'; save(); closeSheet(); renderLib(); }
      if (a === 'restart') { bk(id).pos = { s: 0, w: 0 }; bk(id).pct = 0; bk(id).done = false; save(); closeSheet(); renderLib(); }
      if (a === 'del') { if (A.deleteBook(id)) { closeSheet(); toast('Removed ' + b.title); renderLib(); } }
    });
}
window.BK = {
  importing: function () { $('busy').classList.add('on'); },
  imported: function (r) {
    $('busy').classList.remove('on');
    if (r.cancel) return;
    if (!r.ok) { toast(r.error || "Couldn't add that book", 4000); return; }
    toast('Added “' + r.title + '”'); renderLib();
  },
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
  imgVer = ((books().filter(function (x) { return x.id === id; })[0]) || {}).added || '';
  secs = [];
  if (B.cover) secs.push({ kind: 'cover', label: '', title: 'Cover', d: {} });   // the book's cover is its first page (owner, Dec 15 2026)
  (B.front || []).forEach(function (f) { secs.push({ kind: f.kind, label: f.label || '', title: f.title || '', d: f }); });
  (B.chapters || []).forEach(function (c, i) { secs.push({ kind: 'ch', ci: i, label: c.label || '', title: c.title || '', d: c }); });
  (B.back || []).forEach(function (f) { secs.push({ kind: f.kind || 'text', label: f.label || '', title: f.title || '', d: f }); });
  applyLocks(bk(id));
  secWords = secs.map(function (s) { var n = 0; (s.d.blocks || []).forEach(function (b) { if (b.t === 'p') n += plain(b.h).split(/\s+/).filter(Boolean).length; }); return n + 4; });
  totalWords = secWords.reduce(function (a, b) { return a + b; }, 0);
  db.last = id; var st = bk(id); st.at = Date.now();
  if (B.cover && !st.cv) {   // saved spots, highlights and bookmarks were counted before the cover page existed: move them one on
    if (st.pos && (st.pos.s || st.pos.w)) st.pos.s++;
    (st.hl || []).forEach(function (h) { h.s++; }); (st.bm || []).forEach(function (m) { m.s++; });
  }
  if (B.cover) st.cv = 1;
  save();
  $('lib').classList.add('hide'); $('rd').classList.remove('hide');
  $('topT').textContent = B.title; $('cTitle').textContent = B.title; $('cCast').style.display = castSecs().length ? '' : 'none';
  applySet();
  showSec(Math.min(st.pos.s, secs.length - 1), st.pos.w || 0);
  buildItems();
  if (listen) { startListen(); openPlayer(); }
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
  $('rd').classList.add('hide'); $('lib').classList.remove('hide'); chrome(false); hideSel(); selBarY = null; renderLib();
}
function applySet() {
  var s = db.set, rd = $('rd'), f = $('flow');
  rd.className = s.theme === 'sepia' ? '' : s.theme;
  f.style.fontSize = s.size + 'px'; f.style.lineHeight = s.lh;
  f.style.fontFamily = s.font === 'sans' ? 'system-ui,Roboto,sans-serif' : 'Georgia,"Noto Serif","Droid Serif",serif';
  f.classList.toggle('justify', !!s.justify);
}
function measure() {
  var vp = $('vp'), f = $('flow'); VW = vp.clientWidth; var M = db.set.mar;
  f.style.width = VW + 'px'; f.style.padding = '0 ' + M + 'px'; f.style.columnWidth = (VW - 2 * M) + 'px'; f.style.columnGap = (2 * M) + 'px';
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
  h += '<div class="opener" id="hd"><div class="lb">' + esc(S.label) + '</div><div class="tt">' + esc(S.title) + '</div><div class="lb" style="letter-spacing:.6em">✦</div></div>';
  if (d.art) h += '<figure class="art"><img src="' + esc(iu(d.art)) + '" alt=""></figure>';   // story-opening illustration
  var pi = 0, first = true;
  (d.blocks || []).forEach(function (b) {
    if (b.t === 'break') { h += '<p class="orn">✦ ✦ ✦</p>'; first = true; return; }
    h += '<p data-p="' + (pi++) + '"' + (first ? ' class="first"' : '') + '>' + b.h + '</p>'; first = false;
  });
  if (s === secs.length - 1) h += '<div class="theend">THE END</div>';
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
  var h = '<h2>👥 ' + esc(cs[0].title || 'The Cast') + '<button class="x">×</button></h2><div class="castpop"><input class="cs" id="castQ" placeholder="Find a name" autocomplete="off"><div class="cbody">';
  cs.forEach(function (S) { h += castTable(S.d); });
  sheet(h + '</div></div>', function () { });
  var q = $('castQ'); if (q) q.oninput = function () {
    var v = q.value.trim().toLowerCase(), rows = $('sheet').querySelectorAll('table.cast tr');
    rows.forEach(function (tr) { tr.style.display = !v || tr.classList.contains('grp') || tr.textContent.toLowerCase().indexOf(v) >= 0 ? '' : 'none'; });
    var g = null, any = false, fin = function () { if (g) g.style.display = !v || any ? '' : 'none'; };   // hide group headings with no match
    rows.forEach(function (tr) { if (tr.classList.contains('grp')) { fin(); g = tr; any = false; } else if (tr.style.display !== 'none') any = true; }); fin();
  };
}
$('cCast').onclick = function () { chrome(false); castSheet(); };
$('sheet').addEventListener('click', function (e) {
  var im = e.target.closest('.castpop td.av img'); if (!im) return;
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
  var f = $('flow'); if (instant) f.classList.add('noanim');
  cur.page = Math.max(0, Math.min(cur.pages - 1, p));
  f.style.transform = 'translateX(' + (-cur.page * PAGEW) + 'px)';
  if (instant) requestAnimationFrame(function () { f.classList.remove('noanim'); });
  afterTurn();
}
function afterTurn() {
  var S = secs[cur.s], st = flip ? JSON.parse(JSON.stringify(bk(book))) : bk(book), w = firstWordOnPage();   // flipping: work on a copy so the reading spot isn't moved
  st.pos = { s: cur.s, w: w }; st.at = Date.now(); st.secLabel = (S.label ? S.label + ' · ' : '') + S.title;
  var before = 0; for (var i = 0; i < cur.s; i++) before += secWords[i];
  st.pct = Math.min(1, (before + (W.length ? secWords[cur.s] * (cur.page + 1) / cur.pages : secWords[cur.s])) / totalWords);
  if (cur.s === secs.length - 1 && cur.page === cur.pages - 1) st.done = true; else if (st.done && st.pct < 0.9) st.done = false;   // jumped back (e.g. contents → the end, then to the start): not finished
  save();
  $('topT').textContent = S.kind === 'cover' ? '' : S.kind === 'ch' ? (S.label ? S.label + ' · ' : '') + S.title : B.title;
  var left = Math.max(0, cur.pages - cur.page - 1), mins = Math.round(secWords[cur.s] * (left / cur.pages) / 230);
  $('botL').textContent = Math.round(st.pct * 100) + '%';
  $('botR').textContent = S.kind === 'cover' ? '' : left === 0 ? (cur.s < secs.length - 1 ? 'Last page in chapter' : 'Last page') : (mins >= 1 ? mins + ' min left in chapter' : 'Page ' + (cur.page + 1) + ' of ' + cur.pages);
  $('cbL').textContent = st.secLabel; $('cbR').textContent = 'Page ' + (cur.page + 1) + ' of ' + cur.pages;
  $('scrub').value = Math.round(st.pct * 1000);
  $('bm').classList.toggle('on', !!bmHere()); $('cBm').classList.toggle('on', !!bmHere());
  if (S.lock) { $('topT').textContent = (S.label ? S.label + ' · ' : '') + '🔒'; $('botR').textContent = ''; $('cbL').textContent = S.label || ''; }
  if (B.locks) checkUnlock();
}
function next() { var n = nextVis(cur.s); if (cur.page < cur.pages - 1) goPage(cur.page + 1); else if (n >= 0) { showSec(n, 0); } else toast('The end. 📕'); userMoved(); }
function prev() { var n = prevVis(cur.s); if (cur.page > 0) goPage(cur.page - 1); else if (n >= 0) { showSec(n, 0); goPage(cur.pages - 1, true); } userMoved(); }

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
$('scrub').addEventListener('change', function () {
  var target = this.value / 1000 * totalWords, acc = 0;
  for (var s = 0; s < secs.length; s++) { if (acc + secWords[s] >= target || s === secs.length - 1) { var frac = (target - acc) / secWords[s]; showSec(s, 0); goPage(Math.floor(frac * cur.pages), true); break; } acc += secWords[s]; }
  userMoved();
});
$('cListen').onclick = function () { chrome(false); if (playing()) cmd('pause'); else startListen(); };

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
    '<button data-a="fix" title="Correction: something to change in the story">✏️ Fix</button><button data-a="note" title="Add a note">✎</button><button data-a="copy" title="Copy">⧉</button>' + (canListen() ? '<button data-a="listen" title="Listen from here">🔊</button>' : '');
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
    '<button class="chip' + (tab === 'bm' ? ' on' : '') + '" data-a="tab:bm">Bookmarks (' + st.bm.length + ')</button></div>';
  if (tab === 'fix') h += '<div class="row" style="margin-bottom:6px"><button class="chip" data-a="pagefix">＋ Correction on this page</button>' + (fixes.length ? '<button class="chip" data-a="sharefix">📤 Share corrections</button><button class="chip" data-a="delfix" id="delFix">🗑 Delete all</button>' : '') + '</div>';
  else if (tab === 'hl') h += '<div class="row" style="margin-bottom:6px"><button class="chip" data-a="export">⇩ Save as text</button></div>';
  var items = (tab === 'fix' ? fixes : tab === 'hl' ? hls : st.bm).slice().sort(function (x, y) { return x.s - y.s || (x.a != null ? x.a - y.a : x.w - y.w); });
  if (!items.length) h += '<div class="m" style="color:#9aa6bf;padding:14px 2px">' + (tab === 'fix' ? 'No corrections yet. Press and hold a word, drag over the wrong part, then tap ✏️ Fix — or use ＋ Correction on this page.' : tab === 'hl' ? 'Nothing yet. Press and hold a word, drag to choose the text, then pick a color.' : 'Nothing yet. Tap the middle of a page, then 🔖.') + '</div>';
  items.forEach(function (m, i) {
    var S = secs[m.s] || {}, col = m.c && m.c !== 'f' ? COLORS.filter(function (c) { return c[0] === m.c; })[0][1] : null;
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
    if (a.indexOf('go:') === 0) { var m = items[+a.slice(3)]; closeSheet(); go(m.s, m.a != null ? m.a : m.w); }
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
  sheet(h, function (a) { closeSheet(); showSec(+a, 0); userMoved(); });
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
    if (a.indexOf('r:') === 0) { var p = a.slice(2).split(','); closeSheet(); go(+p[0], +p[1]); setTimeout(function () { var w = W[+p[1]]; if (w) { w.classList.add('found'); setTimeout(function () { w.classList.remove('found'); }, 2500); } }, 350); }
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
  sheet('<h2>Text<button class="x">×</button></h2>' +
    '<h3>Size</h3><div class="row"><button class="chip" data-a="size:-">A−</button><div style="flex:1;text-align:center;font-weight:700">' + s.size + '</div><button class="chip" data-a="size:+">A+</button></div>' +
    '<h3>Page color</h3>' + chips('theme', [['white', 'White'], ['sepia', 'Sepia'], ['gray', 'Gray'], ['night', 'Night']]) +
    '<h3>Font</h3>' + chips('font', [['serif', 'Book (serif)'], ['sans', 'Clean (sans)']]) +
    '<h3>Line spacing</h3>' + chips('lh', [[1.4, 'Tight'], [1.6, 'Normal'], [1.85, 'Loose']]) +
    '<h3>Margins</h3>' + chips('mar', [[14, 'Narrow'], [22, 'Normal'], [34, 'Wide']]) +
    '<h3>Layout</h3>' + chips('justify', [[true, 'Justified'], [false, 'Ragged right']]) +
    '<h3>While listening</h3>' + chips('words', [[true, 'Highlight each word'], [false, 'Highlight the paragraph']]) + '<div style="height:6px"></div>' + chips('follow', [[true, 'Turn pages with the voice'], [false, "Don't turn pages"]]),
    function (a) {
      var p = a.split(':'), k = p[0], v = p[1];
      if (k === 'size') s.size = Math.max(14, Math.min(34, s.size + (v === '+' ? 1 : -1)));
      else if (k === 'lh' || k === 'mar') s[k] = +v; else if (k === 'justify' || k === 'follow' || k === 'words') s[k] = v === 'true'; else s[k] = v;
      save(); var w = firstWordOnPage(); applySet(); relayout(w); speakMark(); aaSheet();
    });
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
function canListen() { return !!B; }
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
function startListen(span) {
  if (!A) return;
  playBook = book;
  buildItems();
  if (!items.length) { toast('Nothing to read in this book.'); return; }
  var k = startFrom(span), S = secs[+items[k][0].split(':')[0]];
  var o = { items: items, start: k, title: B.title, sub: (S.label ? S.label + ' · ' : '') + S.title, rate: db.set.rate, gap: 250 };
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
  $('plSleep').textContent = sleepMode === 0 ? '⏾ Sleep' : sleepMode === -1 ? '⏾ End of chapter' : '⏾ ' + sleepMode + ' min';
  $('plFollow').textContent = db.set.follow ? '👁 Follow: on' : '👁 Follow: off';
}
$('plP').onclick = function () { cmd(playing() ? 'pause' : 'resume'); };
$('plB').onclick = function () { cmd('back15'); };
$('plF').onclick = function () { cmd('fwd15'); };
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
  showPlayer(true); toast(sleepMode === 0 ? 'Sleep timer off' : sleepMode === -1 ? 'Stops at the end of this chapter' : 'Stops in ' + sleepMode + ' minutes');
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

var speakEl = null, readEl = null, lastSec = -1;
function clearSpeak() { if (speakEl) speakEl.classList.remove('speak'); if (readEl) readEl.classList.remove('read'); speakEl = readEl = null; }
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
  if (!db.set.words || !speakEl || speakEl.id === 'hd') return;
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
  readEl = pick; readEl.classList.add('read');
}
function followNow() {
  if (flip) return;
  if (wantIdx != null) { if (st && st.idx === wantIdx) { wantIdx = null; suspendUntil = 0; } else if (Date.now() < wantUntil) return; else { wantIdx = null; suspendUntil = Date.now() + 3600000; $('back2').classList.add('on'); return; } }
  var it = curItem(); if (!it || !db.set.follow || Date.now() < suspendUntil) return;
  $('back2').classList.remove('on');
  var s = +it[0].split(':')[0];
  if (s !== cur.s) { showSec(s, 0); }
  var el = readEl || speakEl; if (!el) return;
  var target = el.classList.contains('w') ? +el.dataset.i : (el.querySelector && el.querySelector('.w') ? +el.querySelector('.w').dataset.i : 0);
  var pg = pageOfWord(target); if (pg !== cur.page) goPage(pg);
}
window.BKA = {
  on: function (o) {
    st = o;
    if (o.ev === 'stopped' || o.ev === 'done') { clearSpeak(); showPlayer(false); stopPoll(); $('back2').classList.remove('on'); if (o.ev === 'done') { var L0 = B && B.locks && lockedList(bk(book))[0]; if (L0) unlock(L0); else toast('Finished reading. 📕'); } return; }
    if (o.ev === 'error' && o.msg) toast(o.msg, 3500);
    if (o.ev === 'sleep') toast('Sleep timer: paused');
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
  $('lmSleep').textContent = o && o.sleepLeft > 0 ? '⏾ ' + Math.ceil(o.sleepLeft / 60000) + ' min' : sleepMode === -1 ? '⏾ End of story' : '⏾ Sleep';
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
  sheet(h, function (a) { closeSheet(); if (st && st.active) A.audioPlay(JSON.stringify({ seek: +a })); else { playBook = book; buildItems(); var o = { items: items, start: +a, title: B.title, sub: '', rate: db.set.rate, gap: 250 }; if (rec) { o.files = rec.files; o.fidx = rec.fidx; o.times = rec.times; } A.audioPlay(JSON.stringify(o)); showPlayer(true); startPoll(); } setTimeout(lmTick, 400); });
};
$('cPlayer').onclick = function () { if (!(st && st.active)) startListen(); openPlayer(); };

// ================= Backup of notes and positions (App menu) =================
window.HR = { exportJson: function () { download(new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' }), 'bookshelf-notes-' + new Date().toISOString().slice(0, 10) + '.json'); } };
$('importFile').addEventListener('change', function () {
  var f = this.files[0]; if (!f) return; var r = new FileReader();
  r.onload = function () { try { var d = JSON.parse(r.result); if (!d.books) throw 0; db.books = Object.assign(db.books, d.books); db.set = Object.assign(db.set, d.set || {}); save(); renderLib(); toast('Notes and reading spots restored'); } catch (e) { toast("That isn't a Bookshelf backup"); } };
  r.readAsText(f); this.value = '';
});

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

