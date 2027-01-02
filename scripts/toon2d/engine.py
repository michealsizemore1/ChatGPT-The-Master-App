"""The Calloway Files as a 2D storybook cartoon (owner approved the look Dec 28 2026: "Ok. That's it.").
Draws a whole episode from the same spec.json + tl.json (+ env3d.json voice envelopes) the 3D kit uses, with cairo.
  python3 engine.py EPDIR OUT.mp4            → silent video (24 fps, 1280×720)
  python3 engine.py EPDIR STILLS t1 t2 …     → /tmp/t2d_<t>.png
Look rules (from the owner's notes on the samples): painted backgrounds, warm brown ink, soft shading, arms hanging at the
SIDES, elbows low and a little outward, thin-outlined hands with four fingers and a thumb (never a single raised finger),
springy hands, side-view walks with arms swinging forward/back, props that move continuously, cups lifted by the cup only."""
import sys, os, json, math, random, subprocess
import cairocffi as cairo
import numpy as np, cv2
W, H, FPS = 1280, 720, 24
INK = (0.17, 0.10, 0.08)
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
def ease(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)
def lerp(a, b, k): return a + (b - a) * k
def mix(c1, c2, k): return tuple(lerp(a, b, k) for a, b in zip(c1, c2))
def dark(c, k=0.72): return tuple(v * k for v in c)
def hsh(x): v = math.sin(x * 127.1 + 311.7) * 43758.5453; return v - math.floor(v)
SHADE = [True]
def fillstroke(c, col, lw=5):
    c.set_source_rgb(*col); c.fill_preserve()
    if SHADE[0]:
        x0, y0, x1, y1 = c.fill_extents()
        if x1 - x0 > 14 and y1 - y0 > 14:
            c.save(); c.clip_preserve(); g = cairo.LinearGradient(x0, y0, x1, y1)
            g.add_color_stop_rgba(0, 0.30, 0.12, 0.18, 0.30); g.add_color_stop_rgba(0.45, 0.30, 0.12, 0.18, 0.08); g.add_color_stop_rgba(0.62, 1, 1, 1, 0.0); g.add_color_stop_rgba(1, 1, 0.95, 0.8, 0.16)
            c.set_source(g); c.paint(); c.restore()
    c.set_source_rgb(*INK); c.set_line_width(lw * 0.8); c.stroke()
def ell(c, x, y, rx, ry, rot=0):
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(max(rx, 0.01), max(ry, 0.01)); c.arc(0, 0, 1, 0, 2 * math.pi); c.restore()
def capsule(c, x0, y0, x1, y1, w, col, ink=7):
    for k_, (lw, cl) in enumerate(((w + ink, INK), (w, col))):
        if k_ == 0 and ink <= 0: continue
        c.move_to(x0, y0); c.line_to(x1, y1); c.set_source_rgb(*cl); c.set_line_width(lw); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
def limb(c, pts, w, col, ink=10):
    for lw, cl in ((w + ink, INK), (w, col)):
        c.move_to(*pts[0])
        for p in pts[1:]: c.line_to(*p)
        c.set_source_rgb(*cl); c.set_line_width(lw); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke()
def hand(c, x, y, r, col, ang=0, open_=0.0, thumb=1):
    """four fingers and a thumb, thin outline. local +y runs out of the wrist. open_: 0 relaxed, 1 open, -1 holding"""
    c.save(); c.translate(x, y); c.rotate(ang); k = r / 20; c.scale(k, k)
    pose = 'hold' if open_ < 0 else 'open' if open_ > 0.45 else 'relax'
    spread = {'open': 0.26, 'relax': 0.06, 'hold': 0.03}[pose]; fl = {'open': 17, 'relax': 11, 'hold': 7}[pose]
    fingers = []
    for i in range(4):
        bx = -10 + i * 6.7; a_ = (i - 1.5) * spread; L = fl * (0.86 if i in (0, 3) else 1.0)
        tip = (bx + math.sin(a_) * L, 14 + math.cos(a_) * L)
        if pose != 'open': tip = (tip[0] - thumb * 3, tip[1] - (2 if pose == 'relax' else 4))
        fingers.append((bx, 12, tip[0], tip[1]))
    for f in fingers: capsule(c, *f, 9, col, ink=3)
    c.move_to(-14, -4); c.curve_to(-16, 8, -14, 16, -8, 18); c.line_to(10, 18); c.curve_to(16, 16, 17, 6, 14, -4); c.curve_to(6, -8, -6, -8, -14, -4); c.close_path()
    s0 = SHADE[0]; SHADE[0] = False; fillstroke(c, col, 2.6); SHADE[0] = s0
    for f in fingers: capsule(c, f[0], f[1] + 3, f[0], f[1] + 3.5, 9, col, ink=0)
    tx = -thumb * 13; ta = -thumb * (0.9 if pose == 'open' else 0.45)
    capsule(c, tx, 4, tx + 12 * math.sin(ta), 4 + math.cos(ta) * 12, 8, col, ink=3)
    c.restore()

# ---------------------------------------------------------------- the cast
# cartoon palettes per character (brighter than the 3D tops), picked from each look in spec.json
STYLE = {
    'ca': dict(skin='#f3c6a4', hair='#2a1d18', top='#7b8794', body='coat', scarf='#c8262e', hat='cloche', hatc='#3b3f52', hairs='bob', legs='#2b2b33'),
    'co': dict(skin='#eebc98', hair='#3a2618', top='#2c4a7c', body='uniform', hat='helmet', hatc='#1c2a48', hairs='short', build=1.18, legs='#1c2a48'),
    'he': dict(skin='#f5cfae', hair='#8a3b1e', top='#2f8a4a', body='dress', apron='#f4efe2', hairs='bun', legs='#3a2a2a', h=0.96),
    'fe': dict(skin='#f0c8a8', hair='#1e1a18', top='#4a4a78', body='suit', hat='bowler', hatc='#1e1e24', hairs='short', build=0.9, h=1.05, tash=True, legs='#3a3a5a', tie='#7a1c2c'),
    'ow': dict(skin='#f2c09a', hair='#c27a3a', top='#5f7f3e', body='jumper', hat='flat', hatc='#6a5a44', hairs='short', build=0.92, legs='#4a3e30', freckles=True),
    'fi': dict(skin='#f1c9ad', hair='#8a7a6a', top='#8a5a3a', body='dress', apron=None, hairs='curls', glasses=True, legs='#4a3a2a', h=0.95, collar='#f4efe2'),
    'to': dict(skin='#e8b894', hair='#d8d4cc', top='#6a6a4a', body='coat', hairs='short', beard='#e8e4dc', pipe=True, build=1.15, stoop=True, legs='#3a3a2a', scarf='#4a6a8a'),
    # Episode 2 "The Widow's Clock" (Jan 2 2027)
    'ag': dict(skin='#f2cdb4', hair='#e6e2dc', top='#2e2a36', body='dress', hairs='bun', legs='#221e26', h=0.93, collar='#f4efe2', glasses=True),
    'ru': dict(skin='#f0c6a2', hair='#b07a3a', top='#6a5a44', body='suit', hairs='short', build=0.92, h=1.04, legs='#4a3e30', tie='#2a5a7a'),
    'ir': dict(skin='#f6d2b6', hair='#4a2e1e', top='#5a6e8a', body='dress', hairs='bob', legs='#2e3040', h=0.95, collar='#f8f4ec'),
    'qu': dict(skin='#f0c4a4', hair='#6a5a52', top='#4a3a5a', body='dress', apron='#f4efe2', hairs='curls', legs='#2a2230', h=0.94, build=1.08),
    'am': dict(skin='#e8b894', hair='#cfcac2', top='#7a5a3a', body='jumper', hat='flat', hatc='#4a4a40', hairs='short', glasses=True, tash=True, build=1.02, stoop=True, legs='#3a3428'),
}
EPDIR = ['.']
LIGHTHOUSE = [False]   # set per episode in Ep(): spec 'lighthouse', else True only if a place is a lamp_room or cliff
OPT = {}   # the place being painted: its spec options (tree, sign, lighthouse, weather…)
def look(who): S = dict(STYLE.get(who, {})); S.setdefault('build', 1.0); S.setdefault('h', 1.0); return S

def head(c, P, who, x, y, face):
    S = look(who); m = P.get('talk', 0); bl = P.get('blink', 0); br = P.get('brow', 0); lk = P.get('look', (face * 0.5, 0)); prof = P.get('profile')
    c.save(); c.translate(x, y); c.rotate(P.get('tilt', 0))
    sk = hexc(S['skin']); hr = hexc(S['hair'])
    hs = S['hairs']
    if hs == 'bun': ell(c, -face * 30, -78, 34, 30); fillstroke(c, hr)
    if hs == 'bob' and not S.get('hat'):
        c.move_to(-78, -30); c.curve_to(-92, 40, -60, 70, -20, 62); c.line_to(20, 62); c.curve_to(60, 70, 92, 40, 78, -30); c.close_path(); fillstroke(c, hr)
    if hs == 'bob' and S.get('hat'):
        c.move_to(-78, -30); c.curve_to(-92, 40, -60, 70, -20, 62); c.line_to(20, 62); c.curve_to(60, 70, 92, 40, 78, -30); c.close_path(); fillstroke(c, hr)
    if hs == 'curls':
        for k in range(9): a = k / 8 * math.pi; ell(c, math.cos(a) * 78, -10 - math.sin(a) * 70 + 20, 26, 24); fillstroke(c, hr, 4)
    ell(c, -face * (22 if prof else 66), 4, 13, 18); fillstroke(c, sk, 4.5)   # ear
    c.move_to(0, -88); c.curve_to(62, -88, 78, -30, 76, 10); c.curve_to(74, 60, 40, 84, 0, 86); c.curve_to(-40, 84, -74, 60, -76, 10); c.curve_to(-78, -30, -62, -88, 0, -88); c.close_path(); fillstroke(c, sk, 5.5)
    fx = face * (40 if prof else 18)
    for sx in ((face,) if prof else (-1, 1)): ell(c, fx + sx * (6 if prof else 40), 34, 14, 8); c.set_source_rgba(0.95, 0.45, 0.45, 0.35); c.fill()
    if S.get('freckles'):
        for k in range(6): ell(c, fx + (k - 2.5) * 9 + (k % 2) * 3, 24 + (k % 3) * 4, 2, 2); c.set_source_rgba(0.6, 0.3, 0.15, 0.6); c.fill()
    for sx in ((face,) if prof else (-1, 1)):
        ex = fx + sx * (4 if prof else 24); ey = -12
        if bl < 0.5:
            ell(c, ex, ey, 17, 22); fillstroke(c, (1, 1, 1), 4)
            ell(c, ex + lk[0] * 6, ey + 4 + lk[1] * 5, 7.5, 10); c.set_source_rgb(*INK); c.fill()
            ell(c, ex + lk[0] * 6 - 2.5, ey, 2.6, 3); c.set_source_rgb(1, 1, 1); c.fill()
            if bl > 0: c.save(); ell(c, ex, ey, 17, 22); c.clip(); c.rectangle(ex - 20, ey - 26, 40, 48 * bl * 2); c.set_source_rgb(*sk); c.fill(); c.restore()
        else:
            c.move_to(ex - 15, ey + 2); c.curve_to(ex - 6, ey + 10, ex + 6, ey + 10, ex + 15, ey + 2); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
        by = ey - 30 - br * 9
        c.move_to(ex - 15, by + (3 if sx < 0 else 0) - br * 2 * (1 if sx > 0 else -0.5)); c.line_to(ex + 15, by - (3 if sx > 0 else 0) + br * 2)
        c.set_source_rgb(*(hr if hs != 'short' or who in ('to',) else INK)); c.set_line_width(7); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
    if S.get('glasses'):
        for sx in (-1, 1): ell(c, fx + sx * 24, -12, 24, 24); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
        c.move_to(fx - 2, -14); c.line_to(fx + 2, -14); c.stroke()
    c.move_to(fx + face * 2, 4); c.curve_to(fx + face * 14, 18, fx + face * 10, 24, fx - face * 2, 24); c.set_source_rgb(*INK); c.set_line_width(3.5); c.stroke()
    mx, my = fx, 50; ow, oh = 20 + m * 8, 3 + m * 22
    if S.get('beard'):
        c.move_to(-64, 20); c.curve_to(-70, 90, -30, 130, fx, 132); c.curve_to(30, 130, 70, 90, 64, 20); c.curve_to(40, 40, 20, 34, fx, 38); c.curve_to(-20, 34, -40, 40, -64, 20); c.close_path(); fillstroke(c, hexc(S['beard']), 4.5)
    if m < 0.06:
        sm = P.get('smile', 0.2); c.move_to(mx - 18, my - 2 * sm); c.curve_to(mx - 6, my + 8 * sm, mx + 6, my + 8 * sm, mx + 18, my - 2 * sm); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    else:
        ell(c, mx, my + oh * 0.3, ow, oh); c.set_source_rgb(0.35, 0.05, 0.08); c.fill_preserve(); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
        if m > 0.35:
            c.save(); ell(c, mx, my + oh * 0.3, ow, oh); c.clip(); ell(c, mx, my + oh * 1.05, ow * 0.7, oh * 0.5); c.set_source_rgb(0.9, 0.4, 0.45); c.fill()
            c.rectangle(mx - ow, my + oh * 0.3 - oh, ow * 2, oh * 0.32); c.set_source_rgb(1, 1, 1); c.fill(); c.restore()
    if S.get('tash'):
        c.move_to(mx - 26, my - 6); c.curve_to(mx - 12, my - 18, mx - 2, my - 12, mx, my - 8); c.curve_to(mx + 2, my - 12, mx + 12, my - 18, mx + 26, my - 6); c.curve_to(mx + 10, my - 4, mx, my - 6, mx - 26, my - 6); c.close_path(); fillstroke(c, hr, 3)
    if S.get('beard'):   # moustache over the mouth
        c.move_to(mx - 30, my - 4); c.curve_to(mx - 14, my - 18, mx + 14, my - 18, mx + 30, my - 4); c.curve_to(mx + 10, my - 8, mx - 10, my - 8, mx - 30, my - 4); c.close_path(); fillstroke(c, hexc(S['beard']), 3.5)
    if S.get('pipe') and m < 0.06:
        c.move_to(mx + face * 14, my + 4); c.line_to(mx + face * 46, my + 14); c.set_source_rgb(*INK); c.set_line_width(7); c.stroke()
        c.move_to(mx + face * 40, my + 2); c.line_to(mx + face * 42, my + 26); c.line_to(mx + face * 58, my + 26); c.line_to(mx + face * 60, my + 2); c.close_path(); fillstroke(c, hexc('#3a2414'), 3)
    # hair front / hats
    hat = S.get('hat')
    if hs == 'bob' and not hat:
        c.move_to(-76, -10); c.curve_to(-80, -70, -40, -100, 0, -98); c.curve_to(40, -100, 80, -70, 76, -10); c.curve_to(50, -40, face * 20, -50, -face * 10, -34); c.curve_to(-30, -40, -60, -30, -76, -10); c.close_path(); fillstroke(c, hr)
    elif hs in ('bun', 'curls'):
        c.move_to(-74, -14); c.curve_to(-80, -78, -36, -100, 0, -98); c.curve_to(36, -100, 80, -78, 74, -14); c.curve_to(60, -50, 20, -60, 0, -56); c.curve_to(-20, -60, -60, -50, -74, -14); c.close_path(); fillstroke(c, hr)
    elif hs == 'short' and not hat:
        c.move_to(-76, -20); c.curve_to(-80, -80, -40, -100, 0, -100); c.curve_to(40, -100, 80, -80, 76, -20); c.curve_to(60, -54, -60, -54, -76, -20); c.close_path(); fillstroke(c, hr)
    if hat == 'cloche':
        c.move_to(-90, -30); c.curve_to(-96, -110, 96, -110, 90, -30); c.curve_to(60, -44, -60, -44, -90, -30); c.close_path(); fillstroke(c, hexc(S['hatc']))
        c.move_to(-86, -42); c.curve_to(-40, -54, 40, -54, 86, -42); c.set_source_rgb(*hexc('#c8262e')); c.set_line_width(9); c.stroke()
    elif hat == 'helmet':   # a tall constable's helmet with a badge
        c.move_to(-80, -36); c.curve_to(-84, -110, -40, -170, 0, -172); c.curve_to(40, -170, 84, -110, 80, -36); c.curve_to(40, -46, -40, -46, -80, -36); c.close_path(); fillstroke(c, hexc(S['hatc']))
        ell(c, 0, -176, 12, 9); fillstroke(c, hexc(S['hatc']), 3); ell(c, face * 6, -92, 16, 20); fillstroke(c, hexc('#d8c070'), 3)
        c.move_to(-86, -36); c.curve_to(-40, -26, 40, -26, 86, -36); c.set_source_rgb(*INK); c.set_line_width(6); c.stroke()
    elif hat == 'bowler':
        ell(c, 0, -40, 98, 16); fillstroke(c, hexc(S['hatc'])); c.move_to(-66, -44); c.curve_to(-70, -130, 70, -130, 66, -44); c.close_path(); fillstroke(c, hexc(S['hatc']))
        c.move_to(-66, -56); c.curve_to(-20, -62, 20, -62, 66, -56); c.set_source_rgb(*hexc('#4a3a3a')); c.set_line_width(8); c.stroke()
    elif hat == 'flat':
        c.move_to(-80, -40); c.curve_to(-84, -96, 60, -108, 80, -52); c.curve_to(96, -40, 110 * (1 if face > 0 else -1) * 0 + 0, -34, -80, -40); c.close_path(); fillstroke(c, hexc(S['hatc']))
        c.move_to(face * 30, -44); c.curve_to(face * 80, -48, face * 112, -38, face * 104, -26); c.curve_to(face * 70, -30, face * 40, -32, face * 20, -36); c.close_path(); fillstroke(c, dark(hexc(S['hatc']), 0.8), 4)
    if hs == 'short' and hat:
        for sx in (-1, 1): c.move_to(sx * 76, -36); c.curve_to(sx * 80, -10, sx * 74, 0, sx * 70, 6); c.set_source_rgb(*hr); c.set_line_width(12); c.stroke()
    c.restore()

SPR = {}
def spring(key, target, f=2.6, z=0.62, snap=False):
    if snap or key not in SPR: SPR[key] = (target, (0.0, 0.0)); return target
    p, v = SPR[key]; dt = 1 / FPS; w = 2 * math.pi * f
    ax = w * w * (target[0] - p[0]) - 2 * z * w * v[0]; ay = w * w * (target[1] - p[1]) - 2 * z * w * v[1]
    v = (v[0] + ax * dt, v[1] + ay * dt); p = (p[0] + v[0] * dt, p[1] + v[1] * dt); SPR[key] = (p, v); return p

def person(c, P, who):
    """P: x, y (feet), face, s, sit, walk phase, profile, talk/blink/brow/look/tilt, arms {'L','R'} or {'near','far'} = (dx, dy, open)"""
    S = look(who); x, y, face = P['x'], P['y'], P['face']; s = P.get('s', 1.0) * S['h']; bw = S['build']
    c.save(); c.translate(x, y); c.scale(s, s)
    top = hexc(S['top']); sk = hexc(S['skin']); lg = hexc(S['legs']); shoe = hexc('#1c1416'); prof = bool(P.get('profile')); wk = P.get('walk')
    if wk is not None: c.translate(0, -abs(math.sin(wk)) * 12)
    sit = P.get('sit'); hipy = -170 if sit else -250
    # legs
    if sit:
        for sx in (-1, 1):
            kn = (face * 85 + sx * 14, -175); ft = (face * 95 + sx * 14, -10)
            limb(c, [(sx * 16, -170), kn, ft], 34, lg); ell(c, ft[0] + face * 16, ft[1], 30, 14); fillstroke(c, shoe)
    elif not P.get('nolegs'):
        sp_ = 6 if prof else 22 * bw
        for k, sx in enumerate((-1, 1)):
            ph = (wk or 0) + (0 if k == 0 else math.pi); sw = math.sin(ph) * (40 if wk is not None else 0); lift = max(0, math.cos(ph)) * (26 if wk is not None else 0)
            ft = (sx * sp_ + face * sw, -12 - lift); kn = ((sx * sp_ * 0.9 + ft[0]) / 2 + face * (8 + lift * 0.4), -130 - lift * 0.4)
            limb(c, [(sx * sp_ * 0.9, -250), kn, ft], 34, lg); ell(c, ft[0] + face * 18, ft[1] + 2, 32, 14); fillstroke(c, shoe)
    c.save(); c.translate(0, hipy)
    if S.get('stoop'): c.rotate(face * 0.08)
    arms = P.get('arms', {})
    if prof: draw_arms(c, P, S, face, prof, ('far',), top, sk)
    c.save()
    if prof: c.scale(0.66, 1)
    c.scale(bw, 1)
    body = S['body']; tp = -260
    if body in ('coat',):
        c.move_to(-58, tp); c.curve_to(-80, -140, -96, -40, -92, 20 if sit else 60); c.line_to(92, 20 if sit else 60); c.curve_to(96, -40, 80, -140, 58, tp); c.curve_to(30, tp - 18, -30, tp - 18, -58, tp); c.close_path(); fillstroke(c, top, 6)
        c.move_to(face * 6, tp + 6); c.line_to(face * 2, 50); c.set_source_rgb(*dark(top)); c.set_line_width(5); c.stroke()
        for k in range(3): ell(c, face * 20, tp + 70 + k * 60, 6, 6); fillstroke(c, (0.2, 0.2, 0.24), 3)
    elif body == 'uniform':
        c.move_to(-60, tp); c.curve_to(-78, -150, -84, -60, -80, 10); c.line_to(80, 10); c.curve_to(84, -60, 78, -150, 60, tp); c.curve_to(30, tp - 16, -30, tp - 16, -60, tp); c.close_path(); fillstroke(c, top, 6)
        c.rectangle(-80, -40, 160, 14); fillstroke(c, hexc('#141414'), 3); c.rectangle(-12, -42, 24, 18); fillstroke(c, hexc('#d8c070'), 2)
        for k in range(4): ell(c, 0, tp + 40 + k * 50, 6, 6); fillstroke(c, hexc('#d8c070'), 2)
        c.move_to(-36, tp - 2); c.line_to(0, tp + 22); c.line_to(36, tp - 2); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    elif body in ('suit', 'jumper'):
        c.move_to(-56, tp); c.curve_to(-74, -150, -78, -60, -74, 10); c.line_to(74, 10); c.curve_to(78, -60, 74, -150, 56, tp); c.curve_to(28, tp - 16, -28, tp - 16, -56, tp); c.close_path(); fillstroke(c, top, 6)
        if body == 'suit':
            c.move_to(-26, tp - 4); c.line_to(0, tp + 80); c.line_to(26, tp - 4); c.close_path(); fillstroke(c, (0.95, 0.94, 0.9), 3)
            c.move_to(-4, tp + 6); c.line_to(4, tp + 6); c.line_to(8, tp + 70); c.line_to(0, tp + 82); c.line_to(-8, tp + 70); c.close_path(); fillstroke(c, hexc(S.get('tie', '#7a1c2c')), 3)
            c.move_to(-30, tp - 2); c.line_to(-6, tp + 90); c.move_to(30, tp - 2); c.line_to(6, tp + 90); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
        else:
            for k in range(4): c.move_to(-70, tp + 60 + k * 50); c.line_to(70, tp + 60 + k * 50); c.set_source_rgba(0, 0, 0, 0.15); c.set_line_width(4); c.stroke()
            ell(c, 0, tp + 4, 44, 14); fillstroke(c, dark(top, 0.85), 4)
    else:   # dress
        tp = -250; c.move_to(-54, tp); c.curve_to(-70, -150, -84, -20, -110, 40); c.line_to(110, 40); c.curve_to(84, -20, 70, -150, 54, tp); c.curve_to(26, tp - 16, -26, tp - 16, -54, tp); c.close_path(); fillstroke(c, top, 6)
        if S.get('apron'): c.move_to(-40, -120); c.curve_to(-46, -40, -56, 0, -64, 38); c.line_to(64, 38); c.curve_to(56, 0, 46, -40, 40, -120); c.close_path(); fillstroke(c, hexc(S['apron']), 4.5)
        if S.get('collar'): c.move_to(-36, tp + 2); c.line_to(0, tp + 34); c.line_to(36, tp + 2); c.line_to(0, tp + 14); c.close_path(); fillstroke(c, hexc(S['collar']), 3)
        c.move_to(-36, tp + 4); c.line_to(0, tp + 40); c.line_to(36, tp + 4); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    if S.get('scarf') and body == 'coat':
        sc = hexc(S['scarf']); c.move_to(-46, tp - 4); c.curve_to(-30, tp + 26, 30, tp + 26, 46, tp - 4); c.line_to(42, tp - 22); c.curve_to(20, tp - 6, -20, tp - 6, -42, tp - 22); c.close_path(); fillstroke(c, sc, 5)
        limb(c, [(face * 26, tp + 16), (face * 34, tp + 70), (face * 44, tp + 130)], 17, sc, ink=9)
    c.restore()
    draw_arms(c, P, S, face, prof, ('near',) if prof else ('L', 'R'), top, sk)
    head(c, P, who, face * (14 if prof else 6), -330 + P.get('hdy', 0) + (14 if S.get('stoop') else 0), face)
    c.restore(); c.restore()

def draw_arms(c, P, S, face, prof, which, top, sk):
    bw = S['build']; sh = {'L': (-face * 68 * bw, -232), 'R': (face * 68 * bw, -232), 'near': (face * 6, -232), 'far': (-face * 2, -238)}
    L1 = L2 = 86
    for side in which:
        a = P.get('arms', {}).get(side, (0, 168, 0)); sp = sh[side]
        dx, dy = (a[0] * (1 if sp[0] > 0 else -1) if side in ('L', 'R') else a[0]), a[1]; d = math.hypot(dx, dy) or 1   # L/R targets point outward
        if d > L1 + L2 - 2: dx, dy = dx * (L1 + L2 - 2) / d, dy * (L1 + L2 - 2) / d; d = L1 + L2 - 2
        ang = math.atan2(dy, dx); off = math.acos(max(-1, min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))))
        cands = [(sp[0] + L1 * math.cos(ang + g * off), sp[1] + L1 * math.sin(ang + g * off)) for g in (1, -1)]
        out_ = (1 if sp[0] > 0 else -1) if not prof else -face
        midx = sp[0] + dx / 2; el = max(cands, key=lambda e: e[1] + out_ * (e[0] - midx) * (1.5 if dy > 140 else 0.3))   # a hanging arm bends outward, never in; a raised forearm keeps the elbow low
        hd = (sp[0] + dx, sp[1] + dy); col = top if side != 'far' else dark(top)
        limb(c, [sp, el, hd], 32, col)
        hand(c, hd[0], hd[1], 21, sk if side != 'far' else dark(sk, 0.85), ang=math.atan2(hd[1] - el[1], hd[0] - el[0]) - math.pi / 2, open_=a[2], thumb=(-out_ if not prof else face))

# talking gestures: each speaker moves in phrases (style 0–4 from the cast look), arms come back to the sides between them
GPOSE = {'rest': ((4, 180, 0.0), (4, 180, 0.0)), 'R': ((34, 168, 0.8), (4, 180, 0.0)), 'L': ((4, 180, 0.0), (34, 168, 0.8)),   # x = outward from that shoulder; small hand moves low by the side only
         'both': ((26, 172, 0.5), (26, 172, 0.5)), 'together': ((4, 180, 0.0), (4, 180, 0.0)), 'beat': ((20, 174, 0.4), (4, 180, 0.0))}
GW = [[5, 1, 2, 1, 1], [2, 2, 4, 1, 1], [1, 4, 1, 2, 2], [2, 1, 1, 4, 2], [3, 3, 1, 1, 2]]
def gesture_arms(who, t, talking, gest):
    if not talking: R, L = GPOSE['rest']
    else:
        s = hsh(len(who) * 3.3 + ord(who[0])) * 10; per = 2.2 + (s % 1.5); q = (t + s) / per; ph = math.floor(q); fr = q - ph
        r = hsh(ph * 7.13 + s); Wt = GW[gest % 5]; tot = sum(Wt); acc = 0; k = 0
        for k in range(5):
            acc += Wt[k] / tot
            if r < acc: break
        name = ['R', 'L', 'both', 'together', 'beat'][k]
        env = math.sin(math.pi * min(1, fr * 1.15)) if fr < 0.87 else 0
        R0, L0 = GPOSE['rest']; R1, L1 = GPOSE[name]
        R = tuple(lerp(a, b, env) for a, b in zip(R0, R1)); L = tuple(lerp(a, b, env) for a, b in zip(L0, L1))
    br = 3 * math.sin(t * 1.7 + len(who))
    pr = spring(who + 'R', (R[0], R[1] + br)); pl = spring(who + 'L', (L[0], L[1] + br))
    return {'R': (pr[0], pr[1], R[2]), 'L': (pl[0], pl[1], L[2])}
def blink(t, seed): p = (t + seed * 1.7) % (3.1 + seed % 1.3); return 1 if p < 0.12 else 0

# ---------------------------------------------------------------- places (painted once, details drawn live)
STARS = [(random.Random(k).random(), random.Random(k + 99).random()) for k in range(90)]
BGX, BGY, BGW, BGH, BGS = -400, -200, 2800, 1500, 1.4
def paint(draw):
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, int(BGW * BGS), int(BGH * BGS)); c = cairo.Context(surf)
    c.scale(BGS, BGS); c.translate(-BGX, -BGY); c.set_line_join(cairo.LINE_JOIN_ROUND); draw(c); surf.flush()
    a = np.frombuffer(surf.get_data(), np.uint8).reshape(surf.get_height(), surf.get_stride() // 4, 4)[:, :surf.get_width(), :3].copy()
    h0, w0 = a.shape[:2]; sm = cv2.resize(a, (w0 // 3, h0 // 3), interpolation=cv2.INTER_AREA)
    sty = cv2.resize(cv2.stylization(sm, sigma_s=25, sigma_r=0.3), (w0, h0), interpolation=cv2.INTER_CUBIC)
    p = cv2.addWeighted(sty, 0.7, a, 0.3, 0); rng = np.random.default_rng(7)
    n = cv2.resize(cv2.GaussianBlur(rng.normal(0, 1, (h0 // 2, w0 // 2)).astype(np.float32), (0, 0), 1.2), (w0, h0))
    st = cv2.resize(cv2.GaussianBlur(rng.normal(0, 1, (h0 // 4, w0 // 4)).astype(np.float32), (31, 3), 0), (w0, h0)) * 3
    p = np.clip(p.astype(np.float32) * (1 + 0.04 * n + 0.025 * st)[..., None], 0, 255).astype(np.uint8)
    out = np.zeros((h0, w0, 4), np.uint8); out[..., :3] = p; out[..., 3] = 255; buf = bytearray(out.tobytes())
    return (cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_RGB24, w0, h0, w0 * 4), buf)

def sky(c, top, bot, y1=880):
    g = cairo.LinearGradient(0, BGY, 0, y1); g.add_color_stop_rgb(0, *hexc(top)); g.add_color_stop_rgb(1, *hexc(bot)); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
def lighthouse(c, x, base, h, lit=True):
    c.move_to(x - 70, base); c.line_to(x - 46, base - h); c.line_to(x + 46, base - h); c.line_to(x + 70, base); c.close_path(); fillstroke(c, (0.96, 0.95, 0.92), 6)
    for k in range(3):
        y0 = base - h * (0.2 + k * 0.28); y1 = y0 - h * 0.12; f0 = 70 - (base - y0) / h * 24; f1 = 70 - (base - y1) / h * 24
        c.move_to(x - f0, y0); c.line_to(x - f1, y1); c.line_to(x + f1, y1); c.line_to(x + f0, y0); c.close_path(); fillstroke(c, hexc('#c8262e'), 4)
    c.rectangle(x - 54, base - h - 16, 108, 16); fillstroke(c, hexc('#2a2a2a'), 4)
    c.rectangle(x - 38, base - h - 76, 76, 60); fillstroke(c, hexc('#ffe9a0') if lit else hexc('#2a3040'), 5)
    for dx in (-13, 13): c.move_to(x + dx, base - h - 76); c.line_to(x + dx, base - h - 16); c.set_source_rgb(*INK); c.set_line_width(3); c.stroke()
    c.move_to(x - 50, base - h - 76); c.line_to(x, base - h - 120); c.line_to(x + 50, base - h - 76); c.close_path(); fillstroke(c, hexc('#2a2a2a'), 5)
    c.rectangle(x - 16, base - 70, 32, 70); fillstroke(c, hexc('#5a3a22'), 4)

def P_cliff(c, dawn=False):
    if dawn: sky(c, '#3a4a8a', '#f2a65a')
    else: sky(c, '#0b1436', '#2c3f7a')
    if dawn:
        g = cairo.RadialGradient(1700, 760, 30, 1700, 760, 900); g.add_color_stop_rgba(0, 1, 0.85, 0.5, 0.9); g.add_color_stop_rgba(1, 1, 0.6, 0.3, 0); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
        ell(c, 1700, 790, 90, 90); c.set_source_rgb(1, 0.85, 0.5); c.fill()
    else:
        for k, (a, b) in enumerate(STARS): ell(c, BGX + a * BGW, BGY + b * 700, 2 + (k % 3), 2 + (k % 3)); c.set_source_rgba(1, 1, 0.9, 0.8); c.fill()
        ell(c, 300, 60, 50, 50); c.set_source_rgb(0.95, 0.95, 0.85); c.fill()
    # sea
    c.rectangle(BGX, 760, BGW, 600); c.set_source_rgb(*hexc('#f0b080' if dawn else '#1a2a52')); c.fill()
    for k in range(40):
        y = 790 + (k % 8) * 40; x = BGX + (k * 173) % BGW; c.move_to(x, y); c.curve_to(x + 30, y - 10, x + 60, y - 10, x + 90, y); c.set_source_rgba(1, 1, 1, 0.25); c.set_line_width(4); c.stroke()
    # cliff with snow
    c.move_to(BGX, 1300); c.line_to(BGX, 700); c.curve_to(300, 640, 700, 560, 1100, 560); c.curve_to(1400, 560, 1600, 640, 1700, 860); c.line_to(1800, 1300); c.close_path(); fillstroke(c, hexc('#4a4a5a' if not dawn else '#6a5a5a'), 6)
    c.move_to(BGX, 720); c.curve_to(300, 660, 700, 580, 1100, 580); c.curve_to(1400, 580, 1560, 650, 1640, 760); c.curve_to(1400, 640, 1000, 610, 700, 640); c.curve_to(400, 680, 100, 720, BGX, 760); c.close_path(); fillstroke(c, (0.95, 0.96, 1.0), 4)
    lighthouse(c, 1150, 590, 380, True)
    c.move_to(BGX, 1300); c.line_to(BGX, 900); c.curve_to(200, 860, 600, 840, 1000, 880); c.line_to(1100, 1300); c.close_path(); fillstroke(c, (0.93, 0.95, 1.0), 5)   # snowy path in front
def P_cottage(c):
    sky(c, '#0b1436', '#2c3f7a')
    for k, (a, b) in enumerate(STARS): ell(c, BGX + a * BGW, BGY + b * 600, 2, 2); c.set_source_rgba(1, 1, 0.9, 0.7); c.fill()
    c.move_to(BGX, 600); c.curve_to(400, 420, 900, 380, 1300, 460); c.line_to(2400, 520); c.line_to(2400, 1300); c.line_to(BGX, 1300); c.close_path(); fillstroke(c, hexc('#3a3e52'), 5)
    if OPT.get('lighthouse'): lighthouse(c, 1700, 470, 240, True)
    c.rectangle(BGX, 760, BGW, 600); fillstroke(c, (0.93, 0.95, 1.0), 4)
    c.rectangle(500, 420, 760, 380); fillstroke(c, hexc('#8a7a6a'), 6)
    for k in range(40): c.rectangle(500 + (k % 10) * 76 + (k // 10 % 2) * 30, 430 + (k // 10) * 90, 60, 30); c.set_source_rgba(0, 0, 0, 0.08); c.fill()
    c.move_to(460, 430); c.line_to(880, 230); c.line_to(1300, 430); c.close_path(); fillstroke(c, hexc('#3a2a2a'), 6)
    c.move_to(470, 432); c.line_to(880, 250); c.line_to(1290, 432); c.line_to(1250, 450); c.line_to(880, 280); c.line_to(510, 450); c.close_path(); fillstroke(c, (0.95, 0.96, 1.0), 4)
    c.rectangle(1080, 250, 60, 120); fillstroke(c, hexc('#6a5a4a'), 5)
    for wx in (580, 1060): c.rectangle(wx, 520, 120, 110); fillstroke(c, hexc('#ffd27a'), 5); c.move_to(wx + 60, 520); c.line_to(wx + 60, 630); c.move_to(wx, 575); c.line_to(wx + 120, 575); c.set_source_rgb(*INK); c.set_line_width(5); c.stroke()
    c.rectangle(820, 600, 110, 200); fillstroke(c, hexc('#5a2e1a'), 5); ell(c, 905, 700, 6, 6); fillstroke(c, hexc('#d8c070'), 2)
    sign = OPT.get('sign', ["THE GULL'S", 'REACH INN'])
    if sign:
        c.rectangle(360, 470, 16, 330); fillstroke(c, hexc('#3e2a1a'), 4); c.rectangle(300, 500, 200, 90); fillstroke(c, hexc('#2f4a3a'), 5)
        c.select_font_face('DejaVu Serif', 0, 1); c.set_font_size(26)
        for k, tx in enumerate(sign[:2]): e = c.text_extents(tx); c.move_to(400 - e[4] / 2, 535 + k * 35); c.set_source_rgb(0.95, 0.85, 0.5); c.show_text(tx)
    for wx in (580, 1060): g = cairo.RadialGradient(wx + 60, 600, 10, wx + 60, 700, 260); g.add_color_stop_rgba(0, 1, 0.8, 0.4, 0.35); g.add_color_stop_rgba(1, 1, 0.8, 0.4, 0); c.rectangle(BGX, 500, BGW, 500); c.set_source(g); c.fill()
def P_townhouse(c):
    sky(c, '#0b1436', '#2c3f7a')
    for k, (a, b) in enumerate(STARS): ell(c, BGX + a * BGW, BGY + b * 600, 2, 2); c.set_source_rgba(1, 1, 0.9, 0.7); c.fill()
    c.rectangle(BGX, 640, BGW, 300); c.set_source_rgb(*hexc('#14224a')); c.fill()   # the sea behind
    for k in range(30): y = 660 + (k % 6) * 30; x = BGX + (k * 197) % BGW; c.move_to(x, y); c.curve_to(x + 30, y - 8, x + 60, y - 8, x + 90, y); c.set_source_rgba(1, 1, 1, 0.2); c.set_line_width(4); c.stroke()
    for hx, hw, top, col in ((-260, 420, 330, '#5a4a5a'), (1500, 380, 360, '#4a5a5a'), (1900, 500, 300, '#5a4a40')):   # neighbours
        c.rectangle(hx, top, hw, 880 - top); fillstroke(c, hexc(col), 5); c.move_to(hx - 20, top); c.line_to(hx + hw / 2, top - 120); c.line_to(hx + hw + 20, top); c.close_path(); fillstroke(c, hexc('#2a2430'), 5)
        for j in range(2):
            for i in range(2): c.rectangle(hx + 60 + i * (hw - 190), top + 80 + j * 190, 70, 100); fillstroke(c, hexc('#ffd27a') if (i + j) % 2 else hexc('#2a3040'), 4)
    c.rectangle(660, 140, 520, 740); fillstroke(c, hexc('#8a6a5a'), 6)   # Pell House, tall and narrow
    for k in range(60): c.rectangle(660 + (k % 8) * 66 + (k // 8 % 2) * 30, 150 + (k // 8) * 92, 50, 26); c.set_source_rgba(0, 0, 0, 0.07); c.fill()
    c.move_to(630, 150); c.line_to(920, -40); c.line_to(1210, 150); c.close_path(); fillstroke(c, hexc('#2e2430'), 6)
    c.move_to(640, 152); c.line_to(920, -20); c.line_to(1200, 152); c.line_to(1170, 168); c.line_to(920, 10); c.line_to(670, 168); c.close_path(); fillstroke(c, (0.95, 0.96, 1.0), 4)
    c.rectangle(1040, -20, 56, 110); fillstroke(c, hexc('#6a5a4a'), 5)
    for j in range(3):
        for i in range(2):
            wx = 720 + i * 300; wy = 210 + j * 180; lit = (j, i) in ((0, 1), (2, 0), (2, 1))
            c.rectangle(wx, wy, 100, 130); fillstroke(c, hexc('#ffd27a') if lit else hexc('#2a3040'), 5)
            c.move_to(wx + 50, wy); c.line_to(wx + 50, wy + 130); c.move_to(wx, wy + 65); c.line_to(wx + 100, wy + 65); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
            c.rectangle(wx - 10, wy + 130, 120, 12); fillstroke(c, (0.95, 0.96, 1.0), 3)
    c.rectangle(860, 730, 120, 150); fillstroke(c, hexc('#2a3a2a'), 5); c.arc(920, 730, 60, math.pi, 0); c.close_path(); fillstroke(c, hexc('#ffd27a'), 4)
    c.rectangle(830, 870, 180, 20); fillstroke(c, hexc('#8a8a8a'), 3)
    for lx in (560, 1300):   # quay lamps
        c.rectangle(lx, 560, 14, 320); fillstroke(c, hexc('#2a2a2a'), 4); c.rectangle(lx - 18, 520, 50, 50); fillstroke(c, hexc('#ffe9a0'), 4)
        g = cairo.RadialGradient(lx + 7, 545, 10, lx + 7, 545, 300); g.add_color_stop_rgba(0, 1, 0.9, 0.6, 0.4); g.add_color_stop_rgba(1, 1, 0.9, 0.6, 0); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
    c.rectangle(BGX, 880, BGW, 420); fillstroke(c, (0.93, 0.95, 1.0), 4)
    for wx, wy in ((720, 390), (1020, 390), (720, 570), (1020, 570)): g = cairo.RadialGradient(wx + 50, wy + 60, 10, wx + 50, wy + 60, 240); g.add_color_stop_rgba(0, 1, 0.8, 0.4, 0.18); g.add_color_stop_rgba(1, 1, 0.8, 0.4, 0); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
def P_pub(c):
    g = cairo.LinearGradient(0, 0, 0, 900); g.add_color_stop_rgb(0, *hexc('#6e3a28')); g.add_color_stop_rgb(1, *hexc('#a4583a')); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
    R = random.Random(3)
    for k in range(-8, 44):
        x0 = k * 64; tone = R.uniform(-0.06, 0.06); c.rectangle(x0, 74, 64, 640); c.set_source_rgba(0.5 + tone, 0.25 + tone, 0.12, 0.10); c.fill()
        c.rectangle(x0, -200, 8, 1100); c.set_source_rgba(1, 0.85, 0.6, 0.06); c.fill()
    for bx in (150, 820, 1500): c.rectangle(bx, -200, 40, 1100); c.set_source_rgb(*hexc('#4a2414')); c.fill()
    c.rectangle(BGX, 40, BGW, 34); fillstroke(c, hexc('#4a2414'), 4)
    wx, wy, ww, wh = 300, 180, 300, 330
    c.rectangle(wx - 16, wy - 16, ww + 32, wh + 32); fillstroke(c, hexc('#5a2e1a'), 6)
    gw = cairo.LinearGradient(0, wy, 0, wy + wh); gw.add_color_stop_rgb(0, *hexc('#13204a')); gw.add_color_stop_rgb(1, *hexc('#2c3f7a')); c.rectangle(wx, wy, ww, wh); c.set_source(gw); c.fill()
    c.move_to(wx, wy + wh - 60); c.curve_to(wx + 80, wy + wh - 110, wx + 160, wy + wh - 40, wx + ww, wy + wh - 90); c.line_to(wx + ww, wy + wh); c.line_to(wx, wy + wh); c.close_path(); c.set_source_rgb(*hexc('#dfe8ff')); c.fill()
    c.move_to(wx + ww / 2, wy); c.line_to(wx + ww / 2, wy + wh); c.move_to(wx, wy + wh / 2); c.line_to(wx + ww, wy + wh / 2); c.set_source_rgb(*hexc('#5a2e1a')); c.set_line_width(12); c.stroke()
    c.rectangle(1300, 250, 520, 18); fillstroke(c, hexc('#5a2e1a'), 4)
    for k, colr in enumerate(['#2e7d4f', '#8c2f39', '#c9a227', '#2e5d8c', '#6b3fa0', '#2e7d4f', '#b8662c']):
        bx = 1330 + k * 68; c.move_to(bx, 250); c.line_to(bx, 190); c.curve_to(bx, 172, bx + 10, 170, bx + 10, 150); c.line_to(bx + 22, 150); c.curve_to(bx + 22, 170, bx + 32, 172, bx + 32, 190); c.line_to(bx + 32, 250); c.close_path(); fillstroke(c, hexc(colr), 4)
    c.rectangle(BGX, 712, BGW, 168); c.set_source_rgb(*hexc('#5e2e18')); c.fill()
    for k in range(-4, 24): c.rectangle(k * 130 + 14, 730, 104, 130); fillstroke(c, hexc('#6c3820'), 4)
    c.rectangle(BGX, 704, BGW, 16); fillstroke(c, hexc('#3e1c0c'), 4)
    c.rectangle(1240, 520, 700, 60); fillstroke(c, hexc('#7a3c1e'), 6); c.rectangle(1260, 580, 660, 300); fillstroke(c, hexc('#5c2a14'), 6)
    for k in range(5): c.rectangle(1290 + k * 128, 620, 96, 220); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    for i in range(9): c.move_to(40 + i * 22, 90); c.curve_to(60 + i * 20, 200, 30 + i * 24, 300, 50 + i * 22, 420); c.set_source_rgba(0.85, 0.75, 0.55, 0.7); c.set_line_width(2.5); c.stroke()
    for (fx_, fy_, col_) in ((70, 150, '#d9482f'), (160, 260, '#f0b429'), (210, 170, '#d9482f'), (110, 360, '#2f7bd9')): ell(c, fx_, fy_, 18, 18); fillstroke(c, hexc(col_), 4)
    c.rectangle(1040, 300, 170, 120); fillstroke(c, hexc('#3d1e10'), 6); c.rectangle(1052, 312, 146, 96); fillstroke(c, hexc('#4c6e8c'), 3)
    c.arc(2010, 380, 70, 0, 7); c.set_source_rgb(*hexc('#8a5a2c')); c.set_line_width(10); c.stroke()
    for k in range(8): a = k * math.pi / 4; capsule(c, 2010, 380, 2010 + math.cos(a) * 98, 380 + math.sin(a) * 98, 8, hexc('#8a5a2c'))
    c.move_to(980, -200); c.line_to(980, 120); c.set_source_rgb(*INK); c.set_line_width(5); c.stroke()
    c.move_to(930, 170); c.line_to(950, 120); c.line_to(1010, 120); c.line_to(1030, 170); c.close_path(); fillstroke(c, hexc('#2f6b4a'), 5); ell(c, 980, 176, 22, 12); fillstroke(c, (1, 0.95, 0.7), 4)
    c.rectangle(BGX, 880, BGW, 420); fillstroke(c, hexc('#8a4a24'), 6)
    for k in range(-6, 40): c.move_to(k * 90, 880); c.line_to(k * 90 - 200, 1300); c.set_source_rgba(0, 0, 0, 0.25); c.set_line_width(4); c.stroke()
    lp = cairo.RadialGradient(990, 600, 20, 990, 600, 900); lp.add_color_stop_rgba(0, 1, 0.85, 0.5, 0.3); lp.add_color_stop_rgba(1, 0.1, 0.02, 0.02, 0.35); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(lp); c.fill()
def P_parlour(c):
    g = cairo.LinearGradient(0, 0, 0, 900); g.add_color_stop_rgb(0, *hexc('#2e4a3a')); g.add_color_stop_rgb(1, *hexc('#4a6a52')); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
    for k in range(-8, 40):
        for j in range(8): ell(c, k * 80 + (j % 2) * 40, j * 90 + 20, 10, 14); c.set_source_rgba(0.9, 0.8, 0.5, 0.14); c.fill()
    c.rectangle(BGX, 690, BGW, 190); c.set_source_rgb(*hexc('#4a2a1a')); c.fill()
    for k in range(-4, 24): c.rectangle(k * 130 + 14, 706, 104, 150); fillstroke(c, hexc('#5a3420'), 4)
    # fireplace
    c.rectangle(820, 420, 420, 460); fillstroke(c, hexc('#8a4a34'), 6)
    for k in range(18): c.rectangle(820 + (k % 6) * 70, 420 + (k // 6) * 40, 70, 40); c.set_source_rgba(0, 0, 0, 0.12); c.set_line_width(2); c.stroke()
    c.rectangle(790, 400, 480, 30); fillstroke(c, hexc('#3e2414'), 5)
    c.rectangle(900, 560, 260, 320); fillstroke(c, hexc('#1a0e0a'), 5)
    c.rectangle(980, 330, 70, 70); fillstroke(c, hexc('#6a4a2a'), 4); ell(c, 1015, 360, 24, 24); fillstroke(c, (0.96, 0.94, 0.88), 3)
    c.move_to(1015, 360); c.line_to(1015, 344); c.move_to(1015, 360); c.line_to(1027, 366); c.set_source_rgb(*INK); c.set_line_width(3); c.stroke()
    # window
    wx, wy, ww, wh = 280, 160, 320, 380
    c.rectangle(wx - 16, wy - 16, ww + 32, wh + 32); fillstroke(c, hexc('#3e2414'), 6)
    gw = cairo.LinearGradient(0, wy, 0, wy + wh); gw.add_color_stop_rgb(0, *hexc('#13204a')); gw.add_color_stop_rgb(1, *hexc('#2c3f7a')); c.rectangle(wx, wy, ww, wh); c.set_source(gw); c.fill()
    c.move_to(wx + ww / 2, wy); c.line_to(wx + ww / 2, wy + wh); c.move_to(wx, wy + wh / 2); c.line_to(wx + ww, wy + wh / 2); c.set_source_rgb(*hexc('#3e2414')); c.set_line_width(12); c.stroke()
    for sx in (wx - 80, wx + ww + 10): c.rectangle(sx, wy - 30, 70, wh + 80); fillstroke(c, hexc('#8a1c2a'), 5)
    if OPT.get('tree', True): P_tree(c)
    P_parlour2(c)
def P_tree(c):
    c.move_to(1700, 860); c.line_to(1580, 860); c.line_to(1700, 300); c.line_to(1820, 860); c.close_path(); fillstroke(c, hexc('#1e5a32'), 6)
    for k in range(4): y0 = 400 + k * 120; c.move_to(1700 - (y0 - 300) * 0.22, y0); c.line_to(1700 + (y0 - 300) * 0.22, y0 + 20); c.set_source_rgb(*hexc('#c8a83a')); c.set_line_width(5); c.stroke()
    c.rectangle(1660, 860, 80, 30); fillstroke(c, hexc('#6a3a1a'), 4)
def P_parlour2(c):
    if not OPT.get('tree', True):   # no Christmas tree: a writing desk with a lamp and the ink bottle instead
        c.rectangle(1560, 640, 300, 22); fillstroke(c, hexc('#6a3a1e'), 5)
        for dx in (1575, 1825): c.rectangle(dx, 662, 20, 218); fillstroke(c, hexc('#5a2e16'), 4)
        c.rectangle(1600, 662, 220, 70); fillstroke(c, hexc('#5a2e16'), 4); ell(c, 1710, 697, 8, 8); fillstroke(c, hexc('#d8c070'), 2)
        c.rectangle(1620, 624, 110, 16); fillstroke(c, (0.96, 0.93, 0.84), 3)
        c.rectangle(1760, 604, 30, 36); fillstroke(c, hexc('#5b2a86'), 3); c.rectangle(1768, 594, 14, 12); fillstroke(c, hexc('#2a2a2a'), 2)
        c.move_to(1700, 560); c.line_to(1740, 630); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
        c.rectangle(1660, 470, 60, 70); fillstroke(c, hexc('#d8c070'), 4); c.rectangle(1684, 540, 12, 90); fillstroke(c, hexc('#8a6a2a'), 3)
        g = cairo.RadialGradient(1690, 500, 10, 1690, 500, 380); g.add_color_stop_rgba(0, 1, 0.85, 0.5, 0.35); g.add_color_stop_rgba(1, 1, 0.85, 0.5, 0); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
        c.rectangle(1520, 130, 240, 300); fillstroke(c, hexc('#8a6a2a'), 8); c.rectangle(1545, 155, 190, 250); fillstroke(c, hexc('#3a4a5a'), 3)   # a seascape
        c.move_to(1545, 330); c.curve_to(1600, 310, 1680, 340, 1735, 320); c.line_to(1735, 405); c.line_to(1545, 405); c.close_path(); fillstroke(c, hexc('#2a3a5a'), 3)
    # armchairs
    for ax in (520, 1420):
        c.move_to(ax - 90, 880); c.line_to(ax - 90, 720); c.curve_to(ax - 90, 640, ax + 90, 640, ax + 90, 720); c.line_to(ax + 90, 880); c.close_path(); fillstroke(c, hexc('#8a2a2a'), 6)
        c.rectangle(ax - 110, 760, 40, 120); fillstroke(c, hexc('#7a2222'), 5); c.rectangle(ax + 70, 760, 40, 120); fillstroke(c, hexc('#7a2222'), 5)
    c.rectangle(BGX, 880, BGW, 420); fillstroke(c, hexc('#6a3a22'), 6)
    c.save(); c.translate(1030, 1080); c.scale(1, 0.3); c.arc(0, 0, 560, 0, 7); c.restore(); fillstroke(c, hexc('#7a2430'), 5)
    c.rectangle(880, 868, 300, 18); fillstroke(c, hexc('#5a3a2a'), 4)   # hearth stone
    lp = cairo.RadialGradient(1030, 700, 30, 1030, 700, 1000); lp.add_color_stop_rgba(0, 1, 0.7, 0.4, 0.28); lp.add_color_stop_rgba(1, 0.05, 0.02, 0.02, 0.4); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(lp); c.fill()
def P_lamp(c):
    sky(c, '#0b1436', '#24346a')
    for k, (a, b) in enumerate(STARS): ell(c, BGX + a * BGW, BGY + b * 900, 2, 2); c.set_source_rgba(1, 1, 0.9, 0.7); c.fill()
    for k in range(-3, 9): c.rectangle(k * 300, -200, 26, 1100); fillstroke(c, hexc('#2a2a32'), 4)   # window bars
    c.rectangle(BGX, 380, BGW, 22); fillstroke(c, hexc('#2a2a32'), 4)
    c.rectangle(BGX, 690, BGW, 190); fillstroke(c, hexc('#3a3a44'), 6)
    c.rectangle(BGX, 880, BGW, 420); fillstroke(c, hexc('#5a5a62'), 6)
    for k in range(-6, 40): c.move_to(k * 90, 880); c.line_to(k * 90 - 120, 1300); c.set_source_rgba(0, 0, 0, 0.2); c.set_line_width(3); c.stroke()
    c.rectangle(1500, 700, 260, 24); fillstroke(c, hexc('#6a4a2a'), 5)   # desk with the log
    for dx in (1510, 1730): c.rectangle(dx, 724, 18, 160); fillstroke(c, hexc('#5a3a1a'), 4)
    c.rectangle(1560, 680, 140, 22); fillstroke(c, (0.95, 0.92, 0.82), 3)
def P_lens(c, lit):   # the great lens, drawn live (it lights)
    x, y = 1020, 520; col = hexc('#ffe9a0') if lit else hexc('#8aa0b8')
    c.rectangle(x - 150, y + 170, 300, 190); fillstroke(c, hexc('#3a3a44'), 6)
    c.move_to(x - 120, y + 170); c.line_to(x - 140, y - 170); c.line_to(x + 140, y - 170); c.line_to(x + 120, y + 170); c.close_path(); fillstroke(c, col, 6)
    for k in range(7): yy = y - 150 + k * 46; c.move_to(x - 132 + k * 2, yy); c.line_to(x + 132 - k * 2, yy); c.set_source_rgba(1, 1, 1, 0.6); c.set_line_width(4); c.stroke()
    ell(c, x, y, 50, 60); c.set_source_rgba(1, 1, 1, 0.5 if lit else 0.2); c.fill()
    if lit: g = cairo.RadialGradient(x, y, 20, x, y, 520); g.add_color_stop_rgba(0, 1, 0.95, 0.7, 0.55); g.add_color_stop_rgba(1, 1, 0.9, 0.6, 0); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
def P_cellar(c):
    g = cairo.LinearGradient(0, 0, 0, 900); g.add_color_stop_rgb(0, *hexc('#3a3a44')); g.add_color_stop_rgb(1, *hexc('#55555e')); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
    R = random.Random(5)
    for j in range(14):
        for k in range(-4, 22): c.rectangle(k * 140 + (j % 2) * 70, -180 + j * 76, 134, 70); c.set_source_rgba(0.3 + R.uniform(-.05, .05), 0.3, 0.34, 0.5); c.fill_preserve(); c.set_source_rgba(0.1, 0.1, 0.12, 0.6); c.set_line_width(4); c.stroke()
    for k in range(12):   # spiral stairs going up
        y = 860 - k * 90; x = 1300 + math.sin(k * 0.9) * 180
        c.move_to(x - 160, y); c.line_to(x + 160, y - 10); c.line_to(x + 150, y + 24); c.line_to(x - 150, y + 30); c.close_path(); fillstroke(c, hexc('#3a2a20'), 4)
    c.rectangle(1290, -200, 26, 1080); fillstroke(c, hexc('#2a2a30'), 4)
    c.rectangle(380, 300, 60, 90); fillstroke(c, hexc('#2a2a2a'), 4); c.rectangle(390, 312, 40, 66); fillstroke(c, hexc('#ffd27a'), 3)
    c.rectangle(BGX, 880, BGW, 420); fillstroke(c, hexc('#6a6a70'), 6)
    lp = cairo.RadialGradient(410, 340, 20, 410, 340, 900); lp.add_color_stop_rgba(0, 1, 0.8, 0.4, 0.32); lp.add_color_stop_rgba(1, 0, 0, 0.05, 0.45); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(lp); c.fill()
def P_dock(c):
    sky(c, '#0b1436', '#2c3f7a')
    for k, (a, b) in enumerate(STARS): ell(c, BGX + a * BGW, BGY + b * 600, 2, 2); c.set_source_rgba(1, 1, 0.9, 0.7); c.fill()
    c.rectangle(BGX, 560, BGW, 800); c.set_source_rgb(*hexc('#14224a')); c.fill()
    c.move_to(1700, 600); c.curve_to(1800, 470, 2000, 450, 2400, 520); c.line_to(2400, 640); c.close_path(); fillstroke(c, hexc('#2a2e3e'), 5)   # rocks and headland
    if OPT.get('lighthouse'): lighthouse(c, 2000, 480, 200, False)
    c.move_to(BGX, 1300); c.line_to(BGX, 820); c.line_to(1500, 760); c.line_to(1500, 830); c.line_to(1400, 1300); c.close_path(); fillstroke(c, hexc('#7a5a3a'), 6)   # jetty planks
    for k in range(-4, 20): x = k * 90; c.move_to(x, 800 - k * 2); c.line_to(x - 60, 1300); c.set_source_rgba(0, 0, 0, 0.3); c.set_line_width(4); c.stroke()
    for px in (300, 800, 1300): c.rectangle(px, 640, 34, 200); fillstroke(c, hexc('#4a3420'), 5); ell(c, px + 17, 640, 17, 6); fillstroke(c, (0.95, 0.96, 1.0), 3)
    for k in range(5): ell(c, 1100, 870, 70 - k * 12, 24 - k * 4); c.set_source_rgb(*INK); c.set_line_width(5); c.stroke()
    c.move_to(BGX, 820); c.line_to(1500, 760); c.set_source_rgba(0.95, 0.96, 1.0, 0.9); c.set_line_width(14); c.stroke()
CLOCK_X = 1780
def P_hall(c):
    g = cairo.LinearGradient(0, 0, 0, 900); g.add_color_stop_rgb(0, *hexc('#5a1e22')); g.add_color_stop_rgb(1, *hexc('#7a2a2a')); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
    for k in range(-10, 40): c.rectangle(k * 70, -200, 26, 800); c.set_source_rgba(0.95, 0.75, 0.5, 0.06); c.fill()   # striped paper
    c.rectangle(BGX, 560, BGW, 320); c.set_source_rgb(*hexc('#4a2816')); c.fill()                               # panelling
    for k in range(-4, 24): c.rectangle(k * 140 + 16, 590, 108, 260); fillstroke(c, hexc('#5a3220'), 4)
    c.rectangle(BGX, 548, BGW, 20); fillstroke(c, hexc('#3a1e0e'), 4)
    # staircase rising to the left, with a banister
    c.move_to(BGX, 880); c.line_to(BGX, 120); c.line_to(80, 120); c.line_to(620, 880); c.close_path(); fillstroke(c, hexc('#3e2212'), 6)
    for k in range(12):
        x = 620 - k * 50; y = 880 - k * 66; c.rectangle(x - 60, y - 66, 60, 66); c.set_source_rgba(1, 0.9, 0.7, 0.07 * (k % 2)); c.fill()
        c.move_to(x - 60, y); c.line_to(x, y); c.set_source_rgba(0, 0, 0, 0.35); c.set_line_width(3); c.stroke()
    c.move_to(BGX, 650 - 860); c.line_to(690, 700); c.set_source_rgb(*hexc('#6a3a1a')); c.set_line_width(18); c.stroke()
    for k in range(14): x = 650 - k * 56; c.move_to(x, 880 - k * 66 - 10); c.line_to(x, 880 - k * 66 - 170 + 20); c.set_source_rgb(*hexc('#6a3a1a')); c.set_line_width(7); c.stroke()
    ell(c, 700, 700, 18, 18); fillstroke(c, hexc('#6a3a1a'), 4); c.rectangle(688, 700, 24, 180); fillstroke(c, hexc('#5a2e16'), 4)
    c.rectangle(-300, 330, 170, 60); fillstroke(c, hexc('#4a2a16'), 4); c.rectangle(-290, 300, 150, 30); fillstroke(c, hexc('#8a6a8a'), 3)   # landing chest with the shawl
    # a portrait of Josiah
    c.rectangle(930, 140, 230, 300); fillstroke(c, hexc('#a0782c'), 8); c.rectangle(955, 165, 180, 250); fillstroke(c, hexc('#2e3a2e'), 3)
    pp = OPT.get('portrait') and os.path.join(EPDIR[0], OPT['portrait'])   # relative to the episode folder
    if pp and os.path.exists(pp):   # a picture for the frame (Jan 2 2027, owner: the painted portrait must match the
        im = cairo.ImageSurface.create_from_png(pp)   # one in the Gemini hall clip — the same person everywhere), e.g. cut from that clip
        c.save(); c.rectangle(955, 165, 180, 250); c.clip(); c.translate(955, 165); c.scale(180 / im.get_width(), 250 / im.get_height())
        c.set_source_surface(im, 0, 0); c.paint(); c.restore(); c.rectangle(955, 165, 180, 250); c.set_source_rgb(*INK); c.set_line_width(3); c.stroke()
    else: P_josiah(c)
    _hall_rest(c)
def P_josiah(c):
    c.move_to(975, 415); c.curve_to(985, 335, 1105, 335, 1115, 415); c.close_path(); fillstroke(c, hexc('#2a2a2a'), 3)   # dark coat
    c.move_to(1030, 340); c.line_to(1045, 372); c.line_to(1060, 340); c.close_path(); fillstroke(c, hexc('#f4efe2'), 2)      # collar
    for sx in (-1, 1): ell(c, 1045 + sx * 44, 250, 14, 24); fillstroke(c, hexc('#e6e2dc'), 2.5)                              # white hair at the sides
    ell(c, 1045, 258, 44, 54); fillstroke(c, hexc('#e8c09a'), 3)                                                             # face
    c.move_to(1005, 236); c.curve_to(1010, 200, 1080, 200, 1085, 236); c.curve_to(1060, 222, 1030, 222, 1005, 236); c.close_path(); fillstroke(c, hexc('#e6e2dc'), 2.5)
    for sx in (-1, 1):
        ell(c, 1045 + sx * 16, 252, 4.5, 5); c.set_source_rgb(*INK); c.fill()                                                # eyes
        c.move_to(1045 + sx * 24, 240); c.line_to(1045 + sx * 8, 242); c.set_source_rgb(*hexc('#d8d4cc')); c.set_line_width(4); c.stroke()   # brows
    c.move_to(1045, 254); c.curve_to(1050, 266, 1050, 270, 1043, 272); c.set_source_rgb(*INK); c.set_line_width(2.5); c.stroke()   # nose
    c.move_to(1012, 272); c.curve_to(1010, 318, 1030, 336, 1045, 336); c.curve_to(1060, 336, 1080, 318, 1078, 272); c.curve_to(1062, 284, 1028, 284, 1012, 272); c.close_path(); fillstroke(c, hexc('#e6e2dc'), 2.5)   # beard
    c.move_to(1024, 280); c.curve_to(1034, 272, 1056, 272, 1066, 280); c.curve_to(1056, 284, 1034, 284, 1024, 280); c.close_path(); fillstroke(c, hexc('#e6e2dc'), 2)   # moustache
    c.move_to(1037, 290); c.curve_to(1042, 294, 1048, 294, 1053, 290); c.set_source_rgb(*INK); c.set_line_width(2); c.stroke()     # mouth
def _hall_rest(c):
    # side table with a lamp
    c.rectangle(1160, 640, 220, 20); fillstroke(c, hexc('#6a3a1e'), 5); c.rectangle(1180, 660, 16, 220); fillstroke(c, hexc('#5a2e16'), 4); c.rectangle(1344, 660, 16, 220); fillstroke(c, hexc('#5a2e16'), 4)
    c.move_to(1230, 560); c.line_to(1310, 560); c.line_to(1330, 500); c.line_to(1210, 500); c.close_path(); fillstroke(c, hexc('#e8c070'), 4); c.rectangle(1262, 560, 16, 80); fillstroke(c, hexc('#8a6a2a'), 3)
    g = cairo.RadialGradient(1270, 540, 10, 1270, 540, 520); g.add_color_stop_rgba(0, 1, 0.85, 0.5, 0.35); g.add_color_stop_rgba(1, 1, 0.85, 0.5, 0); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
    # front door with a fanlight (snow outside)
    c.rectangle(2080, 330, 240, 550); fillstroke(c, hexc('#2a3a2a'), 6)
    for k in range(4): c.rectangle(2104 + (k % 2) * 104, 360 + (k // 2) * 250, 88, 220); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    c.arc(2200, 330, 120, math.pi, 0); c.close_path(); fillstroke(c, hexc('#1a2a52'), 6)
    for k in range(5): a = math.pi + k * math.pi / 4; c.move_to(2200, 330); c.line_to(2200 + math.cos(a) * 120, 330 + math.sin(a) * 120); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    c.rectangle(BGX, 880, BGW, 420); fillstroke(c, hexc('#7a4a2a'), 6)
    for k in range(-6, 40): c.move_to(k * 90, 880); c.line_to(k * 90 - 180, 1300); c.set_source_rgba(0, 0, 0, 0.22); c.set_line_width(4); c.stroke()
    lp = cairo.RadialGradient(1100, 600, 30, 1100, 600, 1100); lp.add_color_stop_rgba(0, 1, 0.75, 0.45, 0.15); lp.add_color_stop_rgba(1, 0.05, 0.02, 0.02, 0.42); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(lp); c.fill()
def clock(c, t, x=CLOCK_X, stopped=False, hood_off=False, door_open=False, hm=(10, 19)):
    wood = hexc('#7a3e1c'); dk = hexc('#5a2a10')
    ell(c, x, 884, 110, 12); c.set_source_rgba(0, 0, 0, 0.35); c.fill()
    c.rectangle(x - 80, 700, 160, 180); fillstroke(c, wood, 6); c.rectangle(x - 60, 720, 120, 140); fillstroke(c, dk, 4)   # base
    c.rectangle(x - 88, 690, 176, 18); fillstroke(c, dk, 4)
    c.rectangle(x - 58, 340, 116, 352); fillstroke(c, wood, 6)                                                              # trunk
    wx0, wy0, wx1, wy1 = x - 36, 400, x + 36, 650
    if door_open:   # the trunk door swung open, the velvet shelf empty
        c.rectangle(wx0, wy0, wx1 - wx0, wy1 - wy0); fillstroke(c, hexc('#1a0e0a'), 4)
        c.rectangle(wx0 + 6, 600, wx1 - wx0 - 12, 14); fillstroke(c, hexc('#8a1c2a'), 3)
    else:
        c.rectangle(wx0, wy0, wx1 - wx0, wy1 - wy0); fillstroke(c, hexc('#241410'), 4)
    c.save(); c.rectangle(wx0 + 3, wy0 + 3, wx1 - wx0 - 6, wy1 - wy0 - 6); c.clip()
    a = 0 if stopped else 0.11 * math.sin(math.pi * t)
    px, py = x, 330; bx, by = px + math.sin(a) * 280, py + math.cos(a) * 280
    c.move_to(px, py); c.line_to(bx, by); c.set_source_rgb(*hexc('#c8a84a')); c.set_line_width(5); c.stroke()
    ell(c, bx, by, 26, 26); fillstroke(c, hexc('#d8b850'), 4); ell(c, bx - 8, by - 8, 7, 7); c.set_source_rgba(1, 1, 1, 0.5); c.fill()
    c.restore()
    if not door_open: c.rectangle(wx0, wy0, wx1 - wx0, wy1 - wy0); c.set_source_rgba(0.8, 0.9, 1, 0.12); c.fill()
    ell(c, wx1 - 8, (wy0 + wy1) / 2, 5, 5); fillstroke(c, hexc('#d8c070'), 2)   # the keyhole
    hy = 180 if not hood_off else 120
    if hood_off:   # the hood lifted off, set down on the floor beside the clock; the dial stands bare
        c.rectangle(x - 54, 190, 108, 150); fillstroke(c, hexc('#3a2414'), 4)
    hx = x if not hood_off else x + 230; hyy = 180 if not hood_off else 700
    c.save(); c.translate(hx, hyy); s = 1 if not hood_off else 0.9; c.scale(s, s)
    c.rectangle(-76, 0, 152, 160); fillstroke(c, wood, 6)
    c.move_to(-86, 0); c.curve_to(-60, -40, -20, -20, 0, -56); c.curve_to(20, -20, 60, -40, 86, 0); c.close_path(); fillstroke(c, dk, 5)
    ell(c, 0, -66, 12, 12); fillstroke(c, hexc('#d8c070'), 3)
    c.restore()
    dx, dy = (x, 265) if not hood_off else (x, 265)
    ell(c, dx, dy, 54, 54); fillstroke(c, (0.96, 0.93, 0.84), 5)
    for k in range(12): an = k / 12 * 2 * math.pi; c.move_to(dx + math.sin(an) * 42, dy - math.cos(an) * 42); c.line_to(dx + math.sin(an) * 50, dy - math.cos(an) * 50); c.set_source_rgb(*INK); c.set_line_width(3); c.stroke()
    hh, mm = hm; ha = (hh % 12 + mm / 60) / 12 * 2 * math.pi; ma = mm / 60 * 2 * math.pi
    capsule(c, dx, dy, dx + math.sin(ha) * 26, dy - math.cos(ha) * 26, 5, INK, ink=0); capsule(c, dx, dy, dx + math.sin(ma) * 40, dy - math.cos(ma) * 40, 3, INK, ink=0)
PLACES = {'cliff': P_cliff, 'cottage': P_cottage, 'pub': P_pub, 'drawing_room': P_parlour, 'lamp_room': P_lamp, 'cellar': P_cellar, 'dock': P_dock, 'hall': P_hall, 'townhouse': P_townhouse}
OUTSIDE = {'cliff', 'cottage', 'dock', 'townhouse'}
_BG = {}
def paint_img(path):
    a = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB); a = cv2.resize(a, (int(BGW * BGS), int(BGH * BGS)), interpolation=cv2.INTER_CUBIC)
    a = cv2.addWeighted(cv2.resize(cv2.stylization(cv2.resize(a, (a.shape[1] // 3, a.shape[0] // 3)), sigma_s=25, sigma_r=0.3), (a.shape[1], a.shape[0])), 0.55, a, 0.45, 0)
    out = np.zeros((a.shape[0], a.shape[1], 4), np.uint8); out[..., 0] = a[..., 2]; out[..., 1] = a[..., 1]; out[..., 2] = a[..., 0]; out[..., 3] = 255; buf = bytearray(out.tobytes())
    return (cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_RGB24, a.shape[1], a.shape[0], a.shape[1] * 4), buf)
def bg(key, kind, opt=None):
    if key not in _BG and os.environ.get('BLBG_' + kind): _BG[key] = paint_img(os.environ['BLBG_' + kind])
    if key not in _BG:
        OPT.clear(); OPT.update(opt or {})
        if 'lighthouse' not in OPT: OPT['lighthouse'] = LIGHTHOUSE[0]
        if key == 'dawn': _BG[key] = paint(lambda c: P_cliff(c, dawn=True))
        else: _BG[key] = paint(PLACES.get(kind, P_pub))
    return _BG[key][0]

# ---------------------------------------------------------------- episode
class Ep:
    def __init__(self, d):
        EPDIR[0] = d; self.sp = json.load(open(f'{d}/spec.json')); self.tl = json.load(open(f'{d}/tl.json')); self.env = json.load(open(f'{d}/env3d.json'))
        self.lines = self.tl['lines']; self.total = self.tl['total']
        LIGHTHOUSE[0] = self.sp.get('lighthouse', any(v.get('kind') in ('lamp_room', 'cliff') for v in self.sp.get('places', {}).values()))
        self.spans = []
        for L in self.lines:
            if self.spans and self.spans[-1]['shot'] == L['shot']: self.spans[-1]['t1'] = L['start'] + L['dur']; self.spans[-1]['lines'].append(L)
            else: self.spans.append({'shot': L['shot'], 't0': L['start'], 't1': L['start'] + L['dur'], 'lines': [L]})
        if self.spans[-1]['t1'] < self.total - 0.5: self.spans.append({'shot': '__end', 't0': self.spans[-1]['t1'], 't1': self.total, 'lines': []})
        dk = [s['t0'] for s in self.spans if s['shot'] == 'dark']; self.dark_at = dk[0] + 3.5 if dk else 1e9
        dw = [s['t0'] for s in self.spans if s['shot'] == 'dawn']; self.dawn_at = dw[0] if dw else 1e9
    def line_at(self, t):
        for L in self.lines:
            if L['start'] <= t < L['start'] + L['dur']: return L
        return None
    def talk(self, who, t):
        L = self.line_at(t)
        if not L or L['voice'] != who: return 0.0
        e = self.env.get(str(L['i'])); k = int((t - L['speak']) * FPS)
        return max(0.0, min(1.0, e[k] * 3.2)) if e and 0 <= k < len(e) else 0.0
    def speaking(self, who, t):
        L = self.line_at(t); return bool(L and L['voice'] == who and L['speak'] - 0.1 <= t <= L['speak'] + L['len'] + 0.1)
    def lit(self, t): return t < self.dark_at or t >= self.dawn_at

def caption(c, txt, a=1.0):
    if not txt or a <= 0: return
    c.select_font_face('DejaVu Serif', cairo.FONT_SLANT_ITALIC, 0); c.set_font_size(22); e = c.text_extents(txt)
    c.rectangle(28, H - 66, e[4] + 30, 38); c.set_source_rgba(0.05, 0.05, 0.08, 0.6 * a); c.fill()
    c.rectangle(28, H - 66, 4, 38); c.set_source_rgba(0.9, 0.75, 0.4, a); c.fill(); c.move_to(44, H - 40); c.set_source_rgba(1, 1, 1, a); c.show_text(txt)
def snow(c, t, rect=None, n=120, wind=12):
    if rect: c.save(); c.rectangle(*rect); c.clip()
    x0, y0, w, h = rect if rect else (BGX, BGY, BGW, BGH)
    for k in range(n):
        a, b = hsh(k * 1.7), hsh(k * 3.1 + 5); sy = (b * h + t * (40 + a * 40)) % h; sx = (a * w + t * wind + math.sin(t * 1.3 + k) * 8) % w
        ell(c, x0 + sx, y0 + sy, 2.5 + (k % 3), 2.5 + (k % 3)); c.set_source_rgba(1, 1, 1, 0.85); c.fill()
    if rect: c.restore()
def live(c, kind, key, t, E, shot=None):
    """moving parts of a place"""
    opt = E.sp['places'].get(key, {}); sn = opt.get('weather', 'snow') == 'snow'; shot = shot or {}
    if not sn: snow = lambda *a, **k: None
    else: snow = globals()['snow']
    if kind == 'hall':
        snow(c, t, rect=(2080, 210, 240, 120), n=20)
        clock(c, t, stopped=shot.get('stopped', False) and t >= shot.get('stop_t', 0),   # stop_t: the moment it stops (the line that says so)
               hood_off=shot.get('hood_off', False), door_open=shot.get('open_case', False))
    elif kind == 'townhouse':
        for k in range(6):
            ph = (t * 0.25 + k / 6) % 1; ell(c, 1068 + math.sin(t + k) * 20 + ph * 60, -20 - ph * 300, 20 + ph * 40, 16 + ph * 30); c.set_source_rgba(0.8, 0.8, 0.85, 0.35 * (1 - ph)); c.fill()
        snow(c, t)
    elif kind == 'cliff':
        if E.lit(t) or key == 'dawn':
            a = t * 1.1; c.save(); c.translate(1150, 135)
            for s in (1, -1):
                c.move_to(0, 0); c.line_to(s * 1600, -200 * math.cos(a) - 80); c.line_to(s * 1600, 200 * math.cos(a) + 80); c.close_path()
                g = cairo.LinearGradient(0, 0, s * 1600, 0); g.add_color_stop_rgba(0, 1, 0.95, 0.7, 0.32 * max(0, math.cos(a * 0.5 + (0 if s > 0 else math.pi)))); g.add_color_stop_rgba(1, 1, 0.95, 0.7, 0); c.set_source(g); c.fill()
            c.restore(); ell(c, 1150, 135, 60, 40); c.set_source_rgba(1, 0.95, 0.7, 0.5); c.fill()
        else: c.rectangle(1112, 104, 76, 60); c.set_source_rgba(0.1, 0.12, 0.2, 0.92); c.fill()
        if key != 'dawn': snow(c, t)
    elif kind == 'cottage':
        for k in range(6):
            ph = (t * 0.25 + k / 6) % 1; ell(c, 1110 + math.sin(t + k) * 20 + ph * 60, 240 - ph * 300, 20 + ph * 40, 16 + ph * 30); c.set_source_rgba(0.8, 0.8, 0.85, 0.35 * (1 - ph)); c.fill()
        snow(c, t)
    elif kind == 'dock':
        for k in range(12): y = 600 + (k % 4) * 40; x = (k * 210 + t * 30) % BGW + BGX; c.move_to(x, y); c.curve_to(x + 30, y - 8, x + 60, y - 8, x + 90, y); c.set_source_rgba(1, 1, 1, 0.25); c.set_line_width(4); c.stroke()
        snow(c, t, n=80)
    elif kind == 'pub' and not os.environ.get('BLBG_pub'): snow(c, t, rect=(300, 180, 300, 330), n=50)
    elif kind == 'drawing_room':
        snow(c, t, rect=(280, 160, 320, 380), n=50)
        c.save(); c.rectangle(904, 564, 252, 300); c.clip()   # the fire stays inside the fireplace opening
        for k in range(5):   # logs, then flames
            pass
        c.rectangle(950, 838, 160, 22); c.set_source_rgb(*hexc('#4a2a16')); c.fill(); c.rectangle(970, 826, 120, 16); c.set_source_rgb(*hexc('#3a2010')); c.fill()
        for k in range(5):
            fl = 0.5 + 0.5 * math.sin(t * 9 + k * 1.7); x = 972 + k * 29
            c.move_to(x - 20, 840); c.curve_to(x - 24, 790 - fl * 30, x, 760 - fl * 40, x + 3, 716 - fl * 36); c.curve_to(x + 8, 760, x + 24, 790, x + 20, 840); c.close_path(); c.set_source_rgba(1, 0.55 + 0.2 * fl, 0.15, 0.9); c.fill()
            c.move_to(x - 9, 840); c.curve_to(x - 10, 810, x, 790 - fl * 20, x + 1, 772 - fl * 20); c.curve_to(x + 4, 800, x + 10, 815, x + 9, 840); c.close_path(); c.set_source_rgba(1, 0.9, 0.45, 0.9); c.fill()
        c.restore()
        g = cairo.RadialGradient(1030, 800, 20, 1030, 800, 700); g.add_color_stop_rgba(0, 1, 0.6, 0.2, 0.18 + 0.05 * math.sin(t * 7)); g.add_color_stop_rgba(1, 1, 0.5, 0.2, 0); c.rectangle(BGX, BGY, BGW, BGH); c.set_source(g); c.fill()
        for k in (range(14) if opt.get('tree', True) else ()):   # tree lights
            y0 = 380 + (k % 5) * 100; x = 1700 + ((k * 37) % 100 - 50) * (y0 - 300) / 280; on = hsh(k + math.floor(t * 2)) > 0.3
            ell(c, x, y0 + (k * 13) % 40, 8, 8); c.set_source_rgba(*((1, 0.85, 0.3) if k % 3 == 0 else (1, 0.3, 0.3) if k % 3 == 1 else (0.4, 0.7, 1)), 0.95 if on else 0.35); c.fill()
    elif kind == 'lamp_room': P_lens(c, E.lit(t))

# ---------------------------------------------------------------- shots
def placeof(E, shot):
    k = shot.get('place') or E.sp.get('title_place') or 'cliff'; P = E.sp['places'].get(k, {'kind': 'pub'}); return k, P.get('kind', 'pub')
def draw_place(c, E, key, kind, t, cam, shot=None):
    cx, cy, z = cam; c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-cx, -cy)
    img = bg(key, kind, E.sp['places'].get(key)); c.save(); c.translate(BGX, BGY); c.scale(1 / BGS, 1 / BGS); c.set_source_surface(img, 0, 0); c.get_source().set_filter(cairo.FILTER_GOOD); c.paint(); c.restore()
    live(c, kind, key, t, E, shot)
def end_place(c): c.restore()
def standers(E, who, t, xs, faces, ys=None, sit=(), cup=None, listen_to=None):
    """pose and draw a row of people"""
    L = E.line_at(t); spk = L['voice'] if L else None
    out = []
    for i, w in enumerate(who):
        talk = E.talk(w, t); sp = E.speaking(w, t); S = look(w)
        g = (E.sp['cast'].get(w, {}).get('look', {}) or {}).get('gest', i)
        P = dict(x=xs[i], y=(ys[i] if ys else 880), face=faces[i], talk=talk, blink=blink(t, i * 1.9 + 1), brow=(0.35 if sp else 0.0) + 0.2 * math.sin(t * 0.7 + i),
                 look=((0.8 if (spk in who and xs[who.index(spk)] > xs[i]) else -0.8) * 1.0 if spk in who and spk != w else faces[i] * 0.5, 0.0),
                 tilt=(0.013 * math.sin(t * 2.1 + i) * talk) + 0.007 * math.sin(t * 0.6 + i), sit=w in sit,
                 arms=gesture_arms(w, t, sp, g))
        if w in sit:   # seated at a table: hands on the table, the talker lifts one
            lift = sp and math.sin(t * 2) > 0
            P['arms'] = {'R': spring(w + 'sR', (22 if lift else 4, 170 if lift else 180)) + (0.4 if lift else 0.0,), 'L': spring(w + 'sL', (4, 180)) + (0.0,)}   # hands by the sides, on the lap
        if not sp and w not in sit:
            nd = hsh(math.floor(t / 2.7) * 3.1 + i * 7.7); ph = (t / 2.7) % 1
            asked = bool(L and L['text'].rstrip().endswith('?') and t > L['speak'] + 0.4)
            if nd > (0.75 if asked else 0.94) and ph < 0.3: P['hdy'] = 3 * math.sin(ph / 0.3 * math.pi) ** 2   # a rare, gentle single nod
            P['x'] += 6 * math.sin(t * 0.5 + i * 2.1)                                          # weight shift
            if asked: P['brow'] = 0.7   # listening to a question
        elif sp: P['tilt'] += 0.017 * P['face'] * min(1, (t - L['speak']) * 2) if L else 0
        out.append(P)
    return out
def cam_on(P, z=1.2): return (P['x'] + P['face'] * 40, P['y'] - 470, z)

def two_people(E, shot):
    a, b = shot['a'], shot['b']; k = E.sp['places'].get(shot.get('place'), {}).get('kind')
    return [a, b], ([CLOCK_X - 780, CLOCK_X - 300] if k == 'hall' else [720, 1220]), [1, -1]

def frame(c, E, t):
    sp_ = next((s for s in E.spans if s['t0'] <= t < s['t1']), E.spans[-1]); name = sp_['shot']; u = t - sp_['t0']
    shot = E.sp['shots'].get(name, {'type': 'end'}) if name != '__end' else {'type': 'end'}
    typ = shot['type']; L = E.line_at(t); spk = L['voice'] if L else 'm'
    c.set_source_rgb(0, 0, 0); c.paint()
    if typ == 'title' or typ == 'end':
        key = E.sp.get('title_place') or 'cliff'; kind = E.sp['places'].get(key, {}).get('kind', 'cliff')
        draw_place(c, E, key, kind, t, (1000 if kind != 'dock' else 700, 520, 0.62 + u * 0.004)); end_place(c)
        c.rectangle(0, 0, W, H); c.set_source_rgba(0, 0, 0.05, 0.45); c.fill()
        c.select_font_face('DejaVu Serif', 0, 1); c.set_font_size(78)
        t1 = E.sp.get('series', 'The Calloway Files'); t2 = E.sp['title'] if typ == 'title' else ('Next time: ' + E.sp.get('next', '') if E.sp.get('next') else 'The End')
        a = min(1, u / 1.2)
        for txt, fs, y, col in ((t1, 78, 300, (0.98, 0.86, 0.55)), (t2, 40, 380, (1, 1, 1))):
            c.set_font_size(fs); e = c.text_extents(txt); c.move_to(W / 2 - e[4] / 2, y); c.text_path(txt); c.set_source_rgba(*INK, a); c.set_line_width(8); c.stroke_preserve(); c.set_source_rgba(*col, a); c.fill()
    elif typ == 'establish':
        key, kind = placeof(E, shot)
        if shot.get('walk_in'):   # someone walking toward the light, side view, camera following
            w = shot['walk_in']; prog = min(1.0, u / max(1.0, (sp_['t1'] - sp_['t0']) * 0.9)); ws = shot.get('walk_scale', 0.32)
            x0, x1 = shot.get('walk_from', -300), shot.get('walk_to', 900); x = lerp(x0, x1, prog); gy = shot.get('walk_y', 1000)
            ph = (x - x0) / (70 * ws / 0.9) * math.pi if prog < 1 else 0.0
            draw_place(c, E, key, kind, t, (960, 560, 0.62))
            sw = math.sin(ph) * 0.48 if prog < 1 else 0.0
            ell(c, x, gy + 4, 70 * ws / 0.32 * 0.32, 10 * ws / 0.32 * 0.32 + 2); c.set_source_rgba(0, 0, 0, 0.25); c.fill()   # her shadow on the snow
            P = dict(x=x, y=gy, face=1, s=ws, walk=ph if prog < 1 else None, profile=True, blink=blink(t, 3), look=(1, -0.2), tilt=0.0,
                     arms={'near': (math.sin(-sw) * 166, math.cos(sw) * 166, 0.0), 'far': (math.sin(sw) * 166, math.cos(sw) * 166, 0.0)})
            if shot.get('walk_with'):   # a companion a few steps behind (Doyle)
                f = shot['walk_with']; xb = x - 150 * ws / 0.32; phb = ph - 1.3 if prog < 1 else 0.0; swb = math.sin(phb) * 0.48 if prog < 1 else 0.0
                ell(c, xb, gy + 4, 70 * ws, 10 * ws + 2); c.set_source_rgba(0, 0, 0, 0.25); c.fill()
                Q = dict(x=xb, y=gy, face=1, s=ws, walk=phb if prog < 1 else None, profile=True, blink=blink(t, 5), look=(1, -0.2), tilt=0.0,
                         arms={'near': (math.sin(-swb) * 166, math.cos(swb) * 166, 0.0), 'far': (math.sin(swb) * 166, math.cos(swb) * 166, 0.0)})
                person(c, Q, f)
            person(c, P, w); end_place(c)
        else:
            draw_place(c, E, key, kind, t, (1000 if kind != 'dock' else 1300, 560, 0.62 + u * 0.006)); end_place(c)
        caption(c, shot.get('caption'), min(1, u / 0.6))
    elif typ == 'portrait':
        w = shot['who']; hk = E.sp['cast'].get(w, {}).get('home')
        if hk and hk in E.sp['places']: key, home = hk, E.sp['places'][hk].get('kind', 'pub')
        else:
            home = {'ca': 'cottage', 'co': 'lamp_room', 'he': 'pub', 'fe': 'drawing_room', 'ow': 'dock', 'fi': 'drawing_room', 'to': 'cliff'}.get(w, 'pub')
            key = next((k for k, v in E.sp['places'].items() if v.get('kind') == home), 'bar')
        px = CLOCK_X - 330 if home == 'hall' else 960; cx = CLOCK_X - 420 if home == 'hall' else 960
        draw_place(c, E, key, home, t, (cx, 505, 0.9 + u * 0.004), shot)
        P = standers(E, [w], t, [px], [1])[0]; P['face'] = 1 if (home == 'hall' or hsh(len(w)) > 0.5) else -1; person(c, P, w); end_place(c)
        cast = E.sp['cast'].get(w, {}); nm, role = cast.get('name', w), cast.get('role', '')
        a = min(1, u / 0.5); c.select_font_face('DejaVu Serif', 0, 1); c.set_font_size(34); e = c.text_extents(nm)
        c.rectangle(40, H - 120, max(e[4], 300) + 50, 86); c.set_source_rgba(0.05, 0.04, 0.06, 0.65 * a); c.fill(); c.rectangle(40, H - 120, 6, 86); c.set_source_rgba(0.9, 0.75, 0.4, a); c.fill()
        c.move_to(64, H - 78); c.set_source_rgba(1, 0.95, 0.85, a); c.show_text(nm); c.select_font_face('DejaVu Serif', cairo.FONT_SLANT_ITALIC, 0); c.set_font_size(20); c.move_to(64, H - 48); c.set_source_rgba(0.9, 0.85, 0.75, a); c.show_text(role)
    elif typ == 'clue':
        c.set_source_rgb(*hexc('#3a2414')); c.paint(); z = 1 + u * 0.01
        sty = shot.get('style', 'ledger'); ink = hexc(shot['ink']) if shot.get('ink') else (0.1, 0.1, 0.25); nl = len(shot.get('lines', []))
        c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.rotate(-0.04 if sty != 'notebook' else 0.025)
        if sty == 'letter':
            c.rectangle(-400, -280, 800, 560); fillstroke(c, (0.97, 0.94, 0.86), 6)
            g = cairo.LinearGradient(-400, -280, 400, 280); g.add_color_stop_rgba(0, 0.6, 0.45, 0.25, 0.12); g.add_color_stop_rgba(1, 0.6, 0.45, 0.25, 0); c.rectangle(-400, -280, 800, 560); c.set_source(g); c.fill()
        elif sty == 'notebook':
            c.rectangle(-360, -300, 720, 600); fillstroke(c, (0.97, 0.95, 0.88), 6)
            for k in range(14): c.move_to(-340, -220 + k * 38); c.line_to(340, -220 + k * 38); c.set_source_rgba(0.5, 0.55, 0.8, 0.3); c.set_line_width(2); c.stroke()
            for k in range(11): c.arc(-300 + k * 60, -300, 14, math.pi, 2 * math.pi); c.set_source_rgb(0.4, 0.4, 0.44); c.set_line_width(5); c.stroke()
        else:
            c.rectangle(-430, -260, 860, 520); fillstroke(c, (0.96, 0.92, 0.8), 6)
            for k in range(12): c.move_to(-400, -190 + k * 40); c.line_to(400, -190 + k * 40); c.set_source_rgba(0.5, 0.55, 0.8, 0.35); c.set_line_width(2); c.stroke()
            c.move_to(-330, -250); c.line_to(-330, 250); c.set_source_rgba(0.85, 0.3, 0.3, 0.5); c.stroke()
        c.select_font_face('DejaVu Serif', cairo.FONT_SLANT_ITALIC, 0)
        fs = 36 if sty != 'notebook' else 30; gap = 80 if nl <= 4 else 76; y0 = -150 if nl <= 4 else -200; x0 = -310 if sty != 'notebook' else -310
        for k, ln in enumerate(shot.get('lines', [])):
            a = min(1, max(0, (u - 0.5 - k * (1.2 if nl <= 4 else 0.8)) / 0.8)); c.set_font_size(fs); c.move_to(x0, y0 + k * gap)
            pencil = 'pencil' in ln or sty == 'notebook'; c.set_source_rgba(*((0.3, 0.3, 0.34) if pencil else ink), a); c.show_text(ln)
        c.restore(); caption(c, shot.get('caption'), min(1, u / 0.6))
    elif typ == 'object':
        if shot.get('obj') == 'watch':
            c.set_source_rgb(*hexc('#2a1a12')); c.paint(); z = 1 + u * 0.012; c.save(); c.translate(W / 2, H / 2); c.scale(z, z)
            c.arc(0, -250, 30, 0, 7); c.set_source_rgb(*hexc('#c8a84a')); c.set_line_width(10); c.stroke()
            ell(c, 0, 0, 230, 230); fillstroke(c, hexc('#c8a84a'), 8); ell(c, 0, 0, 200, 200); fillstroke(c, (0.97, 0.95, 0.88), 5)
            for k in range(12): a = k / 12 * 2 * math.pi; c.move_to(math.sin(a) * 170, -math.cos(a) * 170); c.line_to(math.sin(a) * 186, -math.cos(a) * 186); c.set_source_rgb(*INK); c.set_line_width(5); c.stroke()
            hh, mm = map(int, shot.get('at', '10:15').split(':')); ha = (hh % 12 + mm / 60) / 12 * 2 * math.pi; ma = mm / 60 * 2 * math.pi
            capsule(c, 0, 0, math.sin(ha) * 100, -math.cos(ha) * 100, 10, INK, ink=0); capsule(c, 0, 0, math.sin(ma) * 150, -math.cos(ma) * 150, 6, INK, ink=0)
            for a0, l in ((0.3, 160), (1.2, 120), (2.4, 170), (-0.8, 140)): c.move_to(-40, -30); c.line_to(-40 + math.cos(a0) * l, -30 + math.sin(a0) * l); c.set_source_rgba(0.3, 0.3, 0.35, 0.8); c.set_line_width(3); c.stroke()
            c.restore()
        elif shot.get('obj') == 'clockface':
            c.set_source_rgb(*hexc('#3a1a0e')); c.paint(); z = 1 + u * 0.01; c.save(); c.translate(W / 2 - 150, H / 2); c.scale(z, z)
            c.rectangle(-300, -320, 600, 640); fillstroke(c, hexc('#7a3e1c'), 8)
            ell(c, 0, 0, 250, 250); fillstroke(c, (0.96, 0.93, 0.84), 7)
            c.select_font_face('DejaVu Serif', 0, 1); c.set_font_size(34)
            for k, rn in enumerate(['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']):
                an = k / 12 * 2 * math.pi; e = c.text_extents(rn); c.move_to(math.sin(an) * 195 - e[4] / 2, -math.cos(an) * 195 + e[3] / 2); c.set_source_rgb(*INK); c.show_text(rn)
            hh, mm = map(int, shot.get('at', '10:19').split(':')); ha = (hh % 12 + mm / 60) / 12 * 2 * math.pi; ma = mm / 60 * 2 * math.pi
            capsule(c, 0, 0, math.sin(ha) * 110, -math.cos(ha) * 110, 14, INK, ink=0); capsule(c, 0, 0, math.sin(ma) * 165, -math.cos(ma) * 165, 8, INK, ink=0); ell(c, 0, 0, 14, 14); c.set_source_rgb(*INK); c.fill()
            c.restore()
            if u > 1.4:   # Calloway's wristwatch comes in beside it
                k = ease((u - 1.4) / 0.8); c.save(); c.translate(W - 250, H / 2 + lerp(300, 30, k)); c.rotate(0.12)
                c.rectangle(-60, -230, 120, 460); fillstroke(c, hexc('#5a3a2a'), 5)
                ell(c, 0, 0, 110, 110); fillstroke(c, hexc('#c8c8d0'), 6); ell(c, 0, 0, 92, 92); fillstroke(c, (0.98, 0.98, 0.96), 4)
                for q in range(12): an = q / 12 * 2 * math.pi; c.move_to(math.sin(an) * 72, -math.cos(an) * 72); c.line_to(math.sin(an) * 84, -math.cos(an) * 84); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
                hh, mm = map(int, shot.get('watch', '10:30').split(':')); ha = (hh % 12 + mm / 60) / 12 * 2 * math.pi; ma = mm / 60 * 2 * math.pi
                capsule(c, 0, 0, math.sin(ha) * 44, -math.cos(ha) * 44, 8, INK, ink=0); capsule(c, 0, 0, math.sin(ma) * 70, -math.cos(ma) * 70, 5, INK, ink=0)
                sa = (u * 2 * math.pi / 60) * 6; c.move_to(0, 0); c.line_to(math.sin(sa) * 80, -math.cos(sa) * 80); c.set_source_rgb(0.8, 0.2, 0.2); c.set_line_width(2); c.stroke()
                c.restore()
        elif shot.get('obj') == 'cuff':
            c.set_source_rgb(*hexc('#3a2a22')); c.paint(); z = 1 + u * 0.01; c.save(); c.translate(W / 2, H / 2 + 40); c.scale(z, z); c.rotate(-0.3)
            sk = hexc(look('ir')['skin']); sl = hexc(look('ir')['top'])
            c.move_to(-700, -150); c.line_to(-60, -120); c.line_to(-60, 120); c.line_to(-700, 150); c.close_path(); fillstroke(c, sl, 7)   # the sleeve
            for k in range(9):   # lace cuff
                y = -130 + k * 32; ell(c, -30, y, 30, 20); fillstroke(c, (0.98, 0.97, 0.93), 3)
            c.rectangle(-70, -135, 60, 270); fillstroke(c, (0.98, 0.97, 0.93), 4)
            for k in range(8): ell(c, -40, -115 + k * 33, 6, 6); c.set_source_rgba(0.6, 0.6, 0.6, 0.6); c.set_line_width(2); c.stroke()
            hand(c, 40, 0, 130, sk, ang=-math.pi / 2, open_=0.2, thumb=1)   # her hand, relaxed
            c.move_to(-60, -40); c.curve_to(-40, -60, 10, -30, 20, 10); c.curve_to(0, 40, -50, 50, -62, 20); c.close_path(); c.set_source_rgba(0.05, 0.05, 0.06, 0.85); c.fill()   # the black smear
            for q in range(5): ell(c, -30 + q * 9, -40 + q * 14, 6, 4); c.set_source_rgba(0.05, 0.05, 0.06, 0.7); c.fill()
            c.restore()
            g = cairo.RadialGradient(W * 0.5, H * 0.5, 80, W * 0.5, H * 0.5, 700); g.add_color_stop_rgba(0, 1, 0.8, 0.5, 0.15); g.add_color_stop_rgba(1, 0, 0, 0, 0.55); c.rectangle(0, 0, W, H); c.set_source(g); c.fill()
        elif shot.get('obj') == 'pearls':
            c.set_source_rgb(*hexc('#6a3a1e')); c.paint()
            for k in range(8): c.rectangle(0, k * 96, W, 4); c.set_source_rgba(0, 0, 0, 0.18); c.fill()
            z = 1 + u * 0.01; c.save(); c.translate(W / 2, H / 2); c.scale(z, z)
            ell(c, -160, 40, 190, 120); fillstroke(c, hexc('#a8283a'), 6)   # the pincushion
            for k in range(7): ell(c, -160 + math.cos(k) * 120, 40 + math.sin(k * 1.3) * 60, 6, 6); fillstroke(c, (0.85, 0.85, 0.9), 2)
            c.move_to(-60, -20); c.curve_to(-20, 10, -10, 50, -40, 90); c.set_source_rgb(0.25, 0.05, 0.08); c.set_line_width(10); c.stroke()   # the slit
            n = int(min(34, 4 + max(0, u - 0.6) * 18))
            for k in range(34):   # pearls sliding out in a curve
                if k >= n: break
                q = k / 33; px = -40 + q * 420; py = 60 - math.sin(q * math.pi) * 110 + q * 60
                ell(c, px, py, 17, 17); fillstroke(c, (0.96, 0.94, 0.9), 3); ell(c, px - 5, py - 6, 5, 4); c.set_source_rgba(1, 1, 1, 0.9); c.fill()
            c.move_to(300, 180); c.line_to(480, 120); c.set_source_rgb(*hexc('#c0c0c8')); c.set_line_width(14); c.stroke()   # the penknife
            c.move_to(300, 180); c.line_to(220, 210); c.set_source_rgb(*hexc('#5a3a22')); c.set_line_width(24); c.stroke()
            c.restore()
        else:   # footprints in snow, by lantern light
            c.set_source_rgb(0.86, 0.9, 0.98); c.paint(); z = 1 + u * 0.006; c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.rotate(-0.25)
            for k in range(-8, 9):   # heavy boots, up the path
                ell(c, -150 + (k % 2) * 60, k * 60, 26, 40); c.set_source_rgba(0.45, 0.5, 0.65, 0.35); c.fill()
            for k in range(-8, 9):   # town shoes, up and back down
                ell(c, 90 + (k % 2) * 40, k * 60 + 10, 16, 30); c.set_source_rgba(0.45, 0.5, 0.65, 0.3); c.fill()
                ell(c, 230 + (k % 2) * 40, k * 60 + 40, 16, 30); c.set_source_rgba(0.45, 0.5, 0.65, 0.3); c.fill()
            c.restore(); g = cairo.RadialGradient(W * 0.6, H * 0.4, 50, W * 0.6, H * 0.4, 700); g.add_color_stop_rgba(0, 1, 0.85, 0.5, 0.25); g.add_color_stop_rgba(1, 0.05, 0.05, 0.15, 0.6); c.rectangle(0, 0, W, H); c.set_source(g); c.fill()
            snow(c, t, rect=(0, 0, W, H), n=60)
        caption(c, shot.get('caption'), min(1, u / 0.6))
    elif typ == 'card':
        c.set_source_rgb(*hexc('#0b1436')); c.paint()
        if shot.get('snow'): snow(c, t, rect=(0, 0, W, H), n=90)
        c.select_font_face('DejaVu Serif', cairo.FONT_SLANT_ITALIC, 0); c.set_font_size(40); txt = shot.get('text', ''); e = c.text_extents(txt)
        c.move_to(W / 2 - e[4] / 2, H / 2 - 60); c.set_source_rgba(0.98, 0.9, 0.7, min(1, u / 1.0)); c.show_text(txt)
        if shot.get('sub'):
            c.select_font_face('DejaVu Sans', 0, 1); c.set_font_size(26); e = c.text_extents(shot['sub']); a = min(1, max(0, (u - 1.2) / 0.8))
            c.rectangle(W / 2 - e[4] / 2 - 24, H / 2 + 10, e[4] + 48, 56); c.set_source_rgba(0.75, 0.15, 0.18, 0.9 * a); c.fill()
            c.move_to(W / 2 - e[4] / 2, H / 2 + 48); c.set_source_rgba(1, 1, 1, a); c.show_text(shot['sub'])
    else:   # two / group / flashback / reveal: people in a place, the camera cuts to whoever talks
        key, kind = placeof(E, shot)
        if typ == 'two': who, xs, fc = two_people(E, shot)
        elif typ == 'flashback':
            who = shot['who']; xs = [760, 1180]; fc = [1, -1]
            if len(who) == 1 and kind == 'hall': xs = [CLOCK_X - 200]; fc = [1]
        elif typ == 'reveal':
            who = [shot['who']] + [w for w in shot.get('all', []) if w != shot['who']]; n = len(who)
            xs = [960] + [lerp(260, 1700, k / (n - 2)) if n > 2 else 600 for k in range(n - 1)]; xs = [xs[0]] + [x if abs(x - 960) > 180 else x + (220 if x > 960 else -220) for x in xs[1:]]
            fc = [1] + [1 if x < 960 else -1 for x in xs[1:]]
        else:
            who = shot['who']; n = len(who); lo, hi = (150, 1590) if n >= 6 else (380, 1580); xs = [lerp(lo, hi, k / max(1, n - 1)) for k in range(n)]; fc = [1 if x < (lo + hi) / 2 else -1 for x in xs]
        sit = shot.get('sit', [])
        table = typ == 'group' and kind == 'pub'
        ppl = standers(E, who, t, xs, fc, sit=sit)
        if typ == 'reveal' and 'co' in who:   # Doyle steps to Felix and puts a hand on his shoulder on the line that says so
            hl = next((Lx for Lx in sp_['lines'] if 'hand on' in Lx['text']), None)
            if hl and t >= hl['start']:
                k = ease((t - hl['start']) / 1.2); i = who.index('co'); ppl[i]['x'] = lerp(ppl[i]['x'], 960 - 150, k); ppl[i]['face'] = 1
                ppl[i]['arms']['R'] = (lerp(30, 110, k), lerp(168, -10, k), 0.0)
        if spk in who and not table:
            P = ppl[who.index(spk)]; others = [q for q in ppl if q is not P]
            seg = int((t - L['start']) / 4.2); r = hsh(L['i'] * 13.7 + seg * 5.3)
            hs = look(spk)['h']; cam = (P['x'] + P['face'] * 120, 505, 0.95)
            if seg > 0 and r < 0.4: cam = (P['x'] + P['face'] * 50, P['y'] - 560 * hs, 1.9)   # close-up on the talker
            elif seg > 0 and r < 0.62 and others:                                                # a listener's reaction
                Q = others[int(r * 97) % len(others)]; cam = (Q['x'] + Q['face'] * 50, Q['y'] - 560 * look(who[ppl.index(Q)])['h'], 1.8)
        else: cam = (sum(xs) / len(xs) + (60 if len(who) >= 6 and kind == 'hall' else 0), 560 if not table else 600, (0.56 if len(who) >= 6 else 0.62) if len(who) > 2 or table else 0.72)
        if typ == 'flashback' and len(who) == 1 and kind == 'hall': cam = (CLOCK_X - 90, 520, 0.95)
        if table and spk in who: P = ppl[who.index(spk)]; cam = (P['x'], 500, 0.95)
        draw_place(c, E, key, kind, t, cam, shot)
        order = sorted(range(len(ppl)), key=lambda i: abs(ppl[i]['x'] - cam[0]) * -1)   # nearest the camera centre last
        if table:
            for P in ppl: P['y'] = 868
            for i in order: person(c, ppl[i], who[i])
            c.rectangle(240, 640, 1440, 40); fillstroke(c, hexc('#9a5a2c'), 6); c.rectangle(260, 680, 1400, 215); fillstroke(c, hexc('#6a3218'), 6)
            for P in ppl: ell(c, P['x'] - P['face'] * 10, 640, 50, 10); fillstroke(c, (0.96, 0.94, 0.9), 3)
        else:
            for P, w in zip(ppl, who):   # chair and table legs go behind the sitter
                if P.get('sit'):
                    f = P['face']; sy = 880 - 170 * look(w)['h']; bx = P['x'] - f * 100; wood = hexc('#a8572a')
                    for lx in (P['x'] + f * 50, bx): c.rectangle(lx - 6, sy, 12, 880 - sy); fillstroke(c, dark(wood), 4)     # chair legs
                    c.rectangle(bx - 7, sy - 170, 14, 170); fillstroke(c, wood, 4)                                                 # chair back post
                    ell(c, bx, sy - 172, 12, 8); fillstroke(c, wood, 4)
                    lo, hi = min(P['x'] - 60, bx - 8), max(P['x'] + 60, bx + 8); c.rectangle(lo, sy - 4, hi - lo, 18); fillstroke(c, wood, 4)                                              # seat
                    tx = P['x'] + f * 120; c.rectangle(tx - 9, 690, 18, 180); fillstroke(c, hexc('#7a4420'), 4)                     # table pedestal
                    ell(c, tx, 876, 62, 12); fillstroke(c, hexc('#7a4420'), 4)
            for i in order: person(c, ppl[i], who[i])
            for P, w in zip(ppl, who):
                if P.get('sit'):
                    tx = P['x'] + P['face'] * 120; ell(c, tx, 690, 170, 30); fillstroke(c, hexc('#9a5a2c'), 6)
                    if shot.get('cup') == w: ell(c, tx + P['face'] * 10, 690, 40, 9); fillstroke(c, (0.96, 0.94, 0.9), 3); cup(c, tx + P['face'] * 10, 668, t)
        end_place(c)
        if typ == 'flashback':
            g = cairo.RadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85); g.add_color_stop_rgba(0, 1, 1, 1, 0); g.add_color_stop_rgba(1, 0.95, 0.92, 0.85, 0.85); c.rectangle(0, 0, W, H); c.set_source(g); c.fill()
        caption(c, shot.get('caption'), min(1, u / 0.6))
    # dip to black at each shot change
    a = 1 - min(1, u / 0.25, (sp_['t1'] - t) / 0.25)
    if a > 0 and sp_['t0'] > 0.01: c.rectangle(0, 0, W, H); c.set_source_rgba(0, 0, 0, a * 0.85); c.fill()
    if t < 1: c.rectangle(0, 0, W, H); c.set_source_rgba(0, 0, 0, 1 - t); c.fill()
    vg = cairo.RadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95); vg.add_color_stop_rgba(0, 0, 0, 0, 0); vg.add_color_stop_rgba(1, 0, 0, 0, 0.3); c.rectangle(0, 0, W, H); c.set_source(vg); c.fill()
def cup(c, x, y, t):
    c.move_to(x - 30, y - 18); c.line_to(x - 24, y + 14); c.curve_to(x - 10, y + 22, x + 10, y + 22, x + 24, y + 14); c.line_to(x + 30, y - 18); c.close_path(); fillstroke(c, (0.98, 0.97, 0.94), 4.5)
    ell(c, x, y - 18, 30, 7); fillstroke(c, (0.55, 0.3, 0.14), 3.5); c.arc(x + 34, y - 2, 10, -1.6, 1.6); c.set_source_rgb(*INK); c.set_line_width(4.5); c.stroke()
    for k in range(2):
        ph = t * 1.4 + k * 2.1; c.move_to(x - 8 + k * 16, y - 30); c.curve_to(x - 18 + k * 16 + math.sin(ph) * 6, y - 55, x + 2 + k * 16 + math.sin(ph + 1) * 6, y - 75, x - 6 + k * 16, y - 100); c.set_source_rgba(1, 1, 1, 0.5); c.set_line_width(5); c.stroke()

def main():
    d = sys.argv[1]; E = Ep(d)
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); c = cairo.Context(surf); c.set_line_join(cairo.LINE_JOIN_ROUND)
    if len(sys.argv) > 2 and sys.argv[2] == 'STILLS':
        for t in map(float, sys.argv[3:]):
            SPR.clear()
            for k in range(36): frame(c, E, max(0, t - (36 - k) / FPS))   # settle the springs
            frame(c, E, t); surf.write_to_png(f'/tmp/t2d_{t:06.1f}.png')
        return
    out = sys.argv[2]; a = float(os.environ.get('T0', 0)); z = float(os.environ.get('T1', E.total)); n = int(round((z - a) * FPS))
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for i in range(n):
        frame(c, E, a + i / FPS); surf.flush(); ff.stdin.write(bytes(surf.get_data()))
        if i % 1200 == 0: print(i, n, flush=True)
    ff.stdin.close(); ff.wait()
if __name__ == '__main__': main()
