"""Realistic people for the 3D kit from MakeHuman's CC0 base mesh, targets, rig weights and eyes (Dec 25 2026, owner: "make the people look better").
usage: python3 build.py MH_DATA_DIR cast.json OUTDIR
  MH_DATA_DIR = makehuman/data from github.com/makehumancommunity/makehuman (CC0 assets; clone with GIT_LFS_SKIP_SMUDGE=1)
  cast.json   = {id: {"gender": 0..1 (1 = male), "age": years, "weight": 0..1, "muscle": 0..1, "height": 0..1, "skin": "#hex",
                      "hair": "#hex", "hairStyle": "short|bob|bun|bald|long", "top": "#hex", "shirt": "#hex", "pants": "#hex",
                      "eyes": "brown", "brows": 0..1, "beard": bool, "glasses": bool, "lipstick": 0..1}}
Writes OUTDIR/mh_<id>.js = `MHDATA["<id>"] = {...}` for scripts/mystery3d/world.js (person() uses it when the cast look has "mh": true).
Each figure is posed arms-down, scaled to metres, feet at y=0, facing +z, with a skin texture painted in UV space, clothes on
MakeHuman's tights helper, hair on its hair helper, teeth/tongue/eyelashes, fitted eyeballs, a 7-bone skin (root, spine, head,
upper/lower arm each side) and morph targets for talking, blinking, smiling and brows."""
import sys, os, json, math, base64, zlib, numpy as np
def hashlib_seed(t): return zlib.crc32(t.encode())
from PIL import Image, ImageDraw, ImageFilter
D = sys.argv[1].rstrip('/') + '/'; CAST = json.load(open(sys.argv[2])); OUT = sys.argv[3]; os.makedirs(OUT, exist_ok=True)

# ── base mesh ──
V0 = []; VT = []; F = []; grp = None
for l in open(D + '3dobjs/base.obj'):
    if l.startswith('v '): V0.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('g '): grp = l.split()[1]
    elif l.startswith('f '):
        p = [t.split('/') for t in l.split()[1:]]; F.append((grp, [int(a[0]) - 1 for a in p], [int(a[1]) - 1 for a in p]))
V0 = np.array(V0, np.float64); VT = np.array(VT, np.float64); NV = len(V0)
def tgt(path):
    d = np.zeros((NV, 3))
    for l in open(D + 'targets/' + path):
        if l[:1] in '#\n' or not l.strip(): continue
        s = l.split(); d[int(s[0])] = [float(s[1]), float(s[2]), float(s[3])]
    return d
def vals3(x, lo, mid, hi):  # MakeHuman's min/average/max split of a 0..1 slider
    mx = max(0.0, x * 2 - 1); mn = max(0.0, 1 - x * 2); return {lo: mn, mid: 1 - mx - mn, hi: mx}
def ageVals(years):
    a = (years - 1) / ((25 - 1) * 2) if years < 25 else (years - 25) / ((90 - 25) * 2) + 0.5
    if a < 0.5:
        young = max(0.0, (a - 0.1875) * 3.2); child = max(0.0, min(1.0, 5.333 * a) - young); return {'baby': max(0.0, 1 - young - child), 'child': child, 'young': young, 'old': 0.0}
    old = max(0.0, a * 2 - 1); return {'baby': 0.0, 'child': 0.0, 'young': 1 - old, 'old': old}
def macro(c):
    g = {'female': 1 - c['gender'], 'male': c['gender']}; A = ageVals(c['age'])
    M = vals3(c.get('muscle', 0.5), 'minmuscle', 'averagemuscle', 'maxmuscle'); W = vals3(c.get('weight', 0.5), 'minweight', 'averageweight', 'maxweight')
    H = vals3(c.get('height', 0.5), 'minheight', None, 'maxheight'); d = np.zeros((NV, 3))
    for gk, gv in g.items():
        for ak, av in A.items():
            if gv * av < 1e-4: continue
            d += gv * av * tgt(f'macrodetails/caucasian-{gk}-{ak}.target')
            for mk, mv in M.items():
                for wk, wv in W.items():
                    w = gv * av * mv * wv
                    if w < 1e-4: continue
                    d += w * tgt(f'macrodetails/universal-{gk}-{ak}-{mk}-{wk}.target')
                    for hk, hv in H.items():
                        if hk and hv * w > 1e-4 and ak != 'baby': d += hv * w * tgt(f'macrodetails/height/{gk}-{ak}-{mk}-{wk}-{hk}.target')
    return d
UNITS = {'talk': ['mouth-open'], 'blink': ['eye-left-closure', 'eye-right-closure'], 'smile': ['mouth-corner-puller'], 'brows': ['eyebrows-left-up', 'eyebrows-right-up']}
def unit(names): return sum(tgt(f'expression/units/caucasian/{n}.target') for n in names)

# ── rig ──
SK = json.load(open(D + 'rigs/default.mhskel')); WTS = json.load(open(D + 'rigs/default_weights.mhw'))['weights']
BONES = SK['bones']
def joint(V, name): return V[SK['joints'][name]].mean(0)
def ancestors(b):
    out = []
    while b: out.append(b); b = BONES[b]['parent']
    return out
def bucket(b):  # MakeHuman bone → one of our 7 bones
    an = ancestors(b)
    for side in ('L', 'R'):
        if b.startswith('finger') and not b.startswith('finger1') and b.endswith('.' + side): return ('fingA' if b.split('-')[1].startswith('1') else 'fingB') + side
        if 'lowerarm01.' + side in an: return 'fore' + side
        if 'upperarm01.' + side in an: return 'arm' + side
        if 'lowerleg01.' + side in an: return 'shin' + side
        if 'upperleg01.' + side in an: return 'thigh' + side
    if 'neck01' in an: return 'head'
    if 'spine03' in an: return 'spine'
    return 'root'
OURS = ['root', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR', 'fingAL', 'fingBL', 'fingAR', 'fingBR']
VW = np.zeros((NV, len(OURS)))
for b, lst in WTS.items():
    k = OURS.index(bucket(b))
    for i, w in lst: VW[i, k] += w
VW /= np.maximum(VW.sum(1, keepdims=True), 1e-9)

def rotm(axis, ang):
    axis = np.asarray(axis, float); axis /= np.linalg.norm(axis); a, b = math.cos(ang), math.sin(ang); x, y, z = axis
    return np.array([[a + x * x * (1 - a), x * y * (1 - a) - z * b, x * z * (1 - a) + y * b], [y * x * (1 - a) + z * b, a + y * y * (1 - a), y * z * (1 - a) - x * b], [z * x * (1 - a) - y * b, z * y * (1 - a) + x * b, a + z * z * (1 - a)]])
def lbs_arms_down(V):
    """Rotate each arm down to hang at the side (MakeHuman's rest pose holds the arms out), with a slight bend at the elbow."""
    out = V.copy()
    for side, sx in (('L', 1), ('R', -1)):
        sh = joint(V, f'upperarm01.{side}____head'); el = joint(V, f'lowerarm01.{side}____head'); wr = joint(V, f'wrist.{side}____head')
        d = (el - sh); ang = math.atan2(-d[1], abs(d[0]))       # how far below horizontal the upper arm already points
        R1 = rotm([0, 0, 1], -sx * (math.pi / 2 - ang - 0.08))   # bring it to ~5° from vertical
        el2 = sh + R1 @ (el - sh)
        R2 = rotm([1, 0, 0], -0.12) @ R1                          # forearm a touch forward
        wa = VW[:, OURS.index('arm' + side)]; wf = VW[:, OURS.index('fore' + side)] + VW[:, OURS.index('fingA' + side)] + VW[:, OURS.index('fingB' + side)]
        p1 = (R1 @ (V - sh).T).T + sh; p2 = (R2 @ (V - el).T).T + el2
        out += wa[:, None] * (p1 - V) + wf[:, None] * (p2 - V)
    return out

# ── proxy fitting (eyes) ──
def fit_proxy(path, V):
    lines = open(path).read().split('\n'); sc = {}; refs = []; obj = None; on = False
    for l in lines:
        s = l.split()
        if not s or s[0].startswith('#'): continue
        if s[0] in ('x_scale', 'y_scale', 'z_scale'): sc[s[0][0]] = (int(s[1]), int(s[2]), float(s[3]))
        elif s[0] == 'obj_file': obj = s[1]
        elif s[0] == 'verts': on = True
        elif on and len(s) >= 9: refs.append(([int(x) for x in s[:3]], [float(x) for x in s[3:6]], [float(x) for x in s[6:9]]))
        elif on and len(s) == 1: refs.append(([int(s[0])] * 3, [1, 0, 0], [0, 0, 0]))
    S = np.array([abs(V[sc[a][0]][k] - V[sc[a][1]][k]) / sc[a][2] for k, a in enumerate('xyz')])
    P = np.array([np.dot(w, V[r]) + np.array(o) * S for r, w, o in refs])
    pv = []; pt = []; pf = []
    for l in open(os.path.join(os.path.dirname(path), obj)):
        if l.startswith('vt '): pt.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('f '):
            p = [t.split('/') for t in l.split()[1:]]; pf.append(([int(a[0]) - 1 for a in p], [int(a[1]) - 1 for a in p]))
    return P, np.array(pt), pf

# ── texture painting helpers ──
TS = 2048
def raster(faces_uv, faces_val, size=TS):
    """faces_uv: (n,3,2) in 0..1, faces_val: (n,3) per-corner values → image (size,size) with values interpolated."""
    img = np.zeros((size, size), np.float32); cnt = np.zeros((size, size), np.float32)
    for uv, val in zip(faces_uv, faces_val):
        p = uv * [size, size]; p[:, 1] = size - p[:, 1]
        x0, y0 = np.floor(p.min(0)).astype(int); x1, y1 = np.ceil(p.max(0)).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1)
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = p; den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9: continue
        l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / den; l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / den; l3 = 1 - l1 - l2
        m = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02)
        v = l1 * val[0] + l2 * val[1] + l3 * val[2]
        img[y0:y1 + 1, x0:x1 + 1][m] += v[m]; cnt[y0:y1 + 1, x0:x1 + 1][m] += 1
    return np.where(cnt > 0, img / np.maximum(cnt, 1), 0), cnt > 0
def hexrgb(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
def dilate(rgb, filled, n=8):
    im = Image.fromarray(rgb.astype(np.uint8)); m = Image.fromarray((filled * 255).astype(np.uint8))
    for _ in range(n):
        im2 = im.filter(ImageFilter.MaxFilter(3)); m2 = m.filter(ImageFilter.MaxFilter(3))
        im = Image.composite(im, im2, m); m = m2
    return im

def b64(a, dt): return base64.b64encode(np.ascontiguousarray(a, dt).tobytes()).decode()

for cid, c in CAST.items():
    print('building', cid, flush=True)
    dm = macro(c); V = V0 + dm
    units = {k: unit(v) for k, v in UNITS.items()}
    Vp = lbs_arms_down(V)
    # arms pose also moves the unit deltas only near the face, where the rotation is identity: use them as they are
    SC = 0.1; Vp = Vp * SC
    feet = Vp[:, 1].min(); Vp[:, 1] -= feet
    groups = {}
    for gname, vi, ti in F:
        if gname.startswith('joint'): continue
        groups.setdefault(gname, []).append((vi, ti))
    EP0, EUV, EF = fit_proxy(D + 'eyes/high-poly/high-poly.mhclo', lbs_arms_down(V))
    EP = EP0 * SC; EP[:, 1] -= feet; EC = EP.mean(0); eyeW = float(EP[:, 0].max() - EP[:, 0].min())
    # body faces covered by the clothes are dropped (the tights helper sits just over the skin)
    tv = sorted({i for vi, ti in groups['helper-tights'] for i in vi})
    from scipy.spatial import cKDTree
    kt = cKDTree(Vp[tv]); bodyv = sorted({i for vi, ti in groups['body'] for i in vi})
    dist, _ = kt.query(Vp[bodyv]); covered = set(np.array(bodyv)[dist < 0.03])
    headw = VW[:, OURS.index('head')]; handy = set(i for i in bodyv if (VW[i, 4] > 0.5 or VW[i, 6] > 0.5) and Vp[i, 1] < 0.95)
    # hands stay visible below the cuffs; feet hidden in shoes (tights); keep skin at neck/head
    def keep_body(vi): return not all((i in covered) and headw[i] < 0.3 and i not in handy for i in vi)
    # parts: (name, list of quads, offset along normal in m)
    hs = c.get('hairStyle', 'short')
    ey, ez = EC[1], EC[2]
    def hair_w(v):  # 0..1 how much this scalp vertex is hair, plus how far to push it out
        x, y, z = Vp[v]
        if headw[v] < 0.85 or hs == 'bald': return 0.0
        front = z - (ez - 0.035)                       # >0 = in front of the ears
        line = ey + 0.062 + 0.02 * min(1, abs(x) / 0.06) if front > 0 else ey - {'short': 0.0, 'bun': 0.02, 'bob': 0.11, 'long': 0.2}[hs]
        if front > 0 and abs(x) > 0.055: line = ey + 0.03   # temples
        return float(np.clip((y - line) / 0.012, 0, 1))
    HW = np.array([hair_w(v) if VW[v].argmax() == 2 else 0.0 for v in range(NV)])
    def hair_ok(vi): return min(HW[i] for i in vi) > 0.0
    tvv = np.array(tv); neckY = float(Vp[tvv, 1].max()); waistY = ey * 0.6; frontZ = float(np.percentile(Vp[tvv][Vp[tvv, 1] > ey - 0.45, 2], 90))
    def jacket_ok(vi):   # an open cardigan/jacket: torso and sleeves, hip length, open in a V at the front
        P = Vp[vi]; y = P[:, 1].mean(); x = P[:, 0].mean(); z = P[:, 2].mean()
        if y < waistY - 0.1 or y > neckY - 0.012: return False
        armish = max(VW[i, 3] + VW[i, 4] + VW[i, 5] + VW[i, 6] for i in vi) > 0.5
        if not armish and z > frontZ - 0.07 and abs(x) < 0.02 + 0.07 * np.clip((y - (waistY + 0.05)) / (neckY - waistY - 0.05), 0, 1): return False
        return True
    def cap_ok(vi): return min(HW[i] for i in vi) > 0.9
    parts = [('skin', [q for q in groups['body'] if keep_body(q[0])], 0.0),
             ('clothes', groups['helper-tights'], 0.006),
             ('jacket', [q for q in groups['helper-tights'] if jacket_ok(q[0])] if c.get('jacket') else [], 0.016),
             ('hair', [], 0.008),
             ('teeth', groups['helper-upper-teeth'] + groups['helper-lower-teeth'], 0.0),
             ('tongue', groups['helper-tongue'], 0.0),
             ('lashes', groups['helper-l-eyelashes-1'] + groups['helper-r-eyelashes-1'] + groups['helper-l-eyelashes-2'] + groups['helper-r-eyelashes-2'], 0.0)]
    # vertex normals of the posed base mesh (for the shell offsets)
    nrm = np.zeros_like(Vp)
    for gname, vi, ti in F:
        if gname.startswith('joint'): continue
        a, b, cc, d = Vp[vi]; n = np.cross(cc - a, d - b); nrm[vi] += n
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    # unpack per part into split vertices (unique (v, vt) pairs)
    P_pos = []; P_uv = []; P_w = []; P_m = {k: [] for k in UNITS}; P_part = []; idx = []; key = {}
    for pi, (pn, quads, off) in enumerate(parts):
        for vi, ti in quads:
            ids = []
            for v, t in zip(vi, ti):
                k = (pi, v, t)
                if k not in key:
                    key[k] = len(P_pos); bump = off * (1.6 if pn == 'clothes' and Vp[v, 1] > 0.95 else 1.0)
                    if pn == 'hair': bump = 0.002
                    P_pos.append(Vp[v] + nrm[v] * bump); P_uv.append(VT[t]); P_w.append(VW[v]); P_part.append(pi)
                    for u in UNITS: P_m[u].append(units[u][v] * SC)
                ids.append(key[k])
            idx += [ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]]
    # eyes (fitted high-poly proxy, follows the head)
    epart = len(parts); base = len(P_pos)
    hidx = np.argmax(VW[:, OURS.index('head')])
    eye_key = {}
    for vi, ti in EF:
        ids = []
        for v, t in zip(vi, ti):
            if (v, t) not in eye_key:
                eye_key[(v, t)] = len(P_pos); P_pos.append(EP[v]); P_uv.append(EUV[t]); w = np.zeros(len(OURS)); w[OURS.index('head')] = 1; P_w.append(w); P_part.append(epart)
                for u in UNITS: P_m[u].append(np.zeros(3))
            ids.append(eye_key[(v, t)])
        idx += [ids[0], ids[1], ids[2]] + ([ids[0], ids[2], ids[3]] if len(ids) == 4 else [])
    # ── hair strands: ribbon cards grown from the scalp, flowing away from the crown, kept outside the head ──
    P_sh = [128] * len(P_pos)
    spart = len(parts) + 1; sq = [q for q in groups['body'] if hair_ok(q[0])]
    if sq and hs != 'bald':
        rg = np.random.default_rng(hashlib_seed(cid))
        hv = np.array([i for i in range(NV) if headw[i] > 0.9 and Vp[i, 1] > ey - 0.13 and VW[i].argmax() == 2])
        lo, hi_ = Vp[hv].min(0), Vp[hv].max(0); cen = (lo + hi_) / 2; rad = (hi_ - lo) / 2; cen[1] = ey + 0.01; rad[1] = hi_[1] - cen[1]
        crown = np.array([0.0, hi_[1], ez - 0.07])
        tri = []; area = []
        for vi, ti in sq:
            for t3 in ((0, 1, 2), (0, 2, 3)):
                A = Vp[[vi[k] for k in t3]]; tri.append([vi[k] for k in t3]); area.append(np.linalg.norm(np.cross(A[1] - A[0], A[2] - A[0])) / 2)
        tri = np.array(tri); area = np.array(area); N = {'short': 4800, 'bun': 3600, 'bob': 5200, 'long': 5600}[hs]
        pick = rg.choice(len(tri), N, p=area / area.sum())
        for j in pick:
            r1, r2 = rg.random(2); 
            if r1 + r2 > 1: r1, r2 = 1 - r1, 1 - r2
            a_, b_, c_ = tri[j]; p0 = Vp[a_] * (1 - r1 - r2) + Vp[b_] * r1 + Vp[c_] * r2; n0 = nrm[a_] * (1 - r1 - r2) + nrm[b_] * r1 + nrm[c_] * r2; n0 /= np.linalg.norm(n0)
            # combing direction: short = swept back and down at the sides; bob/long = falls from a side parting
            if hs in ('bob', 'long'): want = np.array([1.0 if p0[0] > 0.012 else -1.0, -1.6, -0.25])
            else: want = np.array([np.sign(p0[0]) * 0.25 * min(1, abs(p0[0]) / 0.05), -0.25 - 0.3 * (p0[1] < ey + 0.04), -1.0])
            flow = want - n0 * np.dot(want, n0); fl = np.linalg.norm(flow); flow = flow / fl if fl > 1e-6 else np.array([0, -1.0, 0])
            if hs in ('bob', 'long'): Lh = float(np.clip(p0[1] - (ey - (0.085 if hs == 'bob' else 0.30)), 0.04, 0.34)) * rg.uniform(0.92, 1.03); wid = 0.009
            else: Lh = rg.uniform(0.02, 0.036) * (0.6 if p0[1] < ey + 0.04 else 1.0); wid = 0.008
            seg = Lh / 6; d = flow; p = p0 + n0 * 0.0015
            lay = rg.uniform(0.012, 0.045 if hs in ('bob', 'long') else 0.025); pts = [p.copy()]
            for k in range(6):
                if hs in ('bob', 'long'): d = d + np.array([0, -0.35, 0]) * (k + 1) / 6
                d = d - n0 * 0.0; d /= np.linalg.norm(d); p = p + d * seg
                q = (p - cen) / rad; qn = np.linalg.norm(q); top = 1 + lay + (0.05 if hs in ('bob', 'long') and p[1] < ey else 0.0)
                if qn < 1 + lay or qn > top: p = cen + q / qn * np.clip(qn, 1 + lay, top) * rad
                q = (p - cen) / rad; n0 = q / np.linalg.norm(q)   # keep the next step on the shell
                if p[2] > ez - 0.02 and p[1] < ey + 0.05 and abs(p[0]) < 0.075: p[0] = math.copysign(0.075, p[0] if p[0] != 0 else 1)   # keep the face clear
                pts.append(p.copy())
            pts = np.array(pts); shade = rg.uniform(0.8, 1.1)
            base_i = len(P_pos)
            for k in range(7):
                dk = pts[min(k + 1, 6)] - pts[max(k - 1, 0)]; dk /= np.linalg.norm(dk) + 1e-9; radial = pts[k] - cen; radial /= np.linalg.norm(radial)
                side = np.cross(dk, radial); side /= np.linalg.norm(side) + 1e-9; w = wid * (1 - 0.6 * k / 6) / 2
                for sgn in (-1, 1):
                    P_pos.append(pts[k] + side * w * sgn); P_uv.append([0.0 if sgn < 0 else 1.0, k / 6]); wv = np.zeros(len(OURS)); wv[2] = 1; P_w.append(wv); P_part.append(spart)
                    P_sh.append(int(np.clip(128 * shade * (0.78 + 0.32 * k / 6), 0, 255)))
                    for u in UNITS: P_m[u].append(np.zeros(3))
            for k in range(6):
                i0 = base_i + k * 2; idx += [i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2]
    # ── beard strands (Dec 26 2026, owner: Tobias "has a pipe and a beard" but the painted beard read as stubble) ──
    # cards grown from the jaw, chin and upper lip, combed down; each card carries its root's face morphs so it moves
    # with the jaw when he talks. beardStyle: "full" (default when beard is true), "short" (close trim), "stubble" (paint only).
    bpart = len(parts) + 2; bst = c.get('beardStyle', 'full')
    if c.get('beard') and bst != 'stubble':
        rg = np.random.default_rng(hashlib_seed(cid + 'beard'))
        def bmask(v):
            x, y, z = Vp[v]; ax = abs(x)
            if headw[v] < 0.85 or z < ez - 0.075 or y > ey - 0.045 or y < ey - 0.15: return False
            if ax > 0.045 and y > ey - 0.06: return False                       # upper cheeks stay clear
            if ax < 0.03 and ey - 0.085 < y < ey - 0.063: return False          # lips stay clear
            return True
        BM = np.array([bmask(v) if VW[v].argmax() == 2 else False for v in range(NV)])
        btri = []; barea = []
        for vi, ti in groups['body']:
            if not all(BM[i] for i in vi): continue
            for t3 in ((0, 1, 2), (0, 2, 3)):
                A = Vp[[vi[k] for k in t3]]; btri.append([vi[k] for k in t3]); barea.append(np.linalg.norm(np.cross(A[1] - A[0], A[2] - A[0])) / 2)
        if btri:
            btri = np.array(btri); barea = np.array(barea)
            hv2 = np.array([i for i in range(NV) if headw[i] > 0.8 and VW[i].argmax() == 2]); kh = cKDTree(Vp[hv2])
            NB = 4200 if bst == 'full' else 2000
            for j in rg.choice(len(btri), NB, p=barea / barea.sum()):
                r1, r2 = rg.random(2)
                if r1 + r2 > 1: r1, r2 = 1 - r1, 1 - r2
                a_, b_, c_ = btri[j]; wts = (1 - r1 - r2, r1, r2)
                p0 = Vp[a_] * wts[0] + Vp[b_] * r1 + Vp[c_] * r2; n0 = nrm[a_] * wts[0] + nrm[b_] * r1 + nrm[c_] * r2; n0 /= np.linalg.norm(n0)
                mustache = p0[1] > ey - 0.063
                want = np.array([np.sign(p0[0]) * (0.5 if mustache else 0.1), -1.0, 0.35 if not mustache else 0.1])
                flow = want - n0 * np.dot(want, n0); flow /= np.linalg.norm(flow) + 1e-9
                chin = p0[1] < ey - 0.1
                Lb = (rg.uniform(0.022, 0.04) if chin else rg.uniform(0.012, 0.022)) if bst == 'full' else rg.uniform(0.006, 0.011)
                if mustache: Lb = rg.uniform(0.008, 0.014)
                seg = Lb / 5; p = p0 + n0 * 0.001; d = flow; pts = [p.copy()]
                for k in range(5):
                    d = d + np.array([0, -0.25, 0]) * (k + 1) / 5; d /= np.linalg.norm(d); p = p + d * seg
                    dd, ii = kh.query(p); v = hv2[ii]; out_ = np.dot(p - Vp[v], nrm[v]); lift = 0.0025 + 0.0012 * k
                    if out_ < lift: p = p + nrm[v] * (lift - out_)
                    pts.append(p.copy())
                pts = np.array(pts); shade = rg.uniform(0.85, 1.12); base_i = len(P_pos); wid = 0.006
                mroot = {u: (units[u][a_] * wts[0] + units[u][b_] * r1 + units[u][c_] * r2) * SC for u in UNITS}
                for k in range(6):
                    dk = pts[min(k + 1, 5)] - pts[max(k - 1, 0)]; dk /= np.linalg.norm(dk) + 1e-9
                    side = np.cross(dk, n0); side /= np.linalg.norm(side) + 1e-9; w = wid * (1 - 0.55 * k / 5) / 2
                    for sgn in (-1, 1):
                        P_pos.append(pts[k] + side * w * sgn); P_uv.append([0.0 if sgn < 0 else 1.0, k / 5]); wv = np.zeros(len(OURS)); wv[2] = 1; P_w.append(wv); P_part.append(bpart)
                        P_sh.append(int(np.clip(128 * shade * (0.8 + 0.3 * k / 5), 0, 255)))
                        for u in UNITS: P_m[u].append(mroot[u])
                for k in range(5):
                    i0 = base_i + k * 2; idx += [i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2]
    P_pos = np.array(P_pos, np.float32); P_uv = np.array(P_uv, np.float32); P_w = np.array(P_w); P_part = np.array(P_part)
    # 4 strongest bones per vertex
    order = np.argsort(-P_w, axis=1)[:, :4]; sw = np.take_along_axis(P_w, order, 1); sw /= np.maximum(sw.sum(1, keepdims=True), 1e-9)
    # ── skin texture ──
    skin = hexrgb(c.get('skin', '#e0b79c'))
    body_q = groups['body']; fuv = []; fval = []
    mag = {k: np.linalg.norm(units[k], axis=1) for k in units}
    lips = np.linalg.norm(unit(['mouth-pursing']), axis=1) + np.linalg.norm(unit(['mouth-eversion']), axis=1)
    lipm = np.clip(lips / (np.percentile(lips[lips > 0], 92) + 1e-9), 0, 1)
    brow = mag['brows']; browm = np.clip(brow / (np.percentile(brow[brow > 0], 80) + 1e-9), 0, 1)
    cheek = mag['smile']; cheekm = np.clip(cheek / (np.percentile(cheek[cheek > 0], 90) + 1e-9), 0, 1)
    lid = mag['blink']; lidm = np.clip(lid / (np.percentile(lid[lid > 0], 85) + 1e-9), 0, 1)
    chin = (Vp[:, 1] > 1.45) & (Vp[:, 2] > 0.02)
    for vi, ti in body_q:
        for tri in ((0, 1, 2), (0, 2, 3)):
            fuv.append(VT[[ti[k] for k in tri]]); fval.append([[lipm[vi[k]], browm[vi[k]], cheekm[vi[k]], lidm[vi[k]], Vp[vi[k], 1], Vp[vi[k], 2], Vp[vi[k], 0], HW[vi[k]]] for k in tri])
    fuv = np.array(fuv); fval = np.array(fval)
    ch = []; filled = None
    for k in range(8):
        im, filled = raster(fuv, fval[:, :, k]); ch.append(im)
    L, B, Ck, Ld, Y, Z, X, HWt = ch
    rgb = np.zeros((TS, TS, 3), np.float32) + skin
    rng = np.random.default_rng(7); noise = rng.normal(0, 1, (TS, TS)).astype(np.float32)
    nz = np.array(Image.fromarray(((noise * 20) + 128).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) - 128
    big = np.array(Image.fromarray(((rng.normal(0, 1, (TS // 16, TS // 16)) * 40) + 128).clip(0, 255).astype(np.uint8)).resize((TS, TS), Image.BICUBIC)).astype(np.float32) - 128
    rgb += (nz * 0.35 + big * 0.12)[..., None] * np.array([1.0, 0.85, 0.8])
    # cheeks and lips warmer, brows hair-coloured, a little shading on the lids
    rgb = rgb * (1 - 0.18 * Ck[..., None]) + Ck[..., None] * 0.18 * np.array([214, 120, 110])
    lipc = np.array([176, 104, 98]) * (1 - c.get('lipstick', 0)) + np.array([168, 64, 76]) * c.get('lipstick', 0)
    lt = np.clip((L - 0.5) * 3, 0, 1)[..., None] * (Y < ey - 0.035)[..., None]; rgb = rgb * (1 - 0.45 * lt) + lt * 0.45 * lipc
    # brows: an arc above each eye, measured in 3D on the face (thick inside, thin at the tail)
    def seg_d(px, py, ax, ay, bx, by):
        vx, vy = bx - ax, by - ay; t = np.clip(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy), 0, 1); return np.hypot(px - ax - t * vx, py - ay - t * vy), t
    bt = np.zeros_like(X); ax_ = np.abs(X)
    pts = [(0.012, ey + 0.018, 0.0042), (0.030, ey + 0.026, 0.0036), (0.048, ey + 0.021, 0.0022), (0.056, ey + 0.014, 0.0012)]
    for (x0, y0, w0), (x1, y1, w1) in zip(pts, pts[1:]):
        dd, tt = seg_d(ax_, Y, x0, y0, x1, y1); ww = w0 + (w1 - w0) * tt; bt = np.maximum(bt, np.clip((ww - dd) / 0.0012, 0, 1))
    bt *= (Z > ez - 0.03); bt = bt[..., None] * c.get('brows', 0.85)
    browc = hexrgb(c.get('browColor', c.get('hair', '#4a3a2a'))) * 0.8
    stripe = (np.clip(noise, -1.5, 1.5)[..., None] * 0.12 + 0.88)
    rgb = rgb * (1 - bt * stripe) + bt * stripe * browc
    lt2 = np.clip((Ld - 0.4) * 2, 0, 1)[..., None]; rgb = rgb * (1 - 0.12 * lt2) + lt2 * 0.12 * np.array([120, 80, 80])
    if c.get('beard'):
        jaw = (Y > ey - 0.135) & (Y < ey - 0.045) & (Z > ez - 0.075)
        side = (ax_ > 0.045) & (Y > ey - 0.06)          # no beard on the upper cheeks
        mouthgap = (ax_ < 0.028) & (Y > ey - 0.083) & (Y < ey - 0.066)   # keep the lower lip clear
        bm = (jaw & ~side & ~mouthgap).astype(np.float32) * (1 - lt[..., 0])
        bm = np.array(Image.fromarray((bm * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))).astype(np.float32) / 255 * 0.85
        bc = hexrgb(c.get('beardColor', c.get('hair', '#5a4a3a'))); dots = (noise > -0.3).astype(np.float32) * 0.7 + 0.3
        rgb = rgb * (1 - bm[..., None] * dots[..., None]) + (bm * dots)[..., None] * bc
    hcol = hexrgb(c.get('hair', '#5a4a3a')) * 0.85; ht = np.clip(HWt, 0, 1)[..., None]; rgb = rgb * (1 - ht) + ht * hcol   # hair-coloured scalp under the strands
    rgb = np.where(filled[..., None], rgb, skin)
    skinTex = dilate(rgb.clip(0, 255), filled, 6).resize((1024, 1024), Image.LANCZOS)
    import io
    def jpg(im, q=88): bb = io.BytesIO(); im.save(bb, 'JPEG', quality=q); return base64.b64encode(bb.getvalue()).decode()
    eye = Image.open(D + 'eyes/materials/' + c.get('eyes', 'brown') + '_eye.png').convert('RGBA').resize((512, 512)); eb = io.BytesIO(); eye.save(eb, 'PNG'); eyePng = base64.b64encode(eb.getvalue()).decode()
    # bones at the posed joints (metres)
    Vq = lbs_arms_down(V) * SC; Vq[:, 1] -= feet
    J = lambda n: (Vq[SK['joints'][n]].mean(0)).tolist()
    bones = {'root': J('spine05____head') if 'spine05____head' in SK['joints'] else J('root____head'), 'spine': J('spine03____head'), 'head': J('neck01____head'),
             'armL': J('upperarm01.L____head'), 'foreL': J('lowerarm01.L____head'), 'armR': J('upperarm01.R____head'), 'foreR': J('lowerarm01.R____head'),
             'thighL': J('upperleg01.L____head'), 'shinL': J('lowerleg01.L____head'), 'thighR': J('upperleg01.R____head'), 'shinR': J('lowerleg01.R____head')}
    for sd in 'LR':
        bones['fingA' + sd] = np.mean([J(f'finger{k}-1.{sd}____head') for k in (2, 3, 4, 5)], 0).tolist()
        bones['fingB' + sd] = np.mean([J(f'finger{k}-2.{sd}____head') for k in (2, 3, 4, 5)], 0).tolist()
    eyeY = float(EP[:, 1].mean())
    out = {'id': cid, 'n': len(P_pos), 'pos': b64(P_pos, '<f4'), 'uv': b64(P_uv, '<f4'), 'idx': b64(np.array(idx), '<u4'), 'part': b64(P_part, '<u1'),
           'si': b64(order, '<u1'), 'sw': b64(sw, '<f4'), 'sh': b64(np.array(P_sh), '<u1'), 'parts': [p[0] for p in parts] + ['eyes', 'strands', 'beard'], 'bones': bones, 'order': OURS,
           'morph': {k: b64(np.array(P_m[k]), '<f4') for k in UNITS}, 'skinTex': jpg(skinTex), 'eyeTex': eyePng, 'eyeY': eyeY,
           'eyeC': EP.mean(0).tolist(), 'look': {k: c[k] for k in c if isinstance(c[k], (str, int, float, bool))}}
    open(f'{OUT}/mh_{cid}.js', 'w').write('window.MHDATA=window.MHDATA||{};MHDATA[' + json.dumps(cid) + ']=' + json.dumps(out) + ';')
    skinTex.save(f'{OUT}/skin_{cid}.jpg'); print(cid, 'verts', len(P_pos), 'tris', len(idx) // 3, 'eyeY', round(eyeY, 3), 'height', round(float(Vp[:, 1].max()), 3))
