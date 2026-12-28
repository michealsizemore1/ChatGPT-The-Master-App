// The Calloway Files — 3D renderer (Dec 25 2026, owner: "Remake Episode 1 too" after the 3D test).
// Loaded by render3d.py into headless Chrome with three.js r149. window.M3D.init(spec, tl, env) then M3D.frame(t) → JPEG data URL.
// Deterministic: everything depends only on t. Places are built once and switched per shot.
(function () {
const W = 1280, H = 720, FPS = 24;
let R, cam, S, out, octx, spec, tl, env, places = {}, people = {}, spans = [], curPlace = null;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
function rng(seed) { let s = Math.abs(Math.floor(seed)) % 2147483647 || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function hashStr(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 1000003; return h; }
const col = c => new THREE.Color(c);
function std(c, r = 0.85, m = 0, extra) { return new THREE.MeshStandardMaterial(Object.assign({ color: col(c), roughness: r, metalness: m }, extra || {})); }
function mesh(g, m, o) { const x = new THREE.Mesh(g, m); if (o) { if (o.p) x.position.set(...o.p); if (o.r) x.rotation.set(...o.r); if (o.s) x.scale.set(...o.s); } x.castShadow = x.receiveShadow = true; return x; }
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,220,160,0.5)'); g.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
let GLOW; function glow(color, size) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: col(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(size, size, 1); return s; }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }
function noiseTex(base, var_, n = 256, seed = 3, scale = 1) { const r = rng(seed); return canvasTex(n, n, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600 * scale; i++) { x.fillStyle = `rgba(${var_},${r() * 0.08})`; const s = 1 + r() * 6; x.fillRect(r() * w, r() * h, s, s); } }); }
function planks(base, n = 512, seed = 5) { const r = rng(seed); const t = canvasTex(n, n, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) { x.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.15})`; x.fillRect(0, y, w, 2); for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,230,200'},${r() * 0.06})`; x.fillRect(r() * w, y + r() * 30, 40 + r() * 140, 1 + r() * 2); } }
  for (let y = 0; y < h; y += 32) { const o = r() * w; x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(o, y, 2, 32); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function bricks(base, mortar, n = 512, seed = 9) { const r = rng(seed); const t = canvasTex(n, n, (x, w, h) => { x.fillStyle = mortar; x.fillRect(0, 0, w, h);
  for (let row = 0; row < 16; row++) for (let c = -1; c < 8; c++) { const o = row % 2 ? 32 : 0; const v = 0.75 + r() * 0.35; x.fillStyle = shade(base, v); x.fillRect(c * 64 + o + 2, row * 32 + 2, 60, 28); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function shade(hex, k) { const c = col(hex); return `rgb(${Math.min(255, c.r * 255 * k) | 0},${Math.min(255, c.g * 255 * k) | 0},${Math.min(255, c.b * 255 * k) | 0})`; }
function wallpaper(base, fig) { const t = canvasTex(256, 256, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); x.strokeStyle = fig; x.lineWidth = 3;
  for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(i * 64 + 32, 0); for (let y = 0; y <= h; y += 16) x.lineTo(i * 64 + 32 + Math.sin(y / 20) * 10, y); x.stroke(); }
  x.fillStyle = fig; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(i * 64 + 32 + (j % 2 ? 12 : -12), j * 64 + 32, 5, 0, 7); x.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

// ───────────────────────── people ─────────────────────────
const SKIN = ['#e2bca2', '#d9b094', '#c99a7c', '#a8775a', '#7a5038', '#5a3a28'];
// ── realistic people (Dec 25 2026): MakeHuman CC0 figures built by scripts/mhuman/build.py (mh_<id>.js → MHDATA[id]); a cast look with "mh": true uses them
function b64arr(s, T) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); }
function imgTex(b64, png) { const im = new Image(); im.src = 'data:image/' + (png ? 'png' : 'jpeg') + ';base64,' + b64; const t = new THREE.Texture(im); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; im.onload = () => { t.needsUpdate = true; }; if (im.complete) t.needsUpdate = true; return t; }
function clothTex(seed) { return canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); const r = rng(seed);
  for (let y = 0; y < h; y += 2) { x.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.05})`; x.fillRect(0, y, w, 1); }
  for (let X = 0; X < w; X += 2) { x.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.05})`; x.fillRect(X, 0, 1, h); }
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.08})`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 1); } }); }
function mhPerson(id, c, D) {
  const L = c.look || {}; const g = new THREE.Group(); g.name = id; const n = D.n;
  const pos = b64arr(D.pos, Float32Array), uv = b64arr(D.uv, Float32Array), idx = b64arr(D.idx, Uint32Array), part = b64arr(D.part, Uint8Array);
  const si8 = b64arr(D.si, Uint8Array), sw = b64arr(D.sw, Float32Array); const si = new Uint16Array(si8.length); si.set(si8);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  // clothes colours per vertex: top, a V of shirt at the collar, trousers below the waist
  const colr = new Float32Array(n * 3); const top = col((D.look && D.look.top) || L.top || c.tint || '#3a4a5a'), shirt = col((D.look && D.look.shirt) || L.shirt || '#e8e4dc'), pants = col((D.look && D.look.pants) || L.pants || '#2a2a30'), hairC = col((D.look && D.look.hair) || L.hairColor || L.hair || '#6a5a4a');
  const LK = D.look || {}, jk = LK.jacket ? col(LK.jacket) : null, jki = D.parts.indexOf('jacket'); const eyeY = D.eyeY, waist = eyeY * 0.6, ci = D.parts.indexOf('clothes'), hi = D.parts.indexOf('hair'), sti = D.parts.indexOf('strands'), bdi = D.parts.indexOf('beard'), beardC = col(LK.beardColor || (D.look && D.look.hair) || L.hairColor || L.hair || '#6a5a4a'), shd = D.sh ? b64arr(D.sh, Uint8Array) : null;
  for (let i = 0; i < n; i++) { let cc = new THREE.Color(1, 1, 1); const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (part[i] === ci) { cc = (y < waist ? pants : (jk ? shirt : top)).clone(); }
    if (part[i] === jki) cc = jk.clone();
    if (part[i] === hi) cc = hairC.clone().multiplyScalar(0.6);
    if (part[i] === sti && shd) cc = hairC.clone().multiplyScalar(shd[i] / 128);
    if (bdi >= 0 && part[i] === bdi && shd) cc = beardC.clone().multiplyScalar(shd[i] / 128); cc.convertSRGBToLinear(); colr.set([cc.r, cc.g, cc.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  // morphs: talk, blink, smile, brows
  const MK = ['talk', 'blink', 'smile', 'brows']; geo.morphAttributes.position = MK.map(k => new THREE.BufferAttribute(b64arr(D.morph[k], Float32Array), 3)); geo.morphTargetsRelative = true;
  // one draw group per part
  const per = D.parts.map(() => []); for (let t = 0; t < idx.length; t += 3) per[part[idx[t]]].push(idx[t], idx[t + 1], idx[t + 2]);
  const all = []; per.forEach((a, k) => { geo.addGroup(all.length, a.length, k); for (const v of a) all.push(v); });
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(all), 1)); geo.computeVertexNormals();
  const M = { skin: new THREE.MeshPhysicalMaterial({ map: imgTex(D.skinTex), roughness: 0.5, metalness: 0, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xff9a80) }),
    clothes: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), jacket: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
    hair: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.0 }),
    teeth: std('#e8e0cc', 0.4), tongue: std('#9a4a4a', 0.6), lashes: new THREE.MeshStandardMaterial({ color: col('#1a1410'), roughness: 0.8, side: THREE.DoubleSide }),
    eyes: new THREE.MeshStandardMaterial({ map: imgTex(D.eyeTex, true), roughness: 0.08, metalness: 0, alphaTest: 0.5 }),
    strands: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, alphaTest: 0.35, map: canvasTex(128, 64, (x, w, h) => { const r = rng(hashStr(id) + 9); x.clearRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) { const X = 4 + r() * (w - 8), a = 0.55 + r() * 0.45; x.strokeStyle = `rgba(${200 + r() * 55 | 0},${200 + r() * 55 | 0},${200 + r() * 55 | 0},${a})`; x.lineWidth = 1 + r() * 1.5; x.beginPath(); x.moveTo(X, 0); x.lineTo(X + (r() - 0.5) * 6, h * (0.75 + r() * 0.25)); x.stroke(); } }) }) };
  for (const k in M) M[k].name = 'mh_' + k;   // names let the Blender path pick better materials
  M.beard = M.strands;   // beard cards share the hair-card material (vertex colours carry the beard colour)
  const mats = D.parts.map(k => M[k] || std('#888'));
  // bones
  const B = {}; const wp = k => new THREE.Vector3().fromArray(D.bones[k]); const par = { root: null, spine: 'root', head: 'spine', armL: 'spine', foreL: 'armL', armR: 'spine', foreR: 'armR', thighL: 'root', shinL: 'thighL', thighR: 'root', shinR: 'thighR', fingAL: 'foreL', fingBL: 'fingAL', fingAR: 'foreR', fingBR: 'fingAR' };
  for (const k of D.order) { const b = new THREE.Bone(); b.name = k; B[k] = b; const pp = D.bones[par[k]] ? par[k] : (par[k] ? 'root' : null); b.position.copy(pp ? wp(k).sub(wp(pp)) : wp(k)); if (pp) B[pp].add(b); }
  const sm = new THREE.SkinnedMesh(geo, mats); sm.add(B.root); sm.bind(new THREE.Skeleton(D.order.map(k => B[k]))); sm.castShadow = true; sm.frustumCulled = false; g.add(sm);
  // glasses on the head bone
  if (L.glasses) { const gl = new THREE.Group(); const fr = std('#2a2420', 0.35, 0.4); const ec = new THREE.Vector3().fromArray(D.eyeC);
    for (const sx of [-1, 1]) gl.add(mesh(new THREE.TorusGeometry(0.021, 0.0022, 6, 24), fr, { p: [sx * 0.032, 0, 0], s: [1, 0.8, 1] }));
    gl.add(mesh(new THREE.BoxGeometry(0.02, 0.003, 0.003), fr, { p: [0, 0.004, 0] }));
    for (const sx of [-1, 1]) gl.add(mesh(new THREE.BoxGeometry(0.003, 0.003, 0.1), fr, { p: [sx * 0.053, 0.003, -0.05] }));
    gl.position.copy(ec.sub(wp('head'))).add(new THREE.Vector3(0, 0.002, 0.03)); B.head.add(gl); }
  // a pipe at the corner of the mouth (Dec 26 2026: the old figures had one, the MakeHuman ones didn't)
  if (L.pipe || LK.pipe) { const pp = new THREE.Group(); const ec = new THREE.Vector3().fromArray(D.eyeC); const wood = std('#24160c', 0.45), stem = std('#141010', 0.35);
    pp.add(mesh(new THREE.CylinderGeometry(0.0028, 0.0034, 0.06, 8), stem, { p: [0, 0, 0.03], r: [Math.PI / 2 + 0.25, 0, 0] }));
    pp.add(mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.026, 12), wood, { p: [0, -0.002, 0.062] }));
    pp.position.copy(ec.sub(wp('head'))).add(new THREE.Vector3(0.018, -0.083, 0.055)); pp.rotation.y = 0.35; B.head.add(pp); }
  // a bun or volume for longer styles, on the head bone
  if (L.hairStyle === 'bun') { const bun = mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshStandardMaterial({ color: hairC, roughness: 0.5 }), { p: [0, eyeY + 0.05, -0.1] }); bun.position.sub(wp('head')); B.head.add(bun); }
  // a chair that appears when the place is seated; seat height 0.47 m, back behind the hips
  const hip = wp('thighL'); const seatH = 0.47, drop = hip.y - seatH - 0.07; const chair = new THREE.Group(); const cm = std('#2a2622', 0.5, 0.2), cs = std(L.chair || '#5a3a2a', 0.7);
  chair.add(mesh(new THREE.BoxGeometry(0.46, 0.05, 0.44), cs, { p: [0, seatH - 0.03, hip.z + 0.08] }));
  chair.add(mesh(new THREE.BoxGeometry(0.44, 0.42, 0.05), cs, { p: [0, seatH + 0.25, hip.z - 0.16], r: [-0.12, 0, 0] }));
  for (const [x, z] of [[-0.2, -0.12], [0.2, -0.12], [-0.2, 0.28], [0.2, 0.28]]) chair.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, seatH - 0.05, 8), cm, { p: [x, (seatH - 0.05) / 2, hip.z + z] }));
  chair.visible = false; g.add(chair);
  const hgt = eyeY / 1.62, hgtSit = (eyeY - drop) / 1.62;
  g.userData = { id, mh: { mesh: sm, B, chair, drop, rootY: B.root.position.y }, hgtStand: hgt, hgtSit, sit: 0, legs: [], arms: [{ arm: B.armR, fore: B.foreR, sx: -1 }, { arm: B.armL, fore: B.foreL, sx: 1 }], head: B.head, eyes: [], mouth: null, root: B.spine, L, hgt, seed: rng(hashStr(id))() * 100, gest: L.gest };
  return g;
}
function person(id, c) {
  if (c.look && c.look.mh && window.MHDATA && MHDATA[id]) return mhPerson(id, c, MHDATA[id]);
  const L = c.look || {}; const r = rng(hashStr(id)); const g = new THREE.Group(); g.name = id;
  const hgt = (L.h || 1) * (L.build === 'big' ? 1.04 : 1) * (L.dress ? 0.96 : 1);
  const wide = L.build === 'big' ? 1.28 : L.build === 'slim' ? 0.88 : 1;
  const coatC = col(c.tint || '#3a4a5a').multiplyScalar(1.25); const coat = std(coatC.getHex(), 0.88);
  const skinC = L.skin || SKIN[0]; const skin = std(skinC, 0.62);
  const dark = std('#18191d', 0.8), shoe = std('#151414', 0.5);
  const hairC = L.hairColor || (L.old ? '#bcbcbc' : ['#2a1c14', '#4a3020', '#6a4a2a', '#1c1612', '#8a6a4a'][Math.floor(r() * 5)]);
  const hair = std(hairC, 0.95);
  const root = new THREE.Group(); g.add(root); root.scale.setScalar(hgt);
  // legs
  const legs = [];
  for (const sx of [-1, 1]) { const leg = new THREE.Group(); leg.position.set(sx * 0.1 * wide, 0.9, 0);
    leg.add(mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.84, 10), L.dress ? std('#2a2422', 0.7) : dark, { p: [0, -0.42, 0] }));
    leg.add(mesh(new THREE.BoxGeometry(0.11, 0.07, 0.26), shoe, { p: [0, -0.86, 0.05] })); root.add(leg); legs.push(leg); }
  // body: lathe profile (coat to the knee, or a dress to the ankle)
  const prof = []; const hem = L.dress ? 0.12 : 0.52; const flare = L.dress ? 0.34 : 0.28;
  [[hem, flare], [0.9, 0.24], [1.05, 0.2], [1.2, 0.22], [1.38, 0.25], [1.48, 0.21], [1.53, 0.08], [1.56, 0.06]].forEach(([y, w]) => prof.push(new THREE.Vector2(w * wide, y)));
  const body = mesh(new THREE.LatheGeometry(prof, 24), coat); body.scale.z = 0.72; root.add(body);
  for (const sx of [-1, 1]) root.add(mesh(new THREE.SphereGeometry(0.085 * wide, 12, 10), coat, { p: [sx * 0.2 * wide, 1.46, 0], s: [1, 0.8, 0.85] }));
  if (L.apron) root.add(mesh(new THREE.PlaneGeometry(0.34 * wide, 0.75), std('#ddd8cc', 0.9, 0, { side: THREE.DoubleSide }), { p: [0, 0.95, 0.205 * wide * 0.72 + 0.04], r: [-0.06, 0, 0] }));
  if (!L.dress) { // lapels / tie
    root.add(mesh(new THREE.PlaneGeometry(0.1, 0.3), std('#e8e4dc', 0.8), { p: [0, 1.4, 0.19 * wide * 0.72 + 0.03], r: [-0.12, 0, 0] }));
    root.add(mesh(new THREE.BoxGeometry(0.045, 0.26, 0.01), std(L.tie || '#5a1a1a', 0.7), { p: [0, 1.37, 0.19 * wide * 0.72 + 0.045], r: [-0.12, 0, 0] })); }
  // buttons
  for (let i = 0; i < 3; i++) root.add(mesh(new THREE.SphereGeometry(0.014, 6, 4), std('#c8b070', 0.3, 0.8), { p: [0.05 * (L.dress ? 0 : 1), 1.25 - i * 0.14, 0.22 * wide * 0.72 + 0.005] }));
  // head
  const head = new THREE.Group(); head.position.set(0, 1.72, 0); root.add(head);
  head.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 10), skin, { p: [0, -0.1, 0] }));        // neck
  const skull = mesh(new THREE.SphereGeometry(0.12, 24, 18), skin); skull.scale.set(0.92, 1.1, 1); head.add(skull);
  head.add(mesh(new THREE.SphereGeometry(0.075, 16, 10), skin, { p: [0, -0.06, 0.035], s: [1.15, 0.85, 1] }));  // jaw
  for (const sx of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), skin, { p: [sx * 0.11, 0, 0], s: [0.5, 1, 0.8] }));  // ears
  const eyes = [];
  for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * 0.043, 0.02, 0.1);
    e.add(mesh(new THREE.SphereGeometry(0.021, 12, 8), std('#f4f0ea', 0.35), { s: [1.25, 0.9, 0.6] }));
    e.add(mesh(new THREE.SphereGeometry(0.012, 10, 8), std(L.eyes || '#2a1c12', 0.25), { p: [0, 0, 0.012] })); e.add(mesh(new THREE.SphereGeometry(0.003, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), { p: [0.004, 0.004, 0.022] }));
    const lid = mesh(new THREE.SphereGeometry(0.021, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), skin, { s: [1.2, 0.2, 0.7] }); lid.position.y = 0.006; e.add(lid); e.userData.lid = lid;
    head.add(e); eyes.push(e);
    head.add(mesh(new THREE.BoxGeometry(0.046, 0.009, 0.012), hair, { p: [sx * 0.044, 0.052, 0.104], r: [0, 0, sx * (L.stern ? 0.18 : -0.08)] })); }   // brows
  head.add(mesh(new THREE.ConeGeometry(0.018, 0.05, 8), skin, { p: [0, -0.012, 0.118], r: [Math.PI / 2 + 0.25, 0, 0] }));  // nose
  const mouth = mesh(new THREE.SphereGeometry(0.024, 12, 8), std('#4a1e1e', 0.6), { p: [0, -0.06, 0.098], s: [1.3, 0.12, 0.5] }); head.add(mouth);
  head.add(mesh(new THREE.BoxGeometry(0.05, 0.006, 0.01), std(L.dress ? '#9a4a4a' : '#9a6a5a', 0.6), { p: [0, -0.052, 0.104] }));  // upper lip
  if (L.glasses) for (const sx of [-1, 1]) { const ring = mesh(new THREE.TorusGeometry(0.025, 0.0035, 6, 16), std('#2a2418', 0.4, 0.6), { p: [sx * 0.043, 0.02, 0.115] }); head.add(ring); }
  if (L.glasses) head.add(mesh(new THREE.BoxGeometry(0.035, 0.004, 0.004), std('#2a2418', 0.4, 0.6), { p: [0, 0.025, 0.117] }));
  // hair
  const hs = L.hair || (L.dress ? 'bob' : 'short');
  const cap = (phi = 0.55) => mesh(new THREE.SphereGeometry(0.128, 20, 14, 0, Math.PI * 2, 0, Math.PI * phi), hair, { s: [0.96, 1.1, 1.06], p: [0, 0.012, -0.012], r: [-0.42, 0, 0] });
  if (hs !== 'bald') head.add(cap(hs === 'short' ? 0.4 : 0.5));
  if (hs === 'bob') { const b = mesh(new THREE.CylinderGeometry(0.135, 0.13, 0.13, 20, 1, true, Math.PI * 0.32, Math.PI * 1.36), hair, { p: [0, -0.04, -0.01] }); b.scale.z = 1.05; head.add(b); }
  if (hs === 'bun') head.add(mesh(new THREE.SphereGeometry(0.055, 12, 10), hair, { p: [0, 0.05, -0.13] }));
  if (hs === 'long') head.add(mesh(new THREE.BoxGeometry(0.24, 0.3, 0.06), hair, { p: [0, -0.12, -0.1] }));
  if (hs === 'ponytail') head.add(mesh(new THREE.CylinderGeometry(0.03, 0.015, 0.25, 8), hair, { p: [0, -0.06, -0.15], r: [0.4, 0, 0] }));
  if (hs === 'curls' || hs === 'wild') for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, b = r() * 1.2 - 0.1; const rr = hs === 'wild' ? 0.14 : 0.125;
    if (Math.cos(a) > 0.55 && b < 0.5) continue; head.add(mesh(new THREE.SphereGeometry(0.035 + r() * 0.02, 8, 6), hair, { p: [Math.sin(a) * rr * Math.cos(b * 0.8), 0.03 + Math.sin(b) * rr, Math.cos(a) * rr * Math.cos(b * 0.8) - 0.01] })); }
  if (L.beard) { const bd = mesh(new THREE.SphereGeometry(0.09, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), hair, { p: [0, -0.05, 0.03], s: [1.08, 1.05, 1.0] }); head.add(bd); }
  if (L.beard || L.mustache) head.add(mesh(new THREE.BoxGeometry(0.07, 0.016, 0.02), hair, { p: [0, -0.04, 0.108] }));
  // hats
  const hatC = std(L.hatColor || '#1a1a1e', 0.75);
  if (L.hat === 'cloche') { head.add(mesh(new THREE.SphereGeometry(0.138, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hatC, { p: [0, 0.04, -0.01], s: [1, 1.05, 1.05], r: [-0.35, 0, 0] }));
    head.add(mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.012, 24), hatC, { p: [0, 0.055, 0.0], r: [-0.18, 0, 0] }));
    head.add(mesh(new THREE.TorusGeometry(0.137, 0.008, 6, 24), std(L.scarf || '#7a1c1c', 0.7), { p: [0, 0.07, -0.01], r: [Math.PI / 2 - 0.18, 0, 0] })); }
  if (L.hat === 'bowler') { head.add(mesh(new THREE.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hatC, { p: [0, 0.07, 0], s: [1, 0.95, 1.05] }));
    head.add(mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 24), hatC, { p: [0, 0.07, 0] })); }
  if (L.hat === 'tophat') { head.add(mesh(new THREE.CylinderGeometry(0.115, 0.11, 0.22, 20), hatC, { p: [0, 0.18, 0] })); head.add(mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 24), hatC, { p: [0, 0.075, 0] })); }
  if (L.hat === 'flat' || L.hat === 'cap') { const fc = mesh(new THREE.SphereGeometry(0.14, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), std(L.hatColor || '#4a4236', 0.95), { p: [0, 0.05, 0.01], s: [1.05, 0.6, 1.15] }); head.add(fc);
    head.add(mesh(new THREE.BoxGeometry(0.2, 0.012, 0.09), fc.material, { p: [0, 0.055, 0.13], r: [0.2, 0, 0] })); }
  if (L.hat === 'helmet') { head.add(mesh(new THREE.SphereGeometry(0.135, 20, 14), hatC, { p: [0, 0.17, -0.01], s: [0.95, 1.3, 1.05] }));
    head.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.014, 24), hatC, { p: [0, 0.075, 0] }));
    head.add(mesh(new THREE.CircleGeometry(0.028, 12), std('#c9a860', 0.3, 0.9), { p: [0, 0.18, 0.128] })); head.add(mesh(new THREE.SphereGeometry(0.02, 8, 6), hatC, { p: [0, 0.345, -0.01] })); }
  if (L.hat === 'wide') { head.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.11, 20), hatC, { p: [0, 0.12, 0] })); head.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.012, 28), hatC, { p: [0, 0.07, 0] })); }
  if (L.scarf) { const sc = std(L.scarf, 0.9); root.add(mesh(new THREE.TorusGeometry(0.075, 0.035, 8, 18), sc, { p: [0, 1.6, 0], r: [Math.PI / 2, 0, 0], s: [1.1, 1, 1] }));
    root.add(mesh(new THREE.BoxGeometry(0.07, 0.34, 0.025), sc, { p: [0.06, 1.42, 0.18], r: [-0.15, 0, 0.12] })); }
  if (L.pipe) { head.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.07, 6), std('#2a1a10', 0.5), { p: [0.03, -0.075, 0.13], r: [Math.PI / 2 - 0.3, 0, 0.3] }));
    head.add(mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.025, 8), std('#3a2414', 0.5), { p: [0.045, -0.07, 0.165] })); }
  // arms (shoulder pivots); forearm pivot at the elbow
  const arms = [];
  for (const sx of [-1, 1]) { const arm = new THREE.Group(); arm.position.set(sx * 0.235 * wide, 1.47, 0);
    arm.add(mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.33, 10), coat, { p: [0, -0.165, 0] }));
    const fore = new THREE.Group(); fore.position.y = -0.33; arm.add(fore);
    fore.add(mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.3, 10), coat, { p: [0, -0.15, 0] }));
    fore.add(mesh(new THREE.SphereGeometry(0.042, 10, 8), skin, { p: [0, -0.33, 0], s: [0.8, 1.15, 0.6] }));
    arm.rotation.z = sx * 0.1; root.add(arm); arms.push({ arm, fore, sx }); }
  if (L.cane) { const cn = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), std('#3a2414', 0.5), { p: [0, -0.45, 0.02] }); arms[1].fore.add(cn); cn.position.y = -0.62; }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  g.userData = { id, legs, arms, head, eyes, mouth, root, L, hgt, seed: r() * 100 };
  return g;
}
// pose a person at time t: talk = mouth openness 0..1, look = world point to look at
// 🙌 talking gestures (Dec 27 2026, owner: "each character has the same motion with their arms"): each person has a style
// (cast look `gest` 0–4, else from their seed) and talks in phrases of 2–4 s; each phrase picks right hand, left hand,
// both hands open, hands together, or a small beat, weighted by the style, so no two people (or phrases) move alike.
function hsh(x) { const v = Math.sin(x * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
function gesture(u, t, i) { const s = u.seed, st = u.gest != null ? u.gest : Math.floor(s * 7.3) % 5;
  const per = 2.1 + (s % 1.7), q = (t + s * 3.1) / per, ph = Math.floor(q), fr = q - ph, r = hsh(ph * 7.13 + s);
  const W = [[5, 1, 2, 1, 1], [2, 2, 4, 1, 1], [1, 4, 1, 2, 2], [2, 1, 1, 4, 2], [3, 3, 1, 1, 2]][st]; let k = 0, acc = 0, tot = W.reduce((a, b) => a + b, 0);
  for (; k < 5; k++) { acc += W[k] / tot; if (r < acc) break; } k = Math.min(k, 4);
  const env = Math.pow(Math.max(0, Math.sin(Math.PI * fr)), 0.7), beat = 0.6 + 0.4 * Math.sin(t * (2.4 + st * 0.45) + s + i * 0.8), amp = 0.75 + hsh(ph * 3.3 + s) * 0.5;
  const on = k === 2 || k === 3 ? true : k === 4 ? i === (ph % 2) : k === 0 ? i === 0 : i === 1;
  return on ? { k, g: env * beat * amp * (k === 4 ? 0.45 : 1) } : null; }
function pose(p, t, o) {
  const u = p.userData, s = u.seed; o = o || {};
  if (u.mh) { const sm = u.mh.mesh, I = sm.morphTargetInfluences, m = o.talk || 0;
    const X = TOON === 2; I[0] = X ? Math.min(0.95, m * 1.5) : Math.min(0.55, m * 0.9); const bp = (t + s * 3.7) % (3.3 + (s % 1.7)); I[1] = bp < 0.14 ? Math.sin(bp / 0.14 * Math.PI) : 0; I[2] = (X ? 0.4 : 0.25) + (o.talking ? (X ? 0.25 : 0.1) * Math.max(0, Math.sin(t * 0.9 + s)) : 0); I[3] = o.talking ? Math.max(0, Math.sin(t * 1.7 + s)) * (X ? 0.9 : 0.35) : 0;
    u.root.rotation.set((o.lean || 0) + Math.sin(t * 1.6 + s) * 0.006, Math.sin(t * 0.4 + s) * 0.02, 0);
    const Bn = u.mh.B, sit = u.sit && !o.walk; u.mh.chair.visible = !!sit; Bn.root.position.y = u.mh.rootY - (sit ? u.mh.drop : 0);
    for (const k of ['thighL', 'thighR']) Bn[k].rotation.set(sit ? -1.5 : 0, 0, 0); for (const k of ['shinL', 'shinR']) Bn[k].rotation.set(sit ? 1.45 : 0, 0, 0);
    // 🚶 walking (Dec 27 2026, owner: "it looks like they are gliding instead of walking"): the stride follows the distance
    // walked (o.wdist, metres; ~0.7 m a step), so feet don't slide; legs swing, the knee bends as a leg comes through,
    // arms swing against the legs, and the body bobs a little.
    let wph = null;
    if (o.walk && !sit) { wph = (o.wdist != null ? o.wdist / 0.7 * Math.PI : t * 5.2) + s;
      const sw = Math.sin(wph), cw = Math.cos(wph);
      Bn.thighL.rotation.set(-sw * 0.42, 0, 0); Bn.thighR.rotation.set(sw * 0.42, 0, 0);
      Bn.shinL.rotation.set(Math.max(0, cw) * 0.75 + 0.05, 0, 0); Bn.shinR.rotation.set(Math.max(0, -cw) * 0.75 + 0.05, 0, 0);
      Bn.root.position.y += (Math.abs(cw) - 0.6) * 0.025; }
    if (sit) u.root.rotation.x += 0.08;   // lean a little toward the table
    // cartoon: squash and stretch with the voice, and a springy bounce in the walk
    if (X) { const sq = o.talking ? 0.035 * m + 0.02 * Math.sin(t * 5.1 + s) * Math.min(1, m * 3) : 0.008 * Math.sin(t * 1.6 + s);
      let st = 1 + sq; if (wph != null) st += Math.abs(Math.sin(wph)) * 0.05 - 0.02; u.root.scale.set(1 / Math.sqrt(st), st, 1 / Math.sqrt(st));
      if (wph != null) { Bn.root.position.y += (Math.abs(Math.cos(wph)) - 0.6) * 0.05; u.root.rotation.z = Math.sin(wph) * 0.06; } else u.root.rotation.z = o.talking ? Math.sin(t * 1.9 + s) * 0.035 : 0; }
    else u.root.scale.set(1, 1, 1);
    const hd = u.head;
    if (o.look) { p.updateMatrixWorld(true); const hp = new THREE.Vector3(); hd.getWorldPosition(hp); const inv = new THREE.Matrix4().copy(p.matrixWorld).invert();
      const l = o.look.clone().applyMatrix4(inv), h = hp.applyMatrix4(inv); const yaw = Math.atan2(l.x - h.x, l.z - h.z), pit = Math.atan2(l.y - h.y - 0.1, Math.hypot(l.x - h.x, l.z - h.z));
      hd.rotation.y = clamp(yaw, -0.8, 0.8) * 0.8; hd.rotation.x = clamp(-pit, -0.35, 0.35) * 0.6; }
    else { hd.rotation.y = Math.sin(t * 0.3 + s) * 0.08; hd.rotation.x = 0; }
    const HX = X ? 2.4 : 1; hd.rotation.z = Math.sin(t * 0.7 + s) * 0.025 * HX + (o.talking ? Math.sin(t * 3.1 + s) * 0.025 * HX : 0); if (o.talking) hd.rotation.x += Math.sin(t * 4.3 + s) * 0.03 * HX;
    u.arms.forEach(({ arm, fore, sx }, i) => { let ax = Math.sin(t * 1.1 + s + i) * 0.02, az = 0, fx = 0;
      let tw = 0; if (u.sit) { ax = -0.22; fx = -1.22; az = sx * 0.16; tw = -sx * 1.35; }   // forearms resting on the table, palms down
      const G = o.talking ? gesture(u, t, i) : null;
      if (G && G.g > 0.02) { const gg = X ? Math.min(1.7, G.g * 1.7) : G.g;
        if (G.k === 3) { if (u.sit) { ax = -0.3; fx = -1.4 - gg * 0.1; az = -sx * 0.1; tw = -sx * 0.9; } else { ax = -0.28 - gg * 0.08; fx = -1.3 - gg * 0.15; az = -sx * 0.14; tw = -sx * 0.4; } }
        else if (u.sit) { ax = -0.3 - gg * 0.14; fx = -1.25 - gg * 0.25; az = sx * 0.12; tw = -sx * (1.35 - gg * (G.k === 2 ? 0.9 : 0.6)); }
        else { ax = -0.18 - gg * (G.k === 2 ? 0.26 : 0.32); fx = -0.72 - gg * 0.36; az = sx * (0.05 + gg * (G.k === 2 ? 0.2 : 0.08)); tw = G.k === 2 ? sx * 0.5 * gg : 0; } }
      if (o.cup) { ax = u.sit ? -0.42 : -0.3; fx = u.sit ? -1.05 : -1.4; az = -sx * 0.2; tw = -sx * 0.7; }
      if (u.sit && i === 0) fx += Math.sin(t * 0.5 + s) * 0.05;
      if (wph != null) { ax = (sx > 0 ? 1 : -1) * Math.sin(wph) * (X ? 0.55 : 0.32); fx = -0.28 - Math.abs(Math.sin(wph)) * 0.1; az = sx * 0.06; }
      if (o.hold && i === 1) { ax = -0.3; fx = -1.0; } if (o.fold) { ax = -0.35; fx = -1.7; }
      arm.rotation.set(ax, 0, az); fore.rotation.set(fx, tw, 0);
      const sd = sx > 0 ? 'L' : 'R', fa = u.mh.B['fingA' + sd], fb = u.mh.B['fingB' + sd]; const curl = o.cup ? 0.9 : (u.sit && !(o.talking && i === 1) ? 0.55 : 0.35) + Math.sin(t * 0.6 + s + i) * 0.05;
      if (fa) fa.rotation.set(0, 0, -sx * curl * 0.6); if (fb) fb.rotation.set(0, 0, -sx * curl); });
    return; }
  const breathe = Math.sin(t * 1.6 + s) * 0.008;
  u.root.position.y = breathe * 0.5;
  u.root.rotation.x = (u.L.stoop ? 0.12 : 0) + (o.lean || 0);
  // mouth from the voice envelope
  const m = o.talk || 0; u.mouth.scale.y = 0.12 + m * 0.9; u.mouth.position.y = -0.06 - m * 0.006;
  // blink every ~3–5 s
  const bp = (t + s * 3.7) % (3.3 + (s % 1.7)); const bl = bp < 0.12 ? 1 : 0;
  u.eyes.forEach(e => { e.userData.lid.scale.y = bl ? 1.0 : 0.2; e.userData.lid.position.y = bl ? -0.002 : 0.006; });
  // head toward the look target
  if (o.look) { const wp = new THREE.Vector3(); u.head.getWorldPosition(wp); const lp = o.look.clone();
    const inv = new THREE.Matrix4().copy(p.matrixWorld).invert(); const l = lp.applyMatrix4(inv); const h = u.head.position;
    const yaw = Math.atan2(l.x - h.x, l.z - h.z), pit = Math.atan2(l.y - (h.y + u.root.position.y), Math.hypot(l.x - h.x, l.z - h.z));
    u.head.rotation.y = clamp(yaw, -0.9, 0.9) * 0.85; u.head.rotation.x = clamp(-pit, -0.4, 0.4) * 0.7; }
  else { u.head.rotation.y = Math.sin(t * 0.3 + s) * 0.08; u.head.rotation.x = 0; }
  u.head.rotation.z = Math.sin(t * 0.7 + s) * 0.03 + (o.talking ? Math.sin(t * 3.1 + s) * 0.03 : 0);
  if (o.talking) u.head.rotation.x += Math.sin(t * 4.3 + s) * 0.025;
  // arms: hang, gesture while talking, or hold a pose
  u.arms.forEach(({ arm, fore, sx }, i) => {
    let ax = Math.sin(t * 1.1 + s + i) * 0.02, az = sx * 0.1, fx = -0.12;
    if (o.talking && i === 1) { const g = Math.max(0, Math.sin(t * 1.3 + s)); ax = -0.35 - g * 0.5; fx = -0.9 - g * 0.4; az = sx * 0.18; }
    if (o.walk) { ax = Math.sin(t * 5.2 + i * Math.PI) * 0.35; fx = -0.2; }
    if (o.hold && i === 1) { ax = -0.3; fx = -1.0; }
    if (o.fold) { ax = -0.4; fx = -1.9; az = sx * 0.05; }
    arm.rotation.x = ax; arm.rotation.z = az; fore.rotation.x = fx; });
  u.legs.forEach((l, i) => l.rotation.x = o.walk ? Math.sin(t * 5.2 + i * Math.PI) * 0.45 : 0);
  if (o.walk) u.root.position.y += Math.abs(Math.sin(t * 5.2)) * 0.03;
}

// ───────────────────────── places ─────────────────────────
// Each builder returns {g, spots: [{p:V3, ry}], out: bool, sky: fn(t), fog, cams: {wide:[from,to,look], ...}, light(t), tick(t)}
function skyDome(top, mid, low, glowC, stars, glowAmt) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vp; uniform float t;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){ float y = vp.y; vec3 c = mix(vec3(${mid}), vec3(${top}), smoothstep(0.05, 0.6, y)); c = mix(vec3(${low}), c, smoothstep(-0.02, 0.2, y));
        float east = max(0.0, dot(normalize(vec3(vp.x,0.0,vp.z)), vec3(0.0,0.0,-1.0)));
        c += vec3(${glowC}) * pow(east, 5.0) * smoothstep(0.3, -0.02, y) * ${glowAmt.toFixed(2)};
        vec3 q = floor(vp*420.0); float s = h(q); c += vec3(0.9) * step(0.9975, s) * smoothstep(0.08, 0.4, y) * ${stars.toFixed(2)} * (0.6+0.4*sin(t*3.0+s*50.0));
        gl_FragColor = vec4(c, 1.0); }` });
  const d = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m); d.userData.mat = m; return d;
}
const SKY = { night: ['0.02,0.03,0.08', '0.08,0.1,0.2', '0.2,0.18,0.28', '0.4,0.25,0.2', 1.0, 0.35],
              dawn: ['0.12,0.2,0.42', '0.45,0.45,0.6', '0.95,0.62,0.45', '1.0,0.6,0.35', 0.0, 1.0],
              day: ['0.25,0.42,0.7', '0.5,0.65,0.85', '0.75,0.8,0.88', '1,0.9,0.7', 0, 0.2],
              dusk: ['0.08,0.1,0.25', '0.35,0.25,0.4', '0.9,0.45,0.3', '1,0.5,0.25', 0.3, 0.9] };
function snowfall(n, area, top, rngSeed, rain) { const r = rng(rngSeed); const pos = new Float32Array(n * 3), base = [];
  for (let i = 0; i < n; i++) base.push([(r() - 0.5) * area, r() * top, (r() - 0.5) * area, r()]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: rain ? 0xaab8d8 : 0xeef2ff, size: rain ? 0.035 : 0.07, map: GLOW, transparent: true, opacity: rain ? 0.55 : 0.85, depthWrite: false }));
  p.userData.tick = (t, cx = 0, cz = 0, wind = 1) => { for (let i = 0; i < n; i++) { const b = base[i];
    let x = b[0] + t * (0.8 + b[3]) * wind + Math.sin(t * 0.8 + i) * 0.3, y = b[1] - t * (rain ? 9 + b[3] * 3 : 0.6 + b[3] * 0.5), z = b[2] + Math.cos(t * 0.6 + i * 1.3) * 0.3;
    x = ((x % area) + area * 1.5) % area - area / 2 + cx; z = ((z % area) + area * 1.5) % area - area / 2 + cz; y = ((y % top) + top) % top - 1;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; } g.attributes.position.needsUpdate = true; };
  p.frustumCulled = false; return p; }

function lightsOut(g, time) { // moon/sun + hemisphere
  const night = time !== 'day' && time !== 'dawn';
  g.add(new THREE.HemisphereLight(night ? 0x3a4a78 : 0x9ab0d8, night ? 0x10121a : 0x4a4038, night ? 0.38 : 0.7));
  const d = new THREE.DirectionalLight(night ? 0x9fb2e6 : 0xffd2a8, night ? 0.45 : 1.3); d.position.set(-40, night ? 80 : 25, time === 'dawn' ? -90 : 30); d.castShadow = true;
  d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 300 }); d.shadow.bias = -0.0008; g.add(d); g.add(d.target);
  return d; }

function ground(g, w, d, hfn, matC, seed) { const geo = new THREE.PlaneGeometry(w, d, Math.round(w), Math.round(d)); geo.rotateX(-Math.PI / 2); const r = rng(seed);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hfn(p.getX(i), p.getZ(i)) + (r() - 0.5) * 0.05); geo.computeVertexNormals();
  const m = mesh(geo, std(matC, 0.92)); m.castShadow = false; g.add(m); return m; }

function lighthouse(lit) { const LH = new THREE.Group(); const white = std('#e8e6e0', 0.7), red = std('#7a1e1e', 0.6), iron = std('#1b1d22', 0.5, 0.7);
  LH.add(mesh(new THREE.CylinderGeometry(2.2, 3.3, 22, 40), white, { p: [0, 11, 0] }));
  [4, 12, 19].forEach(y => LH.add(mesh(new THREE.CylinderGeometry(3.32 - y * 0.05 + 0.03, 3.32 - y * 0.05 + 0.08, 2.4, 40, 1, true), red, { p: [0, y, 0] })));
  LH.add(mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.35, 40), iron, { p: [0, 22.2, 0] }));
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; LH.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), iron, { p: [Math.cos(a) * 3.3, 22.9, Math.sin(a) * 3.3] })); }
  LH.add(mesh(new THREE.TorusGeometry(3.3, 0.06, 6, 48), iron, { p: [0, 23.45, 0], r: [Math.PI / 2, 0, 0] }));
  const glass = new THREE.MeshStandardMaterial({ color: lit ? 0xffe2a0 : 0x223044, roughness: 0.1, metalness: lit ? 0 : 0.9, emissive: lit ? 0xffc060 : 0x0a0f18, emissiveIntensity: lit ? 1.4 : 1, transparent: true, opacity: 0.9 });
  LH.add(mesh(new THREE.CylinderGeometry(1.9, 1.9, 3, 12, 1, true), glass, { p: [0, 23.9, 0] }));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; LH.add(mesh(new THREE.BoxGeometry(0.08, 3, 0.08), iron, { p: [Math.cos(a) * 1.92, 23.9, Math.sin(a) * 1.92] })); }
  LH.add(mesh(new THREE.SphereGeometry(2.05, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), red, { p: [0, 25.4, 0] }));
  LH.add(mesh(new THREE.SphereGeometry(0.35, 12, 8), iron, { p: [0, 27.5, 0] }));
  LH.add(mesh(new THREE.BoxGeometry(1.5, 2.6, 0.3), std('#2b1d14', 0.8), { p: [0, 1.3, 3.2] }));
  if (lit) { const gl = glow('#ffd890', 14); gl.position.y = 23.9; LH.add(gl); const pl = new THREE.PointLight(0xffc870, 2, 40, 2); pl.position.y = 23.9; LH.add(pl);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.rotation.z = Math.PI / 2; beam.position.set(30, 0, 0); const bp = new THREE.Group(); bp.position.y = 23.9; bp.add(beam); LH.add(bp); LH.userData.beam = bp; }
  return LH; }

function cottageBox(w, h, d, wallC, roofC, snowy, win) { const c = new THREE.Group(); const wall = std(wallC, 0.9);
  c.add(mesh(new THREE.BoxGeometry(w, h, d), wall, { p: [0, h / 2, 0] }));
  const roof = mesh(new THREE.CylinderGeometry(0.01, Math.hypot(w, d) / 2 * 1.05, h * 0.75, 4, 1), std(roofC, 0.9), { p: [0, h + h * 0.375, 0], r: [0, Math.PI / 4, 0] }); roof.scale.set(w / Math.hypot(w, d) * 1.5, 1, d / Math.hypot(w, d) * 1.5); c.add(roof);
  if (snowy) { const sr = roof.clone(); sr.material = std('#dfe6f2', 0.9); sr.position.y += 0.08; sr.scale.multiplyScalar(1.01); c.add(sr); }
  (win || []).forEach(([x, y, face]) => { const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshBasicMaterial({ color: 0xff9a30, fog: false }));
    const z = face === 'f' ? d / 2 + 0.01 : -d / 2 - 0.01; pane.position.set(x, y, z); if (face !== 'f') pane.rotation.y = Math.PI; c.add(pane);
    const fr = mesh(new THREE.BoxGeometry(1.0, 0.06, 0.05), std('#2a2a2a'), { p: [x, y, z] }); c.add(fr); const fv = mesh(new THREE.BoxGeometry(0.06, 1.2, 0.05), std('#2a2a2a'), { p: [x, y, z] }); c.add(fv);
    const gw = glow('#ffa040', 1.8); gw.position.set(x, y, z + (face === 'f' ? 0.05 : -0.05)); c.add(gw); const pl = new THREE.PointLight(0xffa040, 0.35, 6, 2); pl.position.set(x, y, z + (face === 'f' ? 1.0 : -1.0)); c.add(pl); });
  return c; }

const BUILD = {};
BUILD.cliff = (P) => { const g = new THREE.Group(); const time = P.time || 'night'; const sk = SKY[time]; const dome = skyDome(...sk); g.add(dome);
  const sun = lightsOut(g, time); const hfn = (x, z) => Math.sin(x * 0.07) * 0.6 + Math.cos(z * 0.09 + x * 0.03) * 0.5 + (20 - z) * 0.05;
  const gr = ground(g, 160, 120, hfn, time === 'dawn' ? '#d8d2d8' : '#b8c4dc', 3); gr.geometry.translate(0, 0, 19);
  const cl = new THREE.PlaneGeometry(220, 60, 120, 30); const r = rng(5); { const p = cl.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 0.3 + p.getY(i) * 0.2) * 1.6 + (r() - 0.5) * 0.8); cl.computeVertexNormals(); }
  g.add(mesh(cl, std('#2a2c33', 1, 0, { flatShading: true }), { p: [0, -27.5, -42], r: [0, Math.PI, 0] }));
  const seaGeo = new THREE.PlaneGeometry(1400, 1400, 200, 200); seaGeo.rotateX(-Math.PI / 2); const seaMat = std(time === 'dawn' ? '#2a3a55' : '#0a1424', 0.28, 0.8); const sea = new THREE.Mesh(seaGeo, seaMat); sea.position.y = -55; g.add(sea);
  const sb = Float32Array.from(seaGeo.attributes.position.array);
  const lit = P.lit != null ? P.lit : time === 'dawn' ? false : true; const LH = lighthouse(P.lit); LH.position.set(8, hfn(8, -30) - 0.3, -30); g.add(LH);
  const cot = cottageBox(7, 4, 5, '#e8e6e0', '#3a3f4a', P.weather === 'snow' || time === 'night', [[1.6, 2.2, 'f']]); cot.position.set(-9, hfn(-9, -26) - 0.2, -26); cot.rotation.y = 0.25; g.add(cot);
  for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 120, z = -38 + r() * 80; if (Math.abs(x - 5) < 5) continue; g.add(mesh(new THREE.DodecahedronGeometry(0.4 + r() * 1.2, 0), std('#2a2c33', 1, 0, { flatShading: true }), { p: [x, hfn(x, z) - 0.2, z], r: [r() * 3, r() * 3, 0] })); }
  const snow = P.weather === 'snow' ? snowfall(1500, 50, 18, 11) : null; if (snow) g.add(snow);
  const env = { seaMat, dome };
  return { g, out: true, fog: [time === 'dawn' ? 0x8a7a90 : 0x3a3550, 0.0045], env, hfn,
    spots: [[2, 6], [4.5, 7], [0, 8], [6.5, 6], [-2, 7.5], [8.5, 7.5]].map(([x, z]) => ({ p: V3(x, hfn(x, z), z), ry: Math.PI })),
    cams: { wide: [V3(-26, 16, 52), V3(-14, 7, 38), V3(8, 12, -30)], lh: [V3(30, 4, 10), V3(22, 3, 2), V3(8, 16, -30)] },
    tick(t) { dome.userData.mat.uniforms.t.value = t; const p = seaGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = sb[i * 3], z = sb[i * 3 + 2];
      p.setY(i, Math.sin(x * 0.02 + t * 0.6) * 1.2 + Math.sin(z * 0.035 - t * 0.8 + x * 0.01) * 0.8 + Math.sin((x + z) * 0.09 + t * 1.3) * 0.3 + Math.sin(x * 0.051 + z * 0.13 + t * 0.9) * 0.4); }
      p.needsUpdate = true; seaGeo.computeVertexNormals(); if (snow) snow.userData.tick(t, cam.position.x, cam.position.z - 10, 2.5); if (LH.userData.beam) LH.userData.beam.rotation.y = t * 0.6; } };
};

BUILD.dock = (P) => { const g = new THREE.Group(); const time = P.time || 'night'; g.add(skyDome(...SKY[time])); lightsOut(g, time);
  const seaGeo = new THREE.PlaneGeometry(400, 400, 120, 120); seaGeo.rotateX(-Math.PI / 2); const sea = new THREE.Mesh(seaGeo, std('#0c1828', 0.25, 0.8)); sea.position.y = -0.8; g.add(sea); const sb = Float32Array.from(seaGeo.attributes.position.array);
  const wood = std('#5a4632', 0.9, 0, { map: planks('#5a4632') }); wood.map.repeat.set(1, 6);
  g.add(mesh(new THREE.BoxGeometry(4, 0.25, 30), wood, { p: [0, 0.4, -5] }));
  for (let z = -19; z <= 9; z += 3) for (const x of [-1.9, 1.9]) { g.add(mesh(new THREE.CylinderGeometry(0.16, 0.18, 3, 8), std('#3a2c20', 1), { p: [x, -0.6, z] })); }
  for (let z = -18; z <= 8; z += 6) { const post = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), std('#1a1a1a', 0.5, 0.6), { p: [1.7, 1.8, z] }); g.add(post);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd090 })); lamp.position.set(1.7, 3.15, z); g.add(lamp); const gl = glow('#ffc070', 2.2); gl.position.copy(lamp.position); g.add(gl);
    if (z % 12 === 0) { const pl = new THREE.PointLight(0xffb060, 1.4, 12, 2); pl.position.copy(lamp.position); g.add(pl); } }
  const snowTop = std('#dfe6f2', 0.9); if (P.weather === 'snow') g.add(mesh(new THREE.BoxGeometry(3.9, 0.05, 30), snowTop, { p: [0, 0.55, -5] }));
  // a fishing boat out on the water, lights on, too close to the rocks
  const boat = new THREE.Group(); boat.add(mesh(new THREE.BoxGeometry(2.6, 1.2, 7), std('#3a4a5a', 0.7), { p: [0, 0.2, 0] }));
  boat.add(mesh(new THREE.BoxGeometry(1.8, 1.4, 2.2), std('#d8d4ca', 0.8), { p: [0, 1.4, -0.8] })); boat.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.5, 6), std('#222'), { p: [0, 3, 1.2] }));
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffeecc })); bl.position.set(0, 5.2, 1.2); boat.add(bl); const bg = glow('#ffe0a0', 3); bg.position.copy(bl.position); boat.add(bg);
  boat.position.set(-14, -0.4, -34); boat.rotation.y = 0.5; g.add(boat);
  const r = rng(8); for (let i = 0; i < 14; i++) g.add(mesh(new THREE.DodecahedronGeometry(1 + r() * 2, 0), std('#24262c', 1, 0, { flatShading: true }), { p: [-22 + r() * 16, -1, -40 + r() * 10] }));
  // shore wall + shed
  g.add(mesh(new THREE.BoxGeometry(40, 2, 4), std('#4a4a50', 1, 0, { map: bricks('#5a5a60', '#2a2a2e') }), { p: [0, 0, 12] }));
  const shed = cottageBox(5, 3, 4, '#6a5a4a', '#2a2a30', P.weather === 'snow', [[1, 1.6, 'f']]); shed.position.set(-5, 1, 15); shed.rotation.y = Math.PI; g.add(shed);
  const snow = P.weather === 'snow' ? snowfall(1300, 40, 14, 12) : null; if (snow) g.add(snow);
  return { g, out: true, fog: [0x2a2f44, 0.012], spots: [[0, -2], [0.8, -3.6], [-0.8, -3], [0.9, -1], [-0.9, -1.5], [0, -4.5]].map(([x, z]) => ({ p: V3(x, 0.53, z), ry: 0 })),
    cams: { wide: [V3(8, 4, 12), V3(5, 3, 6), V3(-6, 0, -25)] },
    tick(t) { const p = seaGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = sb[i * 3], z = sb[i * 3 + 2]; p.setY(i, Math.sin(x * 0.15 + t * 0.9) * 0.18 + Math.sin(z * 0.2 - t * 1.1) * 0.15); } p.needsUpdate = true; seaGeo.computeVertexNormals();
      boat.position.y = -0.4 + Math.sin(t * 0.9) * 0.15; boat.rotation.z = Math.sin(t * 0.7) * 0.06; if (snow) snow.userData.tick(t, cam.position.x, cam.position.z - 8, 1.5); } };
};

BUILD.cottage = (P) => { // the inn from the lane at night
  const g = new THREE.Group(); const time = P.time || 'night'; g.add(skyDome(...SKY[time])); lightsOut(g, time);
  const hfn = (x, z) => Math.sin(x * 0.2) * 0.15 + Math.cos(z * 0.17) * 0.12; ground(g, 80, 80, hfn, '#b8c4dc', 4);
  const inn = cottageBox(12, 6, 8, '#d9d0c0', '#3a3530', true, [[-3.5, 1.8, 'f'], [3.5, 1.8, 'f'], [-3.5, 4.3, 'f'], [3.5, 4.3, 'f'], [0, 4.3, 'f']]); inn.position.set(0, 0, -6); g.add(inn);
  g.add(mesh(new THREE.BoxGeometry(1.6, 2.6, 0.2), std('#3a2414', 0.8), { p: [0, 1.3, -1.9] }));
  const lampp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd090 })); lampp.position.set(1.4, 2.8, -1.7); g.add(lampp); const lg = glow('#ffc070', 2.5); lg.position.copy(lampp.position); g.add(lg);
  const pl = new THREE.PointLight(0xffb060, 1.6, 14, 2); pl.position.set(1.4, 2.8, -1); g.add(pl);
  const sign = mesh(new THREE.BoxGeometry(1.6, 0.9, 0.08), std('#4a2e1c', 0.7), { p: [-2.2, 3.1, -1.6] }); g.add(sign);
  sign.material = new THREE.MeshStandardMaterial({ map: canvasTex(256, 144, (x, w, h) => { x.fillStyle = '#3a2414'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a860'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12); x.fillStyle = '#e8d8a8'; x.font = 'bold 26px Georgia'; x.textAlign = 'center'; x.fillText("THE GULL'S", w / 2, 60); x.fillText('REACH INN', w / 2, 96); }), roughness: 0.7 });
  // cliff and the dark lighthouse up behind
  const LH = lighthouse(false); LH.position.set(14, 22, -70); LH.scale.setScalar(0.9); g.add(LH); g.add(mesh(new THREE.ConeGeometry(30, 26, 8), std('#2a2c33', 1, 0, { flatShading: true }), { p: [14, 9, -78] }));
  const r = rng(6); for (let i = 0; i < 10; i++) { const x = -30 + r() * 60, z = -30 + r() * 10; if (Math.abs(x) < 9) continue; const tr = new THREE.Group(); tr.add(mesh(new THREE.ConeGeometry(1.4, 4, 8), std('#1e3026', 0.9), { p: [0, 3, 0] })); tr.add(mesh(new THREE.ConeGeometry(1.2, 1.2, 8), std('#dfe6f2'), { p: [0, 4.6, 0] })); tr.position.set(x, 0, z); g.add(tr); }
  for (let i = 0; i < 18; i++) { const z = 14 - i * 1.0; g.add(mesh(new THREE.CircleGeometry(0.1, 10), std('#7d89a6', 1, 0, { transparent: true, opacity: 0.6 }), { p: [Math.sin(i) * 0.2 + (i % 2 ? 0.2 : -0.2), 0.06, z], r: [-Math.PI / 2, 0, 0], s: [1, 2.4, 1] })); }
  const snow = P.weather === 'snow' ? snowfall(1500, 40, 16, 13) : null; if (snow) g.add(snow);
  return { g, out: true, fog: [0x2a2f44, 0.014], spots: [[0, 2], [1.2, 1.2], [-1.2, 1.4], [2, 2.5], [-2, 2.5], [0, 3.5]].map(([x, z]) => ({ p: V3(x, hfn(x, z), z), ry: 0 })),
    cams: { wide: [V3(-6, 3, 20), V3(-3, 2.2, 13), V3(0, 3, -6)] }, tick(t) { if (snow) snow.userData.tick(t, cam.position.x, cam.position.z - 8, 1.2); } };
};

function room(P, o) { // a generic interior: floor, walls, ceiling beams, window(s), fireplace, lamps
  const g = new THREE.Group(); const Wd = o.w || 12, D = o.d || 10, Ht = o.h || 3.4;
  g.add(new THREE.HemisphereLight(0x8a7a6a, 0x2a2018, o.amb || 0.35));
  const fl = std(o.floor || '#5a4030', 0.85, 0, { map: planks(o.floor || '#5a4030') }); fl.map.repeat.set(Wd / 4, D / 4);
  g.add(mesh(new THREE.PlaneGeometry(Wd, D), fl, { r: [-Math.PI / 2, 0, 0] }));
  const wm = o.wallTex === 'brick' ? std(o.wall, 0.95, 0, { map: bricks(o.wall, '#2a221c') }) : o.wallTex === 'paper' ? std(o.wall, 0.9, 0, { map: wallpaper(o.wall, o.fig || '#00000022') }) : std(o.wall || '#8a7a64', 0.95, 0, { map: noiseTex(o.wall || '#8a7a64', '0,0,0', 256, 7) });
  if (wm.map) wm.map.repeat.set(Wd / 3, Ht / 3), wm.map.wrapS = wm.map.wrapT = THREE.RepeatWrapping;
  g.add(mesh(new THREE.PlaneGeometry(Wd, Ht), wm, { p: [0, Ht / 2, -D / 2] }));
  g.add(mesh(new THREE.PlaneGeometry(D, Ht), wm, { p: [-Wd / 2, Ht / 2, 0], r: [0, Math.PI / 2, 0] }));
  g.add(mesh(new THREE.PlaneGeometry(D, Ht), wm, { p: [Wd / 2, Ht / 2, 0], r: [0, -Math.PI / 2, 0] }));
  const back = mesh(new THREE.PlaneGeometry(Wd, Ht), wm, { p: [0, Ht / 2, D / 2], r: [0, Math.PI, 0] }); g.add(back);
  g.add(mesh(new THREE.PlaneGeometry(Wd, D), std(o.ceil || '#3a3028', 0.95), { p: [0, Ht, 0], r: [Math.PI / 2, 0, 0] }));
  if (o.beams) for (let x = -Wd / 2 + 1.5; x < Wd / 2; x += 2.2) g.add(mesh(new THREE.BoxGeometry(0.25, 0.25, D), std('#2e2218', 0.9), { p: [x, Ht - 0.13, 0] }));
  // wainscot
  if (o.wainscot) { const wn = std(o.wainscot, 0.7, 0, { map: planks(o.wainscot, 256, 4) }); wn.map.repeat.set(4, 1);
    g.add(mesh(new THREE.PlaneGeometry(Wd, 1.0), wn, { p: [0, 0.5, -D / 2 + 0.01] })); g.add(mesh(new THREE.PlaneGeometry(D, 1.0), wn, { p: [-Wd / 2 + 0.01, 0.5, 0], r: [0, Math.PI / 2, 0] })); g.add(mesh(new THREE.PlaneGeometry(D, 1.0), wn, { p: [Wd / 2 - 0.01, 0.5, 0], r: [0, -Math.PI / 2, 0] })); }
  // window on the back wall showing night snow
  const night = (P.time || 'night') !== 'day';
  (o.windows || [[-3, 1.8]]).forEach(([x, y]) => { const wtex = canvasTex(256, 320, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, night ? '#0a1024' : '#8aa8d0'); gr.addColorStop(1, night ? '#2a3050' : '#d8e0ea'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      const rr = rng(x * 100 + 7); if (P.weather === 'snow') for (let i = 0; i < 120; i++) { c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(rr() * w, rr() * h, 1 + rr() * 2, 0, 7); c.fill(); } c.fillStyle = night ? '#1a1e2c' : '#6a7a6a'; c.fillRect(0, h * 0.8, w, h * 0.2); });
    g.add(mesh(new THREE.PlaneGeometry(1.4, 1.8), new THREE.MeshBasicMaterial({ map: wtex }), { p: [x, y, -D / 2 + 0.02] }));
    const fr = std('#2a2018', 0.7); [[0, 0.93, 1.6, 0.1], [0, -0.93, 1.6, 0.1], [0.75, 0, 0.1, 1.96], [-0.75, 0, 0.1, 1.96], [0, 0, 0.06, 1.8], [0, 0, 1.4, 0.06]].forEach(([dx, dy, w, h]) => g.add(mesh(new THREE.BoxGeometry(w, h, 0.08), fr, { p: [x + dx, y + dy, -D / 2 + 0.05] })));
    g.add(mesh(new THREE.BoxGeometry(1.7, 0.08, 0.25), fr, { p: [x, y - 1.0, -D / 2 + 0.12] })); });
  const fires = [];
  if (o.fire) { const [fx, fz] = o.fire; const fp = new THREE.Group(); fp.position.set(fx, 0, fz);
    fp.add(mesh(new THREE.BoxGeometry(2.0, 1.5, 0.6), std('#4a3a30', 0.95, 0, { map: bricks('#6a4a3a', '#2a1a14', 256) }), { p: [0, 0.75, 0] }));
    fp.add(mesh(new THREE.BoxGeometry(2.3, 0.12, 0.75), std('#3a2a20', 0.7), { p: [0, 1.56, 0.05] }));
    fp.add(mesh(new THREE.BoxGeometry(1.1, 0.8, 0.3), new THREE.MeshBasicMaterial({ color: 0x120804 }), { p: [0, 0.45, 0.17] }));
    const fl2 = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 8), new THREE.MeshBasicMaterial({ color: 0xff8a30 })); fl2.position.set(0, 0.35, 0.25); fp.add(fl2);
    const fg = glow('#ff9a40', 2.4); fg.position.set(0, 0.45, 0.35); fp.add(fg);
    const pl = new THREE.PointLight(0xff8a3a, 2.4, 9, 2); pl.position.set(0, 0.6, 0.9); pl.castShadow = true; pl.shadow.mapSize.set(512, 512); fp.add(pl);
    if (fz < 0) fp.rotation.y = 0; else fp.rotation.y = Math.PI; if (fx < -Wd / 2 + 1) fp.rotation.y = Math.PI / 2;
    g.add(fp); fires.push({ fl2, pl, fg }); }
  (o.lamps || []).forEach(([x, y, z]) => { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.25, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xf0d8a0, emissive: 0xffc070, emissiveIntensity: 0.9, side: THREE.DoubleSide }));
    sh.position.set(x, y, z); g.add(sh); const gl = glow('#ffcc80', 1.4); gl.position.set(x, y, z); g.add(gl); const pl = new THREE.PointLight(0xffc07a, 1.2, 8, 2); pl.position.set(x, y - 0.1, z); g.add(pl); });
  return { g, fires, Wd, D, Ht };
}
function table(w, d, h, c) { const t = new THREE.Group(); const m = std(c || '#4a3020', 0.6, 0, { map: planks(c || '#4a3020', 256, 3) }); t.add(mesh(new THREE.BoxGeometry(w, 0.06, d), m, { p: [0, h, 0] }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.add(mesh(new THREE.BoxGeometry(0.06, h, 0.06), m, { p: [sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08)] })); return t; }
function chair(c) { const ch = new THREE.Group(); const m = std(c || '#3a2618', 0.7); ch.add(mesh(new THREE.BoxGeometry(0.45, 0.05, 0.45), m, { p: [0, 0.45, 0] })); ch.add(mesh(new THREE.BoxGeometry(0.45, 0.55, 0.05), m, { p: [0, 0.75, -0.2] }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) ch.add(mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), m, { p: [sx * 0.19, 0.225, sz * 0.19] })); return ch; }
function bottle(c, h) { const b = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: col(c), roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }); b.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, h, 10), m, { p: [0, h / 2, 0] })); b.add(mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.08, 8), m, { p: [0, h + 0.04, 0] })); return b; }
function flick(t, s) { return 1 + Math.sin(t * 9 + s) * 0.08 + Math.sin(t * 23 + s * 2) * 0.05 + Math.sin(t * 3.3 + s) * 0.06; }

BUILD.pub = (P) => { const rm = room(P, { w: 12, d: 10, h: 3.2, wall: '#7a6248', wallTex: 'plaster', floor: '#4a3426', beams: true, wainscot: '#3a2618', windows: [[-3.5, 1.8], [2.5, 1.8]], fire: [-5.6, 1.5], lamps: [[-2, 2.6, 1], [2.5, 2.6, 2]], amb: 0.3 });
  const g = rm.g; g.add(mesh(new THREE.BoxGeometry(5, 1.1, 0.8), std('#3a2414', 0.5, 0, { map: planks('#4a2c18', 256, 6) }), { p: [3, 0.55, -3.3] }));
  g.add(mesh(new THREE.BoxGeometry(5.2, 0.08, 0.95), std('#2a1a10', 0.3), { p: [3, 1.12, -3.3] }));
  g.add(mesh(new THREE.BoxGeometry(5, 0.05, 0.3), std('#3a2414'), { p: [3, 1.9, -4.85] })); g.add(mesh(new THREE.BoxGeometry(5, 0.05, 0.3), std('#3a2414'), { p: [3, 2.4, -4.85] }));
  const r = rng(21); for (let i = 0; i < 22; i++) { const b = bottle(['#3a6a3a', '#6a3a1a', '#8a7a4a', '#2a3a5a'][i % 4], 0.22 + r() * 0.1); b.position.set(0.8 + i * 0.2, i < 11 ? 1.93 : 2.43, -4.85); if (i >= 11) b.position.x -= 2.2; g.add(b); }
  [[-1.5, 1.2], [1.5, 2.6], [-2.5, 3.2]].forEach(([x, z], i) => { const t = table(1.2, 0.8, 0.75); t.position.set(x, 0, z); g.add(t);
    [[-0.8, 0, Math.PI / 2], [0.8, 0, -Math.PI / 2]].forEach(([dx, dz, ry]) => { const c = chair(); c.position.set(x + dx, 0, z + dz); c.rotation.y = ry; g.add(c); });
    const mug = mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.12, 10), std('#c8c0a8', 0.5), { p: [x + 0.2, 0.84, z] }); g.add(mug); });
  // christmas: a small tree with lights and a garland
  const tree = new THREE.Group(); tree.add(mesh(new THREE.ConeGeometry(0.6, 1.6, 10), std('#1e4026', 0.9), { p: [0, 1.0, 0] })); tree.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3), std('#3a2414'), { p: [0, 0.15, 0] }));
  for (let i = 0; i < 18; i++) { const a = i * 1.7, y = 0.4 + i * 0.07, rr = 0.55 - i * 0.025; const bl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: [0xff4040, 0xffd040, 0x40a0ff, 0x60ff60][i % 4] })); bl.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); tree.add(bl); }
  tree.position.set(5.2, 0, 3.5); g.add(tree);
  return { g, out: false, fires: rm.fires, spots: [[0, 0.6], [1.0, -0.3], [-1.0, -0.2], [0.6, 1.6], [-0.9, 1.5], [1.9, 0.6]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(4.5, 2.2, 4.6), V3(3.5, 1.9, 3.6), V3(-1, 1.3, -2)] },
    tick(t) { rm.fires.forEach((f, i) => { const k = flick(t, i); f.pl.intensity = 2.4 * k; f.fl2.scale.set(1, k, 1); f.fg.scale.setScalar(2.4 * k); }); } };
};
BUILD.drawing_room = (P) => { const rm = room(P, { w: 11, d: 10, h: 3.6, wall: '#5a4a3a', wallTex: 'paper', fig: 'rgba(200,170,110,0.18)', floor: '#5a3a28', wainscot: '#3a2418', windows: [[-2.5, 1.9], [2.5, 1.9]], fire: [0, -4.7], lamps: [[-4, 1.6, -3], [4, 1.6, -3]], amb: 0.3 });
  const g = rm.g; const rug = mesh(new THREE.PlaneGeometry(5, 3.5), std('#5a1e1e', 0.95, 0, { map: canvasTex(256, 180, (x, w, h) => { x.fillStyle = '#5a1e1e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a860'; x.lineWidth = 6; x.strokeRect(12, 12, w - 24, h - 24); x.strokeStyle = '#2a3a5a'; x.lineWidth = 4; x.strokeRect(28, 28, w - 56, h - 56); }) }), { r: [-Math.PI / 2, 0, 0], p: [0, 0.01, -0.5] }); g.add(rug);
  const sofa = new THREE.Group(); const sm = std('#3a4a3a', 0.9); sofa.add(mesh(new THREE.BoxGeometry(2.2, 0.45, 0.85), sm, { p: [0, 0.3, 0] })); sofa.add(mesh(new THREE.BoxGeometry(2.2, 0.6, 0.2), sm, { p: [0, 0.75, -0.35] }));
  for (const sx of [-1, 1]) sofa.add(mesh(new THREE.BoxGeometry(0.2, 0.55, 0.85), sm, { p: [sx * 1.1, 0.5, 0] })); sofa.position.set(-3.6, 0, 0.5); sofa.rotation.y = Math.PI / 2; g.add(sofa);
  [[3.6, 0.2], [3.4, -1.8]].forEach(([x, z]) => { const a = new THREE.Group(); const am = std('#6a3a2a', 0.85); a.add(mesh(new THREE.BoxGeometry(0.9, 0.45, 0.85), am, { p: [0, 0.3, 0] })); a.add(mesh(new THREE.BoxGeometry(0.9, 0.7, 0.2), am, { p: [0, 0.8, -0.35] })); for (const sx of [-1, 1]) a.add(mesh(new THREE.BoxGeometry(0.15, 0.5, 0.85), am, { p: [sx * 0.45, 0.5, 0] })); a.position.set(x, 0, z); a.rotation.y = -Math.PI / 2; g.add(a); });
  const shelf = new THREE.Group(); shelf.add(mesh(new THREE.BoxGeometry(2, 2.6, 0.35), std('#3a2418', 0.7), { p: [0, 1.3, 0] })); const r = rng(31);
  for (let s = 0; s < 5; s++) for (let i = 0; i < 12; i++) { const bh = 0.28 + r() * 0.1; shelf.add(mesh(new THREE.BoxGeometry(0.12, bh, 0.24), std(['#6a2a1a', '#2a3a5a', '#3a5a3a', '#7a6a3a', '#4a2a4a'][Math.floor(r() * 5)], 0.8), { p: [-0.85 + i * 0.15, 0.25 + s * 0.48 + bh / 2, 0.06] })); }
  shelf.position.set(-5.3, 0, -3.2); shelf.rotation.y = Math.PI / 2; g.add(shelf);
  const clock = mesh(new THREE.BoxGeometry(0.5, 2.0, 0.35), std('#3a2414', 0.6), { p: [4.8, 1.0, -4.6] }); g.add(clock); g.add(mesh(new THREE.CircleGeometry(0.18, 20), std('#e8e0c8', 0.5), { p: [4.8, 1.6, -4.42] }));
  const tree = new THREE.Group(); tree.add(mesh(new THREE.ConeGeometry(0.75, 2.2, 10), std('#1e4026', 0.9), { p: [0, 1.25, 0] }));
  for (let i = 0; i < 24; i++) { const a = i * 1.7, y = 0.4 + i * 0.07, rr = 0.7 - i * 0.026; const bl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: [0xff4040, 0xffd040, 0x40a0ff, 0x60ff60][i % 4] })); bl.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); tree.add(bl); }
  tree.position.set(4.3, 0, 3.6); g.add(tree);
  return { g, out: false, fires: rm.fires, spots: [[0, 0.4], [1.2, -0.5], [-1.2, -0.4], [1.9, 0.8], [-1.9, 0.9], [0.4, 1.7]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(0, 2.4, 4.6), V3(0.5, 2.0, 3.8), V3(0, 1.2, -3)] },
    tick(t) { rm.fires.forEach((f, i) => { const k = flick(t, i); f.pl.intensity = 2.4 * k; f.fl2.scale.set(1, k, 1); f.fg.scale.setScalar(2.4 * k); }); } };
};
BUILD.cellar = (P) => { // the base of the lighthouse: round stone wall, spiral stair, oil drums, a lantern
  const g = new THREE.Group(); g.add(new THREE.HemisphereLight(0x5a6070, 0x1a1814, 0.25));
  const st = std('#6a6660', 0.95, 0, { map: bricks('#7a746a', '#3a3632', 512, 14) }); st.map.repeat.set(6, 2); st.side = THREE.BackSide;
  g.add(mesh(new THREE.CylinderGeometry(4.2, 4.4, 6, 40, 1, true), st, { p: [0, 3, 0] }));
  g.add(mesh(new THREE.CircleGeometry(4.4, 40), std('#4a4640', 0.95, 0, { map: noiseTex('#4a4640', '0,0,0', 256, 15, 2) }), { r: [-Math.PI / 2, 0, 0] }));
  const iron = std('#26282c', 0.5, 0.6);
  for (let i = 0; i < 18; i++) { const a = i * 0.42 + 1.2, y = 0.25 + i * 0.3; const step = mesh(new THREE.BoxGeometry(1.6, 0.08, 0.5), iron, { p: [Math.cos(a) * 3.2, y, Math.sin(a) * 3.2], r: [0, -a, 0] }); g.add(step); }
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 8), iron, { p: [0, 3, 0] }));
  [[2.4, 2.2], [2.9, 1.4], [-2.6, 2.0]].forEach(([x, z]) => g.add(mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 16), std('#5a3a2a', 0.6, 0.4), { p: [x, 0.45, z] })));
  const lan = new THREE.Group(); lan.add(mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.22, 10), new THREE.MeshBasicMaterial({ color: 0xffd08a }))); const lg = glow('#ffb060', 1.6); lan.add(lg); lan.position.set(-1.6, 0.11, 1.8); g.add(lan);
  const pl = new THREE.PointLight(0xffa850, 2.6, 10, 2); pl.position.set(-1.6, 0.6, 1.8); pl.castShadow = true; pl.shadow.mapSize.set(512, 512); g.add(pl);
  const cold = new THREE.PointLight(0x7a8ab0, 0.6, 12, 2); cold.position.set(0, 5.5, 0); g.add(cold);
  // the body under a sheet at the foot of the stair (no gore): a covered shape
  const sheet = mesh(new THREE.CapsuleGeometry(0.28, 1.3, 6, 12), std('#d8d4ca', 0.95), { p: [1.4, 0.2, -1.6], r: [0, 0.6, Math.PI / 2] }); sheet.scale.y = 1; g.add(sheet);
  return { g, out: false, spots: [[0, 1.2], [0.9, 0.5], [-0.9, 0.6], [0.5, 2.0], [-0.6, 2.0], [1.4, 1.4]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(-1.5, 2.6, 3.4), V3(-0.8, 2.1, 3.0), V3(0.8, 0.6, -1.2)] },
    tick(t) { pl.intensity = 2.6 * flick(t, 2); lg.scale.setScalar(1.6 * flick(t, 3)); } };
};
BUILD.lamp_room = (P) => { // the lamp room at the top: glass all round, the great lens, snow beyond
  const g = new THREE.Group(); const time = P.time || 'night'; g.add(skyDome(...SKY[time])); g.add(new THREE.HemisphereLight(0x4a5a88, 0x14161c, 0.4));
  const iron = std('#1e2024', 0.45, 0.7), brass = std('#b8954a', 0.3, 0.85);
  g.add(mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.2, 40), std('#3a3a3e', 0.8), { p: [0, -0.1, 0] }));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.add(mesh(new THREE.BoxGeometry(0.1, 3.2, 0.1), iron, { p: [Math.cos(a) * 3.5, 1.6, Math.sin(a) * 3.5] })); }
  g.add(mesh(new THREE.CylinderGeometry(3.55, 3.55, 3.2, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x8090b0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.12, side: THREE.DoubleSide }), { p: [0, 1.6, 0] }));
  g.add(mesh(new THREE.TorusGeometry(3.5, 0.06, 6, 40), iron, { p: [0, 1.05, 0], r: [Math.PI / 2, 0, 0] }));
  g.add(mesh(new THREE.ConeGeometry(3.8, 1.4, 40, 1, true), std('#2a2a2e', 0.7, 0.3, { side: THREE.DoubleSide }), { p: [0, 3.9, 0] }));
  // the lens: stacked prism rings around a lamp
  const lens = new THREE.Group(); lens.add(mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.4, 16), brass, { p: [0, 0.2, 0] }));
  lens.add(mesh(new THREE.CylinderGeometry(0.78, 0.78, 1.45, 16, 1), new THREE.MeshStandardMaterial({ color: 0x9fb4c4, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.55 }), { p: [0, 1.32, 0] }));   // Dec 27 2026: one glass drum (loose rings looked odd)
  for (let i = 0; i < 9; i++) { const y = 0.62 + i * 0.175; lens.add(mesh(new THREE.TorusGeometry(0.8, 0.018, 6, 32), brass, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] })); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; lens.add(mesh(new THREE.BoxGeometry(0.03, 1.5, 0.03), brass, { p: [Math.cos(a) * 0.85, 1.3, Math.sin(a) * 0.85] })); }
  const wick = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: P.lit ? 0xffe0a0 : 0x2a2620 })); wick.position.y = 1.3; lens.add(wick);
  lens.position.set(0, 0, -0.6); g.add(lens);
  // clockwork weight drum + log desk with an oil lamp
  g.add(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.6, 14), brass, { p: [1.8, 0.3, -1.6] }));
  const desk = table(1.0, 0.6, 0.8, '#4a3020'); desk.position.set(-2.2, 0, -1.2); desk.rotation.y = 0.9; g.add(desk);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 10), new THREE.MeshBasicMaterial({ color: 0xffd090 })); lamp.position.set(-2.2, 0.95, -1.2); g.add(lamp);
  const pl = new THREE.PointLight(0xffb060, 2.0, 9, 2); pl.position.set(-2.2, 1.2, -1.1); pl.castShadow = true; pl.shadow.mapSize.set(512, 512); g.add(pl);
  const snow = P.weather === 'snow' ? snowfall(900, 18, 8, 17) : null; if (snow) g.add(snow);
  // sea far below
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), std('#0a1424', 0.3, 0.7)); sea.rotation.x = -Math.PI / 2; sea.position.y = -80; g.add(sea);
  return { g, out: false, fog: [0x1e2438, 0.004], spots: [[0.2, 1.4], [1.3, 0.8], [-1.2, 0.9], [0.9, 2.0], [-0.9, 2.0], [1.8, 1.5]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(-2.6, 2.0, 2.6), V3(-2.0, 1.8, 2.2), V3(0, 1.3, -0.6)] },
    tick(t) { pl.intensity = 2.0 * flick(t, 5); if (snow) snow.userData.tick(t, 0, 0, 2); } };
};
BUILD.desk = () => { // close-ups: a desk top under a lamp
  const g = new THREE.Group(); g.add(new THREE.HemisphereLight(0x6a5a4a, 0x1a1410, 0.3));
  const top = mesh(new THREE.PlaneGeometry(4, 3), std('#4a2e1c', 0.5, 0, { map: planks('#4a2e1c', 512, 12) }), { r: [-Math.PI / 2, 0, 0] }); g.add(top);
  const pl = new THREE.PointLight(0xffc07a, 2.2, 6, 2); pl.position.set(-0.6, 1.0, -0.4); pl.castShadow = true; pl.shadow.mapSize.set(1024, 1024); g.add(pl);
  const gl = glow('#ffcc80', 0.9); gl.position.copy(pl.position); g.add(gl);
  return { g, out: false, spots: [], tick(t) { pl.intensity = 2.2 * flick(t, 9); } };
};

BUILD.manor = (P) => { // a big country house on its hill (Harrow Hall), rain or dawn
  const g = new THREE.Group(); const time = P.time || 'night'; g.add(skyDome(...SKY[time])); const sun = lightsOut(g, time);
  const hfn = (x, z) => Math.sin(x * 0.05) * 0.8 + Math.max(0, -z - 10) * 0.12 + Math.cos(z * 0.07) * 0.3; ground(g, 160, 140, hfn, time === 'dawn' ? '#5a7048' : '#2a3a2a', 31);
  const stone = std('#8a8070', 0.95, 0, { map: bricks('#8e8574', '#4a443c', 512, 33) }); stone.map.repeat.set(4, 2);
  const H = new THREE.Group(); H.position.set(0, hfn(0, -24), -24); g.add(H);
  H.add(mesh(new THREE.BoxGeometry(26, 9, 9), stone, { p: [0, 4.5, 0] })); H.add(mesh(new THREE.BoxGeometry(7, 12, 10), stone, { p: [0, 6, 0.6] }));
  for (const sx of [-1, 1]) H.add(mesh(new THREE.BoxGeometry(6, 11, 12), stone, { p: [sx * 13, 5.5, 1] }));
  const slate = std('#2e3038', 0.8); const roof = mesh(new THREE.CylinderGeometry(0.01, 7, 4.5, 4, 1), slate, { p: [0, 11.2, 0], r: [0, Math.PI / 4, 0] }); roof.scale.set(2.7, 1, 0.95); H.add(roof);
  for (const sx of [-1, 1]) { const r2 = mesh(new THREE.CylinderGeometry(0.01, 6, 4, 4, 1), slate, { p: [sx * 13, 13, 1], r: [0, Math.PI / 4, 0] }); r2.scale.set(0.75, 1, 1.4); H.add(r2); }
  for (const sx of [-9, -4, 4, 9]) H.add(mesh(new THREE.BoxGeometry(1, 3, 1), stone, { p: [sx, 12.5, -1] }));
  const night = time !== 'dawn'; const lit = new THREE.MeshBasicMaterial({ color: night ? 0xffa040 : 0x8a8a80, fog: false }), dark = new THREE.MeshBasicMaterial({ color: 0x14161c });
  const r = rng(41);
  for (let fl = 0; fl < 2; fl++) for (let i = -5; i <= 5; i++) { if (Math.abs(i) < 1) continue; const x = i * 2.2, y = 2.2 + fl * 3.6; const on = night && r() < 0.75;
    const w = mesh(new THREE.PlaneGeometry(0.9, 1.7), on ? lit : dark, { p: [x + (Math.abs(i) > 4 ? Math.sign(i) * 0 : 0), y, (Math.abs(x) > 10 ? 7.01 : 4.51)] }); w.castShadow = false; H.add(w);
    if (on) { const gw = glow('#ffa040', 1.6); gw.position.set(x, y, (Math.abs(x) > 10 ? 7.1 : 4.6)); H.add(gw); } }
  H.add(mesh(new THREE.BoxGeometry(2.2, 3.4, 0.3), std('#3a2414', 0.7), { p: [0, 1.7, 5.65] }));
  const lamp = new THREE.PointLight(0xffb060, night ? 2.2 : 0, 14, 2); lamp.position.set(0, 4, 7.5); H.add(lamp); if (night) { const lg = glow('#ffc070', 3); lg.position.set(0, 4, 6); H.add(lg); }
  for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 120, z = -60 + r() * 50; if (Math.abs(x) < 20 && z > -40) continue; const tr = new THREE.Group(); tr.add(mesh(new THREE.CylinderGeometry(0.3, 0.4, 3, 6), std('#2a1e14'), { p: [0, 1.5, 0] }));
    tr.add(mesh(new THREE.SphereGeometry(2.4 + r(), 8, 6), std(time === 'dawn' ? '#3a5030' : '#1a2618', 0.9), { p: [0, 4.5, 0] })); tr.position.set(x, hfn(x, z), z); g.add(tr); }
  // drive
  g.add(mesh(new THREE.PlaneGeometry(4, 40), std('#4a4438', 0.95), { r: [-Math.PI / 2, 0, 0], p: [0, 0.03, 0] }));
  const rain = P.weather === 'rain' ? snowfall(2600, 40, 16, 43, true) : null; if (rain) g.add(rain);
  return { g, out: true, fog: [time === 'dawn' ? 0x9a8a80 : 0x1e2230, time === 'dawn' ? 0.006 : 0.012], hfn, sun,
    spots: [[0, 4], [1.2, 3.4], [-1.2, 3.6], [2, 5], [-2, 5], [0, 6]].map(([x, z]) => ({ p: V3(x, hfn(x, z), z), ry: 0 })),
    cams: { wide: [V3(-22, 8, 40), V3(-12, 5, 26), V3(0, 7, -24)] }, tick(t) { if (rain) rain.userData.tick(t, cam.position.x, cam.position.z - 10, 1.5); } };
};
BUILD.hall = (P) => { // Harrow Hall's great hall: long table, candles, the tall clock, portrait over the fire
  const rm = room(P, { w: 14, d: 11, h: 4.6, wall: '#4a3a2c', wallTex: 'paper', fig: 'rgba(190,150,90,0.16)', floor: '#3a2618', wainscot: '#2e1e12', windows: [[-4.5, 2.4], [-1.5, 2.4], [1.5, 2.4], [4.5, 2.4]], fire: [-6.9, 0], lamps: P.dark ? [] : [[-5, 2.4, -4.5], [5, 2.4, -4.5]], amb: P.dark ? 0.08 : 0.28 });
  const g = rm.g; const t = table(5.5, 1.3, 0.78, '#3a2214'); t.position.set(0.8, 0, -0.6); g.add(t);
  g.add(mesh(new THREE.PlaneGeometry(5.4, 1.0), std('#e8e2d4', 0.9), { r: [-Math.PI / 2, 0, 0], p: [0.8, 0.815, -0.6] }));
  for (let i = 0; i < 5; i++) for (const sz of [-1, 1]) { const c = chair('#3a2214'); c.position.set(-1.4 + i * 1.1, 0, -0.6 + sz * 0.95); c.rotation.y = sz > 0 ? Math.PI : 0; g.add(c); }
  const candles = [];
  for (let i = 0; i < 3; i++) { const x = -0.8 + i * 1.6; g.add(mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 10), std('#c9a860', 0.3, 0.8), { p: [x, 0.96, -0.6] }));
    for (let k = -1; k <= 1; k++) { g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), std('#efe6d0', 0.7), { p: [x + k * 0.1, 1.2, -0.6] }));
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffd080 })); f.scale.y = 1.8; f.position.set(x + k * 0.1, 1.34, -0.6); g.add(f); }
    const gl = glow('#ffc070', 0.9); gl.position.set(x, 1.34, -0.6); g.add(gl); const pl = new THREE.PointLight(0xffb060, P.dark ? 1.4 : 0.8, 6, 2); pl.position.set(x, 1.5, -0.6); g.add(pl); candles.push(pl);
    for (let k = 0; k < 2; k++) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0xd8e6f0, roughness: 0.05, transparent: true, opacity: 0.5 }), { p: [x - 0.5 + k, 0.89, -0.25] })); }
  // tall clock stopped at 11:52
  const ck = new THREE.Group(); ck.add(mesh(new THREE.BoxGeometry(0.75, 2.6, 0.45), std('#2e1a0e', 0.5), { p: [0, 1.3, 0] })); ck.add(mesh(new THREE.BoxGeometry(0.85, 0.5, 0.5), std('#2e1a0e', 0.5), { p: [0, 2.75, 0] }));
  const face = watchObj('11:52'); face.rotation.x = Math.PI / 2; face.scale.setScalar(1.3); face.position.set(0, 2.75, 0.26); ck.add(face); ck.position.set(5.6, 0, -5.1); g.add(ck);
  // portrait over the fire
  const pt = mesh(new THREE.PlaneGeometry(1.4, 1.8), new THREE.MeshStandardMaterial({ map: canvasTex(140, 180, (x, w, h) => { x.fillStyle = '#2a1a10'; x.fillRect(0, 0, w, h); x.fillStyle = '#5a4030'; x.beginPath(); x.ellipse(70, 70, 26, 32, 0, 0, 7); x.fill(); x.fillStyle = '#1a1a22'; x.fillRect(30, 105, 80, 75); }), roughness: 0.7 }), { p: [-6.95, 2.9, 0], r: [0, Math.PI / 2, 0] }); g.add(pt);
  g.add(mesh(new THREE.BoxGeometry(0.1, 2.0, 1.6), std('#8a6a2a', 0.3, 0.8), { p: [-6.99, 2.9, 0] }));
  return { g, out: false, fires: rm.fires, spots: [[0.6, 1.6], [1.6, 1.0], [-0.4, 1.0], [1.4, 2.4], [-0.3, 2.3], [2.4, 1.8]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(4.5, 2.6, 5.4), V3(3.2, 2.2, 4.2), V3(0, 1.2, -2)] },
    tick(t) { rm.fires.forEach((f, i) => { const k = flick(t, i); f.pl.intensity = 2.4 * k; f.fl2.scale.set(1, k, 1); f.fg.scale.setScalar(2.4 * k); }); candles.forEach((c, i) => c.intensity = (P.dark ? 1.4 : 0.8) * flick(t, i + 7)); } };
};


// 🛍 The Village at Meridian (Dec 25 2026, Nothing Covered): an outdoor shopping village at night in December — a row of
// shops with lit windows and signs (Kestrel Books on the upper walk), string lights, lit trees, the Winter Skate rink, the
// little Santa House, benches, snow. P.view picks where the camera and the people are: street (default), books, rink, santa.
function signTex(txt, bg, fg) { return canvasTex(384, 96, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = fg; x.lineWidth = 4; x.strokeRect(5, 5, w - 10, h - 10); x.fillStyle = fg; x.font = 'bold 40px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h / 2 + 2); }); }
function stringLights(g, a, b, n, sag, seed) { const r = rng(seed); const C = [0xffd070, 0xff6050, 0x60c0ff, 0x80ff90, 0xffffff];
  for (let i = 0; i <= n; i++) { const k = i / n; const p = a.clone().lerp(b, k); p.y -= Math.sin(k * Math.PI) * sag; const c = C[Math.floor(r() * C.length)];
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: c, fog: false })); bl.position.copy(p); g.add(bl); const gl = glow('#' + c.toString(16).padStart(6, '0'), 0.5); gl.position.copy(p); g.add(gl); } }
function litTree(h, seed) { const t = new THREE.Group(); t.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, h * 0.35, 6), std('#3a2a1a'), { p: [0, h * 0.17, 0] }));
  const crown = mesh(new THREE.SphereGeometry(h * 0.32, 10, 8), std('#24301e', 0.9), { p: [0, h * 0.62, 0] }); t.add(crown); const r = rng(seed);
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, y = h * (0.4 + r() * 0.5), rr = h * 0.3 * Math.sqrt(1 - Math.pow((y - h * 0.62) / (h * 0.34), 2) || 0.01);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 5, 4), new THREE.MeshBasicMaterial({ color: 0xffe0a0, fog: false })); b.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); t.add(b); }
  const gl = glow('#ffd890', h * 0.9); gl.position.y = h * 0.62; gl.material.opacity = 0.35; t.add(gl); return t; }
function shopFront(w, h, wallC, name, signBg, signFg, seed) { const g = new THREE.Group(); const r = rng(seed);
  g.add(mesh(new THREE.BoxGeometry(w, h, 3), std(wallC, 0.9, 0, { map: bricks(wallC, '#2a221c', 256, seed) }), { p: [0, h / 2, -1.5] }));
  // big lit window + door
  const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.55, 1.7), new THREE.MeshBasicMaterial({ color: 0xffc070, fog: false })); win.position.set(-w * 0.12, 1.45, 0.02); g.add(win);
  const fr = std('#1e1a16', 0.6); g.add(mesh(new THREE.BoxGeometry(w * 0.58, 0.08, 0.1), fr, { p: [-w * 0.12, 2.32, 0.05] })); g.add(mesh(new THREE.BoxGeometry(w * 0.58, 0.08, 0.1), fr, { p: [-w * 0.12, 0.58, 0.05] }));
  for (let i = 1; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(0.05, 1.7, 0.08), fr, { p: [-w * 0.12 - w * 0.275 + i * w * 0.1375, 1.45, 0.05] }));
  g.add(mesh(new THREE.BoxGeometry(0.95, 2.1, 0.1), std('#2a1a12', 0.7), { p: [w * 0.33, 1.05, 0.03] })); const dl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), new THREE.MeshBasicMaterial({ color: 0xffb060 })); dl.position.set(w * 0.33, 1.55, 0.09); g.add(dl);
  // shapes in the window (books, gifts)
  for (let i = 0; i < 9; i++) g.add(mesh(new THREE.BoxGeometry(0.16, 0.25 + r() * 0.2, 0.1), std(['#7a2a1a', '#2a3a6a', '#3a6a3a', '#8a6a2a'][i % 4], 0.8), { p: [-w * 0.12 - w * 0.25 + i * w * 0.06, 0.75, 0.0] }));
  const sg = mesh(new THREE.BoxGeometry(w * 0.7, 0.45, 0.1), new THREE.MeshStandardMaterial({ map: signTex(name, signBg, signFg), emissive: 0x332211, roughness: 0.6 }), { p: [0, 2.75, 0.06] }); g.add(sg);
  // awning with snow, upper windows
  g.add(mesh(new THREE.BoxGeometry(w * 0.9, 0.08, 0.9), std(signBg, 0.8), { p: [0, 2.48, 0.45], r: [0.25, 0, 0] })); g.add(mesh(new THREE.BoxGeometry(w * 0.9, 0.05, 0.9), std('#e8eef8', 0.9), { p: [0, 2.54, 0.45], r: [0.25, 0, 0] }));
  for (const x of [-w * 0.25, w * 0.25]) { const uw = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.9), new THREE.MeshBasicMaterial({ color: r() < 0.6 ? 0xffa850 : 0x1a1e2a })); uw.position.set(x, h - 1.0, 0.02); g.add(uw); }
  g.add(mesh(new THREE.BoxGeometry(w + 0.1, 0.12, 3.1), std('#e8eef8', 0.9), { p: [0, h + 0.06, -1.5] }));
  const pl = new THREE.PointLight(0xffb060, 0.9, 7, 2); pl.position.set(-w * 0.12, 1.4, 1.2); g.add(pl); return g; }
BUILD.village = (P) => { const g = new THREE.Group(); const time = P.time || 'night'; g.add(skyDome(...SKY[time])); lightsOut(g, time);
  const hfn = () => 0; const gm = std('#a8b0c4', 0.9, 0, { map: bricks('#8a8a94', '#c8d0e0', 256, 12) }); gm.map.repeat.set(20, 20); gm.map.wrapS = gm.map.wrapT = THREE.RepeatWrapping;
  g.add(mesh(new THREE.PlaneGeometry(90, 70), gm, { r: [-Math.PI / 2, 0, 0], p: [0, 0, -5] }));
  // row of shops along the back; Kestrel Books on the upper walk in the middle
  const shops = [['THE VILLAGE', '#3a2a40', '#e8d8a8', '#6a5a50'], ['CINEMA', '#5a1a1a', '#f0d890', '#7a6a58'], ['KESTREL BOOKS', '#1e3a2e', '#e8d8a8', '#8a6a50'], ['CAFÉ', '#2a2a4a', '#f0e0b0', '#7a6a5a'], ['GIFTS', '#4a2a1a', '#f0d890', '#6a5848']];
  shops.forEach(([nm, bg, fg, wc], i) => { const up = nm === 'KESTREL BOOKS'; const s = shopFront(6, up ? 8 : 6.5, wc, nm, bg, fg, 40 + i); s.position.set(-15 + i * 7.5, up ? 2.2 : 0, -12); g.add(s); });
  // the upper walk under Kestrel Books with its stairs
  g.add(mesh(new THREE.BoxGeometry(9, 2.2, 3), std('#6a6a72', 0.9), { p: [0, 1.1, -10.6] })); g.add(mesh(new THREE.BoxGeometry(9, 0.1, 3.1), std('#e8eef8'), { p: [0, 2.25, -10.6] }));
  for (let i = 0; i < 8; i++) g.add(mesh(new THREE.BoxGeometry(1.6, 0.28, 0.4), std('#8a8a92', 0.9), { p: [5.4, 0.14 + i * 0.28, -8.8 - i * 0.28] }));
  g.add(mesh(new THREE.BoxGeometry(9, 0.06, 0.06), std('#1a1a1a', 0.5, 0.6), { p: [0, 3.2, -9.1] }));
  // string lights across the square, lit trees, lamp posts
  for (let i = 0; i < 4; i++) stringLights(g, V3(-20 + i * 10, 6.5, -9.5), V3(-15 + i * 10, 6.0, 1.5), 22, 1.0, 70 + i);
  [[-19, -6], [-8, -6], [8, -6], [19, -6], [-22, 4], [22, 4]].forEach(([x, z], i) => { const t = litTree(4.2, 90 + i); t.position.set(x, 0, z); g.add(t); });
  [[-5, 3], [5, 3], [-12, 0], [12, 0]].forEach(([x, z]) => { g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8), std('#1a1a1a', 0.5, 0.7), { p: [x, 1.8, z] }));
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 })); b.position.set(x, 3.7, z); g.add(b); const gl = glow('#ffe0a0', 2.4); gl.position.copy(b.position); g.add(gl); const pl = new THREE.PointLight(0xffd8a0, 1.1, 11, 2); pl.position.copy(b.position); g.add(pl); });
  // Winter Skate rink on the left
  const ice = mesh(new THREE.CircleGeometry(7, 40), std('#c8dcf0', 0.15, 0.1), { r: [-Math.PI / 2, 0, 0], p: [-20, 0.03, 8] }); ice.scale.set(1.5, 1, 1); g.add(ice);
  const boards = mesh(new THREE.TorusGeometry(7, 0.12, 6, 48), std('#e8e8f0', 0.6), { r: [-Math.PI / 2, 0, 0], p: [-20, 0.6, 8] }); boards.scale.set(1.5, 1, 1); g.add(boards);
  const skaters = []; const sr = rng(55); for (let i = 0; i < 9; i++) { const k = new THREE.Group(); const c = ['#5a1a1a', '#1a3a5a', '#3a5a2a', '#5a4a1a', '#3a1a4a'][i % 5];
    k.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.0, 8), std(c, 0.8), { p: [0, 0.85, 0] })); k.add(mesh(new THREE.SphereGeometry(0.13, 10, 8), std(SKIN[i % 6], 0.7), { p: [0, 1.5, 0] })); k.add(mesh(new THREE.SphereGeometry(0.135, 10, 8, 0, 6.28, 0, 1.4), std(c, 0.9), { p: [0, 1.55, 0] }));
    k.userData = { a: sr() * 6.28, r: 2 + sr() * 4, v: 0.25 + sr() * 0.2 }; g.add(k); skaters.push(k); }
  // the Santa House on the right: small red-and-white hut, half-door, little lamp
  const sh = cottageBox(3.2, 2.6, 2.6, '#8a1e1e', '#f0f0f0', true, [[0.9, 1.4, 'f']]); sh.position.set(15, 0, 2); sh.rotation.y = -0.4; g.add(sh);
  const hd = mesh(new THREE.BoxGeometry(0.9, 1.1, 0.08), std('#f0e8d8', 0.7), { p: [-0.6, 0.55, 1.32] }); sh.add(hd);
  const ssg = mesh(new THREE.BoxGeometry(2.0, 0.4, 0.06), new THREE.MeshStandardMaterial({ map: signTex("SANTA'S HOUSE", '#f0f0f0', '#8a1e1e'), roughness: 0.6 }), { p: [0, 2.3, 1.34] }); sh.add(ssg);
  // fountain (dry for winter) + benches
  g.add(mesh(new THREE.CylinderGeometry(1.8, 2.0, 0.6, 24), std('#9a9aa2', 0.8), { p: [3, 0.3, 6] })); g.add(mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.4, 12), std('#8a8a92', 0.8), { p: [3, 1.0, 6] }));
  [[-7, 6, 0.3], [8, 9, -0.3], [-3, -5, 0]].forEach(([x, z, ry]) => { const b = new THREE.Group(); const m = std('#3a2a1a', 0.8); b.add(mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), m, { p: [0, 0.48, 0] })); b.add(mesh(new THREE.BoxGeometry(1.8, 0.5, 0.06), m, { p: [0, 0.78, -0.24] }));
    for (const sx of [-0.8, 0.8]) b.add(mesh(new THREE.BoxGeometry(0.06, 0.48, 0.5), std('#1a1a1a', 0.5, 0.7), { p: [sx, 0.24, 0] })); b.position.set(x, 0, z); b.rotation.y = ry; g.add(b); });
  const snow = P.weather === 'snow' ? snowfall(1500, 44, 16, 17) : null; if (snow) g.add(snow);
  const V = { street: { c: [V3(-2, 3.2, 16), V3(2, 2.8, 12), V3(0, 3, -10)], s: [0, 4] }, books: { c: [V3(2, 2.6, 4), V3(1, 3.2, -2), V3(0, 3.6, -11)], s: [0.6, -6.2] },
    rink: { c: [V3(-9, 3.4, 18), V3(-12, 3, 15), V3(-20, 0.5, 8)], s: [-11, 12] }, santa: { c: [V3(8, 2.4, 12), V3(10, 2.1, 9.5), V3(15, 1.3, 2)], s: [12, 6.5] } }[P.view || 'street'] || null;
  const [sx, sz] = V.s; const ups = P.view === 'books' ? 2.2 + 0.0 : 0;
  const spots = [[0, 0], [1.2, -0.8], [-1.2, -0.7], [1.9, 0.6], [-1.9, 0.7], [0.4, 1.4]].map(([x, z]) => ({ p: V3(sx + x, P.view === 'books' ? 2.25 : 0, sz + z * (P.view === 'books' ? 0.5 : 1)), ry: 0 }));
  return { g, out: true, fog: [0x1a1e30, 0.012], spots, cams: { wide: V.c },
    tick(t) { skaters.forEach(k => { const u = k.userData; const a = u.a + t * u.v; k.position.set(-20 + Math.cos(a) * u.r * 1.5, 0.03, 8 + Math.sin(a) * u.r); k.rotation.y = -a; }); if (snow) snow.userData.tick(t, cam.position.x, cam.position.z - 8, 1.2); } };
};
// 📚 Kestrel Books inside: wooden floor, tall shelves all round, the counter with the register, a circle of chairs, a tree
BUILD.bookstore = (P) => { const rm = room(P, { w: 12, d: 10, h: 3.4, wall: '#5a4836', wallTex: 'plaster', floor: '#6a4a30', wainscot: '#3a2a1a', windows: [[-3, 1.8], [3, 1.8]], lamps: [[-3, 2.8, 0], [0, 2.8, 1], [3, 2.8, 0]], amb: 0.38 });
  const g = rm.g; const r = rng(77);
  const shelfAt = (x, z, ry, w) => { const sh = new THREE.Group(); sh.add(mesh(new THREE.BoxGeometry(w, 2.8, 0.4), std('#3a2616', 0.7), { p: [0, 1.4, 0] }));
    for (let s = 0; s < 6; s++) for (let i = 0; i < Math.floor(w / 0.13); i++) { if (r() < 0.08) continue; const bh = 0.26 + r() * 0.12; sh.add(mesh(new THREE.BoxGeometry(0.11, bh, 0.28), std(['#7a2a1a', '#2a3a6a', '#3a5a3a', '#8a7a3a', '#5a2a4a', '#c8b890', '#1a1a2a'][Math.floor(r() * 7)], 0.8), { p: [-w / 2 + 0.08 + i * 0.13, 0.12 + s * 0.45 + bh / 2, 0.08] })); }
    sh.position.set(x, 0, z); sh.rotation.y = ry; g.add(sh); };
  shelfAt(-5.75, -2.2, Math.PI / 2, 4.5); shelfAt(-5.75, 2.4, Math.PI / 2, 3.5); shelfAt(5.75, -2.2, -Math.PI / 2, 4.5); shelfAt(5.75, 2.4, -Math.PI / 2, 3.5); shelfAt(0, -4.75, 0, 3);
  // counter + register
  const ct = new THREE.Group(); ct.add(mesh(new THREE.BoxGeometry(2.6, 1.0, 0.7), std('#4a2c18', 0.5, 0, { map: planks('#4a2c18', 256, 8) }), { p: [0, 0.5, 0] })); ct.add(mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), std('#2a2a2a', 0.4, 0.5), { p: [0.6, 1.15, 0] })); ct.position.set(3.6, 0, -3.2); g.add(ct);
  // the circle of chairs on a rug
  g.add(mesh(new THREE.CircleGeometry(2.4, 32), std('#5a2a1e', 0.95), { r: [-Math.PI / 2, 0, 0], p: [0, 0.01, 0.2] }));
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + 0.3; const c = chair('#5a3a22'); c.position.set(Math.cos(a) * 2.7, 0, 0.2 + Math.sin(a) * 2.0); c.rotation.y = -a - Math.PI / 2; if (Math.sin(a) > 0.55) continue; g.add(c); }
  const tree = litTree(2.4, 12); tree.position.set(-4.4, 0, 3.6); g.add(tree);
  return { g, out: false, fires: [], spots: [[0, 0.2], [1.2, -0.5], [-1.2, -0.4], [1.9, 0.7], [-1.9, 0.8], [0.4, 1.4]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(0, 2.4, 4.8), V3(0.6, 2.0, 3.9), V3(0, 1.2, -3)] }, tick() {} };
};
BUILD.santa_room = (P) => { const rm = room(P, { w: 4, d: 4, h: 2.6, wall: '#7a2a22', wallTex: 'paper', fig: 'rgba(255,240,200,0.15)', floor: '#5a3a24', windows: [[0.8, 1.5]], lamps: [[-1.2, 2.0, -1.2]], amb: 0.12 });
  const g = rm.g; const b = new THREE.Group(); const m = std('#3a2414', 0.7); b.add(mesh(new THREE.BoxGeometry(1.8, 0.1, 0.55), m, { p: [0, 0.45, 0] })); b.add(mesh(new THREE.BoxGeometry(1.8, 0.7, 0.08), m, { p: [0, 0.85, -0.25] })); b.position.set(-0.6, 0, -1.6); g.add(b);
  const chairR = new THREE.Group(); chairR.add(mesh(new THREE.BoxGeometry(0.9, 0.5, 0.8), std('#8a1e1e', 0.8), { p: [0, 0.25, 0] })); chairR.add(mesh(new THREE.BoxGeometry(0.9, 1.3, 0.15), std('#8a1e1e', 0.8), { p: [0, 0.9, -0.35] })); chairR.position.set(1.0, 0, -1.4); g.add(chairR);
  const t = litTree(1.4, 3); t.position.set(1.5, 0, 1.2); g.add(t);
  return { g, out: false, fires: [], spots: [[0, 0.6], [0.8, 0.2], [-0.8, 0.2]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(0.2, 1.6, 1.7), V3(-0.2, 1.4, 1.3), V3(-0.6, 0.7, -1.6)] }, tick() {} };
};

// 🎙 A modern podcast studio (Dec 25 2026, Ten Years Out as a video podcast): dark room, acoustic panels, a tall round table
// with two mics on stands, a big glowing screen with the show name (P.screen), soft blue/amber accent lights, a city at night
// through the window. The hosts stand at the table.
BUILD.studio = (P) => { const g = new THREE.Group(); const Wd = 12, D = 10, Ht = 3.6;
  // P.look 'warm' (The Long Run, Dec 25 2026): sunrise screen, wood-and-sage tones, hills through the window; default = Ten Years Out's blue/purple
  const W = P.look === 'warm'; const C = W ? { g0: '#3a1e0a', g1: '#7a3a14', ln: 'rgba(255,200,120,0.25)', dot: 'rgba(255,220,160,', tx: '#fff4e4', sub: '#ffd08a', glow: '#ffb060', glowL: 0xffb060, ring: 0.09, panel: '#5a6a4a', panel2: '#4a3a30', wall: '#2a241e', a2: 0x9ad070, a2s: '#9ad070' } : { g0: '#0a1a3a', g1: '#2a0a3a', ln: 'rgba(80,180,255,0.25)', dot: 'rgba(150,210,255,', tx: '#e8f4ff', sub: '#7ad0ff', glow: '#4a8aff', glowL: 0x5a8aff, ring: 0.56, panel: '#2a4a6a', panel2: '#3a3a46', wall: '#1c1e26', a2: 0x50c0ff, a2s: '#50c0ff' };
  g.add(new THREE.HemisphereLight(0x8090b0, 0x1a1620, 0.45));
  const fl = std('#2a2a30', 0.6, 0, { map: planks('#2e2c30', 512, 14) }); fl.map.repeat.set(3, 3); g.add(mesh(new THREE.PlaneGeometry(Wd, D), fl, { r: [-Math.PI / 2, 0, 0] }));
  const wall = std(C.wall, 0.95); g.add(mesh(new THREE.PlaneGeometry(Wd, Ht), wall, { p: [0, Ht / 2, -D / 2] }));
  g.add(mesh(new THREE.PlaneGeometry(D, Ht), wall, { p: [-Wd / 2, Ht / 2, 0], r: [0, Math.PI / 2, 0] })); g.add(mesh(new THREE.PlaneGeometry(D, Ht), wall, { p: [Wd / 2, Ht / 2, 0], r: [0, -Math.PI / 2, 0] }));
  g.add(mesh(new THREE.PlaneGeometry(Wd, Ht), wall, { p: [0, Ht / 2, D / 2], r: [0, Math.PI, 0] })); g.add(mesh(new THREE.PlaneGeometry(Wd, D), std('#121318', 0.95), { p: [0, Ht, 0], r: [Math.PI / 2, 0, 0] }));
  // acoustic panels (hexagons in two tones) on the side walls
  const r = rng(91); for (const sx of [-1, 1]) for (let i = 0; i < 14; i++) { const hx = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 6), std(r() < 0.3 ? C.panel : C.panel2, 0.95), { r: [0, 0, Math.PI / 2] });
    hx.rotation.set(0, 0, Math.PI / 2); hx.position.set(sx * (Wd / 2 - 0.05), 1.0 + (i % 4) * 0.56 + (Math.floor(i / 4) % 2) * 0.28, -3.6 + Math.floor(i / 4) * 0.5 + (i % 4) * 0.05); g.add(hx); }
  // the big screen on the back wall
  const name = P.screen || 'TEN YEARS OUT'; const scr = canvasTex(1024, 512, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, C.g0); gr.addColorStop(1, C.g1); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.strokeStyle = C.ln; x.lineWidth = 2; for (let i = 0; i < 24; i++) { x.beginPath(); x.moveTo(0, h * 0.75 + i * 6); x.lineTo(w, h * 0.55 + i * 9); x.stroke(); }
    for (let i = 0; i < 160; i++) { x.fillStyle = C.dot + (0.2 + (i % 5) * 0.12) + ')'; x.fillRect((i * 97) % w, (i * 53) % (h * 0.5), 2, 2); }
    x.fillStyle = C.tx; x.font = 'bold 110px Helvetica, Arial'; x.textAlign = 'center'; x.fillText(name, w / 2, h * 0.5); x.fillStyle = C.sub; x.font = '36px Helvetica, Arial'; x.fillText(P.screen_sub || 'the next decade of A.I. hardware and software', w / 2, h * 0.66); });
  g.add(mesh(new THREE.PlaneGeometry(5.2, 2.6), new THREE.MeshBasicMaterial({ map: scr, toneMapped: false }), { p: [0, 2.05, -D / 2 + 0.07] }));   // in front of the frame box (it hid the show name until Dec 25 2026)
  g.add(mesh(new THREE.BoxGeometry(5.4, 2.8, 0.06), std('#0a0a0c', 0.4), { p: [0, 2.05, -D / 2 + 0.01] }));
  const sg = glow(C.glow, 6); sg.position.set(0, 2.0, -D / 2 + 0.4); sg.material.opacity = 0.35; g.add(sg); const spl = new THREE.PointLight(C.glowL, 1.4, 9, 2); spl.position.set(0, 2.0, -3.5); g.add(spl);
  // window to the city on the left wall
  const city = W ? canvasTex(512, 256, (x, w, h) => { const sk = x.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#f6c890'); sk.addColorStop(0.6, '#f0a868'); sk.addColorStop(1, '#c87a48'); x.fillStyle = sk; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff0c0'; x.beginPath(); x.arc(w * 0.7, h * 0.62, 26, 0, 7); x.fill(); const rr = rng(8); for (const [c, b, a] of [['#8a6a4a', 0.62, 30], ['#6a5236', 0.72, 22], ['#4a3a26', 0.84, 16]]) { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let X = 0; X <= w; X += 8) x.lineTo(X, h * b - Math.sin(X * 0.02 + a) * a * 0.6 - rr() * 3); x.lineTo(w, h); x.fill(); }
      x.strokeStyle = '#d8c8a0'; x.lineWidth = 3; x.beginPath(); x.moveTo(w * 0.15, h); x.quadraticCurveTo(w * 0.5, h * 0.8, w * 0.62, h * 0.7); x.stroke(); }) : canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#060a18'; x.fillRect(0, 0, w, h); const rr = rng(5); for (let i = 0; i < 40; i++) { const bw = 10 + rr() * 30, bh = 40 + rr() * 160, bx = rr() * w; x.fillStyle = '#0e1426'; x.fillRect(bx, h - bh, bw, bh);
      for (let k = 0; k < 20; k++) if (rr() < 0.5) { x.fillStyle = rr() < 0.7 ? '#ffd890' : '#90c8ff'; x.fillRect(bx + 2 + rr() * (bw - 4), h - bh + 4 + rr() * (bh - 8), 2, 3); } } });
  g.add(mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshBasicMaterial({ map: city }), { p: [-Wd / 2 + 0.03, 1.9, 2.0], r: [0, Math.PI / 2, 0] }));
  // the tall round table, mics on stands, laptops, mugs
  const tb = new THREE.Group(); tb.add(mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 40), W ? std('#7a5638', 0.45, 0, { map: planks('#7a5638', 512, 21) }) : std('#e8e4dc', 0.35), { p: [0, 1.05, 0] })); tb.add(mesh(new THREE.CylinderGeometry(0.12, 0.3, 1.02, 16), std('#1a1a1e', 0.4, 0.6), { p: [0, 0.51, 0] }));
  const ring = mesh(new THREE.TorusGeometry(0.86, 0.015, 6, 48), new THREE.MeshBasicMaterial({ color: W ? 0xffb060 : 0x4ab0ff }), { p: [0, 1.06, 0], r: [Math.PI / 2, 0, 0] }); tb.add(ring);
  for (const sx of [-1, 1]) { const m = new THREE.Group(); // small desk mics on low stands, below face height
    m.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.02, 14), std('#1a1a1a', 0.4, 0.8), { p: [0, 1.09, 0] })); m.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), std('#1a1a1a', 0.4, 0.8), { p: [0, 1.17, 0] }));
    m.add(mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.11, 14), std('#222226', 0.3, 0.7), { p: [0, 1.28, 0.02], r: [-0.5, 0, 0] })); m.position.set(sx * 0.35, 0, 0.55); tb.add(m);
    tb.add(mesh(new THREE.BoxGeometry(0.32, 0.02, 0.22), std('#c0c4cc', 0.3, 0.8), { p: [sx * 0.5, 1.09, -0.3] })); tb.add(mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.1, 12), std(sx < 0 ? '#c84a2a' : '#2a6ac8', 0.5), { p: [sx * 0.2, 1.13, -0.45] })); }
  tb.position.set(0, P.seated ? -0.33 : 0, -0.2); g.add(tb);   // seated studio (Dec 25 2026): a normal 0.76 m table, hosts on chairs around it
  // accent lights: amber on one side, cyan on the other; a soft key
  const a1 = new THREE.PointLight(0xffa860, 1.2, 8, 2); a1.position.set(-3, 2.6, 1.5); g.add(a1); const a2 = new THREE.PointLight(C.a2, 1.0, 8, 2); a2.position.set(3, 2.6, 1.0); g.add(a2);
  const key = new THREE.SpotLight(0xfff2e0, P.seated ? 1.1 : 1.4, 12, 0.7, 0.6); key.position.set(0, 3.4, 3.5); key.target.position.set(0, 1.0, 0); g.add(key); g.add(key.target);
  if (P.seated) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.radius = 4;   // soft shadows of the hosts on the table
    const fill = new THREE.PointLight(W ? 0xffe2cc : 0xdde8ff, 0.55, 9, 2); fill.position.set(0, 1.5, 2.6); g.add(fill);
    const rim = new THREE.PointLight(0xffd8a8, 0.5, 7, 2); rim.position.set(0, 2.4, -3.2); g.add(rim); }
  for (const sx of [-4.5, 4.5]) { const lb = mesh(new THREE.BoxGeometry(0.06, 2.6, 0.06), new THREE.MeshBasicMaterial({ color: sx < 0 ? 0xffa860 : C.a2 }), { p: [sx, 1.4, -4.9] }); g.add(lb); const gl = glow(sx < 0 ? '#ffa860' : C.a2s, 2.2); gl.position.set(sx, 1.4, -4.7); g.add(gl); }
  // hosts stand across the table from each other, slightly open to camera
  const spots = (P.seated ? [[0, 1.3], [1.22, 0.5], [-1.22, 0.5], [-1.8, 1.0], [1.8, 1.0], [0, 1.85]] : [[0, 1.05], [0.95, 0.35], [-0.95, 0.35], [-1.6, 0.9], [1.6, 0.9], [0, 1.6]]).map(([x, z]) => ({ p: V3(x, 0, z - 0.2), ry: 0 }));
  return { g, out: false, fires: [], spots, screenName: true, seated: P.seated ? 0.47 : 0, table: P.seated ? { c: V3(0, 0, -0.2), r: 0.85 } : null, twoOff: P.seated ? 1.2 : 0.65, cams: { wide: [V3(0, 2.0, 5.0), V3(0.6, 1.8, 3.8), V3(0, 1.4, -1)] }, tick(t) { ring.material.color.setHSL(C.ring + Math.sin(t * 0.3) * 0.04, 0.8, 0.6); } };
};
// ── Georgia coast sets (Dec 26 2026, the Carol Whitley episodes from the owner's Golden Isles books): beach, porch, yard, campground, kitchen2, post, curb
function liveOak(r, s = 1, moss = true) { const t = new THREE.Group(); const bark = std('#4a3c30', 1); const leaf = std('#2e4426', 0.95), mossM = std('#8a9478', 1, 0, { transparent: true, opacity: 0.85 });
  t.add(mesh(new THREE.CylinderGeometry(0.35 * s, 0.6 * s, 3 * s, 8), bark, { p: [0, 1.5 * s, 0] }));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + r(), L = (4 + r() * 3) * s; const lim = mesh(new THREE.CylinderGeometry(0.12 * s, 0.28 * s, L, 6), bark, { p: [Math.cos(a) * L * 0.42, 3.2 * s + r() * s, Math.sin(a) * L * 0.42], r: [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2] }); t.add(lim);
    for (let k = 0; k < 3; k++) { const cx = Math.cos(a) * L * (0.5 + k * 0.2), cz = Math.sin(a) * L * (0.5 + k * 0.2), cy = (4.2 + r() * 1.2) * s; const blob = mesh(new THREE.SphereGeometry((1.3 + r() * 0.8) * s, 8, 6), leaf, { p: [cx, cy, cz], s: [1.4, 0.55, 1.4] }); t.add(blob);
      if (moss) for (let m = 0; m < 3; m++) { const h = (0.8 + r() * 1.4) * s; t.add(mesh(new THREE.ConeGeometry(0.12 * s, h, 5), mossM, { p: [cx + (r() - 0.5) * 1.6 * s, cy - 0.4 * s - h / 2, cz + (r() - 0.5) * 1.6 * s], r: [Math.PI, 0, 0] })); } } }
  return t; }
function driftTree(r, standing) { const t = new THREE.Group(); const bone = std('#9a9086', 0.95);
  const L = 4 + r() * 5; const trunk = mesh(new THREE.CylinderGeometry(0.18, 0.4, L, 7), bone, standing ? { p: [0, L / 2, 0] } : { p: [0, 0.3, 0], r: [0, r() * 3, Math.PI / 2 - 0.15] }); t.add(trunk);
  for (let i = 0; i < 5; i++) { const bl = 0.8 + r() * 2; const b = mesh(new THREE.CylinderGeometry(0.04, 0.1, bl, 5), bone, standing ? { p: [(r() - 0.5) * 0.8, L * (0.5 + r() * 0.45), (r() - 0.5) * 0.8], r: [(r() - 0.5) * 1.6, 0, (r() - 0.5) * 1.6] } : { p: [-L / 2 + r() * L, 0.5 + r() * 0.5, (r() - 0.5) * 0.6], r: [(r() - 0.5) * 2, 0, (r() - 0.5) * 2] }); t.add(b); }
  if (!standing) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; t.add(mesh(new THREE.CylinderGeometry(0.03, 0.12, 1.6, 5), bone, { p: [-L / 2 - 0.2, 0.3 + Math.sin(a) * 0.7, Math.cos(a) * 0.7], r: [a, 0, 0.3] })); }
  return t; }
function sedan(c) { const s = new THREE.Group(); const body = std(c || '#8a8e94', 0.35, 0.5), glass = std('#1a2028', 0.1, 0.3), tire = std('#151515', 0.9);
  s.add(mesh(new THREE.BoxGeometry(1.8, 0.7, 4.6), body, { p: [0, 0.6, 0] })); s.add(mesh(new THREE.BoxGeometry(1.6, 0.55, 2.4), glass, { p: [0, 1.2, -0.1] })); s.add(mesh(new THREE.BoxGeometry(1.62, 0.08, 2.2), body, { p: [0, 1.5, -0.1] }));
  for (const x of [-0.85, 0.85]) for (const z of [-1.5, 1.4]) s.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.25, 14), tire, { p: [x, 0.34, z], r: [0, 0, Math.PI / 2] }));
  for (const x of [-0.6, 0.6]) { const hl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.05), new THREE.MeshBasicMaterial({ color: 0xfff2d0 })); hl.position.set(x, 0.75, 2.31); s.add(hl); }
  return s; }
function truck(c) { const s = sedan(c || '#6a2a22'); s.scale.set(1.12, 1.18, 1.25); return s; }
BUILD.beach = (P) => { // Driftwood Beach: hard sand, the wash, bleached drowned trees, dunes and oaks behind; dawn by default
  const g = new THREE.Group(); const time = P.time || 'dawn'; g.add(skyDome(...SKY[time])); lightsOut(g, time);
  const gm = ground(g, 120, 70, (x, z) => (z > -14 ? (z + 14) * 0.0 : 0) + (z > 26 ? (z - 26) * 0.12 + Math.sin(x * 0.3) * 0.3 : 0) + Math.sin(x * 0.11) * 0.05, '#8e7e64', 9); gm.position.z = 20;
  const seaGeo = new THREE.PlaneGeometry(400, 300, 100, 60); seaGeo.rotateX(-Math.PI / 2); const sea = new THREE.Mesh(seaGeo, std(time === 'night' ? '#0c1828' : '#4a5e6c', 0.15, 0.6)); sea.position.set(0, -0.12, -165); g.add(sea); const sb = Float32Array.from(seaGeo.attributes.position.array);
  const wet = mesh(new THREE.PlaneGeometry(120, 10), std('#8a7e6a', 0.35, 0.2), { p: [0, 0.01, -12], r: [-Math.PI / 2, 0, 0] }); g.add(wet);
  const foam = mesh(new THREE.PlaneGeometry(120, 0.6), new THREE.MeshBasicMaterial({ color: 0xe8ecef, transparent: true, opacity: 0.7 }), { p: [0, 0.03, -15.5], r: [-Math.PI / 2, 0, 0] }); g.add(foam);
  const r = rng(41); [[-6, -4, 0], [5, -7, 0], [-14, -9, 0], [12, -2, 1], [-3, -11, 0], [9, -12, 1], [-10, 1, 1], [16, -8, 0], [-18, -3, 1], [2, 3, 1]].forEach(([x, z, st]) => { const t = driftTree(r, st); t.position.set(x, 0, z); t.rotation.y = r() * 6; g.add(t); });
  for (let i = 0; i < 14; i++) { const t = liveOak(r, 0.9 + r() * 0.4, false); t.position.set(-40 + i * 6 + r() * 3, 2, 14 + r() * 6); g.add(t); }
  return { g, out: true, fog: [time === 'night' ? 0x1a2032 : 0xb8aaa0, 0.012], spots: [[0, 0], [1.2, -0.8], [-1.2, -0.6], [0.8, 1.1], [-0.9, 1.2], [0, -1.8]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })),
    cams: { wide: [V3(10, 2.6, 10), V3(6, 2.2, 6), V3(-4, 0.5, -10)] },
    tick(t) { const p = seaGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = sb[i * 3], z = sb[i * 3 + 2]; p.setY(i, Math.sin(x * 0.12 + t * 0.8) * 0.08 + Math.sin(z * 0.2 - t * 1.0) * 0.06); } p.needsUpdate = true; foam.position.z = -15.5 + Math.sin(t * 0.7) * 0.8; } };
};
BUILD.porch = (P) => { // screened porch on a 1961 ranch house at night: box fan, string lights, glider, a long table of plates
  const rm = room(Object.assign({}, P, { time: 'night' }), { w: 9, d: 6, h: 2.8, wall: '#c8b898', floor: '#6a5a48', windows: [], amb: 0.45, lamps: [] }); const g = rm.g;
  // screens instead of three of the walls: dark mesh panels with posts, the yard and an oak beyond
  const scr = new THREE.MeshStandardMaterial({ color: 0x1a1e18, roughness: 1, transparent: true, opacity: 0.55 });
  g.add(mesh(new THREE.PlaneGeometry(6, 2.4), scr, { p: [4.48, 1.3, 0], r: [0, -Math.PI / 2, 0] })); g.add(mesh(new THREE.PlaneGeometry(6, 2.4), scr, { p: [-4.48, 1.3, 0], r: [0, Math.PI / 2, 0] }));
  for (let z = -2.4; z <= 2.4; z += 1.6) for (const x of [-4.45, 4.45]) g.add(mesh(new THREE.BoxGeometry(0.1, 2.8, 0.1), std('#e8e2d6', 0.8), { p: [x, 1.4, z] }));
  const door = mesh(new THREE.BoxGeometry(0.9, 2.1, 0.06), std('#e8e2d6'), { p: [-2.5, 1.05, -2.96] }); g.add(door);
  const tb = table(3.2, 0.9, 0.76, '#7a6a58'); tb.position.set(0, 0, 0.2); g.add(tb);
  for (let i = 0; i < 6; i++) { const pl = mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.02, 16), std('#f2f0ea', 0.4), { p: [-1.2 + i * 0.48, 0.8, 0.2 + (i % 2 ? 0.25 : -0.25)] }); g.add(pl);
    const cup = mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.14, 10), std('#d8c8a0', 0.2, 0, { transparent: true, opacity: 0.7 }), { p: [-1.1 + i * 0.48, 0.86, 0.5 - (i % 2) * 0.6] }); g.add(cup); }
  const fan = new THREE.Group(); fan.add(mesh(new THREE.BoxGeometry(0.55, 0.55, 0.16), std('#e8e8e8', 0.6), { p: [0, 0.28, 0] })); fan.position.set(3.6, 0, -2.2); fan.rotation.y = -0.6; g.add(fan);
  const glider = new THREE.Group(); glider.add(mesh(new THREE.BoxGeometry(1.6, 0.12, 0.6), std('#3a5a4a', 0.6, 0.3), { p: [0, 0.45, 0] })); glider.add(mesh(new THREE.BoxGeometry(1.6, 0.55, 0.08), std('#3a5a4a', 0.6, 0.3), { p: [0, 0.78, -0.28] })); glider.position.set(-3.4, 0, -2.3); g.add(glider);
  for (let i = 0; i < 16; i++) { const x = -4.3 + i * 0.57, y = 2.6 - Math.sin(i / 15 * Math.PI) * 0.25; const b = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); b.position.set(x, y, 2.6); g.add(b); const gl = glow('#ffd890', 0.5); gl.position.copy(b.position); g.add(gl); }
  const pl1 = new THREE.PointLight(0xffd8a0, 1.4, 10, 2); pl1.position.set(0, 2.5, 0.5); pl1.castShadow = true; g.add(pl1);
  const oak = liveOak(rng(3), 1.1); oak.position.set(3, 0, 12); g.add(oak); g.add(skyDome(...SKY.night));
  return { g, out: false, spots: [[0, -0.75], [1.1, -0.7], [-1.1, -0.7], [0.6, 1.15], [-0.6, 1.15], [1.9, 0.2]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(3.6, 2.0, 2.6), V3(2.8, 1.8, 2.0), V3(-0.5, 0.9, -1)] }, tick(t) { } };
};
BUILD.yard = (P) => { // a Brunswick backyard in the afternoon: grass, wooden fence, plastic chairs, a water oak
  const g = new THREE.Group(); const time = P.time || 'day'; g.add(skyDome(...SKY[time])); lightsOut(g, time);
  ground(g, 60, 60, (x, z) => Math.sin(x * 0.2) * 0.05, '#5a7a3a', 5);
  const fm = std('#9a8468', 0.9, 0, { map: planks('#9a8468', 256, 9) }); for (const [x, z, ry, L] of [[0, -8, 0, 20], [-10, 0, Math.PI / 2, 16], [10, 0, Math.PI / 2, 16]]) g.add(mesh(new THREE.BoxGeometry(L, 1.8, 0.08), fm, { p: [x, 0.9, z], r: [0, ry, 0] }));
  const house = cottageBox(14, 3, 8, '#d8ccb4', '#4a4038', false, []); house.position.set(0, 0, 12); g.add(house);
  for (const [x, z] of [[-1.2, 0.8], [1.2, 0.8]]) { const c = new THREE.Group(); const m = std('#f0f0ea', 0.5); c.add(mesh(new THREE.BoxGeometry(0.55, 0.06, 0.5), m, { p: [0, 0.42, 0] })); c.add(mesh(new THREE.BoxGeometry(0.55, 0.6, 0.06), m, { p: [0, 0.75, -0.25], r: [-0.2, 0, 0] })); c.position.set(x, 0, z); g.add(c); }
  const oak = liveOak(rng(12), 1.2, false); oak.position.set(-6, 0, -3); g.add(oak);
  return { g, out: true, spots: [[0, 0], [1.2, -0.6], [-1.2, -0.5], [0.8, 1.1], [-0.9, 1.2], [0, -1.7]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(6, 2.4, 7), V3(4.5, 2.0, 5), V3(-1, 0.8, -3)] }, tick(t) { } };
};
BUILD.campground = (P) => { // Jekyll Island Campground: oaks with Spanish moss, tents, a pickup with a pop-up camper, a trooper car at the entrance
  const g = new THREE.Group(); const time = P.time || 'day'; g.add(skyDome(...SKY[time])); lightsOut(g, time);
  ground(g, 90, 90, (x, z) => Math.sin(x * 0.13) * 0.1 + Math.cos(z * 0.11) * 0.1, '#7a6a4a', 7); const r = rng(17);
  for (let i = 0; i < 16; i++) { const t = liveOak(r, 1 + r() * 0.4); const a = r() * 6.28, d = 9 + r() * 22; t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 6); g.add(t); }
  [['#3a6a5a', -5, -6], ['#c87a2a', 4, -9], ['#4a5a8a', -9, -12]].forEach(([c, x, z]) => { const tent = mesh(new THREE.ConeGeometry(1.4, 1.5, 4), std(c, 0.9), { p: [x, 0.75, z], r: [0, Math.PI / 4, 0] }); g.add(tent); });
  const tk = truck('#6a2a22'); tk.position.set(3.5, 0, -3); tk.rotation.y = 0.4; g.add(tk); const pop = mesh(new THREE.BoxGeometry(2.0, 1.0, 2.2), std('#d8d4c8', 0.8), { p: [3.1, 1.6, -4.3] }); g.add(pop);
  const cr = sedan('#e8e8e8'); cr.position.set(-4, 0, 4); cr.rotation.y = 1.2; g.add(cr); const bar = new THREE.Group(); [0xff2020, 0x2040ff].forEach((c, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.25), new THREE.MeshBasicMaterial({ color: c })); b.position.set(i ? 0.2 : -0.2, 0, 0); bar.add(b); }); bar.position.set(-4, 1.62, 4); bar.rotation.y = 1.2; g.add(bar);
  return { g, out: true, spots: [[0, 0], [1.2, -0.6], [-1.2, -0.5], [0.8, 1.1], [-0.9, 1.2], [0, -1.7]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(8, 3, 9), V3(6, 2.4, 7), V3(0, 1, -6)] }, tick(t) { const on = Math.floor(t * 3) % 2; bar.children[0].visible = !!on; bar.children[1].visible = !on; } };
};
BUILD.kitchen2 = (P) => { // a modern Southern kitchen: cabinets, counter, sink under a window, coffee maker
  const rm = room(P, { w: 7, d: 6, h: 2.6, wall: '#e2d8c4', floor: '#8a7a64', windows: [[0, 1.6]], amb: 0.55, lamps: [[0, 2.45, 0]] }); const g = rm.g;
  const cab = std('#f2ede2', 0.6), top = std('#3a3a3c', 0.3, 0.1); g.add(mesh(new THREE.BoxGeometry(6.6, 0.9, 0.62), cab, { p: [0, 0.45, -2.68] })); g.add(mesh(new THREE.BoxGeometry(6.7, 0.05, 0.66), top, { p: [0, 0.92, -2.68] }));
  for (const x of [-2.5, 2.4]) g.add(mesh(new THREE.BoxGeometry(1.6, 0.7, 0.35), cab, { p: [x, 1.9, -2.82] }));
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.05, 0.45), std('#b8bcc0', 0.2, 0.8), { p: [0, 0.93, -2.68] })); g.add(mesh(new THREE.BoxGeometry(0.3, 0.42, 0.28), std('#1a1a1a', 0.4), { p: [1.4, 1.15, -2.75] }));
  const isle = mesh(new THREE.BoxGeometry(2, 0.9, 0.9), cab, { p: [0, 0.45, 0.2] }); g.add(isle); g.add(mesh(new THREE.BoxGeometry(2.1, 0.05, 1.0), top, { p: [0, 0.92, 0.2] }));
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), std('#1a1a1a'), { p: [0.4, 1.0, 0.2] }));
  return { g, out: false, spots: [[0, -1.6], [1.1, -1.4], [-1.1, -1.5], [0.6, 1.3], [-0.6, 1.3], [1.8, -0.2]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(2.6, 1.9, 2.6), V3(2.1, 1.7, 2.0), V3(-0.5, 1, -2)] }, tick(t) { } };
};
BUILD.post = (P) => { // a state patrol post: block walls, desks, monitors, flag, a map of the island
  const rm = room(P, { w: 9, d: 7, h: 2.8, wall: '#c8ccc8', floor: '#6a6e72', windows: [[-2.5, 1.7]], amb: 0.6, lamps: [[-1.5, 2.65, 0], [1.5, 2.65, 0]] }); const g = rm.g;
  [[-1.5, -1.2], [1.6, -0.6]].forEach(([x, z]) => { const d = table(1.6, 0.8, 0.76, '#6a5a48'); d.position.set(x, 0, z); g.add(d); g.add(mesh(new THREE.BoxGeometry(0.55, 0.36, 0.05), std('#111', 0.3), { p: [x, 1.0, z - 0.2] })); const c = chair('#222'); c.position.set(x, 0, z + 0.6); c.rotation.y = Math.PI; g.add(c); });
  const map = canvasTex(256, 320, (c, w, h) => { c.fillStyle = '#d8d0b8'; c.fillRect(0, 0, w, h); c.fillStyle = '#8ab0c8'; c.fillRect(0, 0, w * 0.18, h); c.fillRect(w * 0.82, 0, w, h); c.fillStyle = '#c8b890'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.25, h * 0.44, 0, 0, 7); c.fill(); c.fillStyle = '#4a6a3a'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.2, h * 0.38, 0, 0, 7); c.fill(); c.fillStyle = '#c03030'; c.beginPath(); c.arc(w / 2, h * 0.14, 6, 0, 7); c.fill(); });
  g.add(mesh(new THREE.PlaneGeometry(1.1, 1.4), new THREE.MeshBasicMaterial({ map }), { p: [2.5, 1.6, -3.48] }));
  const pole = mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 6), std('#c8b060', 0.4, 0.8), { p: [4.1, 1.1, -3.1] }); g.add(pole); g.add(mesh(new THREE.PlaneGeometry(0.9, 0.55), std('#3a3a6a', 0.9, 0, { side: THREE.DoubleSide }), { p: [4.1, 1.9, -2.65], r: [0, Math.PI / 2, 0] }));
  return { g, out: false, spots: [[0, 0.4], [1.1, -0.2], [-1.1, -0.2], [0.6, 1.5], [-0.7, 1.4], [1.9, 0.9]].map(([x, z]) => ({ p: V3(x, 0, z), ry: 0 })), cams: { wide: [V3(3.4, 2.0, 3.4), V3(2.6, 1.8, 2.6), V3(-0.5, 1, -2)] }, tick(t) { } };
};
BUILD.curb = (P) => { // the arrivals curb at Jacksonville: terminal glass, a silver Camry, palms, heat
  const g = new THREE.Group(); const time = P.time || 'day'; g.add(skyDome(...SKY[time])); lightsOut(g, time);
  g.add(mesh(new THREE.PlaneGeometry(80, 40), std('#4a4a4c', 0.9), { r: [-Math.PI / 2, 0, 0] })); g.add(mesh(new THREE.BoxGeometry(60, 0.18, 4), std('#a8a49c', 0.9), { p: [0, 0.09, -4] }));
  g.add(mesh(new THREE.BoxGeometry(60, 9, 1), std('#5a6a78', 0.15, 0.6), { p: [0, 4.5, -7] })); g.add(mesh(new THREE.BoxGeometry(60, 0.4, 5), std('#d8d8d4', 0.6), { p: [0, 5.2, -4.5] }));
  const car = sedan('#b8bcc0'); car.position.set(1.5, 0, 0.2); car.rotation.y = Math.PI / 2; g.add(car);
  const r = rng(33); for (let i = 0; i < 6; i++) { const palm = new THREE.Group(); palm.add(mesh(new THREE.CylinderGeometry(0.15, 0.22, 6, 7), std('#7a6a52'), { p: [0, 3, 0] })); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28; palm.add(mesh(new THREE.BoxGeometry(2.4, 0.04, 0.4), std('#3a5a2a', 0.9), { p: [Math.cos(a) * 1.1, 5.9, Math.sin(a) * 1.1], r: [0, -a, -0.4] })); } palm.position.set(-24 + i * 10, 0, -5); g.add(palm); }
  return { g, out: true, spots: [[0, -2.6], [1.2, -2.8], [-1.2, -2.7], [0.6, -1.5], [-0.7, -1.4], [2, -2.2]].map(([x, z]) => ({ p: V3(x, 0.18, z), ry: 0 })), cams: { wide: [V3(6, 2, 6), V3(4.5, 1.8, 4.5), V3(-1, 1, -4)] }, tick(t) { } };
};
BUILD.street = BUILD.cottage; BUILD.field = BUILD.cottage; BUILD.garden = BUILD.cottage; BUILD.church = BUILD.cottage; BUILD.station = BUILD.dock;
BUILD.kitchen = (P) => BUILD.pub(P); BUILD.study = (P) => BUILD.drawing_room(P); BUILD.library = (P) => BUILD.drawing_room(P); BUILD.bedroom = (P) => BUILD.drawing_room(P);

// ───────────────────────── text overlays (2D) ─────────────────────────
function caption(x, txt, a) { if (!txt || a <= 0) return; x.save(); x.globalAlpha = a; x.font = 'italic 30px Georgia'; const w = x.measureText(txt).width;
  x.fillStyle = 'rgba(8,10,16,0.62)'; x.fillRect(56, H - 112, w + 48, 56); x.fillStyle = '#c9a860'; x.fillRect(56, H - 112, 4, 56); x.fillStyle = '#efe6d4'; x.fillText(txt, 80, H - 74); x.restore(); }
function nameplate(x, c, a) { if (a <= 0) return; x.save(); x.globalAlpha = a; x.font = 'bold 34px Georgia'; const w1 = x.measureText(c.name).width; x.font = 'italic 24px Georgia'; const w2 = x.measureText(c.role || '').width; const w = Math.max(w1, w2) + 52;
  x.fillStyle = 'rgba(8,10,16,0.66)'; x.fillRect(56, H - 150, w, 94); x.fillStyle = '#c9a860'; x.fillRect(56, H - 150, 4, 94);
  x.fillStyle = '#f4ead6'; x.font = 'bold 34px Georgia'; x.fillText(c.name, 80, H - 108); x.fillStyle = '#c9b48a'; x.font = 'italic 24px Georgia'; x.fillText(c.role || '', 80, H - 74); x.restore(); }
function centerText(x, lines, a, sizes) { x.save(); x.globalAlpha = a; x.textAlign = 'center'; let y = H / 2 - (lines.length - 1) * 30; lines.forEach((l, i) => { x.font = sizes[i] || 'italic 34px Georgia'; x.fillStyle = i === 0 ? '#f0d890' : '#e8e0d0'; x.fillText(l, W / 2, y); y += i === 0 ? 70 : 48; }); x.restore(); }
function vignette(x, k, sepia) { const g = x.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${k})`); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (sepia) window.__fxSepia = sepia;   // the Blender path tones the finished frame itself (a 'color' fill on an empty overlay just fogs it)
  if (sepia && !window.__splitFx) { x.save(); x.globalCompositeOperation = 'color'; x.fillStyle = 'rgba(150,110,60,' + sepia + ')'; x.fillRect(0, 0, W, H); x.restore(); } }

// ───────────────────────── objects for clue/object shots ─────────────────────────
function ledger(lines, title) { const tex = canvasTex(1024, 720, (x, w, h) => { x.fillStyle = '#e8dcbc'; x.fillRect(0, 0, w, h); const r = rng(lines.join('').length);
    for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(120,90,50,${r() * 0.05})`; x.fillRect(r() * w, r() * h, 2 + r() * 4, 2 + r() * 4); }
    x.strokeStyle = 'rgba(90,110,150,0.35)'; x.lineWidth = 2; for (let y = 120; y < h; y += 70) { x.beginPath(); x.moveTo(40, y); x.lineTo(w - 40, y); x.stroke(); } x.strokeStyle = 'rgba(160,60,60,0.4)'; x.beginPath(); x.moveTo(150, 0); x.lineTo(150, h); x.stroke();
    lines.forEach((l, i) => { const pencil = /pencil/i.test(l); x.fillStyle = pencil ? 'rgba(70,70,74,0.85)' : 'rgba(25,30,60,0.92)'; x.font = (pencil ? '' : 'italic ') + '40px "Segoe Script", "Brush Script MT", cursive, Georgia'; x.fillText(l, 60, 110 + i * 70); }); });
  const g = new THREE.Group(); const page = mesh(new THREE.PlaneGeometry(1.6, 1.12), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), { r: [-Math.PI / 2, 0, 0], p: [0, 0.03, 0] }); g.add(page);
  g.add(mesh(new THREE.BoxGeometry(1.7, 0.03, 1.2), std('#3a1e14', 0.6), { p: [0, 0.012, 0] }));
  const pen = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), std('#1a1a1a', 0.3, 0.5), { p: [0.95, 0.04, 0.2], r: [Math.PI / 2, 0, 0.5] }); g.add(pen); return g; }
function watchObj(at) { const g = new THREE.Group(); const brass = std('#c8a050', 0.25, 0.9);
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 40), brass, { p: [0, 0.03, 0] })); g.add(mesh(new THREE.TorusGeometry(0.22, 0.018, 8, 40), brass, { p: [0, 0.06, 0], r: [Math.PI / 2, 0, 0] }));
  const face = canvasTex(512, 512, (x, w) => { x.fillStyle = '#f0e8d4'; x.beginPath(); x.arc(256, 256, 250, 0, 7); x.fill(); x.fillStyle = '#1a1a1a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '44px Georgia';
    ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = i / 12 * Math.PI * 2 - Math.PI / 2; x.fillText(n, 256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190); });
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; x.fillRect(256 + Math.cos(a) * 232 - 2, 256 + Math.sin(a) * 232 - 2, 4, 4); }
    // a crack across the glass
    x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 3; x.beginPath(); x.moveTo(120, 90); x.lineTo(220, 210); x.lineTo(260, 260); x.lineTo(380, 410); x.stroke(); });
  g.add(mesh(new THREE.CircleGeometry(0.2, 40), new THREE.MeshStandardMaterial({ map: face, roughness: 0.4 }), { r: [-Math.PI / 2, 0, 0], p: [0, 0.062, 0] }));
  const [hh, mm] = (at || '10:15').split(':').map(Number); const hand = (len, wd, ang, y) => { const h = mesh(new THREE.BoxGeometry(wd, 0.004, len), std('#101010', 0.4, 0.5), { p: [Math.sin(ang) * len / 2, y, -Math.cos(ang) * len / 2], r: [0, -ang, 0] }); g.add(h); };
  hand(0.11, 0.012, ((hh % 12) + mm / 60) / 12 * Math.PI * 2, 0.066); hand(0.16, 0.008, mm / 60 * Math.PI * 2, 0.068);
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), brass, { p: [0, 0.03, -0.25], r: [Math.PI / 2, 0, 0] })); g.add(mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 16), brass, { p: [0, 0.03, -0.3] }));
  for (let i = 0; i < 14; i++) g.add(mesh(new THREE.TorusGeometry(0.018, 0.005, 5, 10), brass, { p: [0.04 + i * 0.03, 0.01, -0.33 - Math.sin(i * 0.5) * 0.04], r: [Math.PI / 2, 0, i * 0.7] }));
  return g; }

// ───────────────────────── shots ─────────────────────────
function speakerAt(t) { for (const L of tl.lines) if (t >= L.start && t < L.start + L.dur) return L; return null; }
function talkAmt(id, t) { // mouth openness from the line's voice envelope
  const L = speakerAt(t); if (!L || L.voice !== id) return 0; const e = env[L.i]; if (!e) return 0; const k = Math.floor((t - L.speak) * FPS); if (k < 0 || k >= e.length) return 0; return clamp(e[k] * 3.2, 0, 1); }
function placeFor(sh) { if (sh.place) return sh.place; return null; }
let lastRealPlace = 'bar';
function usePlace(key) { if (!places[key]) { const P = spec.places[key] || { kind: 'desk' }; const b = (BUILD[P.kind] || BUILD.drawing_room)(P); b.key = key; S.add(b.g); if (TOON) toonify(b.g); places[key] = b; }
  for (const k in places) places[k].g.visible = (k === key); const p = places[key]; S.fog = p.fog ? new THREE.FogExp2(p.fog[0], p.fog[1]) : null; curPlace = p; return p; }
function hideAll() { for (const id in people) people[id].visible = false; }
function show(id, spot, face) { const p = people[id]; if (!p) return null; p.visible = true; if (p.userData.mh) { p.userData.sit = (curPlace && curPlace.seated) || 0; p.userData.hgt = p.userData.sit ? p.userData.hgtSit : p.userData.hgtStand; } p.position.copy(spot.p); p.rotation.set(0, face != null ? face : spot.ry, 0); p.updateMatrixWorld(true); return p; }
function faceTo(a, b) { return Math.atan2(b.x - a.x, b.z - a.z); }
function headPos(id) { const p = people[id]; const v = new THREE.Vector3(); p.userData.head.getWorldPosition(v); return v; }
function setCam(from, look, fov) { cam.position.copy(from); cam.lookAt(look); cam.fov = fov || 40; cam.updateProjectionMatrix(); }

// ☕ a teacup held in both hands (Dec 27 2026, owner: "talks about Hester Crane holding tea but the tea is on the table")
let CUP = null;
function holdCup(pp) { if (!CUP) { CUP = new THREE.Group(); const china = std('#e8e2d4', 0.3, 0);
    CUP.add(mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.075, 18), china, { p: [0, 0.037, 0] }));
    CUP.add(mesh(new THREE.CircleGeometry(0.038, 18), std('#6a3e1c', 0.2, 0), { r: [-Math.PI / 2, 0, 0], p: [0, 0.068, 0] }));
    CUP.add(mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 12), china, { p: [0.05, 0.04, 0] }));
    CUP.add(mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.008, 22), china, { p: [0, 0.002, 0] })); S.add(CUP); }
  pp.updateMatrixWorld(true); const B = pp.userData.mh ? pp.userData.mh.B : null; const a = new THREE.Vector3(), b = new THREE.Vector3();
  if (B && B.fingAL && B.fingAR) { B.fingAL.getWorldPosition(a); B.fingAR.getWorldPosition(b); } else { a.copy(pp.position).add(V3(0.1, 1.1, 0.3)); b.copy(pp.position).add(V3(-0.1, 1.1, 0.3)); }
  CUP.position.copy(a).add(b).multiplyScalar(0.5); CUP.position.y -= 0.035; CUP.rotation.set(0, pp.rotation.y, 0); CUP.visible = true; }
const RAY = new THREE.Raycaster();
function groundY(p, x, z, dflt) { RAY.set(V3(x, 60, z), V3(0, -1, 0)); const hit = RAY.intersectObjects(p.g.children, true).find(h => h.object.isMesh && !h.object.isSprite && h.face && h.face.normal.y > 0.5 && h.point.y < 20);
  return hit ? hit.point.y : dflt; }
let deskPlace = null;
function renderShot(t) {
  const span = spans.find(s => t >= s.t0 && t < s.t1) || spans[spans.length - 1]; const sh = spec.shots[span.shot]; const k = (t - span.t0) / (span.t1 - span.t0), dt = t - span.t0;
  const L = speakerAt(t); const spk = L && L.voice !== 'm' ? L.voice : null;
  hideAll(); if (CUP) CUP.visible = false; let overlay = []; window.__fxSepia = 0;
  const fadeIn = clamp(dt / 0.6, 0, 1), fadeOut = clamp((span.t1 - t) / 0.6, 0, 1), cA = Math.min(clamp((dt - 0.5) / 0.6, 0, 1), clamp((span.t1 - t - 0.4) / 0.6, 0, 1));
  const typ = sh.type;
  if (typ === 'card' || typ === 'end') { // 2D only, over a dark snowy place
    const p = usePlace(spec.title_place || 'cliff'); p.tick(t); setCam(V3(-10, 6, 30), V3(8, 10, -30), 40);
    overlay.push(x => { x.fillStyle = 'rgba(4,6,12,0.82)'; x.fillRect(0, 0, W, H); if (typ === 'card') centerText(x, [sh.text], fadeIn * fadeOut, ['italic 42px Georgia']);
      else centerText(x, [(spec.series || 'The Calloway Files').toUpperCase(), spec.next ? (spec.next_label || 'Next week: ') + spec.next : 'See you next week', spec.end_line || 'An original mystery'], fadeIn, ['bold 58px Georgia', 'italic 32px Georgia', 'italic 24px Georgia']); });
    return overlay; }
  if (typ === 'title') { const p = usePlace(sh.place); p.tick(t); const cm = p.cams.wide; setCam(cm[0].clone().lerp(cm[1], ease(k) * 0.6), cm[2], 40);
    overlay.push(x => { const a = Math.min(clamp((dt - 0.8) / 1.2, 0, 1), fadeOut); x.save(); x.fillStyle = `rgba(0,0,0,${0.35 * a})`; x.fillRect(0, 0, W, H); x.restore();
      if (spec.kind === 'podcast' && usePlace(sh.place).screenName) centerText(x, ['', spec.ep_label || ('Episode ' + spec.ep), spec.title], a, ['bold 64px Georgia', 'italic 26px Georgia', 'bold 40px Georgia']);   // the studio screen already shows the show's name
      else centerText(x, [(spec.series || 'The Calloway Files').toUpperCase(), spec.ep_label || ('Episode ' + spec.ep), spec.title], a, ['bold 64px Georgia', 'italic 26px Georgia', 'bold 40px Georgia']); }); return overlay; }
  if (typ === 'clue' || typ === 'object') { // close-up on a desk (or snowy ground for footprints)
    if (sh.obj === 'footprints') { const p = usePlace('__prints'); p.tick(t); const c = V3(0.4 + k * 0.6, 0.9 - k * 0.2, 3.2 - k * 1.6); setCam(c, V3(0, 0, -2 - k), 45); overlay.push(x => caption(x, sh.caption, cA)); return overlay; }
    if (!places['__desk']) { places['__desk'] = BUILD.desk({}); S.add(places['__desk'].g); if (TOON) toonify(places['__desk'].g); }
    const p = usePlace('__desk'); p.tick(t); if (p.obj) p.g.remove(p.obj);
    p.obj = sh.obj === 'watch' ? watchObj(sh.at) : ledger(sh.lines || [], sh.caption); p.g.add(p.obj);
    const big = sh.obj === 'watch' ? 0.55 : 1.6; setCam(V3(0.25 * big - k * 0.15 * big, 1.05 * big - k * 0.25 * big, 0.7 * big - k * 0.2 * big), V3(0, 0, 0), 38);
    overlay.push(x => { caption(x, sh.caption, cA); vignette(x, 0.6); }); return overlay; }
  // scenes with people
  const p = usePlace(typ === 'portrait' ? (sh.place || lastRealPlace) : (sh.place || lastRealPlace)); if (sh.place && !p.out) lastRealPlace = sh.place; p.tick(t);
  const sp = p.spots; const who = typ === 'portrait' ? [sh.who] : typ === 'two' ? [sh.a, sh.b] : typ === 'reveal' ? [sh.who].concat(sh.all || []) : sh.who || [];
  if (typ === 'establish') { const cm = p.cams.wide; const a = cm[0].clone().lerp(cm[1], ease(k)); setCam(a, cm[2], 40);
    const wk = typeof sh.walk_in === 'string' ? sh.walk_in : 'ca'; if ((span.shot === 'arrive' || sh.walk_in) && people[wk]) { const z0 = sh.follow ? 7 : 12, z1 = sh.follow ? 1.5 : 4; const pp = show(wk, { p: V3(0, 0, lerp(z0, z1, ease(k))), ry: Math.PI }); pp.position.y = p.hfn ? p.hfn(0, pp.position.z) : 0.05; if (sh.follow) pp.position.y += 0.16; pose(pp, t, { walk: k < 0.95, lean: 0.05, wdist: z0 - pp.position.z }); if (sh.follow) setCam(V3(pp.position.x + 1.4, pp.position.y + 1.75, pp.position.z + 3.6), V3(pp.position.x - 0.2, pp.position.y + 1.0, pp.position.z - 6), 42); if (people.co && wk === 'ca') { const q = show('co', { p: V3(1.2, 0, lerp(14, 5.3, ease(k))), ry: Math.PI }); q.position.y = 0.05; pose(q, t * 0.95, { walk: k < 0.95, wdist: 14 - q.position.z }); } }
    overlay.push(x => caption(x, sh.caption, cA)); return overlay; }
  // stand the people: speaker-facing arcs
  const pos = {}; const center = new THREE.Vector3();
  who.forEach((id, i) => { if (!people[id]) return; const s = sp[i % sp.length]; pos[id] = s.p.clone(); center.add(s.p); }); center.divideScalar(Math.max(1, who.length));
  if (typ === 'two') { const a = sh.a, b = sh.b, to = p.twoOff || 0.65; pos[a] = sp[0].p.clone().add(V3(-to, 0, p.seated ? -0.55 : 0)); pos[b] = sp[0].p.clone().add(V3(to, 0, p.seated ? -0.7 : -0.15)); center.copy(pos[a]).add(pos[b]).multiplyScalar(0.5); }
  if (typ === 'portrait') { pos[sh.who] = sp[0].p.clone(); center.copy(pos[sh.who]); }
  if (typ === 'group' || typ === 'flashback' || typ === 'reveal') { const C = sp[0].p.clone().add(V3(0, 0, 0.6)); const arc = typ === 'reveal' ? who.slice(1) : who; const n = arc.length; const rr = n > 4 ? 2.3 : 1.8;
      arc.forEach((id, i) => { const a = (i - (n - 1) / 2) * (n > 4 ? 0.52 : 0.62); pos[id] = C.clone().add(V3(Math.sin(a) * rr, 0, -Math.cos(a) * rr)); });
      if (typ === 'reveal') pos[sh.who] = C.clone().add(V3(0, 0, 0.3)); center.copy(C); if (typ !== 'reveal') center.z -= 0.6 * rr; }
  if (p.table && (typ === 'group' || typ === 'flashback')) {   // seated around the table (Dec 25 2026: the arc above put both hosts inside the table top)
    const n = who.length, Rs = p.table.r + 0.45, spread = n <= 2 ? 2.5 : Math.min(2.6, 0.9 * (n - 1));
    who.forEach((id, i) => { const a = n === 1 ? 0 : -spread / 2 + spread * i / (n - 1); pos[id] = p.table.c.clone().add(V3(Math.sin(a) * Rs, 0, Math.cos(a) * Rs)); });
    center.copy(p.table.c); }
  const gz = new THREE.Vector3(); // the shared gaze point
  who.forEach(id => { if (!people[id] || !pos[id]) return; const pp = show(id, { p: pos[id], ry: 0 });
    if (sh.sit && sh.sit.includes(id) && pp.userData.mh) { pp.userData.sit = 1; pp.userData.hgt = pp.userData.hgtSit; }
    let target = spk && spk !== id && pos[spk] ? pos[spk].clone() : center.clone(); if (typ === 'portrait') target = cam.position.clone();
    if (typ === 'reveal' && id !== sh.who && !(spk && spk !== id)) target = pos[sh.who].clone();
    pp.rotation.y = faceTo(pp.position, target); if (typ === 'portrait') pp.rotation.y = faceTo(pp.position, V3(0.3, 0, 6) .add(pp.position)) ;
    pp.updateMatrixWorld(true); const look = target.clone(); look.y = pp.position.y + 1.62 * people[id].userData.hgt; if (typ === 'portrait') look.copy(cam.position);
    const tk = talkAmt(id, t); pose(pp, t, { talk: tk, talking: spk === id, look, fold: (typ === 'reveal' && id === sh.who && spk !== id), cup: sh.cup === id }); });
  if (sh.cup && people[sh.cup] && pos[sh.cup]) holdCup(people[sh.cup]); else if (CUP) CUP.visible = false;
  // camera
  const hh = id => { const v = pos[id].clone(); v.y += 1.62 * people[id].userData.hgt; return v; };
  if (typ === 'portrait') { const id = sh.who; const f = pos[id].clone(); const hv = hh(id); setCam(V3(f.x + 0.35 + k * 0.1, hv.y + 0.05, f.z + lerp(1.9, 1.55, ease(k))), V3(f.x, hv.y - 0.1, f.z), 34);
    // re-aim the head now that the camera has moved
    pose(people[id], t, { talk: talkAmt(id, t), talking: spk === id, look: cam.position.clone() }); overlay.push(x => nameplate(x, spec.cast[id], cA)); }
  else if (typ === 'two') { const a = sh.a, b = sh.b; const sp2 = spk === a ? a : spk === b ? b : null;
    if (sp2) { const o = sp2 === a ? b : a; const from = hh(o).clone(); const to = hh(sp2); const dir = to.clone().sub(from).normalize(); const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(sp2 === a ? -0.45 : 0.45);
      setCam(from.clone().sub(dir.clone().multiplyScalar(1.15)).add(side.multiplyScalar(1.7)).add(V3(0, 0.12, 0)), to.clone().add(V3(0, -0.1, 0)), 30); }
    else { const c = center.clone(); setCam(V3(c.x + lerp(-0.4, 0.4, k), c.y + 1.75, c.z + 3.6), V3(c.x, c.y + 1.35, c.z), 38); } }
  else { // group / flashback / reveal
    const c = center.clone(); let from = V3(c.x + Math.sin(k * 0.6 - 0.3) * 3.0, c.y + 1.9, c.z + 5.2), look = V3(c.x, c.y + 1.25, c.z - 0.6);
    if (spk && pos[spk]) { const s = hh(spk); const dirIn = s.clone().sub(c).setY(0); const out = dirIn.length() < 0.2 ? V3(0, 0, 1) : V3(0, 0, 1).lerp(dirIn.normalize().multiplyScalar(-1), 0.0);
      from = V3(s.x + 0.6, s.y + 0.1, s.z + 1.9); const toC = c.clone().sub(s).setY(0); if (toC.length() > 0.1) { toC.normalize(); from = s.clone().add(toC.multiplyScalar(p.table ? 2.4 : 1.9)).add(V3(0.35, 0.05, 0)); } look = s.clone().add(V3(0, p.table ? -0.3 : -0.12, 0)); }
    if (typ === 'reveal' && (!spk || spk === sh.who)) { const s = hh(sh.who); from = V3(s.x, s.y + 0.1, s.z + lerp(4.0, 1.7, ease(k * 1.2))); look = s.clone().add(V3(0, -0.1, 0)); }
    setCam(from, look, spk ? 34 : 40);
    if (typ === 'flashback') overlay.push(x => vignette(x, 0.6));   // Dec 27 2026, owner: no sepia
  }
  // re-aim heads after the camera moved (portrait done); captions
  if (typ === 'flashback') overlay.push(x => caption(x, sh.caption, cA));
  else if (sh.caption) overlay.push(x => caption(x, sh.caption, cA));
  return overlay;
}

// footprints close-up place
BUILD.__prints = () => { const P = { time: 'night', weather: 'snow' }; const g = new THREE.Group(); g.add(skyDome(...SKY.night)); lightsOut(g, 'night');
  const hfn = (x, z) => Math.sin(x * 0.4) * 0.05 + Math.cos(z * 0.3) * 0.05; ground(g, 30, 30, hfn, '#9aa6c0', 19);
  const fm = std('#7d89a6', 1, 0, { transparent: true, opacity: 0.75 }); const fg = new THREE.CircleGeometry(0.09, 12); fg.scale(1, 2.5, 1); fg.rotateX(-Math.PI / 2);
  for (let i = 0; i < 24; i++) { const z = 2 - i * 0.7; for (const [lane, dz, ry] of [[-0.35, 0, 0], [0.35, 0.35, Math.PI]]) { const f = new THREE.Mesh(fg, fm); f.position.set(lane + (i % 2 ? 0.12 : -0.12), hfn(0, z) + 0.03, z + dz); f.rotation.y = ry; g.add(f); } }
  // Dec 27 2026 (story fix): the keeper's heavy boots, going up only, beside the town shoes
  const bg = new THREE.CircleGeometry(0.12, 12); bg.scale(1, 2.6, 1); bg.rotateX(-Math.PI / 2);
  for (let i = 0; i < 26; i++) { const z = 2.2 - i * 0.66; const f = new THREE.Mesh(bg, fm); f.position.set(-1.15 + (i % 2 ? 0.15 : -0.15), hfn(-1.15, z) + 0.03, z); g.add(f); }
  const lan = new THREE.PointLight(0xffa850, 0.9, 7, 2); lan.position.set(1.2, 1.0, 0.6); g.add(lan); const LH = lighthouse(false); LH.position.set(4, 0, -30); g.add(LH);
  const snow = snowfall(600, 14, 6, 23); g.add(snow);
  return { g, out: true, fog: [0x141a2a, 0.035], spots: [], tick(t) { lan.intensity = 0.9 * flick(t, 4); snow.userData.tick(t, cam.position.x, cam.position.z - 3, 1.2); } };
};
const spec_places_extra = { __prints: { kind: '__prints' } };


let TOON = 0;   // 0 = Blender/3D look, 1 = toon shading (Dec 25), 2 = full cartoon (Dec 28)
// 🎨 Cartoon look (Dec 25 2026, owner: a free cartoon sample): flat 3-step shading (MeshToonMaterial) + ink outlines
// (each solid mesh gets a copy pushed out along its normals, drawn back-faces only in near-black). M3D.init(..., {toon:true}).
// 🎨 Full cartoon (TOON=2, Dec 28 2026, owner: "stronger colors, more expressive faces and bigger movements, so it reads as a
// real cartoon … something similar to Tom & Jerry"): 2-step shading, saturated/brighter colours, thick ink lines on people too
// (a skinned copy bound to the same skeleton and morphs, so the outline follows talking and gestures), big heads.
function toonify2(root) {
  const grad = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 255, 255, 255, 255]), 2, 1, THREE.RGBAFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const inkM = w => { const m = new THREE.MeshToonMaterial({ color: 0x000000, side: THREE.BackSide, gradientMap: grad });
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `transformed += normalize(objectNormal) * ${w.toFixed(4)};\n#include <project_vertex>`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor = vec4(0.05,0.04,0.06,1.0);'); }; return m; };
  const INKP = inkM(0.0085), INKS = inkM(0.014);
  const done = new Map(); const add = [];
  const pop = c => { if (!c) return c; const h = {}; c.getHSL(h); const o = c.clone(); o.setHSL(h.h, Math.min(1, h.s * 1.5 + 0.05), Math.min(0.92, h.l * 1.08 + 0.02)); return o; };
  root.traverse(o => {
    if (!o.isMesh || o.userData.ink) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const nm = mats.map(m => { if (!m || !m.isMeshStandardMaterial) return m; let t = done.get(m);
      if (!t) { t = new THREE.MeshToonMaterial({ color: pop(m.color), map: m.map, gradientMap: grad, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity, emissiveMap: m.emissiveMap,
        vertexColors: m.vertexColors, alphaTest: m.alphaTest, transparent: m.transparent, opacity: m.opacity, side: m.side, depthWrite: m.depthWrite }); t.name = m.name; done.set(m, t); }
      return t; });
    o.material = Array.isArray(o.material) ? nm : nm[0];
    if (mats.some(m => m && m.transparent)) return; const g = o.geometry; if (!g || !g.attributes.normal) return;
    if (/Plane|Circle|Ring/.test(g.type || '')) return;
    if (!g.boundingSphere) g.computeBoundingSphere(); if (!o.isSkinnedMesh && (g.boundingSphere.radius > 4 || g.boundingSphere.radius < 0.06)) return;
    add.push(o); });
  add.forEach(o => { let e;
    if (o.isSkinnedMesh) { e = new THREE.SkinnedMesh(o.geometry, INKP); e.bind(o.skeleton, o.bindMatrix); e.morphTargetInfluences = o.morphTargetInfluences; e.morphTargetDictionary = o.morphTargetDictionary; e.frustumCulled = false; o.parent.add(e); e.position.copy(o.position); e.quaternion.copy(o.quaternion); e.scale.copy(o.scale); }
    else { e = new THREE.Mesh(o.geometry, INKS); o.add(e); }
    e.userData.ink = true; e.castShadow = false; e.receiveShadow = false; });
  // big cartoon heads
  for (const id in people) { const u = people[id].userData; if (u.mh) u.mh.B.head.scale.setScalar(1.08); }
}
function toonify(root) { if (TOON === 2) return toonify2(root);
  const grad = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const ink = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: 0.0042 } },
    vertexShader: 'uniform float w; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix * normal); mv.xyz += n * w * max(0.6, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.06,0.05,0.07,1.0); }' });
  const done = new Map(); const add = [];
  root.traverse(o => {
    if (!o.isMesh || o.userData.ink) return;
    const m = o.material; if (!m || !m.isMeshStandardMaterial) return;
    let t = done.get(m);
    if (!t) { t = new THREE.MeshToonMaterial({ color: m.color, map: m.map, gradientMap: grad, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity, emissiveMap: m.emissiveMap,
      transparent: m.transparent, opacity: m.opacity, side: m.side, depthWrite: m.depthWrite }); done.set(m, t); }
    o.material = t;
    const g = o.geometry; if (!g || m.transparent || !g.attributes.normal) return;
    const ty = g.type || ''; if (/Plane|Circle|Ring/.test(ty)) return;
    if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius > 4 || g.boundingSphere.radius < 0.06) return;   // tiny parts (glasses frames) would turn into black goggles
    add.push(o);
  });
  add.forEach(o => { const e = new THREE.Mesh(o.geometry, ink); e.userData.ink = true; e.castShadow = false; e.receiveShadow = false; o.add(e); });
}

window.M3D = {
  init(sp, t, e, opt) { spec = sp; tl = t; env = e; TOON = opt && opt.toon ? (+opt.toon || 1) : 0; Object.assign(spec.places, spec_places_extra);
    R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(W, H); R.setPixelRatio(1); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; GLOW = glowTex();
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 2000); S.add(cam); const key = new THREE.PointLight(0xfff0e0, 0.55, 7, 2); key.position.set(0.6, 0.5, 0); cam.add(key);
    out = document.createElement('canvas'); out.width = W; out.height = H; octx = out.getContext('2d');
    for (const id in spec.cast) if (id !== 'm') { people[id] = person(id, spec.cast[id]); S.add(people[id]); }
    // spans: consecutive lines with the same shot
    let cur = null; tl.lines.forEach(L => { if (!cur || cur.shot !== L.shot) { cur = { shot: L.shot, t0: L.start, t1: L.start + L.dur }; spans.push(cur); } else cur.t1 = L.start + L.dur; });
    if (spec.shots.end) spans.push({ shot: 'end', t0: spans[spans.length - 1].t1, t1: tl.total });
    // build every place now (so frame times are even)
    new Set(spans.map(s => spec.shots[s.shot].place).filter(Boolean)).forEach(k => usePlace(k));
    if (TOON) { toonify(S); R.shadowMap.enabled = false; S.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); R.toneMapping = THREE.LinearToneMapping; R.toneMappingExposure = TOON === 2 ? 1.12 : 0.95; octx.filter = TOON === 2 ? 'saturate(1.55) contrast(1.12) brightness(1.04)' : 'saturate(1.35) contrast(1.08)'; }
    return { spans: spans.length, people: Object.keys(people).length, toon: TOON };
  },
  frame(t) { const ov = renderShot(t); R.render(S, cam); octx.drawImage(R.domElement, 0, 0); ov.forEach(f => f(octx));
    // fade at the very start and end of each shot change (quick dip)
    const span = spans.find(s => t >= s.t0 && t < s.t1); if (span) { const a = 1 - Math.min(1, (t - span.t0) / 0.25, (span.t1 - t) / 0.25); if (a > 0 && span.t0 > 0.01) { octx.fillStyle = `rgba(0,0,0,${a * 0.85})`; octx.fillRect(0, 0, W, H); } }
    (spec.lightning || []).forEach(T => { const d = t - T; if (d >= 0 && d < 0.5) { const a = (d < 0.08 ? 0.55 : d < 0.16 ? 0.1 : d < 0.24 ? 0.4 : 0.4 * (1 - (d - 0.24) / 0.26)); octx.fillStyle = `rgba(220,230,255,${Math.max(0, a) * (curPlace && curPlace.out ? 1 : 0.45)})`; octx.fillRect(0, 0, W, H); } });
    if (t < 1) { octx.fillStyle = `rgba(0,0,0,${1 - t})`; octx.fillRect(0, 0, W, H); }
    return out.toDataURL('image/jpeg', 0.88); },
  spans() { return spans; },
  // Blender path: the plain 3-D picture (sky, stars, glows) behind the Blender render's empty background
  bg(t) { renderShot(t); R.render(S, cam); return R.domElement.toDataURL('image/jpeg', 0.9); },
  // Blender path: the 2-D layer alone (captions, name cards, vignette, dips, lightning) on a transparent canvas, drawn over the Blender picture
  overlay(t) { const ov = renderShot(t); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); ov.forEach(f => f(x));
    const span = spans.find(s => t >= s.t0 && t < s.t1); if (span) { const a = 1 - Math.min(1, (t - span.t0) / 0.25, (span.t1 - t) / 0.25); if (a > 0 && span.t0 > 0.01) { x.fillStyle = `rgba(0,0,0,${a * 0.85})`; x.fillRect(0, 0, W, H); } }
    (spec.lightning || []).forEach(T => { const d = t - T; if (d >= 0 && d < 0.5) { const a = (d < 0.08 ? 0.55 : d < 0.16 ? 0.1 : d < 0.24 ? 0.4 : 0.4 * (1 - (d - 0.24) / 0.26)); x.fillStyle = `rgba(220,230,255,${Math.max(0, a) * (curPlace && curPlace.out ? 1 : 0.45)})`; x.fillRect(0, 0, W, H); } });
    if (t < 1) { x.fillStyle = `rgba(0,0,0,${1 - t})`; x.fillRect(0, 0, W, H); }
    return c.toDataURL('image/png'); },
  // Blender path (scripts/blender): pose the scene at time t and hand it over as a .glb (base64), with the camera
  glb(t) { renderShot(t); S.updateMatrixWorld(true);
    // flatten: every visible mesh and light becomes a top-level copy with its world matrix; skinned people are baked into plain meshes in this pose
    const tmp = new THREE.Scene(), v = new THREE.Vector3(), put = (o, m) => { o.matrixAutoUpdate = false; o.matrix.copy(m); o.matrix.decompose(o.position, o.quaternion, o.scale); tmp.children.push(o); o.parent = tmp; };
    const seen = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
    S.traverse(o => {
      if (!seen(o) || o.userData.ink) return;
      if (o.isSkinnedMesh) {
        const g0 = o.geometry, P = g0.attributes.position, n = P.count, out = new Float32Array(n * 3), mp = g0.morphAttributes.position || [], inf = o.morphTargetInfluences || [];
        for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); mp.forEach((m, k) => { if (inf[k]) { v.x += m.getX(i) * inf[k]; v.y += m.getY(i) * inf[k]; v.z += m.getZ(i) * inf[k]; } });
          (o.applyBoneTransform || o.boneTransform).call(o, i, v); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); ['uv', 'color'].forEach(k => { if (g0.attributes[k]) g.setAttribute(k, g0.attributes[k]); });
        g.setIndex(g0.index); g0.groups.forEach(q => { if (q.count > 0) g.addGroup(q.start, q.count, q.materialIndex); }); g.computeVertexNormals();
        put(new THREE.Mesh(g, o.material), o.matrixWorld);
      } else if (o.isMesh) {
        const m = o.material; if (!m || m.isShaderMaterial || (Array.isArray(m) && m.some(x => x.isShaderMaterial))) return;   // the sky dome etc.: the kit's own picture goes behind instead
        if (!Array.isArray(m) && m.side === THREE.BackSide) {   // rooms seen from inside: turn the faces around so "front" means what the kit shows
          const g = o.geometry.clone(); if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t2 = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t2; } }
          else { const P = g.attributes.position; for (let i = 0; i < P.count; i += 3) ['position', 'normal', 'uv'].forEach(k => { const A = g.attributes[k]; if (!A) return; for (let c = 0; c < A.itemSize; c++) { const t2 = A.array[(i + 1) * A.itemSize + c]; A.array[(i + 1) * A.itemSize + c] = A.array[(i + 2) * A.itemSize + c]; A.array[(i + 2) * A.itemSize + c] = t2; } }); }
          if (g.attributes.normal) { const N = g.attributes.normal.array; for (let i = 0; i < N.length; i++) N[i] = -N[i]; }
          const m2 = m.clone(); m2.side = THREE.FrontSide; put(new THREE.Mesh(g, m2), o.matrixWorld);
        } else put(new THREE.Mesh(o.geometry, m), o.matrixWorld); }
      else if (o.isPointLight || o.isSpotLight || o.isDirectionalLight) { const L = o.clone(false); L.children.length = 0;
        if (L.target) { const tw = new THREE.Vector3(); o.target.getWorldPosition(tw); const lw = new THREE.Vector3(); o.getWorldPosition(lw); const m = new THREE.Matrix4().lookAt(lw, tw, new THREE.Vector3(0, 1, 0)).setPosition(lw); put(L, m); L.target = new THREE.Object3D(); L.target.position.set(0, 0, -1); L.add(L.target); }
        else put(L, o.matrixWorld); }
    });
    // what glTF can't carry: ambient/hemisphere light and the sky (a shader sphere) → scene extras for the Blender world
    const amb = [0, 0, 0]; S.traverse(o => { if (seen(o) && (o.isAmbientLight || o.isHemisphereLight)) { const c0 = o.color, c1 = o.groundColor || o.color; amb[0] += (c0.r + c1.r) / 2 * o.intensity; amb[1] += (c0.g + c1.g) / 2 * o.intensity; amb[2] += (c0.b + c1.b) / 2 * o.intensity; } });
    R.render(S, cam); const gl = R.getContext(), px = new Uint8Array(W * 4 * 8); gl.readPixels(0, H - 8, W, 8, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const sky = [0, 0, 0]; for (let i = 0; i < px.length; i += 4) { sky[0] += px[i]; sky[1] += px[i + 1]; sky[2] += px[i + 2]; } const np = px.length / 4;
    tmp.userData = { amb, sky: sky.map(v => +(Math.pow(v / np / 255, 2.2)).toFixed(4)), fog: S.fog ? [S.fog.color.r, S.fog.color.g, S.fog.color.b] : null };
    const c = cam.clone(false); c.name = 'shotcam'; c.children.length = 0; put(c, cam.matrixWorld);
    return new Promise((res, rej) => new GLTFExporter().parse(tmp, g => { const b = new Uint8Array(g); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); res(btoa(s)); },
      e => rej(String(e)), { binary: true, onlyVisible: true, maxTextureSize: 2048 })); }
};
})();
window.ready = true;
