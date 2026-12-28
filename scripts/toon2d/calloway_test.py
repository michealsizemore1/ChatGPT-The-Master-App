"""Option 2, storybook style (Dec 28 2026): painted background, soft shading, hands with fingers, side-view walk.
Option 2 test: a true 2D cartoon (flat colours, thick ink, rubber-hose limbs, big eyes) of The Calloway Files
Episode 1, Hester in the bar (372.2–400.4 s). Drawn with cairo; lip sync from env3d.json.
python3 scene.py OUT.mp4 [STILLS t1 t2 …]"""
import sys, json, math, subprocess, os, random
import cairocffi as cairo
W, H, FPS = 1280, 720, 24
T0, T1 = 372.2, 400.4
CF = '/tmp/cfn'
tl = json.load(open(f'{CF}/tl.json')); env = json.load(open(f'{CF}/env3d.json'))
LINES = [tl['lines'][i] for i in (41, 42, 43, 44)]
INK = (0.17, 0.10, 0.08)   # warm brown ink, like a storybook
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
def ease(x): x = max(0, min(1, x)); return x * x * (3 - 2 * x)
def lerp(a, b, k): return a + (b - a) * k
def talk(who, t):
    for L in LINES:
        if L['voice'] != who: continue
        k = int((t - L['speak']) * FPS); e = env.get(str(L['i']))
        if e and 0 <= k < len(e): return max(0, min(1, e[k] * 3.2))
    return 0.0
def speaking(who, t): return any(L['voice'] == who and L['speak'] - 0.1 <= t <= L['speak'] + L['len'] + 0.1 for L in LINES)

SHADE = [True]
LIGHT = [1.0]   # +1: light from the right, -1: from the left
def fillstroke(c, col, lw=5):
    c.set_source_rgb(*col); c.fill_preserve()
    if SHADE[0]:
        x0, y0, x1, y1 = c.fill_extents()
        if x1 - x0 > 14 and y1 - y0 > 14:
            c.save(); c.clip_preserve()
            if LIGHT[0] > 0: g = cairo.LinearGradient(x0, y0, x1, y1)
            else: g = cairo.LinearGradient(x1, y0, x0, y1)
            g.add_color_stop_rgba(0, 0.30, 0.12, 0.18, 0.30); g.add_color_stop_rgba(0.45, 0.30, 0.12, 0.18, 0.08); g.add_color_stop_rgba(0.62, 1, 1, 1, 0.0); g.add_color_stop_rgba(1, 1, 0.95, 0.8, 0.16)
            c.set_source(g); c.paint(); c.restore()
    c.set_source_rgb(*INK); c.set_line_width(lw * 0.8); c.stroke()
def ell(c, x, y, rx, ry, rot=0):
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(rx, ry); c.arc(0, 0, 1, 0, 2 * math.pi); c.restore()
def hose(c, p0, p1, bend, w, col, end=None):
    """a rubber-hose limb: ink stroke, then colour stroke on top"""
    mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2; dx, dy = p1[0] - p0[0], p1[1] - p0[1]; L = math.hypot(dx, dy) or 1
    cx, cy = mx - dy / L * bend, my + dx / L * bend
    for lw, cl in ((w + 10, INK), (w, col)):
        c.move_to(*p0); c.curve_to(lerp(p0[0], cx, .7), lerp(p0[1], cy, .7), lerp(p1[0], cx, .7), lerp(p1[1], cy, .7), *p1)
        c.set_source_rgb(*cl); c.set_line_width(lw); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
def capsule(c, x0, y0, x1, y1, w, col, ink=7):
    for lw, cl in ((w + ink, INK), (w, col)):
        c.move_to(x0, y0); c.line_to(x1, y1); c.set_source_rgb(*cl); c.set_line_width(lw); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
def mitt(c, x, y, r, col, ang=0, open_=0.0, thumb=1):
    """a hand with four fingers and a thumb. local +y runs along the forearm, out of the wrist.
    open_: 0 relaxed (fingers loosely curled) … 1 open and spread; 2 pointing; -1 holding (wrapped)"""
    c.save(); c.translate(x, y); c.rotate(ang); k = r / 20
    c.scale(k, k)
    pose = 'hold' if open_ < 0 else 'point' if open_ >= 1.5 else 'open' if open_ > 0.45 else 'relax'
    spread = {'open': 0.26, 'relax': 0.06, 'point': 0.05, 'hold': 0.03}[pose]
    fl = {'open': 17, 'relax': 11, 'point': 8, 'hold': 7}[pose]
    fingers = []
    for i in range(4):
        bx = -10 + i * 6.7; a_ = (i - 1.5) * spread
        L = fl * (0.86 if i in (0, 3) else 1.0)
        if pose == 'point' and i == 1: L, a_ = 24, 0.02
        tip = (bx + math.sin(a_) * L, 14 + math.cos(a_) * L)
        if pose in ('relax', 'hold') and not (pose == 'point' and i == 1): tip = (tip[0] - thumb * 3, tip[1] - (2 if pose == 'relax' else 4))
        fingers.append((bx, 12, tip[0], tip[1]))
    for f in fingers: capsule(c, *f, 9, col, ink=3)
    # palm
    c.move_to(-14, -4); c.curve_to(-16, 8, -14, 16, -8, 18); c.line_to(10, 18); c.curve_to(16, 16, 17, 6, 14, -4); c.curve_to(6, -8, -6, -8, -14, -4); c.close_path()
    SH0 = SHADE[0]; SHADE[0] = False; fillstroke(c, col, 2.6); SHADE[0] = SH0
    for f in fingers: capsule(c, f[0], f[1] + 3, f[0], f[1] + 3.5, 9, col, ink=0)   # tidy the knuckles over the palm edge
    # thumb
    tx = -thumb * 13; ta = -thumb * (0.9 if pose == 'open' else 0.45)
    capsule(c, tx, 4, tx + math.sin(ta) * -thumb * -12 * thumb, 4 + math.cos(ta) * 12, 8, col, ink=3)
    c.restore()

CAST = {
    'ca': dict(arm=88, skin='#f3c6a4', hair='#2a1d18', coat='#7b8794', coat2='#5f6a76', scarf='#c8262e', hat='#3b3f52', legs='#2b2b33', shoe='#1c1416', h=1.0),
    'he': dict(arm=76, skin='#f5cfae', hair='#8a3b1e', coat='#2f8a4a', coat2='#226a37', apron='#f4efe2', legs='#3a2a2a', shoe='#2a1a14', h=0.96),
}

def head(c, P, who, t, x, y, s, face):
    C = CAST[who]; m = P.get('talk', 0); bl = P.get('blink', 0); br = P.get('brow', 0); look = P.get('look', (face * 0.5, 0)); tilt = P.get('tilt', 0)
    c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s); prof = bool(P.get('profile'))
    sk = hexc(C['skin']); hr = hexc(C['hair'])
    sq = 1 + P.get('hsq', 0)
    c.save(); c.scale(1 / math.sqrt(sq), sq)
    if who == 'he':   # bun behind
        ell(c, -face * 30, -78, 34, 30); fillstroke(c, hr)
    if who == 'ca':   # bob behind
        c.move_to(-78, -30); c.curve_to(-92, 40, -60, 70, -20, 62); c.line_to(20, 62); c.curve_to(60, 70, 92, 40, 78, -30); c.close_path(); fillstroke(c, hr)
    # ear
    ell(c, -face * (22 if prof else 66), 4, 13, 18); fillstroke(c, sk, 4.5)
    # head
    c.move_to(0, -88); c.curve_to(62, -88, 78, -30, 76, 10); c.curve_to(74, 60, 40, 84, 0, 86); c.curve_to(-40, 84, -74, 60, -76, 10); c.curve_to(-78, -30, -62, -88, 0, -88); c.close_path()
    fillstroke(c, sk, 5.5)
    fx = face * (40 if prof else 18)   # features shifted toward the way they face
    # cheeks
    for sx in ((face,) if prof else (-1, 1)): ell(c, fx + sx * (6 if prof else 40), 34, 14, 8); c.set_source_rgba(0.95, 0.45, 0.45, 0.35); c.fill()
    # eyes
    for sx in ((face,) if prof else (-1, 1)):
        ex = fx + sx * (4 if prof else 24); ey = -12
        if bl < 0.5: ell(c, ex, ey, 17, 22); fillstroke(c, (1, 1, 1), 4)   # closed eyes are just a line
        if bl < 0.5:
            ell(c, ex + look[0] * 6, ey + 4 + look[1] * 5, 7.5, 10); c.set_source_rgb(*INK); c.fill()
            ell(c, ex + look[0] * 6 - 2.5, ey + 0, 2.6, 3); c.set_source_rgb(1, 1, 1); c.fill()
            if bl > 0:   # lid coming down
                c.save(); ell(c, ex, ey, 17, 22); c.clip(); c.rectangle(ex - 20, ey - 26, 40, 48 * bl * 2); c.set_source_rgb(*sk); c.fill(); c.restore()
        else:
            c.move_to(ex - 15, ey + 2); c.curve_to(ex - 6, ey + 10, ex + 6, ey + 10, ex + 15, ey + 2); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
        # brows
        by = ey - 30 - br * 9; inner = sx * (-1)
        c.move_to(ex - 15, by + (4 if inner < 0 else -2) * (1 - br) * 0.0 + (3 if sx < 0 else 0) - br * 2 * (1 if sx > 0 else -0.5))
        c.line_to(ex + 15, by - (3 if sx > 0 else 0) + br * 2)
        c.set_source_rgb(*hr if who == 'he' else INK); c.set_line_width(7); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
    # nose
    c.move_to(fx + face * 2, 4); c.curve_to(fx + face * 14, 18, fx + face * 10, 24, fx - face * 2, 24); c.set_source_rgb(*INK); c.set_line_width(3.5); c.stroke()
    # mouth
    mx, my = fx, 50; ow = 20 + m * 8; oh = 3 + m * 22
    if m < 0.06:
        sm = P.get('smile', 0.2)
        c.move_to(mx - 18, my - 2 * sm); c.curve_to(mx - 6, my + 8 * sm, mx + 6, my + 8 * sm, mx + 18, my - 2 * sm); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    else:
        ell(c, mx, my + oh * 0.3, ow, oh); c.set_source_rgb(0.35, 0.05, 0.08); c.fill_preserve(); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
        if m > 0.35:
            c.save(); ell(c, mx, my + oh * 0.3, ow, oh); c.clip(); ell(c, mx, my + oh * 1.05, ow * 0.7, oh * 0.5); c.set_source_rgb(0.9, 0.4, 0.45); c.fill()
            c.rectangle(mx - ow, my + oh * 0.3 - oh, ow * 2, oh * 0.32); c.set_source_rgb(1, 1, 1); c.fill(); c.restore()
    # hair front
    if who == 'ca':
        c.move_to(-76, -10); c.curve_to(-80, -70, -40, -100, 0, -98); c.curve_to(40, -100, 80, -70, 76, -10); c.curve_to(50, -40, face * 20, -50, -face * 10, -34); c.curve_to(-30, -40, -60, -30, -76, -10); c.close_path(); fillstroke(c, hr)
        # cloche hat
        c.move_to(-90, -30); c.curve_to(-96, -110, 96, -110, 90, -30); c.curve_to(60, -44, -60, -44, -90, -30); c.close_path(); fillstroke(c, hexc(C['hat']))
        c.move_to(-86, -42); c.curve_to(-40, -54, 40, -54, 86, -42); c.set_source_rgb(*hexc('#c8262e')); c.set_line_width(9); c.stroke()
    else:
        c.move_to(-74, -14); c.curve_to(-80, -78, -36, -100, 0, -98); c.curve_to(36, -100, 80, -78, 74, -14); c.curve_to(60, -50, 20, -60, 0, -56); c.curve_to(-20, -60, -60, -50, -74, -14); c.close_path(); fillstroke(c, hr)
        for k in range(4): c.move_to(-50 + k * 30, -84); c.curve_to(-40 + k * 30, -70, -30 + k * 30, -66, -20 + k * 30, -62); c.set_source_rgb(*INK); c.set_line_width(2.5); c.stroke()
    c.restore(); c.restore()

def person(c, P, who, t):
    """P: x, y (feet), s (scale), face (+1 right/-1 left), sit, walk (phase or None), arms: dict L/R → (hand dx, dy, open)"""
    C = CAST[who]; x, y, s, face = P['x'], P['y'], P['s'] * C['h'], P['face']
    sq = P.get('sq', 0)   # squash (+) / stretch (−)
    c.save(); c.translate(x, y); c.scale(s * (1 + sq * 0.6), s * (1 - sq))
    coat, coat2 = hexc(C['coat']), hexc(C['coat2']); sk = hexc(C['skin']); lg = hexc(C['legs']); sh = hexc(C['shoe'])
    bob = 0; wk = P.get('walk')
    if wk is not None: bob = -abs(math.sin(wk)) * 14
    c.translate(0, bob)
    hip = (0, -250) if not P.get('sit') else (0, -170)
    # legs
    if P.get('sit'):
        for k, sx in enumerate((-1, 1)):
            kn = (face * 85 + sx * 14, -175); ft = (face * 95 + sx * 14, -10)
            hose(c, (sx * 16, -170), kn, 6, 36, lg); hose(c, kn, ft, -6, 32, lg)
            ell(c, ft[0] + face * 16, ft[1], 30, 14); fillstroke(c, sh)
    else:
        for k, sx in enumerate((-1, 1)):
            ph = (wk or 0) + (0 if k == 0 else math.pi); sw = math.sin(ph) * (40 if wk is not None else 0)
            lift = max(0, math.cos(ph)) * (26 if wk is not None else 0)
            sp_ = 6 if P.get('profile') else 22
            ft = (sx * sp_ + face * sw, -12 - lift)
            hose(c, (sx * sp_ * 0.9, -250), ft, -face * (10 + lift * 0.6), 34, lg)
            ell(c, ft[0] + face * 18, ft[1] + 2, 32, 14); fillstroke(c, sh)
    prof = bool(P.get('profile'))
    # body
    c.save(); c.translate(*hip)
    if prof:   # far arm first, behind the body
        draw_arms(c, P, who, C, face, prof, ('far',), coat, coat2, sk)
        c.save(); c.scale(0.66, 1)
    if who == 'ca':   # long coat
        top = -260; c.move_to(-58, top); c.curve_to(-80, -140, -96, -40, -92, 60 if not P.get('sit') else 20); c.line_to(92, 60 if not P.get('sit') else 20); c.curve_to(96, -40, 80, -140, 58, top); c.curve_to(30, top - 18, -30, top - 18, -58, top); c.close_path(); fillstroke(c, coat, 6)
        c.move_to(face * 6, top + 6); c.line_to(face * 2, 50); c.set_source_rgb(*coat2); c.set_line_width(5); c.stroke()
        for k in range(3): ell(c, face * 20, top + 70 + k * 60, 6, 6); fillstroke(c, (0.2, 0.2, 0.24), 3)
        # scarf
        c.move_to(-46, top - 4); c.curve_to(-30, top + 26, 30, top + 26, 46, top - 4); c.line_to(42, top - 22); c.curve_to(20, top - 6, -20, top - 6, -42, top - 22); c.close_path(); fillstroke(c, hexc(C['scarf']), 5)
        c.move_to(face * 26, top + 16); c.curve_to(face * 36, top + 70, face * 30, top + 110, face * 44, top + 130); c.set_source_rgb(*INK); c.set_line_width(26); c.stroke()
        c.move_to(face * 26, top + 16); c.curve_to(face * 36, top + 70, face * 30, top + 110, face * 44, top + 130); c.set_source_rgb(*hexc(C['scarf'])); c.set_line_width(17); c.stroke()
    else:   # dress + apron
        top = -250; c.move_to(-54, top); c.curve_to(-70, -150, -84, -20, -110, 40); c.line_to(110, 40); c.curve_to(84, -20, 70, -150, 54, top); c.curve_to(26, top - 16, -26, top - 16, -54, top); c.close_path(); fillstroke(c, coat, 6)
        c.move_to(-40, -120); c.curve_to(-46, -40, -56, 0, -64, 38); c.line_to(64, 38); c.curve_to(56, 0, 46, -40, 40, -120); c.close_path(); fillstroke(c, hexc(C['apron']), 4.5)
        c.move_to(-36, top + 4); c.line_to(0, top + 40); c.line_to(36, top + 4); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    if prof: c.restore()
    draw_arms(c, P, who, C, face, prof, ('near',) if prof else ('L', 'R'), coat, coat2, sk)
    head(c, P, who, t, face * (14 if prof else 6), -330 + P.get('hdy', 0), 1.0, face)
    c.restore(); c.restore()

def draw_arms(c, P, who, C, face, prof, which, coat, coat2, sk):
    shoulders = {'L': (-face * 60, -234), 'R': (face * 60, -234), 'near': (face * 6, -232), 'far': (-face * 2, -238)}
    for side in which:   # two-bone arm: upper arm + forearm of fixed length, elbow worked out (stays low and to the back)
        a = P['arms'].get(side, (0, 170, 0)); sp = shoulders[side]
        L1 = L2 = C.get('arm', 86); dx, dy = a[0], a[1]; d = math.hypot(dx, dy) or 1
        if d > L1 + L2 - 2: dx, dy = dx * (L1 + L2 - 2) / d, dy * (L1 + L2 - 2) / d; d = L1 + L2 - 2
        ca_ = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d); ang = math.atan2(dy, dx); off = math.acos(max(-1, min(1, ca_)))
        cands = [(sp[0] + L1 * math.cos(ang + sg * off), sp[1] + L1 * math.sin(ang + sg * off)) for sg in (1, -1)]
        out_ = (1 if sp[0] > 0 else -1) if not prof else -face   # front view: elbows down and OUT; side view: elbows bend backwards
        el = max(cands, key=lambda e: e[1] * 1.0 + out_ * (e[0] - sp[0]) * 0.7)   # elbows low, a little outward
        hand = (sp[0] + dx, sp[1] + dy); col_ = coat if who == 'ca' else coat2
        if side == 'far': col_ = tuple(v * 0.72 for v in col_)
        for lw, cl in ((42, INK), (32, col_)):   # one sleeve: both segments inked first, then coloured, so no seam shows at the elbow
            c.move_to(*sp); c.line_to(*el); c.line_to(*hand); c.set_source_rgb(*cl); c.set_line_width(lw if cl is INK else lw); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke()
        mitt(c, hand[0], hand[1], 21, sk if side != 'far' else tuple(v * 0.85 for v in sk), ang=math.atan2(hand[1] - el[1], hand[0] - el[0]) - math.pi / 2, open_=a[2], thumb=(-out_ if not prof else face))

# ---- the bar (painted once per framing) ----
STAR = [(random.Random(k).random(), random.Random(k + 99).random()) for k in range(60)]
def bar(c, t):
    g = cairo.LinearGradient(0, 0, 0, 900); g.add_color_stop_rgb(0, *hexc('#6e3a28')); g.add_color_stop_rgb(1, *hexc('#a4583a'))
    c.rectangle(-400, -200, 2800, 1100); c.set_source(g); c.fill()
    for k in range(-6, 40):   # wallpaper stripes + diamonds
        c.rectangle(k * 64, -200, 10, 1100); c.set_source_rgba(1, 0.85, 0.6, 0.08); c.fill()
    # beams
    for bx in (150, 820, 1500): c.rectangle(bx, -200, 40, 1100); c.set_source_rgb(*hexc('#4a2414')); c.fill()
    c.rectangle(-400, 40, 2800, 34); fillstroke(c, hexc('#4a2414'), 4)
    # window with snow
    wx, wy, ww, wh = 300, 180, 300, 330
    c.rectangle(wx - 16, wy - 16, ww + 32, wh + 32); fillstroke(c, hexc('#5a2e1a'), 6)
    gw = cairo.LinearGradient(0, wy, 0, wy + wh); gw.add_color_stop_rgb(0, *hexc('#13204a')); gw.add_color_stop_rgb(1, *hexc('#2c3f7a'))
    c.rectangle(wx, wy, ww, wh); c.set_source(gw); c.fill()
    c.save(); c.rectangle(wx, wy, ww, wh); c.clip()
    c.move_to(wx, wy + wh - 60); c.curve_to(wx + 80, wy + wh - 110, wx + 160, wy + wh - 40, wx + ww, wy + wh - 90); c.line_to(wx + ww, wy + wh); c.line_to(wx, wy + wh); c.close_path(); c.set_source_rgb(*hexc('#dfe8ff')); c.fill()
    c.rectangle(wx + 190, wy + 90, 34, 150); fillstroke(c, (0.95, 0.95, 0.98), 3)   # the lighthouse, dark
    c.rectangle(wx + 190, wy + 140, 34, 22); c.set_source_rgb(*hexc('#c8262e')); c.fill()
    c.move_to(wx + 186, wy + 90); c.line_to(wx + 207, wy + 66); c.line_to(wx + 228, wy + 90); c.close_path(); fillstroke(c, (0.25, 0.25, 0.3), 3)
    for k, (a, b) in enumerate(STAR):
        sy = (b * wh + t * (30 + a * 30)) % wh; sx = a * ww + math.sin(t * 1.3 + k) * 6
        ell(c, wx + sx, wy + sy, 3.2, 3.2); c.set_source_rgb(1, 1, 1); c.fill()
    c.restore()
    c.move_to(wx + ww / 2, wy); c.line_to(wx + ww / 2, wy + wh); c.move_to(wx, wy + wh / 2); c.line_to(wx + ww, wy + wh / 2); c.set_source_rgb(*hexc('#5a2e1a')); c.set_line_width(12); c.stroke()
    # shelf with bottles
    c.rectangle(1300, 250, 520, 18); fillstroke(c, hexc('#5a2e1a'), 4)
    for k, colr in enumerate(['#2e7d4f', '#8c2f39', '#c9a227', '#2e5d8c', '#6b3fa0', '#2e7d4f', '#b8662c']):
        bx = 1330 + k * 68; c.move_to(bx, 250); c.line_to(bx, 190); c.curve_to(bx, 172, bx + 10, 170, bx + 10, 150); c.line_to(bx + 22, 150); c.curve_to(bx + 22, 170, bx + 32, 172, bx + 32, 190); c.line_to(bx + 32, 250); c.close_path(); fillstroke(c, hexc(colr), 4)
        c.rectangle(bx + 4, 200, 8, 30); c.set_source_rgba(1, 1, 1, 0.35); c.fill()
    # bar counter
    c.rectangle(1240, 520, 700, 60); fillstroke(c, hexc('#7a3c1e'), 6)
    c.rectangle(1260, 580, 660, 330); fillstroke(c, hexc('#5c2a14'), 6)
    for k in range(5): c.rectangle(1290 + k * 128, 620, 96, 240); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    # hanging lamp + glow
    gl = cairo.RadialGradient(980, 170, 10, 980, 170, 420); gl.add_color_stop_rgba(0, 1, 0.85, 0.45, 0.45 + 0.04 * math.sin(t * 3)); gl.add_color_stop_rgba(1, 1, 0.7, 0.3, 0)
    c.rectangle(-400, -200, 2800, 1100); c.set_source(gl); c.fill()
    c.move_to(980, -200); c.line_to(980, 120); c.set_source_rgb(*INK); c.set_line_width(5); c.stroke()
    c.move_to(930, 170); c.line_to(950, 120); c.line_to(1010, 120); c.line_to(1030, 170); c.close_path(); fillstroke(c, hexc('#2f6b4a'), 5)
    ell(c, 980, 176, 22, 12); fillstroke(c, (1, 0.95, 0.7), 4)
    # floor
    c.rectangle(-400, 880, 2800, 400); fillstroke(c, hexc('#8a4a24'), 6)
    for k in range(-6, 40): c.move_to(k * 90, 880); c.line_to(k * 90 - 200, 1300); c.set_source_rgba(0, 0, 0, 0.25); c.set_line_width(4); c.stroke()
    # Hester's little table (drawn by the scene after her legs)

def table(c):
    c.move_to(1050, 700); c.line_to(1070, 880); c.move_to(1330, 700); c.line_to(1310, 880); c.set_source_rgb(*INK); c.set_line_width(16); c.stroke()
    c.move_to(1050, 700); c.line_to(1070, 880); c.move_to(1330, 700); c.line_to(1310, 880); c.set_source_rgb(*hexc('#6a3218')); c.set_line_width(8); c.stroke()
    ell(c, 1190, 690, 190, 34); fillstroke(c, hexc('#9a5a2c'), 6)
def chair(c, x):
    c.rectangle(x - 70, 690, 140, 26); fillstroke(c, hexc('#c06a2a'), 5)
    for dx in (-60, 56): c.rectangle(x + dx, 716, 12, 170); fillstroke(c, hexc('#8a4a1c'), 4)
    c.rectangle(x + 50, 470, 24, 230); fillstroke(c, hexc('#c06a2a'), 5)


BGS = 1.5; BGX, BGY, BGW, BGH = -400, -200, 2800, 1500
_BG = [None]
def build_bg():
    import numpy as np, cv2
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, int(BGW * BGS), int(BGH * BGS)); c = cairo.Context(surf)
    c.scale(BGS, BGS); c.translate(-BGX, -BGY); c.set_line_join(cairo.LINE_JOIN_ROUND)
    st = STAR[:]; STAR.clear(); bar(c, 0.0); STAR.extend(st)
    # storybook richness: plank tones, wainscot, a fishing net with floats, barrels, coat pegs, a rug and a light pool
    R = random.Random(3)
    for k in range(-8, 44):
        x0 = k * 64; tone = R.uniform(-0.06, 0.06)
        c.rectangle(x0, 74, 64, 640); c.set_source_rgba(0.5 + tone, 0.25 + tone, 0.12, 0.10); c.fill()
        for g in range(3):
            gx = x0 + R.uniform(8, 56); c.move_to(gx, 80); c.curve_to(gx + R.uniform(-6, 6), 300, gx + R.uniform(-6, 6), 500, gx, 712); c.set_source_rgba(0.25, 0.1, 0.05, 0.12); c.set_line_width(1.5); c.stroke()
    c.rectangle(-400, 712, 2800, 168); c.set_source_rgb(*hexc('#5e2e18')); c.fill()
    for k in range(-4, 24): c.rectangle(k * 130 + 14, 730, 104, 130); fillstroke(c, hexc('#6c3820'), 4)
    c.rectangle(-400, 704, 2800, 16); fillstroke(c, hexc('#3e1c0c'), 4)
    c.rectangle(1240, 520, 700, 60); fillstroke(c, hexc('#7a3c1e'), 6)          # the bar counter again, in front of the wainscot
    c.rectangle(1260, 580, 660, 300); fillstroke(c, hexc('#5c2a14'), 6)
    for k in range(5): c.rectangle(1290 + k * 128, 620, 96, 220); c.set_source_rgb(*INK); c.set_line_width(4); c.stroke()
    # net and floats in the corner
    for i in range(9):
        c.move_to(40 + i * 22, 90); c.curve_to(60 + i * 20, 200, 30 + i * 24, 300, 50 + i * 22, 420); c.set_source_rgba(0.85, 0.75, 0.55, 0.7); c.set_line_width(2.5); c.stroke()
    for j in range(7):
        c.move_to(40, 110 + j * 46); c.curve_to(110, 130 + j * 46, 160, 100 + j * 46, 240, 120 + j * 46); c.set_source_rgba(0.85, 0.75, 0.55, 0.7); c.set_line_width(2.5); c.stroke()
    for (fx_, fy_, col_) in ((70, 150, '#d9482f'), (160, 260, '#f0b429'), (210, 170, '#d9482f'), (110, 360, '#2f7bd9')):
        ell(c, fx_, fy_, 18, 18); fillstroke(c, hexc(col_), 4); ell(c, fx_ - 5, fy_ - 6, 5, 4); c.set_source_rgba(1, 1, 1, 0.6); c.fill()
    # coat pegs with a hanging oilskin and a lantern
    c.rectangle(660, 420, 150, 14); fillstroke(c, hexc('#3e1c0c'), 3)
    c.move_to(700, 430); c.curve_to(660, 520, 650, 640, 680, 700); c.line_to(750, 700); c.curve_to(760, 620, 740, 520, 712, 430); c.close_path(); fillstroke(c, hexc('#d6a52a'), 5)
    c.move_to(705, 440); c.line_to(712, 690); c.set_source_rgba(0.4, 0.25, 0, 0.5); c.set_line_width(3); c.stroke()
    c.rectangle(770, 450, 34, 50); fillstroke(c, hexc('#2a2a2a'), 4); c.rectangle(776, 458, 22, 34); c.set_source_rgba(1, 0.85, 0.4, 0.9); c.fill()
    # barrels by the bar
    for bx in (1960, 2080):
        c.move_to(bx - 50, 880); c.curve_to(bx - 62, 820, bx - 62, 760, bx - 50, 700); c.line_to(bx + 50, 700); c.curve_to(bx + 62, 760, bx + 62, 820, bx + 50, 880); c.close_path(); fillstroke(c, hexc('#7a4420'), 5)
        for yy in (730, 790, 850): c.move_to(bx - 56, yy); c.line_to(bx + 56, yy); c.set_source_rgb(*hexc('#3a3a3a')); c.set_line_width(7); c.stroke()
    # rug and a pool of lamplight on the floor
    c.save(); c.translate(1100, 960); c.scale(1, 0.32); c.arc(0, 0, 520, 0, 7); c.restore(); fillstroke(c, hexc('#7a2430'), 5)
    c.save(); c.translate(1100, 960); c.scale(1, 0.32); c.arc(0, 0, 440, 0, 7); c.restore(); c.set_source_rgba(0.95, 0.75, 0.4, 0.35); c.set_line_width(10); c.stroke()
    lp = cairo.RadialGradient(990, 920, 20, 990, 920, 520); lp.add_color_stop_rgba(0, 1, 0.85, 0.5, 0.28); lp.add_color_stop_rgba(1, 1, 0.8, 0.4, 0)
    c.rectangle(-400, 700, 2800, 600); c.set_source(lp); c.fill()
    dk = cairo.RadialGradient(1000, 400, 500, 1000, 400, 1700); dk.add_color_stop_rgba(0, 0, 0, 0, 0); dk.add_color_stop_rgba(1, 0.08, 0.02, 0.02, 0.55)
    c.rectangle(BGX, BGY, BGW, BGH); c.set_source(dk); c.fill()
    # a framed ship painting and a ship's wheel by the bar
    c.rectangle(1040, 300, 170, 120); fillstroke(c, hexc('#3d1e10'), 6); c.rectangle(1052, 312, 146, 96); fillstroke(c, hexc('#4c6e8c'), 3)
    c.move_to(1062, 380); c.curve_to(1100, 366, 1150, 390, 1188, 372); c.line_to(1188, 400); c.line_to(1062, 400); c.close_path(); fillstroke(c, hexc('#2c4a66'), 2)
    c.move_to(1110, 378); c.line_to(1160, 378); c.line_to(1150, 390); c.line_to(1118, 390); c.close_path(); fillstroke(c, hexc('#5a3a22'), 2)
    c.move_to(1134, 330); c.line_to(1134, 378); c.set_source_rgb(*INK); c.set_line_width(3); c.stroke(); c.move_to(1136, 334); c.line_to(1160, 372); c.line_to(1136, 372); c.close_path(); fillstroke(c, (0.95, 0.92, 0.85), 2)
    c.arc(2010, 380, 70, 0, 7); c.set_source_rgb(*INK); c.set_line_width(14); c.stroke(); c.arc(2010, 380, 70, 0, 7); c.set_source_rgb(*hexc('#8a5a2c')); c.set_line_width(8); c.stroke()
    for k in range(8): a = k * math.pi / 4; capsule(c, 2010, 380, 2010 + math.cos(a) * 98, 380 + math.sin(a) * 98, 8, hexc('#8a5a2c'))
    ell(c, 2010, 380, 16, 16); fillstroke(c, hexc('#6a3a1c'), 4)
    surf.flush()
    a = np.frombuffer(surf.get_data(), np.uint8).reshape(surf.get_height(), surf.get_stride() // 4, 4)[:, :surf.get_width(), :3].copy()
    h0, w0 = a.shape[:2]; sm = cv2.resize(a, (w0 // 3, h0 // 3), interpolation=cv2.INTER_AREA)
    sty = cv2.resize(cv2.stylization(sm, sigma_s=25, sigma_r=0.3), (w0, h0), interpolation=cv2.INTER_CUBIC)   # soft, painted colour fields (small: the filter streaks on big images)
    p = cv2.addWeighted(sty, 0.7, a, 0.3, 0)                              # keep the drawn lines readable
    h, w = p.shape[:2]; rng = np.random.default_rng(7)
    n = rng.normal(0, 1, (h // 2, w // 2)).astype(np.float32); n = cv2.GaussianBlur(n, (0, 0), 1.2)
    streak = cv2.GaussianBlur(rng.normal(0, 1, (h // 4, w // 4)).astype(np.float32), (31, 3), 0)   # brush streaks
    n = cv2.resize(n, (w, h)); streak = cv2.resize(streak, (w, h)) * 3
    mul = (1 + 0.04 * n + 0.025 * streak)[..., None]
    p = np.clip(p.astype(np.float32) * mul, 0, 255).astype(np.uint8)
    out = np.zeros((h, w, 4), np.uint8); out[..., :3] = p; out[..., 3] = 255
    buf = bytearray(out.tobytes()); img = cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_RGB24, w, h, w * 4); _BG[0] = (img, buf)
def paint_bg(c, t):
    if _BG[0] is None: build_bg()
    img = _BG[0][0]
    c.save(); c.translate(BGX, BGY); c.scale(1 / BGS, 1 / BGS); c.set_source_surface(img, 0, 0); c.get_source().set_filter(cairo.FILTER_GOOD); c.paint(); c.restore()
    # live: snow past the window, the lamp's warm flicker
    wx, wy, ww, wh = 300, 180, 300, 330
    c.save(); c.rectangle(wx, wy, ww, wh); c.clip()
    for k, (a, b) in enumerate(STAR):
        sy = (b * wh + t * (30 + a * 30)) % wh; sx = a * ww + math.sin(t * 1.3 + k) * 6
        ell(c, wx + sx, wy + sy, 3.2, 3.2); c.set_source_rgba(1, 1, 1, 0.9); c.fill()
    c.restore()
    gl = cairo.RadialGradient(980, 170, 10, 980, 170, 420); gl.add_color_stop_rgba(0, 1, 0.85, 0.45, 0.05 + 0.04 * math.sin(t * 3)); gl.add_color_stop_rgba(1, 1, 0.7, 0.3, 0)
    c.rectangle(BGX, BGY, BGW, BGH); c.set_source(gl); c.fill()

# ---- the action (Dec 28 rev: keyframed and eased, natural arms, one continuous cup) ----
def blink(t, seed): p = (t + seed * 1.7) % (3.1 + seed % 1.3); return 1 if p < 0.12 else 0
CUTS = [(0.0, 'wide'), (7.9, 'he'), (17.59, 'ca'), (19.56, 'he2')]
def shot(tt): return [s for a, s in CUTS if tt >= a][-1], max(a for a, s in CUTS if tt >= a)
def kf(tt, keys):   # keys: [(t, value or tuple)], eased between keys, held outside
    if tt <= keys[0][0]: return keys[0][1]
    for (a, va), (b, vb) in zip(keys, keys[1:]):
        if tt <= b:
            k = ease((tt - a) / (b - a)) if b > a else 1
            return tuple(lerp(x, y, k) for x, y in zip(va, vb)) if isinstance(va, tuple) else lerp(va, vb, k)
    return keys[-1][1]
def saucer(c, x, y):
    ell(c, x, y + 18, 46, 10); fillstroke(c, (0.96, 0.94, 0.9), 4)
def cupdraw(c, x, y, tilt=0.0, steam=True, t=0, flip=False):
    """the cup alone (the saucer is drawn on its own). (x, y) = the cup's middle; tilt turns it about that point."""
    c.save(); c.translate(x, y); c.rotate(tilt)
    if flip: c.scale(-1, 1)
    c.move_to(-30, -18); c.line_to(-24, 14); c.curve_to(-10, 22, 10, 22, 24, 14); c.line_to(30, -18); c.close_path(); fillstroke(c, (0.98, 0.97, 0.94), 4.5)
    ell(c, 0, -18, 30, 7); fillstroke(c, (0.55, 0.3, 0.14), 3.5)
    c.arc(34, -2, 10, -1.6, 1.6); c.set_source_rgb(*INK); c.set_line_width(4.5); c.stroke()
    c.restore()
    if steam and abs(tilt) < 0.1:
        for k in range(2):
            ph = t * 1.4 + k * 2.1; c.move_to(x - 8 + k * 16, y - 30)
            c.curve_to(x - 18 + k * 16 + math.sin(ph) * 6, y - 55, x + 2 + k * 16 + math.sin(ph + 1) * 6, y - 75, x - 6 + k * 16, y - 100)
            c.set_source_rgba(1, 1, 1, 0.5); c.set_line_width(5); c.stroke()
# Hester sits at x=1190; hip-local origin = (1190, 710). Near shoulder (toward Calloway) 'R' (-46,-236), far 'L' (46,-236).
HX, HY = 1190, 710
SH = {'R': (-60, -234), 'L': (60, -234)}
CHEST, TABLE, MOUTH = (-40, -196), (-70, -52), (-58, -290)   # cup centre: held at her chest, on the table, at her lips
def rel(side, p): return (p[0] - SH[side][0], p[1] - SH[side][1])
def hester_targets(tt):
    """cup/saucer positions and where each hand is reaching (hip-local); springs smooth the hands afterwards"""
    cup = kf(tt, [(0, CHEST), (11.0, CHEST), (11.8, TABLE), (26.6, TABLE), (27.0, (TABLE[0] + 6, TABLE[1] - 30)), (27.7, MOUTH)])
    sauc = kf(tt, [(0, (CHEST[0], CHEST[1] + 4)), (11.0, (CHEST[0], CHEST[1] + 4)), (11.8, (TABLE[0], TABLE[1] + 4))])
    # near hand holds the cup's handle side; far hand cradles the saucer until it's set down, then rests
    onR = (cup[0] - 34, cup[1] + 2)
    onL = (sauc[0] + 20, sauc[1] + 22)
    restR, restL = (-20, -60), (34, -58)
    R = [(0, onR), (11.8, onR), (12.15, restR), (12.5, (-100, -250)), (14.2, (-96, -256)), (14.7, restR), (15.5, restR), (15.95, (-150, -128)), (16.7, (-128, -110)), (17.2, restR),
         (20.9, restR), (21.3, (-120, -214)), (22.3, (-112, -220)), (22.8, restR), (26.4, restR), (26.8, (TABLE[0] - 34, TABLE[1] + 2))]
    L = [(0, onL), (11.8, onL), (12.15, restL), (12.5, (98, -248)), (14.2, (94, -254)), (14.7, restL)]
    r = kf(tt, R); l = kf(tt, L)
    if tt < 11.8 or tt >= 26.8: r = onR          # holding the cup: the hand goes where the cup goes
    if tt < 11.8: l = onL
    op = kf(tt, [(12.15, 0.0), (12.5, 1.0), (14.2, 1.0), (14.7, 0.0)])
    return {'R': r, 'L': l}, op, cup, sauc
# springy hands: they follow their targets with a little lag and overshoot (overlapping action), simulated frame by frame
SPR = {}
def spring(key, target, dt, f=2.6, z=0.62, snap=False):
    p, v = SPR.get(key, (target, (0.0, 0.0)))
    if snap: SPR[key] = (target, (0.0, 0.0)); return target
    w = 2 * math.pi * f; ax = w * w * (target[0] - p[0]) - 2 * z * w * v[0]; ay = w * w * (target[1] - p[1]) - 2 * z * w * v[1]
    v = (v[0] + ax * dt, v[1] + ay * dt); p = (p[0] + v[0] * dt, p[1] + v[1] * dt); SPR[key] = (p, v); return p

def frame(c, T):
    tt = T - T0; name, st = shot(tt); u = tt - st
    cams = {'wide': (960, 560, 0.62), 'he': (1180, 470, 1.15), 'ca': (720, 330, 1.45), 'he2': (1170, 460, 1.2)}
    cx, cy, z = cams[name]
    if name in ('he', 'he2'): z += u * 0.012
    if name == 'ca': z += ease(u / 0.5) * 0.08
    c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-cx, -cy)
    paint_bg(c, T)
    # Calloway walks in (0.6–4.8 s): legs and arms on one phase, arms swing gently from the shoulder, opposite the legs
    wk0, wk1 = 0.6, 4.8; walking = wk0 < tt < wk1
    wx = lerp(-150, 720, (tt - wk0) / (wk1 - wk0)) if walking else (720 if tt >= wk1 else -150)
    if walking: wx = lerp(-150, 720, ease((tt - wk0) / (wk1 - wk0)) * 0.15 + (tt - wk0) / (wk1 - wk0) * 0.85)
    ph = (wx + 150) / 70 * math.pi   # a step per 70 px walked, so the feet don't slide
    ca_talk = talk('ca', T); ca_sp = speaking('ca', T); ask = kf(tt, [(17.3, 0.0), (17.7, 1.0), (19.9, 1.0), (20.4, 0.0)])
    caP = dict(x=wx, y=880, s=1.0, face=1, walk=(ph if walking else None), sq=(-0.04 * ca_talk if ca_sp else 0),
               talk=ca_talk, blink=blink(T, 2.0), brow=0.1 + 0.8 * ask, look=(0.7, 0.1), tilt=0.1 * ask, hdy=-6 * ask)
    if walking:
        sw = math.sin(ph) * 0.48; near = (math.sin(-sw) * 168, math.cos(sw) * 168); far = (math.sin(sw) * 168, math.cos(sw) * 168)   # arms swing forward and back, opposite the legs
        caP['profile'] = True; caP['arms'] = {'near': (near[0], near[1], 0.0), 'far': (far[0], far[1], 0.0)}; spring('caR', (30, 168), 1 / FPS, snap=True); spring('caL', (-30, 168), 1 / FPS, snap=True)
    else:
        rest = {'R': (30, 168, 0.0), 'L': (-30, 168, 0.0)}; up = (96, 40, 1.0)   # hands hang at her sides; an open palm toward Hester for the question
        br = 3 * math.sin(tt * 1.7)   # breathing
        tr = tuple(lerp(a, b, ask) for a, b in zip(rest['R'], up)); pr = spring('caR', (tr[0], tr[1] + br), 1 / FPS); pl = spring('caL', (rest['L'][0], rest['L'][1] + br), 1 / FPS)
        caP['arms'] = {'L': (pl[0], pl[1], 0.0), 'R': (pr[0], pr[1], tr[2])}
    # Hester
    he_talk = talk('he', T); he_sp = speaking('he', T)
    shrug = kf(tt, [(9.3, 0.0), (9.55, 1.0), (10.6, 1.0), (10.9, 0.0)])
    roll = kf(tt, [(20.9, 0.0), (21.25, 1.0), (22.4, 1.0), (22.8, 0.0)])
    tgt, op, cup, sauc = hester_targets(tt); held = tt < 11.8 or tt >= 26.8
    sip = kf(tt, [(27.0, 0.0), (27.7, 1.0)])
    if sip > 0:
        htilt = -0.12 * sip; hcx, hcy = -6, -330                  # her head centre (hip-local) and tilt while drinking
        mxl, myl = -18, 58                                          # her lower lip on the head
        mx = hcx + mxl * math.cos(htilt) - myl * math.sin(htilt); my = hcy + mxl * math.sin(htilt) + myl * math.cos(htilt)
        ct = 0.55 * sip; rx, ry = 30 * math.cos(ct) + 18 * math.sin(ct), 30 * math.sin(ct) - 18 * math.cos(ct)   # far rim, from the cup's middle
        lip = (mx - rx + 2, my - ry + 16)   # rim on the lower lip, the cup below the nose
        lift = (TABLE[0] + 6, TABLE[1] - 30)
        cup = (lerp(lift[0], lip[0], sip), lerp(lift[1], lip[1], sip))
    hr = spring('heR', tgt['R'], 1 / FPS, snap=held); hl = spring('heL', tgt['L'], 1 / FPS, snap=tt < 11.8)
    if held: hr = (cup[0] - 34 * math.cos(0.55 * sip), cup[1] + 2 - 34 * math.sin(0.55 * sip))
    arms = {'R': (*rel('R', hr), op), 'L': (*rel('L', hl), op)}
    look = (-0.8, 0.6) if tt < 7.9 else (-0.7, -0.7 * roll) if roll > 0.05 else (-0.8, 0.0)
    nod = 0.05 * math.sin(tt * 2.1) * he_talk
    heP = dict(x=HX, y=880, s=1.0, face=-1, sit=True, talk=he_talk, blink=(0.6 * sip if sip > 0.5 else (0 if roll > 0.2 else blink(T, 5.0))), brow=(-0.5 + 1.3 * shrug + 1.1 * roll if he_sp else -0.4 + 0.5 * sip),
               look=look, tilt=(-0.1 * shrug + nod + (0.1 if tt < 7.9 else 0) - 0.12 * sip), sq=0, hdy=(-18 * shrug + (8 if tt < 7.9 else 0)), smile=(-0.6 if tt < 7.9 else 0.1), arms=arms)
    chair(c, 1290)
    if held and tt < 11.8: saucer(c, HX + sauc[0], HY + sauc[1])
    person(c, heP, 'he', T)
    table(c)
    if not (tt < 11.8): saucer(c, HX + sauc[0], HY + sauc[1])
    # drinking: the cup's rim tips toward her lips (she faces left, so its top leans right), handle toward her hand
    cupdraw(c, HX + cup[0], HY + cup[1], tilt=0.55 * sip, steam=sip < 0.05, t=T, flip=True)
    if held:   # her near hand drawn again over the handle so she's clearly holding it
        mitt(c, HX + hr[0], HY + hr[1], 20, hexc(CAST['he']['skin']), ang=0.3, open_=-1)
    person(c, caP, 'ca', T)
    c.restore()
    vg = cairo.RadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95); vg.add_color_stop_rgba(0, 0, 0, 0, 0); vg.add_color_stop_rgba(1, 0, 0, 0, 0.35)
    c.rectangle(0, 0, W, H); c.set_source(vg); c.fill()
    if 0.3 < tt < 7.9:
        a = min(1, (tt - 0.3) / 0.5, (7.6 - tt) / 0.4); c.select_font_face('DejaVu Serif', cairo.FONT_SLANT_ITALIC, 0); c.set_font_size(22)
        txt = 'The Gull\u2019s Reach inn, the bar'; e = c.text_extents(txt); c.rectangle(28, H - 66, e[4] + 30, 38); c.set_source_rgba(0.05, 0.05, 0.08, 0.6 * max(0, a)); c.fill()
        c.rectangle(28, H - 66, 4, 38); c.set_source_rgba(0.9, 0.75, 0.4, max(0, a)); c.fill(); c.move_to(44, H - 40); c.set_source_rgba(1, 1, 1, max(0, a)); c.show_text(txt)

def render(out, stills=None):
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); c = cairo.Context(surf); c.set_line_join(cairo.LINE_JOIN_ROUND)
    if stills:
        want = sorted(stills); n = int(round(max(want) * FPS)) + 1
        for i in range(n):
            t = i / FPS; frame(c, T0 + t)
            for w in want:
                if abs(w - t) < 0.5 / FPS: surf.write_to_png(f'/tmp/toon2d_{w:05.1f}.png')
        return
    n = int((T1 - T0) * FPS)
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for i in range(n):
        c.set_source_rgb(0, 0, 0); c.paint(); frame(c, T0 + i / FPS); surf.flush(); ff.stdin.write(bytes(surf.get_data()))
    ff.stdin.close(); ff.wait()
if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[2] == 'STILLS': render(None, [float(x) for x in sys.argv[3:]])
    else: render(sys.argv[1])
