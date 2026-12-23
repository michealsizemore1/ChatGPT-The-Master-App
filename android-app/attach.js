// ════════════════════════════════════════════════════════════════════
// 📎 Receipts & documents (Nov 27 2026): photos, PDFs and other files attached to records in the wrapped apps
// (Health Records, Dates & Docs, Vehicle Upkeep, Range Log). Files stay on the phone, in the app's own storage
// (IndexedDB), and go into the app's backups. Pictures are shrunk to a sensible size; PDFs and other files are kept
// as they are (up to 20 MB each). Tapping a picture shows it full screen; tapping a PDF or other file opens it in
// the phone's viewer (a copy is saved to Downloads/<app> to do that).
//
// One shared copy: each of those apps' bundle.py copies it into the APK and loads it before the page's own script.
// ════════════════════════════════════════════════════════════════════
window.Attach = (function () {
  'use strict';
  var DBN = 'app_attachments', ST = 'f', MAX = 20 * 1024 * 1024, idb = null, onDelete = null;
  var ACCEPT = 'image/*,application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.heic';

  function open(cb) {
    if (idb) return cb(idb);
    var r = indexedDB.open(DBN, 1);
    r.onupgradeneeded = function () { r.result.createObjectStore(ST); };
    r.onsuccess = function () { idb = r.result; cb(idb); };
    r.onerror = function () { cb(null); };
  }
  function put(id, rec, cb) { open(function (d) { if (!d) return cb(false); var t = d.transaction(ST, 'readwrite'); t.objectStore(ST).put(rec, id); t.oncomplete = function () { cb(true); }; t.onerror = function () { cb(false); }; }); }
  function get(id, cb) { open(function (d) { if (!d) return cb(null); var q = d.transaction(ST).objectStore(ST).get(id); q.onsuccess = function () { cb(q.result || null); }; q.onerror = function () { cb(null); }; }); }
  function del(id) { open(function (d) { if (d) d.transaction(ST, 'readwrite').objectStore(ST).delete(id); }); }
  function all(cb) { open(function (d) { var out = {}; if (!d) return cb(out); var c = d.transaction(ST).objectStore(ST).openCursor(); c.onsuccess = function () { var cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else cb(out); }; c.onerror = function () { cb(out); }; }); }
  function restore(map, cb) { var ids = Object.keys(map || {}), n = 0; if (!ids.length) return cb && cb(); ids.forEach(function (id) { put(id, map[id], function () { if (++n === ids.length && cb) cb(); }); }); }
  function uid() { return 'att_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isImg(type, name) { return /^image\//.test(type || '') && !/heic/i.test(type + name); }

  function readFile(f, cb) {
    if (f.size > MAX) { alert('"' + f.name + '" is over 20 MB — too big to attach.'); return cb(null); }
    var rd = new FileReader();
    rd.onload = function () {
      if (!isImg(f.type, f.name)) return cb({ name: f.name, type: f.type || 'application/octet-stream', size: f.size, data: rd.result, added: Date.now() });
      var im = new Image();
      im.onload = function () {
        var M = 1800, s = Math.min(1, M / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        var data = c.toDataURL('image/jpeg', 0.82);
        cb({ name: f.name.replace(/\.\w+$/, '') + '.jpg', type: 'image/jpeg', size: Math.round(data.length * 0.75), data: data, added: Date.now() });
      };
      im.onerror = function () { cb({ name: f.name, type: f.type, size: f.size, data: rd.result, added: Date.now() }); };
      im.src = rd.result;
    };
    rd.onerror = function () { cb(null); };
    rd.readAsDataURL(f);
  }

  // Let the user pick one or more pictures / documents; cb(listOfNewIds).
  var input = null, pending = null;
  function pick(cb) {
    if (!input) {
      input = document.createElement('input'); input.type = 'file'; input.multiple = true; input.accept = ACCEPT; input.style.display = 'none';
      document.body.appendChild(input);
      input.addEventListener('change', function () {
        var files = [].slice.call(input.files || []), done = pending; input.value = ''; pending = null;
        if (!files.length || !done) return;
        var ids = [], left = files.length;
        files.forEach(function (f) {
          readFile(f, function (rec) {
            if (!rec) { if (--left === 0) done(ids); return; }
            var id = uid();
            put(id, rec, function (ok) { if (ok) ids.push(id); else alert('Could not save "' + f.name + '" — phone storage may be full.'); if (--left === 0) done(ids); });
          });
        });
      });
    }
    pending = cb; input.click();
  }

  // Thumbnails / chips for a list of ids. owner is passed back to the delete handler.
  function html(ids, owner) {
    ids = ids || []; if (!ids.length) return '';
    return '<div class="att-list">' + ids.map(function (id) {
      return '<button type="button" class="att" data-att="' + esc(id) + '" data-owner="' + esc(owner || '') + '"><span class="att-ic">📄</span><span class="att-n">…</span></button>';
    }).join('') + '</div>' + (ids.length > 1 ? '<button type="button" class="btn sm att-comb" data-ids="' + esc(ids.join(' ')) + '" data-owner="' + esc(owner || '') + '" style="display:none;margin-top:8px">📑 Combine pictures into one PDF</button>' : '');
  }
  function hydrate(root) {
    (root || document).querySelectorAll('.att[data-att]:not([data-ok])').forEach(function (b) {
      b.setAttribute('data-ok', '1');
      get(b.dataset.att, function (r) {
        if (!r) { b.remove(); return; }
        b.title = r.name;
        if (isImg(r.type, r.name)) { b.classList.add('img'); b.innerHTML = '<img alt="" src="' + r.data + '">'; var cb = b.parentNode && b.parentNode.nextElementSibling; if (cb && cb.classList.contains('att-comb') && b.parentNode.querySelectorAll('.att.img').length > 1) cb.style.display = ''; }
        else b.innerHTML = '<span class="att-ic">' + (/pdf/i.test(r.type + r.name) ? '📕' : '📄') + '</span><span class="att-n">' + esc(r.name) + '</span>';
      });
    });
  }

  // Viewer for pictures; other files open in the phone's viewer.
  var view = null, cur = null;
  function ensureView() {
    if (view) return;
    view = document.createElement('div'); view.id = 'attView';
    view.innerHTML = '<img alt=""><div class="att-bar"><button type="button" class="btn" data-a="close">Close</button><button type="button" class="btn" data-a="save">Save to phone</button><button type="button" class="btn bad" data-a="del">Delete</button></div>';
    document.body.appendChild(view);
    view.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'close') close();
      if (a.dataset.a === 'save' && cur) saveCopy(cur.rec, false);
      if (a.dataset.a === 'del' && cur) { if (!confirm('Delete this file?')) return; var c = cur; close(); remove(c.id, c.owner); }
    });
  }
  function close() { if (view) view.classList.remove('open'); cur = null; }
  function isOpen() { return !!(view && view.classList.contains('open')); }
  function saveCopy(rec, openIt) {
    var b64 = String(rec.data).slice(String(rec.data).indexOf(',') + 1);
    try {
      if (window.AndroidApp && (openIt ? AndroidApp.openFile : AndroidApp.saveFile)) {
        var ok = openIt ? AndroidApp.openFile(rec.name, rec.type, b64) : AndroidApp.saveFile(rec.name, rec.type, b64);
        if (!ok) alert('Could not ' + (openIt ? 'open' : 'save') + ' the file.');
        return;
      }
    } catch (e) { }
    var a = document.createElement('a'); a.href = rec.data; a.download = rec.name; if (openIt) a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove();
  }
  function remove(id, owner) { del(id); if (onDelete) onDelete(id, owner); }
  function show(id, owner) {
    get(id, function (r) {
      if (!r) return;
      if (!isImg(r.type, r.name)) {
        if (confirm('Open "' + r.name + '"?\n\nOK opens it in your phone\'s viewer. Cancel lets you delete it instead.')) saveCopy(r, true);
        else if (confirm('Delete "' + r.name + '"?')) remove(id, owner);
        return;
      }
      ensureView(); cur = { id: id, owner: owner, rec: r }; view.querySelector('img').src = r.data; view.classList.add('open');
    });
  }
  // 📑 Combine (Dec 22 2026, owner: "give me the option to combine files" — four photos of one tire receipt): pick the
  // pictures and their order, and they become one PDF, one page per picture. The PDF takes the first picture's place
  // (same id, so the record keeps it); the other pictures are removed through the app's own delete handler.
  function b64bytes(d) { var bin = atob(String(d).slice(String(d).indexOf(',') + 1)), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function asJpeg(r, cb) {
    var im = new Image();
    im.onload = function () {
      var w = im.naturalWidth, h = im.naturalHeight;
      if (/jpe?g/i.test(r.type)) return cb({ w: w, h: h, bytes: b64bytes(r.data) });
      var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0);
      cb({ w: w, h: h, bytes: b64bytes(c.toDataURL('image/jpeg', 0.85)) });
    };
    im.onerror = function () { cb(null); };
    im.src = r.data;
  }
  function makePdf(pics) {   // pics: [{w,h,bytes}] → data URL of a PDF, one Letter-width page per picture
    var parts = [], len = 0, offs = [], enc = new TextEncoder();
    function add(x) { var u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; }
    function obj(n, body, stream) { offs[n] = len; add(n + ' 0 obj\n' + body); if (stream) { add('\nstream\n'); add(stream); add('\nendstream'); } add('\nendobj\n'); }
    add('%PDF-1.4\n%\xE2\xE3\n');
    var n = pics.length, kids = [];
    for (var i = 0; i < n; i++) kids.push((3 + i * 3) + ' 0 R');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Count ' + n + ' /Kids [' + kids.join(' ') + '] >>');
    pics.forEach(function (p, i) {
      var W = 612, H = Math.round(612 * p.h / p.w), b = 3 + i * 3, cs = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /Im0 Do Q';
      obj(b, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /XObject << /Im0 ' + (b + 2) + ' 0 R >> >> /Contents ' + (b + 1) + ' 0 R >>');
      obj(b + 1, '<< /Length ' + cs.length + ' >>', enc.encode(cs));
      obj(b + 2, '<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.bytes.length + ' >>', p.bytes);
    });
    var total = 3 + n * 3, xref = len, x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (var k = 1; k < total; k++) x += String(offs[k]).padStart(10, '0') + ' 00000 n \n';
    add(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var all = new Uint8Array(len), o = 0; parts.forEach(function (u) { all.set(u, o); o += u.length; });
    var bin = '', CH = 0x8000; for (var j = 0; j < all.length; j += CH) bin += String.fromCharCode.apply(null, all.subarray(j, j + CH));
    return { data: 'data:application/pdf;base64,' + btoa(bin), size: all.length };
  }
  var comb = null;
  function combine(ids, owner) {
    var recs = {}, left = ids.length;
    ids.forEach(function (id) { get(id, function (r) { if (r && isImg(r.type, r.name)) recs[id] = r; if (--left === 0) openComb(); }); });
    function openComb() {
      var imgs = ids.filter(function (id) { return recs[id]; }); if (imgs.length < 2) return;
      var order = imgs.slice();
      if (!comb) { comb = document.createElement('div'); comb.id = 'attComb'; document.body.appendChild(comb); }
      function draw() {
        comb.innerHTML = '<div class="ac-box"><div class="ac-h">📑 Combine into one PDF</div><div class="ac-s">Tap pictures to choose them and set the page order. ' + order.length + ' page' + (order.length === 1 ? '' : 's') + '.</div><div class="ac-g">' +
          imgs.map(function (id) { var k = order.indexOf(id); return '<button type="button" class="ac-i' + (k >= 0 ? ' on' : '') + '" data-id="' + esc(id) + '"><img alt="" src="' + recs[id].data + '">' + (k >= 0 ? '<b>' + (k + 1) + '</b>' : '') + '</button>'; }).join('') +
          '</div><label class="ac-s">Name<input class="ac-n" value="' + esc(comb.dataset.name || 'Receipt') + '"></label><div class="ac-s">The chosen pictures will be replaced by the one PDF.</div><div class="att-bar"><button type="button" class="btn" data-c="go"' + (order.length < 2 ? ' disabled' : '') + '>📑 Make PDF</button><button type="button" class="btn" data-c="clear">Clear order</button><button type="button" class="btn" data-c="x">Cancel</button></div></div>';
      }
      comb.dataset.name = 'Receipt'; draw(); comb.classList.add('open');
      comb.onclick = function (e) {
        var nm = comb.querySelector('.ac-n'); if (nm) comb.dataset.name = nm.value;
        var t = e.target.closest('[data-id],[data-c]'); if (!t) return;
        if (t.dataset.id) { var k = order.indexOf(t.dataset.id); if (k >= 0) order.splice(k, 1); else order.push(t.dataset.id); return draw(); }
        if (t.dataset.c === 'x') return comb.classList.remove('open');
        if (t.dataset.c === 'clear') { order = []; return draw(); }
        if (t.dataset.c === 'go' && order.length > 1) {
          t.disabled = true; t.textContent = 'Making…';
          var pics = [], n = 0;
          order.forEach(function (id, i) { asJpeg(recs[id], function (p) { pics[i] = p; if (++n === order.length) finish(); }); });
          function finish() {
            if (pics.some(function (p) { return !p; })) { alert('One of the pictures could not be read.'); return comb.classList.remove('open'); }
            var pdf = makePdf(pics), name = (comb.dataset.name || 'Receipt').trim().replace(/\.pdf$/i, '') + '.pdf';
            put(order[0], { name: name, type: 'application/pdf', size: pdf.size, data: pdf.data, added: Date.now(), pages: order.length }, function (ok) {
              if (!ok) { alert('Could not save the PDF — phone storage may be full.'); return comb.classList.remove('open'); }
              comb.classList.remove('open');
              var rest = order.slice(1); rest.forEach(function (id) { remove(id, owner); });
              document.querySelectorAll('.att[data-att="' + order[0] + '"]').forEach(function (b) { b.removeAttribute('data-ok'); b.classList.remove('img'); });
              hydrate();
            });
          }
        }
      };
    }
  }
  function combOpen() { return !!(comb && comb.classList.contains('open')); }
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('.att-comb'); if (!c) return;
    e.preventDefault(); e.stopPropagation(); combine(c.dataset.ids.split(' '), c.dataset.owner);
  }, true);
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.att[data-att]'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); show(b.dataset.att, b.dataset.owner);
  }, true);

  var css = document.createElement('style');
  css.textContent = '.att-list{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}' +
    '.att{background:var(--card2,#1d2b2f);border:1px solid var(--line,#2a3b40);color:var(--text,#eee);border-radius:10px;padding:6px 10px;display:flex;align-items:center;gap:6px;max-width:100%;font:inherit;font-size:12.5px;cursor:pointer}' +
    '.att.img{padding:0;width:72px;height:72px;overflow:hidden}.att.img img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.att-n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:180px}' +
    '#attView{position:fixed;inset:0;background:#000;z-index:80;display:none;align-items:center;justify-content:center;flex-direction:column}#attView.open{display:flex}' +
    '#attComb{position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:81;display:none;align-items:center;justify-content:center;padding:14px}#attComb.open{display:flex}' +
    '.ac-box{background:var(--card,#152024);color:var(--text,#eee);border:1px solid var(--line,#2a3b40);border-radius:16px;padding:16px;max-width:520px;width:100%;max-height:92vh;overflow:auto}' +
    '.ac-h{font-weight:800;font-size:17px;margin-bottom:4px}.ac-s{font-size:13px;opacity:.8;margin:6px 0;display:block}.ac-n{display:block;width:100%;margin-top:4px;padding:8px;border-radius:8px;border:1px solid var(--line,#2a3b40);background:var(--card2,#1d2b2f);color:inherit;font:inherit}' +
    '.ac-g{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.ac-i{position:relative;width:96px;height:96px;padding:0;border-radius:10px;overflow:hidden;border:3px solid transparent;background:#000;opacity:.5;cursor:pointer}.ac-i.on{border-color:var(--accent,#f90);opacity:1}' +
    '.ac-i img{width:100%;height:100%;object-fit:cover;display:block}.ac-i b{position:absolute;top:4px;left:4px;background:var(--accent,#f90);color:#000;border-radius:50%;width:24px;height:24px;line-height:24px;font-size:13px;text-align:center}' +
    '#attView img{max-width:100%;max-height:82vh}#attView .att-bar{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;justify-content:center}';
  document.head.appendChild(css);

  return { pick: pick, html: html, hydrate: hydrate, show: show, all: all, restore: restore, del: del,
    close: function () { if (combOpen()) comb.classList.remove('open'); else close(); }, isOpen: function () { return isOpen() || combOpen(); }, makePdf: makePdf, combine: combine,
    onDelete: function (fn) { onDelete = fn; } };
})();
