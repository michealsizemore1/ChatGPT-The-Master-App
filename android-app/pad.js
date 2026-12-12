/* 🎮 Game controller support for the Sizemore game apps (Dec 11 2026, owner got a Backbone controller).
 * One shared file, copied into each game by its bundle.py, which also sets window.PAD_APP to the game's id.
 * - In a game: controller buttons press the game's own keyboard keys (each game already plays with a keyboard).
 * - On menus/pause screens (anything covering the middle of the screen): D-pad / left stick move a teal highlight,
 *   A = select, B = back, ☰ Menu = pause/resume.
 * - ⧉ View = button setup: tap an action, press the button you want. Saved per game (localStorage pad_map_<id>).
 * Standard gamepad buttons: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 10 LS, 11 RS, 12–15 D-pad.
 * Stick directions are inputs 100–107 (left ↑↓←→, right ↑↓←→). */
(function () {
  if (window.__padLoaded) return; window.__padLoaded = 1;
  var APP = window.PAD_APP || 'game';
  var UP = 12, DN = 13, LF = 14, RT_ = 15, LSU = 100, LSD = 101, LSL = 102, LSR = 103, RSU = 104, RSD = 105, RSL = 106, RSR = 107;
  var NAMES = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'View', 9: 'Menu', 10: 'L-stick press', 11: 'R-stick press',
    12: 'D-pad ↑', 13: 'D-pad ↓', 14: 'D-pad ←', 15: 'D-pad →', 100: 'L-stick ↑', 101: 'L-stick ↓', 102: 'L-stick ←', 103: 'L-stick →',
    104: 'R-stick ↑', 105: 'R-stick ↓', 106: 'R-stick ←', 107: 'R-stick →' };
  function dir(k, b, s) { return [k, b, s]; }
  // Each game: [id, label, keyboard key, default inputs]
  var GAMES = {
    ace: [['up', 'Fly up', 'ArrowUp', [UP, LSU]], ['down', 'Fly down', 'ArrowDown', [DN, LSD]], ['left', 'Fly left', 'ArrowLeft', [LF, LSL]], ['right', 'Fly right', 'ArrowRight', [RT_, LSR]],
      ['fire', 'Fire', 'z', [0, 7]], ['roll', 'Roll', 'x', [2, 5]]],
    moto: [['up', 'Lane up', 'ArrowUp', [UP, LSU]], ['down', 'Lane down', 'ArrowDown', [DN, LSD]], ['back', 'Lean back / wheelie', 'ArrowLeft', [LF, LSL]], ['fwd', 'Lean forward', 'ArrowRight', [RT_, LSR]],
      ['gas', 'Gas', 'z', [0, 7]], ['turbo', 'Turbo', 'x', [2, 5]]],
    hopper: [['left', 'Steer left', 'ArrowLeft', [LF, LSL]], ['right', 'Steer right', 'ArrowRight', [RT_, LSR]], ['faster', 'Faster', 'ArrowUp', [UP, LSU, 7]], ['slower', 'Slower', 'ArrowDown', [DN, LSD, 6]],
      ['jump', 'Jump', ' ', [0, 5]]],
    strike: [['left', 'Run left', 'ArrowLeft', [LF, LSL]], ['right', 'Run right', 'ArrowRight', [RT_, LSR]], ['up', 'Climb up', 'ArrowUp', [UP, LSU]], ['down', 'Duck / climb down', 'ArrowDown', [DN, LSD]],
      ['jump', 'Jump', 'z', [0]], ['knife', 'Knife', 'x', [2, 5]], ['weapon', 'Weapon', 'c', [3, 7]]],
    racing: [['left', 'Steer left', 'ArrowLeft', [LF, LSL]], ['right', 'Steer right', 'ArrowRight', [RT_, LSR]], ['gas', 'Gas', 'ArrowUp', [7, 0]], ['brake', 'Brake / drift', 'ArrowDown', [6, 1]],
      ['nitro', 'Nitro', ' ', [2, 5]]],
    frostbite: [['left', 'Steer left', 'ArrowLeft', [LF, LSL]], ['right', 'Steer right', 'ArrowRight', [RT_, LSR]], ['gas', 'Gas', 'ArrowUp', [7, 0]], ['brake', 'Brake', 'ArrowDown', [6, 1]],
      ['boost', 'Boost', ' ', [2, 5]]],
    skypacer: [['fwd', 'Fly forward', 'w', [RSU, UP]], ['back', 'Fly back', 's', [RSD, DN]], ['sleft', 'Fly left', 'a', [RSL, LF]], ['sright', 'Fly right', 'd', [RSR, RT_]],
      ['climb', 'Climb', 'i', [LSU]], ['sink', 'Descend', 'k', [LSD]], ['tleft', 'Turn left', 'j', [LSL]], ['tright', 'Turn right', 'l', [LSR]], ['launch', 'Launch', ' ', [0]]],
    // Stick School flies with its own analog stick code; these are its buttons ("fn:" = a function the page puts in window.PAD_FN).
    stickschool: [['tko', 'Take off / land', 'fn:tko', [0]], ['brake', 'Brake (hover in place)', 'fn:brake', [1]], ['rth', 'Return to Home', 'fn:rth', [3]],
      ['view', 'Change view', 'fn:view', [2]], ['tiltUp', 'Camera tilt up', 'fn:tiltUp', [5]], ['tiltDn', 'Camera tilt down', 'fn:tiltDn', [4]],
      ['modeUp', 'Faster flight mode', 'fn:modeUp', [UP]], ['modeDn', 'Slower flight mode', 'fn:modeDn', [DN]]]
  };
  var ACTS = GAMES[APP] || [];
  var KEY = 'pad_map_' + APP;
  var map = {};
  function load() { map = {}; ACTS.forEach(function (a) { map[a[0]] = a[3].slice(); }); try { var m = JSON.parse(localStorage.getItem(KEY) || '{}'); for (var k in m) if (map[k]) map[k] = m[k]; } catch (e) { } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(map)); } catch (e) { } }
  load();

  // ── style + toast ──
  var css = document.createElement('style');
  css.textContent = '.padf{outline:3px solid #2DD4BF!important;outline-offset:2px!important;box-shadow:0 0 0 7px rgba(45,212,191,.35)!important}' +
    '#padToast{position:fixed;left:50%;top:14px;transform:translateX(-50%);background:rgba(15,23,42,.94);color:#e5e7eb;font:600 15px system-ui,sans-serif;padding:9px 16px;border-radius:12px;z-index:2147483646;border:1px solid #2DD4BF;pointer-events:none;transition:opacity .3s}' +
    '#padSet{position:fixed;inset:0;background:rgba(2,6,23,.94);z-index:2147483645;color:#e5e7eb;font:15px system-ui,sans-serif;overflow:auto;padding:18px 16px 30px}' +
    '#padSet h2{margin:0 0 4px;font-size:20px}#padSet .ps-sub{color:#94a3b8;margin-bottom:12px;font-size:13px}' +
    '#padSet .ps-row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:#0f172a;border:1px solid #334155;color:#e5e7eb;border-radius:12px;padding:11px 12px;margin:6px 0;font:inherit}' +
    '#padSet .ps-l{flex:1;font-weight:700}#padSet .ps-chip{background:#1e293b;border:1px solid #475569;border-radius:8px;padding:3px 8px;font-size:13px;margin-left:4px;white-space:nowrap}' +
    '#padSet .ps-wait{border-color:#2DD4BF;background:#0b2a2a}#padSet .ps-bar{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}' +
    '#padSet .ps-btn{background:#1e293b;border:1px solid #475569;color:#e5e7eb;border-radius:10px;padding:10px 14px;font:600 15px system-ui,sans-serif}';
  (document.head || document.documentElement).appendChild(css);
  var toastT;
  function toast(t) { var d = document.getElementById('padToast'); if (!d) { d = document.createElement('div'); d.id = 'padToast'; document.body.appendChild(d); }
    d.textContent = t; d.style.opacity = '1'; clearTimeout(toastT); toastT = setTimeout(function () { d.style.opacity = '0'; }, 3200); }

  // ── keys to the game ──
  var held = {};
  function key(k, down) {
    if (k.indexOf('fn:') === 0) { var f = window.PAD_FN && window.PAD_FN[k.slice(3)]; if (f) try { f(down); } catch (e) { } return; }
    var code = k === ' ' ? 'Space' : k.length === 1 ? 'Key' + k.toUpperCase() : k;
    var ev = new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code: code, bubbles: true, cancelable: true });
    window.dispatchEvent(ev);
  }
  function releaseAll() { for (var id in held) if (held[id]) { held[id] = false; var a = ACTS.filter(function (x) { return x[0] === id; })[0]; if (a) key(a[2], false); } }

  // ── is a game being played (canvas in the middle) or is a menu up? ──
  function vis(el) { if (!el || !el.getBoundingClientRect) return false; var r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false;
    var x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    var t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t)); }
  // In a game = the game's canvas shows in the middle of the screen. Invisible layers on top (e.g. Road Racer's full-screen
  // touch-button layer) are looked through; anything with a background (a menu, a pause screen, a card) means a menu.
  function clear(e) { var cs = getComputedStyle(e), bg = cs.backgroundColor;
    var noBg = (bg === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(bg)) && cs.backgroundImage === 'none';
    return noBg && !/^(BUTTON|INPUT|SELECT|A|TEXTAREA|LABEL)$/.test(e.tagName); }
  function inGame() { if (document.getElementById('padSet')) return false;
    var x = innerWidth / 2, y = innerHeight / 2, els = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
    for (var i = 0; i < els.length; i++) { var e = els[i]; if (!e) break; if (e.tagName === 'CANVAS') return true;
      if (e === document.body || e === document.documentElement) return false; if (!clear(e)) return false; }
    return false; }

  // ── menu navigation ──
  var cur = null;
  function cands() { var sel = 'button,a[href],[onclick],[data-go],.btn,[role=button],select,input:not([type=hidden]),summary,.ps-row';
    return Array.prototype.filter.call(document.querySelectorAll(sel), function (e) { return !e.disabled && vis(e); }); }
  function setCur(e) { if (cur) cur.classList.remove('padf'); cur = e; if (e) { e.classList.add('padf'); try { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (x) { } } }
  function center(e) { var r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function move(dx, dy) {
    var list = cands(); if (!list.length) return;
    if (!cur || list.indexOf(cur) < 0) { setCur(list[0]); return; }
    var c = center(cur), best = null, bs = 1e9;
    list.forEach(function (e) { if (e === cur) return; var p = center(e), vx = p[0] - c[0], vy = p[1] - c[1];
      var along = vx * dx + vy * dy; if (along <= 4) return; var side = Math.abs(vx * dy - vy * dx); var s = along + side * 2.2; if (s < bs) { bs = s; best = e; } });
    if (best) setCur(best);
  }
  function backTarget() { var re = /^\s*(‹|←|⬅|✕|×|back|close|done|resume|cancel|menu|home)\b/i;
    return cands().filter(function (e) { return re.test((e.textContent || e.getAttribute('aria-label') || '').trim()); })[0]; }
  function press(e) { if (!e) return; if (e.tagName === 'SELECT' || (e.tagName === 'INPUT' && /text|number|search/.test(e.type))) { e.focus(); return; } e.click(); }

  // ── reading the controller ──
  var prev = {}, rep = {}, listening = null, connected = false;
  function inputsNow(gp) { var on = {};
    for (var i = 0; i < gp.buttons.length && i < 16; i++) { var b = gp.buttons[i]; if (b && (b.pressed || b.value > 0.5)) on[i] = 1; }
    var a = gp.axes || [], T = 0.5;
    if (a[1] < -T) on[LSU] = 1; if (a[1] > T) on[LSD] = 1; if (a[0] < -T) on[LSL] = 1; if (a[0] > T) on[LSR] = 1;
    if (a[3] < -T) on[RSU] = 1; if (a[3] > T) on[RSD] = 1; if (a[2] < -T) on[RSL] = 1; if (a[2] > T) on[RSR] = 1;
    return on; }
  function edge(on, i) { return on[i] && !prev[i]; }
  function repeatDir(on, i, now) { if (!on[i]) { rep[i] = 0; return false; } if (!prev[i]) { rep[i] = now + 380; return true; } if (now >= rep[i]) { rep[i] = now + 140; return true; } return false; }

  function tick() {
    requestAnimationFrame(tick);
    var pads = navigator.getGamepads ? navigator.getGamepads() : []; var gp = null;
    for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
    if (!gp) { if (connected) { connected = false; releaseAll(); setCur(null); } return; }
    if (!connected) { connected = true; if (ACTS.length) toast('🎮 Controller ready · ⧉ View button = button setup'); }
    var on = inputsNow(gp), now = performance.now();
    if (listening) {   // button setup: the next press is the new button
      for (var k in on) if (!prev[k]) { k = +k; if (k === 8) { listening = null; drawSet(); } else { map[listening] = [k]; save(); listening = null; drawSet(); } break; }
      prev = on; return;
    }
    if (edge(on, 8) && ACTS.length) { if (document.getElementById('padSet')) closeSet(); else openSet(); prev = on; return; }
    if (inGame()) {
      if (cur) setCur(null);
      ACTS.forEach(function (a) { var down = a[3] && (map[a[0]] || []).some(function (x) { return on[x]; });
        if (down !== !!held[a[0]]) { held[a[0]] = down; key(a[2], down); } });
      if (edge(on, 9)) { var hp = document.getElementById('hPause') || document.querySelector('[data-a="menu"]'); if (hp && vis(hp)) hp.click(); else key('Escape', true); }
    } else {
      releaseAll();
      if (repeatDir(on, UP, now) || repeatDir(on, LSU, now)) move(0, -1);
      if (repeatDir(on, DN, now) || repeatDir(on, LSD, now)) move(0, 1);
      if (repeatDir(on, LF, now) || repeatDir(on, LSL, now)) move(-1, 0);
      if (repeatDir(on, RT_, now) || repeatDir(on, LSR, now)) move(1, 0);
      if (edge(on, 0)) { if (!cur || !vis(cur)) move(0, 1); else press(cur); }
      if (edge(on, 1)) { if (document.getElementById('padSet')) closeSet(); else { var b = backTarget(); if (b) b.click(); else key('Escape', true); } }
      if (edge(on, 9)) { key('Escape', true); var r = cands().filter(function (e) { return /resume|play|start|go\b/i.test(e.textContent || ''); })[0]; if (r) r.click(); }
    }
    prev = on;
  }

  // ── button setup screen ──
  function openSet() { releaseAll(); var hp = document.getElementById('hPause') || document.querySelector('[data-a="menu"]'); if (inGame() && hp && vis(hp)) hp.click();
    var d = document.createElement('div'); d.id = 'padSet'; document.body.appendChild(d); drawSet(); }
  function closeSet() { var d = document.getElementById('padSet'); if (d) d.remove(); listening = null; setCur(null); }
  function drawSet() {
    var d = document.getElementById('padSet'); if (!d) return; var keepIdx = cur ? cands().indexOf(cur) : 0;
    var h = '<h2>🎮 Controller buttons</h2><div class="ps-sub">Tap an action (or highlight it and press A), then press the button you want for it. ⧉ View cancels. Saved for this game.</div>';
    ACTS.forEach(function (a) { var w = listening === a[0];
      h += '<button class="ps-row' + (w ? ' ps-wait' : '') + '" data-act="' + a[0] + '"><span class="ps-l">' + a[1] + '</span>' +
        (w ? '<span class="ps-chip">Press a button…</span>' : (map[a[0]] || []).map(function (x) { return '<span class="ps-chip">' + (NAMES[x] || x) + '</span>'; }).join('')) + '</button>'; });
    h += '<div class="ps-bar"><button class="ps-btn" id="psReset">↺ Reset to default</button><button class="ps-btn" id="psDone">✓ Done</button></div>' +
      '<div class="ps-sub" style="margin-top:14px">On menus: D-pad or left stick moves, A selects, B goes back. ☰ Menu pauses or resumes.</div>';
    d.innerHTML = h;
    Array.prototype.forEach.call(d.querySelectorAll('[data-act]'), function (b) { b.onclick = function () { listening = b.getAttribute('data-act'); drawSet(); }; });
    document.getElementById('psReset').onclick = function () { try { localStorage.removeItem(KEY); } catch (e) { } load(); drawSet(); toast('Buttons reset'); };
    document.getElementById('psDone').onclick = closeSet;
    if (connected) { var c = cands(); setCur(c[Math.min(Math.max(keepIdx, 0), c.length - 1)] || null); }
  }
  window.PAD = { open: openSet, map: function () { return map; }, actions: ACTS, test: { inGame: inGame, cands: cands } };
  window.addEventListener('gamepadconnected', function () { });
  requestAnimationFrame(tick);
})();
