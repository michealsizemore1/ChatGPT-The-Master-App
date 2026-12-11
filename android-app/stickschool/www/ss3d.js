/* Stick School: realistic 3D world (Dec 10 2026, owner: "make the graphics more realistic").
 * three.js (r149, packed in the app, works offline) draws the place, objects, runner, pilot and the drone with sunlight,
 * soft shadows, textured grass/sand/track, sky, clouds, haze and distant hills. The game's physics and lessons are
 * unchanged: stick-school.html gives this the same camera it used for its old flat drawing (camOf), and labels/HUD
 * stay on the 2D canvas on top. If WebGL isn't available the old drawing is used. World: metres, x east, y north, z up. */
(function () {
  var T = window.THREE, S3D = window.S3D = { ok: false };
  if (!T) return;
  (T.Object3D.DEFAULT_UP || T.Object3D.DefaultUp).set(0, 0, 1);
  var TAU = Math.PI * 2, R, scene, cam, sun, hemi, built = null, dyn = {}, objsRef = null, envRef = null, clock = 0;

  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function col(c) { var m = /rgba?\(([^)]+)\)/.exec(c || ''); if (m) { var p = m[1].split(',').map(Number); return { c: new T.Color(p[0] / 255, p[1] / 255, p[2] / 255), a: p[3] == null ? 1 : p[3] }; } return { c: new T.Color(c || '#fff'), a: 1 }; }
  function std(c, r, extra) { var o = { color: c, roughness: r == null ? .8 : r, metalness: 0 }; for (var k in extra || {}) o[k] = extra[k]; return new T.MeshStandardMaterial(o); }
  function canvasTex(w, h, fn, rep) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); var t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = R ? Math.min(8, R.capabilities.getMaxAnisotropy()) : 1; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
  // Noise speckle on a canvas: many small soft dabs in shades around a base colour.
  function dabs(g, w, h, n, cols, rmin, rmax, alpha, r0) { var r = r0 || Math.random; for (var i = 0; i < n; i++) { g.globalAlpha = alpha * (.4 + r() * .6); g.fillStyle = cols[(r() * cols.length) | 0]; var x = r() * w, y = r() * h, s = rmin + r() * (rmax - rmin); g.beginPath(); g.ellipse(x, y, s, s * (.4 + r() * .8), r() * 3, 0, TAU); g.fill(); if (x < rmax) { g.beginPath(); g.ellipse(x + w, y, s, s * .6, 0, 0, TAU); g.fill(); } if (y < rmax) { g.beginPath(); g.ellipse(x, y + h, s, s * .6, 0, 0, TAU); g.fill(); } } g.globalAlpha = 1; }

  // ── textures ──
  var TX = {};
  function grassTex(base, dark, light, stripes) {
    return canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      var r = rng(7);
      dabs(g, w, h, 900, [dark, light, base], 6, 26, .35, r);
      // blades
      for (var i = 0; i < 14000; i++) { var x = r() * w, y = r() * h, l = 2 + r() * 5; g.strokeStyle = r() < .5 ? dark : light; g.globalAlpha = .25 + r() * .35; g.lineWidth = .8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 2, y - l); g.stroke(); }
      g.globalAlpha = 1;
      if (stripes) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, 0, w / 2, h); }
    }, [1, 1]);
  }
  function sandTex() { return canvasTex(512, 512, function (g, w, h) { g.fillStyle = '#d9c393'; g.fillRect(0, 0, w, h); var r = rng(3); dabs(g, w, h, 600, ['#c8ae7a', '#e8d6aa', '#cdb688'], 4, 22, .35, r); for (var i = 0; i < 16000; i++) { g.fillStyle = r() < .5 ? 'rgba(120,96,60,.35)' : 'rgba(255,248,225,.45)'; g.fillRect(r() * w, r() * h, 1, 1); } }, [1, 1]); }
  function macroTex(seed, a, b) { return canvasTex(256, 256, function (g, w, h) { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); dabs(g, w, h, 160, [a, b], 18, 60, .5, rng(seed)); }, [1, 1]); }
  function pathTex(kind) {
    return canvasTex(256, 256, function (g, w, h) {
      var r = rng(11);
      if (kind === 'track') { g.fillStyle = '#a8492f'; g.fillRect(0, 0, w, h); dabs(g, w, h, 500, ['#9a3f27', '#b9583a'], 2, 7, .4, r); g.fillStyle = 'rgba(255,255,255,.92)'; for (var i = 0; i <= 8; i++) { var x = 3 + i * (w - 6) / 8; g.fillRect(x - 1.5, 0, 3, h); } }
      else if (kind === 'dirt') { g.fillStyle = '#8a6b45'; g.fillRect(0, 0, w, h); dabs(g, w, h, 700, ['#7a5c38', '#9c7c52', '#6d5232'], 2, 10, .45, r); for (var j = 0; j < 260; j++) { g.fillStyle = 'rgba(70,60,50,.55)'; g.fillRect(r() * w, r() * h, 2, 2); } var e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(60,90,40,.65)'); e.addColorStop(.12, 'rgba(60,90,40,0)'); e.addColorStop(.88, 'rgba(60,90,40,0)'); e.addColorStop(1, 'rgba(60,90,40,.65)'); g.fillStyle = e; g.fillRect(0, 0, w, h); }
      else { g.fillStyle = '#9aa39b'; g.fillRect(0, 0, w, h); dabs(g, w, h, 900, ['#8b938c', '#aab2ab', '#7f8780'], 1, 4, .5, r); g.fillStyle = 'rgba(70,80,70,.5)'; g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h); }
    }, [1, 1]);
  }
  function padTex(home, target) {
    return canvasTex(256, 256, function (g, w, h) {
      var c = w / 2; g.clearRect(0, 0, w, h);
      if (target) { [['#f97316', 1], ['#fff', .55], ['#f97316', .2]].forEach(function (x) { g.fillStyle = x[0]; g.beginPath(); g.arc(c, c, c * x[1] - 2, 0, TAU); g.fill(); }); return; }
      g.fillStyle = '#1f2937'; g.beginPath(); g.arc(c, c, c - 2, 0, TAU); g.fill();
      g.strokeStyle = '#facc15'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c - 14, 0, TAU); g.stroke();
      if (home) { g.fillStyle = '#fff'; g.font = '900 120px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', c, c + 6); }
    });
  }
  function letterTex(t, bg) { return canvasTex(128, 80, function (g, w, h) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 56px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 3); }); }
  function cloudTex() { return canvasTex(256, 128, function (g, w, h) { var r = rng(5); for (var i = 0; i < 40; i++) { var x = w * (.15 + r() * .7), y = h * (.35 + r() * .35), s = 14 + r() * 34, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); } }); }
  function tuftTex() { return canvasTex(64, 64, function (g, w, h) { var r = rng(9); for (var i = 0; i < 26; i++) { var x = 8 + r() * 48; g.strokeStyle = r() < .5 ? '#5e8a3e' : '#7aa451'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - .5) * 10, h * .5, x + (r() - .5) * 18, h * (.05 + r() * .4)); g.stroke(); } }); }

  // ── geometry helpers ──
  // Merge non-indexed geometries with a vertex colour each, into one (for instanced trees).
  function merge(parts) {
    var pos = [], nor = [], colr = [];
    parts.forEach(function (p) { var g = p.g.index ? p.g.toNonIndexed() : p.g; g.applyMatrix4(p.m || new T.Matrix4()); if (!g.attributes.normal) g.computeVertexNormals(); var a = g.attributes.position.array, n = g.attributes.normal.array, cc = p.c;
      var j = p.jit ? (Math.random() - .5) * p.jit : 0; for (var i = 0; i < a.length; i += 3) { pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); colr.push(cc.r + j, cc.g + j * 1.2, cc.b + j * .6); } });
    var out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T.Float32BufferAttribute(colr, 3)); return out;
  }
  function M(x, y, z, sx, sy, sz, rx) { var m = new T.Matrix4().makeRotationX(rx || 0); m.premultiply(new T.Matrix4().makeScale(sx || 1, sy || 1, sz || 1)); m.setPosition(x, y, z); return m; }
  function lumpy(r, det, amt, seed) { var g = new T.IcosahedronGeometry(r, det), a = g.attributes.position, rr = rng(seed); for (var i = 0; i < a.count; i++) { var k = 1 + (rr() - .5) * amt; a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k); } return g; }
  function upCyl(rt, rb, h, seg) { var g = new T.CylinderGeometry(rt, rb, h, seg || 8, 1); g.rotateX(Math.PI / 2); g.translate(0, 0, h / 2); return g; }
  function upCone(r, h, seg) { var g = new T.ConeGeometry(r, h, seg || 9, 1); g.rotateX(Math.PI / 2); g.translate(0, 0, h / 2); return g; }
  var bark = new T.Color('#5b3f26'), leafA = new T.Color('#2f6b33'), leafB = new T.Color('#3f7d36'), leafC = new T.Color('#24552a'), pine = new T.Color('#1f4a2a');
  function deciduous(seed) { var r = rng(seed), parts = [{ g: upCyl(.16, .26, 2.6, 7), c: bark, jit: .05 }];
    for (var i = 0; i < 5; i++) { var a = r() * TAU, d = i ? .7 + r() * .6 : 0; parts.push({ g: lumpy(1.2 + r() * .7, 2, .22, seed * 10 + i), m: M(Math.cos(a) * d, Math.sin(a) * d, 3.2 + r() * 1.3 + (i ? 0 : .6)), c: [leafA, leafB, leafC][i % 3], jit: .08 }); }
    return merge(parts); }
  function conifer(seed) { var r = rng(seed), parts = [{ g: upCyl(.12, .2, 1.6, 6), c: bark, jit: .04 }];
    for (var i = 0; i < 4; i++) { var rr = 1.7 - i * .36, h = 2.2 - i * .25; parts.push({ g: upCone(rr * (.9 + r() * .2), h, 9), m: M(0, 0, 1.1 + i * 1.05), c: pine, jit: .06 }); }
    return merge(parts); }

  // ── the parts that don't depend on the lesson ──
  function base() {
    scene = new T.Scene();
    cam = new T.PerspectiveCamera(50, 1, .08, 2400);
    hemi = new T.HemisphereLight(0xcfe6ff, 0x3a4a2a, .5); scene.add(hemi);
    sun = new T.DirectionalLight(0xfff1dc, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    var sc = sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 260; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
    scene.add(sun); scene.add(sun.target);
    // sky dome
    var skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new T.Color('#3f7fcf') }, hor: { value: new T.Color('#dbeaf5') }, sunDir: { value: new T.Vector3(.4, -.6, .7).normalize() } },
      vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; varying vec3 vd; void main(){ float h = clamp(vd.z,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.55)); if(vd.z<0.0) c = hor*0.92; float s = max(dot(vd, sunDir),0.0); c += vec3(1.0,0.92,0.75)*(pow(s,600.0)*1.6 + pow(s,12.0)*0.18); gl_FragColor = vec4(c,1.0); }' });
    dyn.sky = new T.Mesh(new T.SphereGeometry(1800, 32, 16), skyMat); dyn.sky.renderOrder = -1; scene.add(dyn.sky);
    scene.fog = new T.Fog(0xcfe0ea, 260, 2300);
    // clouds
    dyn.clouds = new T.Group(); var ct = cloudTex(), cr = rng(21);
    for (var i = 0; i < 18; i++) { var sp = new T.Sprite(new T.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, opacity: .75 + cr() * .2 })); var a = cr() * TAU, d = 500 + cr() * 800; sp.position.set(Math.cos(a) * d, Math.sin(a) * d, 160 + cr() * 220); sp.scale.set(260 + cr() * 260, 90 + cr() * 70, 1); dyn.clouds.add(sp); }
    scene.add(dyn.clouds);
    TX.tuft = tuftTex();
  }

  // ── the place and the lesson's objects ──
  function build(E, envName, OBJS) {
    if (built) { scene.remove(built); built.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map && m.map !== TX.tuft) m.map.dispose(); m.dispose(); }); }); }
    built = new T.Group(); scene.add(built); dyn.gates = []; dyn.socks = []; dyn.water = null; dyn.flags = [];
    var beach = envName === 'beach', trail = envName === 'trail';
    // ground: fine texture + a big, faint pattern so it doesn't look tiled
    var gt = beach ? sandTex() : grassTex(E.g2, E.g1, beach ? '#eee' : '#8fb86b', envName === 'field' || envName === 'course' || envName === 'track');
    gt.repeat.set(160, 160);
    var gm = std(beach ? 0xffffff : 0xc8d2b8, .95, { map: gt });
    var mt = macroTex(envName.length * 31, beach ? '#9a8a6a' : '#5a7040', beach ? '#fff7e6' : '#b6cf8e'); mt.repeat.set(6, 6);
    gm.onBeforeCompile = function (sh) { sh.uniforms.macro = { value: mt }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMac;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMac = uv*6.0;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D macro; varying vec2 vMac;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(0.78, 1.22, texture2D(macro, vMac).r);'); };
    var ground = new T.Mesh(new T.PlaneGeometry(2400, 2400), gm); ground.receiveShadow = true; built.add(ground);
    // distant hills + a ring of trees on the horizon
    var hg = new T.BufferGeometry(), hp = [], hc = [], hr = rng(envName.length * 7 + 1), N = 96, hills = [];
    for (var i = 0; i <= N; i++) hills.push(18 + hr() * 50 + Math.sin(i * .37) * 14);
    for (i = 0; i < N; i++) { var a0 = i / N * TAU, a1 = (i + 1) / N * TAU, ri = 640, ro = 980, h0 = hills[i], h1 = hills[i + 1];
      if (beach && Math.sin(a0) > -.15 && Math.sin(a1) > -.15) continue;  // the sea is to the north
      var P = [[Math.sin(a0) * ri, Math.cos(a0) * ri, 0], [Math.sin(a1) * ri, Math.cos(a1) * ri, 0], [Math.sin(a1) * ro, Math.cos(a1) * ro, h1 * 1.1], [Math.sin(a0) * ro, Math.cos(a0) * ro, h0 * 1.1]];
      [0, 1, 2, 0, 2, 3].forEach(function (k) { hp.push(P[k][0], P[k][1], P[k][2]); var c = k > 1 ? (beach ? [.32, .4, .26] : [.12, .22, .12]) : (beach ? [.5, .46, .32] : [.16, .27, .13]); hc.push(c[0], c[1], c[2]); }); }
    hg.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); hg.setAttribute('color', new T.Float32BufferAttribute(hc, 3)); hg.computeVertexNormals();
    built.add(new T.Mesh(hg, std(0xffffff, 1, { vertexColors: true, side: T.DoubleSide })));
    // trees: lesson trees (with shadows) + far ones, all instanced (a few shapes, scaled and turned)
    var shapes = trail ? [conifer(1), conifer(2), conifer(3), deciduous(4)] : [deciduous(1), deciduous(2), deciduous(3), conifer(4)];
    var lists = shapes.map(function () { return []; }), far = shapes.map(function () { return []; });
    OBJS.forEach(function (o, i) { if (o.k === 'tree') lists[(i * 7 + (o.s * 10 | 0)) % shapes.length].push(o); });
    var fr = rng(envName.length * 13 + 5);
    for (i = 0; i < (beach ? 60 : 260); i++) { var a = fr() * TAU, d = 190 + fr() * 380, x = Math.sin(a) * d, y = 40 + Math.cos(a) * d; if (beach && y > 40) continue; far[i % shapes.length].push({ x: x, y: y, s: 1.4 + fr() * 1.2 }); }
    function inst(geo, arr, shadow) { if (!arr.length) return; var mesh = new T.InstancedMesh(geo, std(0xffffff, .85, { vertexColors: true }), arr.length), m = new T.Matrix4(), q = new T.Quaternion(), r = rng(arr.length + 3);
      arr.forEach(function (o, k) { var s = o.s || 1; q.setFromAxisAngle(new T.Vector3(0, 0, 1), r() * TAU); m.compose(new T.Vector3(o.x, o.y, 0), q, new T.Vector3(s, s, s * (.9 + r() * .25))); mesh.setMatrixAt(k, m); });
      mesh.castShadow = shadow; mesh.receiveShadow = shadow; mesh.frustumCulled = false; built.add(mesh); }
    shapes.forEach(function (g, k) { inst(g, lists[k], true); inst(g, far[k], false); });
    // grass tufts near the middle (not on the beach)
    if (!beach) { var tg = new T.PlaneGeometry(.5, .35); tg.rotateX(Math.PI / 2); tg.translate(0, 0, .17); var t2 = tg.clone(); t2.rotateZ(Math.PI / 2); var tuftG = merge([{ g: tg, c: new T.Color(1, 1, 1) }, { g: t2, c: new T.Color(1, 1, 1) }]);
      var tm = new T.MeshStandardMaterial({ map: TX.tuft, alphaTest: .5, side: T.DoubleSide, roughness: 1, color: 0xb8d090 }), n = 2600, tu = new T.InstancedMesh(tuftG, tm, n), m2 = new T.Matrix4(), q2 = new T.Quaternion(), r2 = rng(17);
      for (i = 0; i < n; i++) { var rr = 4 + Math.pow(r2(), .7) * 70, aa = r2() * TAU, s2 = .6 + r2() * .9; q2.setFromAxisAngle(new T.Vector3(0, 0, 1), r2() * TAU); m2.compose(new T.Vector3(Math.sin(aa) * rr, 30 + Math.cos(aa) * rr, 0), q2, new T.Vector3(s2, s2, s2)); tu.setMatrixAt(i, m2); }
      tu.frustumCulled = false; built.add(tu); }
    OBJS.forEach(function (o) { var f = MAKE[o.k]; if (f) { var obj = f(o); if (obj) built.add(obj); } });
  }

  function ribbon(pts, w, z, loop) { var pos = [], uv = [], idx = [], v = 0;
    for (var i = 0; i < pts.length; i++) { var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      if (i) v += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      pos.push(pts[i][0] + nx * w / 2, pts[i][1] + ny * w / 2, z, pts[i][0] - nx * w / 2, pts[i][1] - ny * w / 2, z); uv.push(0, v / w, 1, v / w);
      if (i) { var k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }

  // One maker per kind of object in the lessons (OBJS).
  var MAKE = {
    path: function (o) { var t = pathTex(o.lanes ? 'track' : o.col === '#8a6b45' ? 'dirt' : 'paved'), m = new T.Mesh(ribbon(o.pts, o.w, .015), std(0xffffff, o.lanes ? .75 : .95, { map: t, polygonOffset: true, polygonOffsetFactor: -2 })); t.repeat.set(1, 1); m.receiveShadow = true;
      if (o.lanes) { var g = new T.Group(); g.add(m); var inner = []; o.pts.forEach(function (p) { inner.push([p[0] * .78, 60 + (p[1] - 60) * .9]); });
        var infield = new T.Mesh(new T.CircleGeometry(1, 48), std('#4d8a3f', .95)); infield.scale.set(30, 72, 1); infield.position.set(0, 60, .01); infield.receiveShadow = true; g.add(infield); return g; }
      return m; },
    water: function (o) { var g = new T.Group();
      var wt = canvasTex(256, 256, function (c, w, h) { c.fillStyle = '#2b7fb3'; c.fillRect(0, 0, w, h); dabs(c, w, h, 500, ['#3b93c6', '#1f6c9e', '#5fb0d8'], 3, 14, .4, rng(4)); }, [40, 40]);
      var wm = new T.Mesh(new T.PlaneGeometry(2400, 1200), std(0xffffff, .12, { map: wt, metalness: .25, envMapIntensity: 1 })); wm.position.set(0, o.y + 600, .02); g.add(wm); dyn.water = wt;
      var wet = new T.Mesh(new T.PlaneGeometry(2400, 6), std('#b39f73', .35)); wet.position.set(0, o.y - 3, .012); wet.receiveShadow = true; g.add(wet);
      var foam = new T.Mesh(new T.PlaneGeometry(2400, 1.4), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 })); foam.position.set(0, o.y + .4, .03); g.add(foam); dyn.foam = foam; dyn.foamY = o.y;
      return g; },
    line: function (o) { var c = col(o.col), m = new T.Mesh(ribbon(o.pts, .12, .03), new T.MeshBasicMaterial({ color: c.c, transparent: c.a < 1, opacity: c.a, polygonOffset: true, polygonOffsetFactor: -4 })); return m; },
    ring: function (o) { var c = col(o.col || 'rgba(255,255,255,.75)'), m = new T.Mesh(new T.RingGeometry(o.r - .09, o.r + .09, 64), new T.MeshBasicMaterial({ color: c.c, transparent: true, opacity: Math.max(.55, c.a), polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(o.x, o.y, .03); return m; },
    pad: function (o) { var m = new T.Mesh(new T.CircleGeometry(o.r, 48), std(0xffffff, .7, { map: padTex(o.home, o.target), transparent: true, polygonOffset: true, polygonOffsetFactor: -6 })); m.position.set(o.x, o.y, .025); m.receiveShadow = true; return m; },
    cone: function (o) { var g = new T.Group(), s = o.big ? 1.6 : 1, h = .5 * s;
      var body = new T.Mesh(upCone(.15 * s, h, 20), std('#f26b1d', .55)); body.castShadow = true; g.add(body);
      var band = new T.Mesh(upCyl(.085 * s, .105 * s, .08 * s, 20), std('#f8fafc', .4)); band.position.z = h * .42; g.add(band);
      var foot = new T.Mesh(new T.BoxGeometry(.36 * s, .36 * s, .03), std('#1f2937', .8)); foot.position.z = .015; foot.castShadow = true; g.add(foot);
      g.position.set(o.x, o.y, 0); return g; },
    pole: function (o) { if (o.h < 8) { // slalom pole: red and white stripes, a heavy base
        var sg = new T.Group(), stt = canvasTex(16, 64, function (c, w, h) { for (var i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f8fafc' : '#dc2626'; c.fillRect(0, i * h / 8, w, h / 8); } }), sp = new T.Mesh(upCyl(.05, .05, o.h, 12), std(0xffffff, .5, { map: stt }));
        sp.castShadow = true; sg.add(sp); var bs = new T.Mesh(upCyl(.22, .26, .08, 16), std('#1f2937', .8)); bs.castShadow = true; sg.add(bs); sg.position.set(o.x, o.y, 0); return sg; }
      var g = new T.Group(), p = new T.Mesh(upCyl(.08, .14, o.h, 10), std('#9aa4b0', .45, { metalness: .6 })); p.castShadow = true; g.add(p);
      var arm = new T.Mesh(new T.BoxGeometry(1.4, .12, .12), std('#9aa4b0', .45, { metalness: .6 })); arm.position.set(.6, 0, o.h); g.add(arm);
      var lamp = new T.Mesh(new T.BoxGeometry(.7, .35, .16), std('#e2e8f0', .3, { emissive: 0x555544 })); lamp.position.set(1.2, 0, o.h - .08); lamp.castShadow = true; g.add(lamp);
      g.position.set(o.x, o.y, 0); return g; },
    flag: function (o) { var g = new T.Group(), p = new T.Mesh(upCyl(.03, .04, 2.6, 8), std('#e5e7eb', .4, { metalness: .5 })); p.castShadow = true; g.add(p);
      var fg = new T.PlaneGeometry(1.1, .7, 8, 1); fg.rotateX(Math.PI / 2); fg.translate(.55, 0, 2.2); var f = new T.Mesh(fg, std(0xffffff, .9, { map: letterTex(o.n, o.col), side: T.DoubleSide })); f.castShadow = true; g.add(f); dyn.flags.push(fg);
      g.position.set(o.x, o.y, 0); g.rotation.z = Math.atan2(-o.y, -o.x) + Math.PI; return g; },
    windsock: function (o) { var g = new T.Group(), p = new T.Mesh(upCyl(.04, .06, 3, 8), std('#e5e7eb', .4, { metalness: .5 })); p.castShadow = true; g.add(p);
      var st = canvasTex(64, 16, function (c, w, h) { for (var i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#fff' : '#f97316'; c.fillRect(i * w / 5, 0, w / 5, h); } });
      var sg = new T.CylinderGeometry(.22, .1, 1.4, 14, 1, true); sg.rotateZ(Math.PI / 2); sg.translate(.7, 0, 0);
      var sock = new T.Mesh(sg, std(0xffffff, .8, { map: st, side: T.DoubleSide })); sock.castShadow = true; var piv = new T.Group(); piv.rotation.order = 'ZYX'; piv.position.z = 3; piv.add(sock); g.add(piv); dyn.socks.push(piv);
      g.position.set(o.x, o.y, 0); return g; },
    bench: function (o) { var g = new T.Group(), wood = std('#7c5a3a', .8), iron = std('#2d3138', .5, { metalness: .6 });
      for (var i = 0; i < 3; i++) { var s = new T.Mesh(new T.BoxGeometry(2, .12, .04), wood); s.position.set(0, i * .14, .45); s.castShadow = true; g.add(s); }
      for (i = 0; i < 2; i++) { var b = new T.Mesh(new T.BoxGeometry(2, .04, .12), wood); b.position.set(0, .4, .62 + i * .16); b.castShadow = true; g.add(b); }
      [-.85, .85].forEach(function (x) { var l = new T.Mesh(new T.BoxGeometry(.06, .45, .45), iron); l.position.set(x, .18, .22); l.castShadow = true; g.add(l); });
      g.position.set(o.x, o.y, 0); return g; },
    palm: function (o) { var g = new T.Group(), trunk = std('#8b6b3e', .9), leaf = std('#2f7a3a', .8, { side: T.DoubleSide }), r = rng((o.x * 100) | 0);
      var top = new T.Vector3(0, 0, 0); for (var i = 0; i < 8; i++) { var seg = new T.Mesh(upCyl(.15, .19, .9, 8), trunk); seg.position.set(top.x, top.y, top.z); seg.rotation.y = i * .035; seg.castShadow = true; g.add(seg); top.set(top.x + .075, 0, top.z + .82); }
      for (i = 0; i < 8; i++) { var fg = new T.PlaneGeometry(2.6, .5, 6, 1), a = fg.attributes.position; for (var k = 0; k < a.count; k++) { var x = a.getX(k) + 1.3; a.setZ(k, -x * x * .12); a.setX(k, x); a.setY(k, a.getY(k) * (1 - x / 3)); }
        fg.computeVertexNormals(); var fr = new T.Mesh(fg, leaf); fr.position.copy(top); fr.rotation.z = i / 8 * TAU + r(); fr.rotation.x = .3; fr.castShadow = true; g.add(fr); }
      g.position.set(o.x, o.y, 0); return g; },
    gate: function (o) { var g = new T.Group(), mat = std('#f97316', .5), hw = o.w / 2, hh = o.h / 2, t = .14;
      [[0, hh, o.w + t, t], [0, -hh, o.w + t, t], [-hw, 0, t, o.h], [hw, 0, t, o.h]].forEach(function (b) { var m = new T.Mesh(new T.BoxGeometry(b[2], .14, b[3]), mat); m.position.set(b[0], 0, o.z + b[1]); m.castShadow = true; g.add(m); });
      [-hw, hw].forEach(function (x) { var l = new T.Mesh(upCyl(.04, .05, o.z - hh, 8), std('#cbd5e1', .4, { metalness: .5 })); l.position.set(x, 0, 0); l.castShadow = true; g.add(l); });
      g.position.set(o.x, o.y, 0); g.rotation.z = -o.yaw; dyn.gates.push({ o: o, mat: mat }); return g; }
  };
  MAKE.circle = MAKE.ring;

  // ── people and the drone ──
  function person(shirt, shorts) { var g = new T.Group(), skin = std('#e0ac7e', .7), sh = std(shirt, .85), pa = std(shorts, .85), shoe = std('#f1f5f9', .6);
    function limb(mat, r, l) { var p = new T.Group(), m = new T.Mesh(new T.CylinderGeometry(r, r * .85, l, 8), mat); m.rotation.x = Math.PI / 2; m.position.z = -l / 2; m.castShadow = true; p.add(m); return p; }
    var torso = new T.Mesh(new T.CylinderGeometry(.17, .14, .6, 10), sh); torso.rotation.x = Math.PI / 2; torso.position.z = 1.22; torso.scale.set(1, 1, .7); torso.castShadow = true; g.add(torso);
    var hips = new T.Mesh(new T.CylinderGeometry(.15, .15, .2, 10), pa); hips.rotation.x = Math.PI / 2; hips.position.z = .9; hips.scale.set(1, 1, .75); hips.castShadow = true; g.add(hips);
    var head = new T.Mesh(new T.SphereGeometry(.11, 14, 10), skin); head.position.z = 1.66; head.castShadow = true; g.add(head);
    var hair = new T.Mesh(new T.SphereGeometry(.115, 12, 8, 0, TAU, 0, 1.4), std('#3b2a1e', .9)); hair.position.z = 1.67; g.add(hair);
    var L = {}; [['lt', -.09, pa, .065, .45, .86], ['rt', .09, pa, .065, .45, .86]].forEach(function (d) { var th = limb(d[2], d[3], d[4]); th.position.set(d[1], 0, d[5]); var sk = limb(skin, .05, .42); sk.position.z = -.45; var f = new T.Mesh(new T.BoxGeometry(.09, .22, .07), shoe); f.position.set(0, .05, -.44); f.castShadow = true; sk.add(f); th.add(sk); g.add(th); L[d[0]] = th; L[d[0] + 'k'] = sk; });
    [['la', -.21], ['ra', .21]].forEach(function (d) { var ua = limb(skin, .045, .3); ua.position.set(d[1], 0, 1.46); var fa = limb(skin, .04, .28); fa.position.z = -.3; ua.add(fa); g.add(ua); L[d[0]] = ua; L[d[0] + 'e'] = fa; });
    g.userData.L = L; return g; }
  function droneModel() { var g = new T.Group(), body = std('#2b2f36', .35, { metalness: .3 }), grey = std('#9ca3af', .4, { metalness: .5 }), guard = std('#3a3f47', .5), A = .3;
    var b = new T.Mesh(new T.SphereGeometry(.15, 20, 12), body); b.scale.set(.85, 1.25, .45); b.castShadow = true; g.add(b);
    var lid = new T.Mesh(new T.SphereGeometry(.11, 16, 8, 0, TAU, 0, 1.2), std('#4b5563', .3, { metalness: .4 })); lid.scale.set(.85, 1.25, .6); lid.position.z = .02; g.add(lid);
    // camera on its gimbal at the front
    var gim = new T.Group(); gim.position.set(0, .2, -.02); var camB = new T.Mesh(new T.BoxGeometry(.07, .06, .06), std('#111827', .3)); camB.castShadow = true; gim.add(camB);
    var lens = new T.Mesh(new T.CylinderGeometry(.022, .022, .02, 16), std('#0b1220', .05, { metalness: .9 })); lens.position.y = .035; gim.add(lens); g.add(gim);
    var props = [], leds = [];
    [[A, A], [-A, A], [A, -A], [-A, -A]].forEach(function (p, i) {
      var arm = new T.Mesh(new T.BoxGeometry(.035, Math.hypot(p[0], p[1]), .025), body); arm.position.set(p[0] / 2, p[1] / 2, 0); arm.rotation.z = Math.atan2(-p[0], p[1]); arm.castShadow = true; g.add(arm);
      var mot = new T.Mesh(upCyl(.032, .036, .05, 14), grey); mot.position.set(p[0], p[1], -.005); mot.castShadow = true; g.add(mot);
      var ring = new T.Mesh(new T.TorusGeometry(.17, .012, 6, 32), guard); ring.position.set(p[0], p[1], .045); ring.castShadow = true; g.add(ring);
      var pr = new T.Group(); pr.position.set(p[0], p[1], .05); for (var k = 0; k < 2; k++) { var bl = new T.Mesh(new T.BoxGeometry(.3, .028, .006), std('#d1d5db', .5)); bl.rotation.z = k * Math.PI; bl.rotation.x = .15 * (k ? -1 : 1); pr.add(bl); }
      var disc = new T.Mesh(new T.CircleGeometry(.155, 28), new T.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: .0, depthWrite: false })); disc.position.z = .002; pr.add(disc); pr.userData.disc = disc; g.add(pr); props.push(pr);
      var led = new T.Mesh(new T.SphereGeometry(.014, 8, 6), new T.MeshBasicMaterial({ color: i < 2 ? 0xff3030 : 0x30ff60 })); led.position.set(p[0], p[1], -.04); g.add(led); leds.push(led);
    });
    g.userData = { props: props, gim: gim, leds: leds }; return g; }

  S3D.init = function (canvas) {
    try {
      R = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
      R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
      R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = .92;
      base();
      dyn.drone = droneModel(); scene.add(dyn.drone);
      dyn.blob = new T.Mesh(new T.CircleGeometry(.35, 24), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .25, depthWrite: false })); scene.add(dyn.blob);
      dyn.runner = person('#ef4444', '#1e3a8a'); scene.add(dyn.runner);
      dyn.pilot = person('#334155', '#475569'); dyn.pilot.position.set(0, 0, 0); scene.add(dyn.pilot);
      var L = dyn.pilot.userData.L; L.la.rotation.x = .9; L.ra.rotation.x = .9; L.lae.rotation.x = .5; L.rae.rotation.x = .5;
      var ctl = new T.Mesh(new T.BoxGeometry(.22, .1, .04), std('#1f2937', .5)); ctl.position.set(0, .42, 1.12); ctl.rotation.x = -.5; dyn.pilot.add(ctl);
      dyn.marker = new T.Mesh(new T.RingGeometry(.25, .5, 32), new T.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: .85, depthWrite: false })); scene.add(dyn.marker);
      S3D.ok = true;
    } catch (e) { S3D.ok = false; S3D.err = String(e); }
    return S3D.ok;
  };

  // Called every frame with the game's camera (camOf) and what to show.
  S3D.render = function (c, o, W, H, st) {
    if (st.objs !== objsRef || st.env !== envRef) { objsRef = st.objs; envRef = st.env; build(st.E, st.env, st.objs); }
    clock += 1 / 60;
    var w = Math.round(W), h = Math.round(H); if (R._w !== w || R._h !== h) { R.setSize(w, h, false); R._w = w; R._h = h; }
    // camera: same position, heading, pitch and focal length as the old drawing
    cam.fov = 2 * Math.atan(H / 2 / c.f) * 180 / Math.PI; cam.aspect = W / H;
    cam.setViewOffset(W, H, 0, H / 2 - c.cy, W, H);
    cam.position.set(c.x, c.y, c.z);
    var cp = Math.cos(c.pitch); cam.lookAt(c.x + c.sn * cp, c.y + c.cs * cp, c.z + Math.sin(c.pitch)); cam.updateProjectionMatrix();
    // the sun and its shadows follow what you're looking at
    var d = st.d, fx = o.drone ? d.x : c.x + c.sn * 20, fy = o.drone ? d.y : c.y + c.cs * 20;
    sun.position.set(fx + 60, fy - 90, 120); sun.target.position.set(fx, fy, 0); sun.target.updateMatrixWorld();
    dyn.sky.position.set(c.x, c.y, 0);
    // drone
    var dm = dyn.drone; dm.visible = !!o.drone; dyn.blob.visible = !!o.drone && d.z < 60;
    if (o.drone) { dm.position.set(d.x, d.y, d.z + .03); dm.rotation.set(-d.pitch, -d.roll, -d.yaw, 'ZXY');
      var spin = d.motors && !d.crashed; dm.userData.props.forEach(function (p, i) { p.rotation.z += spin ? (i % 3 ? .9 : -.9) : 0; p.userData.disc.material.opacity = spin ? .28 : 0; p.children[0].visible = p.children[1].visible = !spin; });
      dm.userData.gim.rotation.x = d.gim; dm.userData.leds.forEach(function (l) { l.visible = !d.motors || (clock * 2 % 1) < .7; });
      dyn.blob.position.set(d.x, d.y, .02); dyn.blob.material.opacity = Math.max(.05, .3 - d.z * .012); var bs = 1 + d.z * .03; dyn.blob.scale.set(bs, bs, 1); }
    dyn.pilot.visible = !!o.pilot;
    // runner
    var r = st.runner; dyn.runner.visible = !!r;
    if (r) { var px = dyn.runner.position.x, py = dyn.runner.position.y; dyn.runner.position.set(r.x, r.y, 0); var mv = Math.hypot(r.x - px, r.y - py);
      if (mv > .001 && mv < 3) dyn.runner.rotation.z = Math.atan2(-(r.x - px), r.y - py);
      var ph = r.ph || 0, L = dyn.runner.userData.L, s = Math.sin(ph);
      L.lt.rotation.x = s * .7; L.rt.rotation.x = -s * .7; L.ltk.rotation.x = -Math.max(0, -s) * 1.1 - .2; L.rtk.rotation.x = -Math.max(0, s) * 1.1 - .2;
      L.la.rotation.x = -s * .6; L.ra.rotation.x = s * .6; L.lae.rotation.x = 1.3; L.rae.rotation.x = 1.3; dyn.runner.position.z = Math.abs(Math.cos(ph)) * .05; }
    // next-target marker, gates, wind socks, water
    dyn.marker.visible = !!o.next; if (o.next) { dyn.marker.position.set(o.next[0], o.next[1], .04); var k = 1 + Math.sin(clock * 4) * .12; dyn.marker.scale.set(k, k, 1); }
    dyn.gates.forEach(function (gt) { var nx = st.nextGate === gt.o, done = gt.o.n <= (st.g || 0); gt.mat.color.set(nx ? '#facc15' : done ? '#94a3b8' : '#f97316'); gt.mat.emissive.set(nx ? '#5a4700' : '#000'); });
    var wv = d.wind, gx = wv[0] + d.gust[0], gy = wv[1] + d.gust[1], ws = Math.hypot(gx, gy);
    dyn.socks.forEach(function (p) { p.rotation.z = Math.atan2(gy, gx); p.rotation.y = Math.max(0, 1 - ws / 6) * .9; });
    if (dyn.water) { dyn.water.offset.set(clock * .01, clock * .02); dyn.foam.position.y = dyn.foamY + Math.sin(clock * .8) * .8; }
    R.render(scene, cam);
  };
})();
