// 🎨 BeyondStride look (Dec 6 2026) for the Running & Athletics apps (Track & Field, NCAA Track & Field, Cross Country).
// Reads BeyondStride's current colours (its seasonal theme too) through the app's Bridge, AndroidApp.bsTheme(), which asks
// BeyondStride's ThemeProvider; sets the --bs-* CSS variables the page uses, and draws the same falling effect (snow…).
// Falls back to the last colours seen, then to BeyondStride's usual green-grey look. Re-reads when the app comes back.
(function () {
  var BASE = { light: true, season: '', bg: 'rgba(72,84,79,1)', card: 'rgba(28,36,33,1)', accent: 'rgba(212,230,53,1)', edge: '',
    bar: 'rgba(14,20,18,1)', line: 'rgba(255,255,255,0.133)', effects: false };
  function soft(c, a) { var m = /rgba?\(([^,]+),([^,]+),([^,)]+)/.exec(c || ''); return m ? 'rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',' + a + ')' : c; }
  function read() {
    var t = null;
    try { if (window.AndroidApp && AndroidApp.bsTheme) { var s = AndroidApp.bsTheme(); if (s) { t = JSON.parse(s); localStorage.setItem('bs_theme', s); } } } catch (e) { t = null; }
    if (!t) try { t = JSON.parse(localStorage.getItem('bs_theme') || 'null'); } catch (e) { t = null; }
    return t || BASE;
  }
  var cur = null;
  function apply() {
    var t = read(), r = document.documentElement.style;
    r.setProperty('--bs-bg', t.bg); r.setProperty('--bs-card', t.card); r.setProperty('--bs-accent', t.accent);
    r.setProperty('--bs-accent-soft', soft(t.accent, 0.16)); r.setProperty('--bs-accent-line', soft(t.accent, 0.45));
    r.setProperty('--bs-edge', t.edge || 'transparent'); r.setProperty('--bs-bar', t.bar); r.setProperty('--bs-line', /,\s*1(\.0+)?\)$/.test(t.line || '') ? soft(t.line, 0.4) : (t.line || BASE.line));
    var meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.setAttribute('content', t.bar);
    cur = t; fx();
  }
  // Falling effect, like BeyondStride's (dots and/or emoji; "up" = rising, e.g. Halloween bats).
  var cv = null, ctx = null, parts = [], raf = 0, last = 0;
  function fx() {
    var on = cur && cur.effects && cur.fx && ((cur.fx.dots || []).length || (cur.fx.emoji || []).length);
    if (!on) { if (cv) { cancelAnimationFrame(raf); raf = 0; cv.remove(); cv = null; } return; }
    if (!document.body) { document.addEventListener('DOMContentLoaded', fx, { once: true }); return; }
    if (!cv) { cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
      document.body.appendChild(cv); ctx = cv.getContext('2d'); size(); }
    var f = cur.fx, n = f.count || 45, kinds = [];
    (f.dots || []).forEach(function (c) { kinds.push({ c: c }); }); (f.emoji || []).forEach(function (e) { kinds.push({ e: e }); });
    parts = []; for (var i = 0; i < n; i++) parts.push(make(kinds, true));
    parts.kinds = kinds; if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
  }
  function size() { if (!cv) return; var d = Math.min(window.devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  function make(kinds, anywhere) { var k = kinds[Math.floor(Math.random() * kinds.length)], up = cur.fx.up, sp = cur.fx.speed || 1;
    return { k: k, x: Math.random() * innerWidth, y: anywhere ? Math.random() * innerHeight : (up ? innerHeight + 20 : -20), r: k.e ? 14 + Math.random() * 8 : 1.4 + Math.random() * 2.6,
      vy: (18 + Math.random() * 34) * sp * (up ? -1 : 1), ph: Math.random() * 6, a: 0.5 + Math.random() * 0.5 }; }
  function step(t) { if (!cv) return; var dt = Math.min(0.05, (t - last) / 1000); last = t; ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (var i = 0; i < parts.length; i++) { var p = parts[i]; p.y += p.vy * dt; p.ph += dt; p.x += Math.sin(p.ph) * 10 * dt;
      if (p.y > innerHeight + 30 || p.y < -30) parts[i] = p = make(parts.kinds, false);
      ctx.globalAlpha = p.a; if (p.k.e) { ctx.font = p.r + 'px sans-serif'; ctx.fillText(p.k.e, p.x, p.y); } else { ctx.fillStyle = p.k.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); } }
    ctx.globalAlpha = 1; raf = requestAnimationFrame(step); }
  window.addEventListener('resize', size);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) apply(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } });
  window.bsLook = { apply: apply, theme: function () { return cur; } };
  apply();
})();
