# Ten Years Out explainer renderer: script.py + tl.json + gem/*.mp4 -> video-only mp4 (1920x1080, 30 fps)
# python3 render.py EPDIR OUT.mp4 [t0 t1]
import sys, json, math, subprocess, re, os
import numpy as np, cv2, cairocffi as cairo
EP = sys.argv[1]; OUT = sys.argv[2]
exec(open(os.path.join(EP, 'script.py')).read())
TL = json.load(open(os.path.join(EP, 'tl.json'))); LN = TL['lines']; END = TL['end']
W, H, FPS = 1920, 1080, 30
T0 = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
T1 = float(sys.argv[4]) if len(sys.argv) > 4 else END
INK = (0.93, 0.95, 0.97); MUT = (0.58, 0.64, 0.72); TEAL = (0.18, 0.83, 0.75); AMB = (0.94, 0.63, 0.25)
RED = (0.88, 0.38, 0.35); GRN = (0.37, 0.75, 0.48)
# 🎨 Looks (Dec 27 2026, owner: vary the look each week so the channel never reads as a template): script.py may set
# LOOK = '<name>' (or a dict with the same keys). Accent colours, background tint, background pattern and corner
# roundness change; the TEN YEARS OUT logo stays teal so the brand stays recognisable. Default 'signal' = Episode 1.
LOOKS = {
 'signal':  dict(acc='#2ed4bf', acc2='#f0a040', dark=('#121726', '#04050a'), light=('#0f1f33', '#050a14'), pat='grid', r=1.0),
 'ember':   dict(acc='#ff8a4c', acc2='#ffd166', dark=('#1f1210', '#070403'), light=('#24160f', '#0a0605'), pat='dots', r=0.5),
 'aurora':  dict(acc='#7ee081', acc2='#c792ea', dark=('#0e1a1c', '#030708'), light=('#10211f', '#04090a'), pat='waves', r=1.6),
 'cobalt':  dict(acc='#5aa9ff', acc2='#ffcf5a', dark=('#0c1430', '#03050d'), light=('#0e1a3a', '#040814'), pat='diag', r=0.3),
 'violet':  dict(acc='#b388ff', acc2='#4dd0e1', dark=('#170f26', '#05030a'), light=('#1c1330', '#07040d'), pat='rings', r=1.2),
 'paper':   dict(acc='#f2c14e', acc2='#4ecdc4', dark=('#1a1a1a', '#060606'), light=('#202020', '#0a0a0a'), pat='lines', r=0.0),
 'crimson': dict(acc='#ff5d73', acc2='#8bd3dd', dark=('#1c0d14', '#060305'), light=('#220f18', '#080407'), pat='hex', r=0.8),
}
_L = globals().get('LOOK', 'signal'); _L = LOOKS.get(_L, LOOKS['signal']) if isinstance(_L, str) else dict(LOOKS['signal'], **_L)
def _hx(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) / 255 for i in (0, 2, 4))
BRANDC = TEAL; TEAL = _hx(_L['acc']); AMB = _hx(_L['acc2']); RS = _L['r']
def hexc(h):
    if h in ('acc', 'acc2'): return TEAL if h == 'acc' else AMB   # bar colours that follow the episode's look
    h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) / 255 for i in (0, 2, 4))
def ease(x): x = max(0., min(1., x)); return 1 - (1 - x) ** 3
def fnt(cr, fam, size, bold=False, ital=False):
    cr.select_font_face(fam, cairo.FONT_SLANT_ITALIC if ital else cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    cr.set_font_size(size)
def tw(cr, s): return cr.text_extents(s)[4]
def text(cr, s, x, y, col=INK, a=1.0, align='l'):
    w = tw(cr, s)
    if align == 'c': x -= w / 2
    elif align == 'r': x -= w
    cr.set_source_rgba(*col, a); cr.move_to(x, y); cr.show_text(s)
def wrap(cr, s, maxw):
    out, cur = [], ''
    for wd in s.split():
        t = (cur + ' ' + wd).strip()
        if tw(cr, t) > maxw and cur: out.append(cur); cur = wd
        else: cur = t
    if cur: out.append(cur)
    return out
def rrect(cr, x, y, w, h, r):
    r = max(0.5, min(r * RS, w / 2, h / 2))
    cr.new_sub_path(); cr.arc(x + w - r, y + r, r, -math.pi / 2, 0); cr.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    cr.arc(x + r, y + h - r, r, math.pi / 2, math.pi); cr.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2); cr.close_path()

# ---------- segments: consecutive lines with the same visual
SEG = []
for ln in LN:
    v = L[ln['i']][1]
    if SEG and SEG[-1]['v'] == v: SEG[-1]['lines'].append(ln)
    else: SEG.append({'v': v, 'lines': [ln]})
for k, s in enumerate(SEG):
    s['t0'] = 0.0 if k == 0 else s['lines'][0]['t'] - 0.3
for k, s in enumerate(SEG):
    s['t1'] = SEG[k + 1]['t0'] if k + 1 < len(SEG) else END
    s['mood'] = s['lines'][0]['mood']
    s['k'] = k
    tx = L[s['lines'][0]['i']][2]; s['reveal'] = s['lines'][0]['d'] * max(0, tx.find('Our rating')) / len(tx) + 0.3

# ---------- captions: chunks timed by characters inside each line
CAP = []
for ln in LN:
    words = L[ln['i']][2].replace('P J M', 'PJM').split(); chunks, cur = [], []   # spelled-out letters are for the voice only
    for w in words:
        cur.append(w)
        if (len(' '.join(cur)) > 34 and w[-1] in ',.?!;:') or len(' '.join(cur)) > 52: chunks.append(' '.join(cur)); cur = []
    if cur:
        if chunks and len(' '.join(cur)) < 12: chunks[-1] += ' ' + ' '.join(cur)
        else: chunks.append(' '.join(cur))
    tot = sum(len(c) + 4 for c in chunks); t = ln['t']
    for c in chunks:
        d = ln['d'] * (len(c) + 4) / tot; CAP.append((t, t + d, c)); t += d

# ---------- background (drawn once) + gem clip readers
def make_bg(mood):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); cr = cairo.Context(s)
    g = cairo.RadialGradient(W * 0.5, H * 0.42, 50, W * 0.5, H * 0.5, W * 0.75)
    c0, c1 = _L['dark' if mood == 'dark' else 'light']; g.add_color_stop_rgb(0, *_hx(c0)); g.add_color_stop_rgb(1, *_hx(c1))
    cr.set_source(g); cr.paint()
    cr.set_line_width(1); pr, pg, pb = [0.55 + 0.45 * v for v in TEAL]; cr.set_source_rgba(pr, pg, pb, 0.045); pat = _L['pat']
    if pat == 'grid':
        for x in range(0, W + 1, 80): cr.move_to(x + .5, 0); cr.line_to(x + .5, H)
        for y in range(0, H + 1, 80): cr.move_to(0, y + .5); cr.line_to(W, y + .5)
        cr.stroke()
    elif pat == 'dots':
        cr.set_source_rgba(pr, pg, pb, 0.09)
        for x in range(40, W, 60):
            for y in range(40, H, 60): cr.arc(x, y, 1.6, 0, 6.2832); cr.fill()
    elif pat == 'waves':
        for k in range(0, H + 200, 70):
            cr.move_to(0, k)
            for x in range(0, W + 20, 20): cr.line_to(x, k + 28 * math.sin(x / 180 + k / 90))
        cr.stroke()
    elif pat == 'diag':
        for x in range(-H, W, 60): cr.move_to(x, H); cr.line_to(x + H, 0)
        cr.stroke()
    elif pat == 'rings':
        for r in range(60, int(W * 0.9), 70): cr.arc(W * 0.5, H * 0.45, r, 0, 6.2832); cr.stroke()
    elif pat == 'lines':
        for y in range(0, H + 1, 48): cr.move_to(0, y + .5); cr.line_to(W, y + .5)
        cr.stroke()
    elif pat == 'hex':
        R = 46; dx = R * 1.732
        for j, y in enumerate(range(0, H + 2 * R, int(R * 1.5))):
            for x in np.arange(-dx + (dx / 2 if j % 2 else 0), W + dx, dx):
                for a in range(7):
                    px, py = x + R * math.cos(math.pi / 3 * a + math.pi / 6), y + R * math.sin(math.pi / 3 * a + math.pi / 6)
                    (cr.move_to if a == 0 else cr.line_to)(px, py)
        cr.stroke()
    a = np.ndarray((H, W, 4), np.uint8, s.get_data()).copy(); return a
BG = {'dark': make_bg('dark'), 'light': make_bg('light')}
GEMF = {}
def gem_prepare(name, dur):
    src = os.path.join(EP, 'gem', 't_' + name + '.mp4'); dst = os.path.join(EP, 'gem', f'p_{name}_{dur:.2f}.mp4')
    if not os.path.exists(dst):
        f = min(1.6, max(1.0, dur / 10.0))
        flt = f"setpts={f}*PTS,scale=1920:1080:flags=lanczos,fps=30"
        if dur > 10 * f:
            flt = f"setpts={f}*PTS,scale=1920:1080:flags=lanczos,fps=30,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1:a=0"
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-filter_complex', flt + ',eq=saturation=0.9', '-an', '-t', f'{dur + 0.5:.2f}',
                        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', dst], check=True)
    return dst
class Reader:
    def __init__(self, path, start=0.0):
        self.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{start:.3f}', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'bgra', '-'], stdout=subprocess.PIPE)
        self.last = None
    def frame(self):
        b = self.p.stdout.read(W * H * 4)
        if len(b) == W * H * 4: self.last = np.frombuffer(b, np.uint8).reshape(H, W, 4).copy()
        return self.last
VIG = None
def vignette():
    global VIG
    if VIG is None:
        y, x = np.mgrid[0:H, 0:W]; r = np.sqrt(((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2)) ** 2)
        v = np.clip(1.05 - 0.45 * r ** 2, 0.35, 1.0); v[int(H * 0.72):] *= np.linspace(1, 0.55, H - int(H * 0.72))[:, None]
        VIG = np.dstack([(v * 255).astype(np.uint8)] * 3 + [np.full((H, W), 255, np.uint8)])
    return VIG

# ---------- scene drawers: draw(cr, v, u) with u = seconds since the segment began
def brand(cr, a=1.0):
    fnt(cr, 'Anton', 30); text(cr, 'TEN YEARS OUT', 64, 78, BRANDC, 0.85 * a)
def source(cr, s, u):
    if not s: return
    fnt(cr, 'Inter', 24); a = ease((u - 0.6) / 0.6) * 0.85
    text(cr, 'Source: ' + s, W - 64, 78, MUT, a, 'r')
def num_anim(s, p):
    m = re.match(r'^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$', s)
    if not m or p >= 1 or '–' in s or ' in ' in s: return s
    pre, n, post = m.groups(); dec = len(n.split('.')[1]) if '.' in n else 0; val = float(n.replace(',', '')) * p
    body = f'{val:,.{dec}f}' if ',' in n else f'{val:.{dec}f}'
    return pre + body + post
def d_big(cr, v, u):
    _, num, label, sub, src = v; p = ease(u / 1.1)
    fnt(cr, 'Anton', 250 if len(num) < 9 else 200); s = num_anim(num, p)
    cr.save(); sc = 0.9 + 0.1 * p; cr.translate(W / 2, 470); cr.scale(sc, sc); text(cr, s, 0, 0, TEAL if not num.startswith('−') else AMB, ease(u / 0.4), 'c'); cr.restore()
    fnt(cr, 'Inter', 58, True); text(cr, label, W / 2, 600, INK, ease((u - 0.35) / 0.5), 'c')
    if sub:
        fnt(cr, 'Inter', 38)
        for k, l in enumerate(wrap(cr, sub, 1500)): text(cr, l, W / 2, 668 + k * 50, MUT, ease((u - 0.6) / 0.5), 'c')
    source(cr, src, u)
def d_bars(cr, v, u):
    _, title, rows, unit, src, axis = v
    fnt(cr, 'Inter', 52, True); text(cr, title, 160, 250, INK, ease(u / 0.5))
    mx = max(r[1] for r in rows); n = len(rows); bh = min(110, 420 // n); gap = 40; y0 = 330 + (420 - n * (bh + gap)) // 2
    for k, (lab, val, col) in enumerate(rows):
        y = y0 + k * (bh + gap); p = ease((u - 0.3 - k * 0.25) / 1.0)
        fnt(cr, 'Inter', 40, True); text(cr, lab, 160, y + bh / 2 + 14, INK, ease((u - 0.2 - k * 0.25) / 0.4))
        fnt(cr, 'Inter', 40, True); bx = max(760, 160 + max(tw(cr, r[0]) for r in rows) + 60); bw = (1560 - bx) * val / mx * p
        rrect(cr, bx, y, max(bw, 2), bh, 10); cr.set_source_rgb(*hexc(col)); cr.fill()
        vs = (f'{val * p:,.1f}' if isinstance(val, float) and val % 1 else f'{round(val * p):,}') + (unit if unit in ('%', 'M') else '')
        fnt(cr, 'Anton', 64); text(cr, vs, bx + bw + 24, y + bh / 2 + 24, INK, ease((u - 0.3 - k * 0.25) / 0.4))
    source(cr, src, u)
def d_quote(cr, v, u):
    _, q, who, when = v
    fnt(cr, 'Lora', 300, True); text(cr, '\u201c', 230, 470, TEAL, 0.5 * ease(u / 0.5))
    fnt(cr, 'Lora', 76, False, True); ls = wrap(cr, q, 1300)
    for k, l in enumerate(ls): text(cr, l, 340, 400 + k * 100, INK, ease((u - 0.2 - k * 0.2) / 0.6))
    y = 400 + len(ls) * 100 + 40
    fnt(cr, 'Inter', 42, True); text(cr, '— ' + who, 340, y, TEAL, ease((u - 0.8) / 0.5))
    fnt(cr, 'Inter', 32); text(cr, when, 340, y + 52, MUT, ease((u - 1.0) / 0.5))
def d_title(cr, v, u):
    _, t, sub = v
    cr.set_source_rgba(*TEAL, ease(u / 0.8)); cr.rectangle(W / 2 - 240 * ease(u / 0.8), 590, 480 * ease(u / 0.8), 6); cr.fill()
    fnt(cr, 'Anton', 150); text(cr, t, W / 2, 540, INK, ease((u - 0.2) / 0.7), 'c')
    fnt(cr, 'Inter', 50); text(cr, sub, W / 2, 680, MUT, ease((u - 0.7) / 0.6), 'c')
def d_chapter(cr, v, u):
    _, n, t = v
    fnt(cr, 'Anton', 54); text(cr, 'PART ' + n, W / 2, 430, TEAL, ease(u / 0.5), 'c')
    fnt(cr, 'Anton', 120); text(cr, t.upper(), W / 2, 590, INK, ease((u - 0.25) / 0.6), 'c')
    cr.set_source_rgba(*TEAL, 0.9); w = 360 * ease((u - 0.3) / 0.8); cr.rectangle(W / 2 - w / 2, 640, w, 5); cr.fill()
def d_text(cr, v, u):
    _, t, sub = v
    fnt(cr, 'Inter', 84, True); ls = wrap(cr, t, 1500); y = 520 - (len(ls) - 1) * 52
    for k, l in enumerate(ls): text(cr, l, W / 2, y + k * 104, INK, ease((u - k * 0.15) / 0.6), 'c')
    if sub:
        fnt(cr, 'Inter', 36)
        for k, l in enumerate(wrap(cr, sub, 1500)): text(cr, l, W / 2, y + len(ls) * 104 + 30 + k * 48, MUT, ease((u - 0.6) / 0.6), 'c')
def d_list(cr, v, u):
    _, t, items = v
    fnt(cr, 'Inter', 52, True); text(cr, t, 200, 270, TEAL, ease(u / 0.5))
    for k, it in enumerate(items):
        a = ease((u - 0.5 - k * 0.45) / 0.5); y = 390 + k * 110
        cr.set_source_rgba(*AMB, a); cr.arc(225, y - 16, 12, 0, 2 * math.pi); cr.fill()
        fnt(cr, 'Inter', 58); text(cr, it, 270 - 30 * (1 - a), y, INK, a)
def d_compare(cr, v, u):
    _, h1, l1, h2, l2 = v
    for c, (h, ls, col, x) in enumerate(((h1, l1, GRN, 160), (h2, l2, AMB, 1010))):
        a0 = ease((u - c * 0.4) / 0.5)
        rrect(cr, x, 210, 750, 640, 24); cr.set_source_rgba(1, 1, 1, 0.04 * a0); cr.fill_preserve(); cr.set_source_rgba(*col, 0.6 * a0); cr.set_line_width(3); cr.stroke()
        fnt(cr, 'Inter', 50, True); text(cr, h, x + 50, 300, col, a0)
        for k, it in enumerate(ls):
            a = ease((u - 0.5 - c * 0.4 - k * 0.3) / 0.5); fnt(cr, 'Inter', 42 if len(it) < 34 else 36); text(cr, it, x + 50, 400 + k * 95, INK, a)
def d_meter(cr, v, u):
    _, claim, who, rating = v; rv = CUR['reveal'] if rating else 1e9
    fnt(cr, 'Anton', 64); text(cr, 'HYPE METER', W / 2, 180, AMB, ease(u / 0.4), 'c')
    fnt(cr, 'Inter', 40, True); ls = wrap(cr, '\u201c' + claim + '\u201d', 1500)
    for k, l in enumerate(ls): text(cr, l, W / 2, 260 + k * 54, INK, ease((u - 0.2) / 0.5), 'c')
    fnt(cr, 'Inter', 30); text(cr, who, W / 2, 260 + len(ls) * 54 + 10, MUT, ease((u - 0.4) / 0.5), 'c')
    cx, cy, R = W / 2 - 180, 900, 280; zones = (('GROUNDED', GRN), ('STRETCH', AMB), ('MOONSHOT', RED))
    for k, (nm, col) in enumerate(zones):
        a0, a1 = math.pi + k * math.pi / 3, math.pi + (k + 1) * math.pi / 3
        on = nm == rating and u > rv
        cr.new_path(); cr.set_line_width(56); cr.set_source_rgba(*col, 0.85 if on else 0.35); cr.arc(cx, cy, R, a0 + 0.02, a1 - 0.02); cr.stroke()
        am = (a0 + a1) / 2; fnt(cr, 'Inter', 30, True)
        text(cr, nm, cx + math.cos(am) * (R + 95), cy + math.sin(am) * (R + 80) + 10, col if on else MUT, 1.0, 'c')
    mid = math.pi * 1.5
    if not rating: ang = mid + math.sin(u * 1.3) * 0.9 * ease(u / 1.5) + math.sin(u * 5.1) * 0.05
    else:
        tgt = mid + 0.12; p = ease((u - rv + 1.2) / 1.2); ang = mid + math.sin(u * 1.3) * 0.25 * (1 - p) + (tgt - mid) * p
    cr.set_line_width(10); cr.set_source_rgb(*INK); cr.move_to(cx, cy); cr.line_to(cx + math.cos(ang) * (R - 40), cy + math.sin(ang) * (R - 40)); cr.stroke()
    cr.arc(cx, cy, 22, 0, 2 * math.pi); cr.fill()
    cr.new_path()
    if u > rv:
        fnt(cr, 'Inter', 36, True); text(cr, 'OUR RATING', cx + R + 330, cy - 170, MUT, ease((u - rv) / 0.4), 'c')
        fnt(cr, 'Anton', 110); text(cr, rating, cx + R + 330, cy - 50, AMB, ease((u - rv) / 0.4), 'c')
def d_bundle(cr, v, u):
    _, title, rows = v
    fnt(cr, 'Inter', 50, True); text(cr, title, 160, 230, INK, ease(u / 0.5))
    x = 160; tot = sum(r[1] for r in rows); BW = 1600
    for k, (lab, pct, auto) in enumerate(rows):
        w = BW * pct / tot; a = ease((u - 0.4 - k * 0.35) / 0.5); col = TEAL if auto else AMB
        rrect(cr, x + 3, 300, w - 6, 120, 12); cr.set_source_rgba(*col, a * (0.85 if not (auto and u > 4.5) else 0.85 - 0.6 * ease((u - 4.5) / 1.0))); cr.fill()
        fnt(cr, 'Anton', 46); text(cr, f'{pct}%', x + w / 2, 378, (0.05, 0.08, 0.12), a, 'c')
        y = 520 + k * 72; cr.set_source_rgba(*col, a); cr.rectangle(160, y - 30, 34, 34); cr.fill()
        fnt(cr, 'Inter', 40); text(cr, lab, 220, y, INK, a)
        fnt(cr, 'Inter', 32, True); text(cr, 'A.I. can do much of this' if auto else 'still needs a person', 1760, y, col, a, 'r')
        x += w
def d_scen(cr, v, u):
    _, t, tag, desc = v; a = ease(u / 0.6)
    rrect(cr, 260, 200, 1400, 640, 30); cr.set_source_rgba(1, 1, 1, 0.05 * a); cr.fill_preserve(); cr.set_source_rgba(*TEAL, 0.5 * a); cr.set_line_width(3); cr.stroke()
    fnt(cr, 'Inter', 34, True); text(cr, tag.upper(), 340, 300, AMB, a)
    fnt(cr, 'Anton', 110); text(cr, t, 340, 440, INK, ease((u - 0.2) / 0.6))
    fnt(cr, 'Inter', 46)
    for k, l in enumerate(wrap(cr, desc, 1240)): text(cr, l, 340, 560 + k * 64, MUT, ease((u - 0.6 - k * 0.2) / 0.6))
def d_step(cr, v, u):
    _, n, t, sub = v; a = ease(u / 0.5)
    cr.set_source_rgba(*TEAL, a); cr.arc(420, 480, 150 * (0.8 + 0.2 * a), 0, 2 * math.pi); cr.fill()
    fnt(cr, 'Anton', 180); text(cr, n, 420, 545, (0.04, 0.07, 0.1), a, 'c')
    fnt(cr, 'Inter', 78, True); tl_ = wrap(cr, t, 1100)
    for k, l in enumerate(tl_): text(cr, l, 660, 450 + k * 92, INK, ease((u - 0.25) / 0.6))
    fnt(cr, 'Inter', 42); y_ = max(600, 450 + len(tl_) * 92 + 50)
    for k, l in enumerate(wrap(cr, sub, 1100)): text(cr, l, 660, y_ + k * 56, MUT, ease((u - 0.6) / 0.6))
def d_end(cr, v, u):
    _, t, sub = v
    fnt(cr, 'Anton', 170); text(cr, t, W / 2, 540, INK, ease(u / 0.8), 'c')
    cr.set_source_rgba(*TEAL, 1); w = 600 * ease((u - 0.4) / 0.8); cr.rectangle(W / 2 - w / 2, 590, w, 6); cr.fill()
    fnt(cr, 'Inter', 44); text(cr, sub, W / 2, 680, MUT, ease((u - 0.9) / 0.6), 'c')
DRAW = dict(big=d_big, bars=d_bars, quote=d_quote, title=d_title, chapter=d_chapter, text=d_text, list=d_list, compare=d_compare,
            meter=d_meter, bundle=d_bundle, scen=d_scen, step=d_step, end=d_end)

# ---------- 📈 New chart kinds (Jan 1 2027, Episode 2; owner: charts must not repeat earlier episodes). Each shows its source.
def _axis_text(cr, s, x, y, a, align='c'): fnt(cr, 'Inter', 28); text(cr, s, x, y, MUT, a, align)
def d_line(cr, v, u):
    # ('line', title, xlabels, values, first_forecast_index, source): line over time from zero, forecast part dashed
    _, title, xs, ys, nf, src = v
    fnt(cr, 'Inter', 50, True); text(cr, title, 160, 220, INK, ease(u / 0.5))
    X0, X1, Y0, Y1 = 230, 1720, 880, 330; top = math.ceil(max(ys) / 5) * 5
    for g in range(0, top + 1, 5):
        y = Y0 - (Y0 - Y1) * g / top; cr.set_source_rgba(*MUT, 0.18); cr.set_line_width(1.5); cr.move_to(X0, y); cr.line_to(X1, y); cr.stroke()
        _axis_text(cr, f'{g}\u00a2', X0 - 24, y + 10, ease(u / 0.6), 'r')
    pts = [(X0 + (X1 - X0) * k / (len(xs) - 1), Y0 - (Y0 - Y1) * y / top) for k, y in enumerate(ys)]
    for k, lab in enumerate(xs):
        if k % 2 == 0 or k == len(xs) - 1: _axis_text(cr, lab, pts[k][0], Y0 + 48, ease(u / 0.6))
    p = ease((u - 0.3) / 3.2) * (len(pts) - 1)
    # shaded area under the measured part
    cr.move_to(pts[0][0], Y0)
    for k in range(int(min(p, nf - 1)) + 1): cr.line_to(*pts[k])
    q = min(p, nf - 1); kk = int(q)
    if kk < nf - 1: fx = q - kk; cr.line_to(pts[kk][0] + (pts[kk + 1][0] - pts[kk][0]) * fx, pts[kk][1] + (pts[kk + 1][1] - pts[kk][1]) * fx); cr.line_to(pts[kk][0] + (pts[kk + 1][0] - pts[kk][0]) * fx, Y0)
    else: cr.line_to(pts[nf - 1][0], Y0)
    cr.close_path(); g = cairo.LinearGradient(0, Y1, 0, Y0); g.add_color_stop_rgba(0, *TEAL, 0.35); g.add_color_stop_rgba(1, *TEAL, 0.0); cr.set_source(g); cr.fill()
    for k in range(len(pts) - 1):
        if p <= k: break
        fx = min(1, p - k); a, b = pts[k], pts[k + 1]
        cr.set_line_width(7); cr.set_source_rgb(*(TEAL if k + 1 < nf else AMB)); cr.set_dash([18, 14] if k + 1 >= nf else [])
        cr.move_to(*a); cr.line_to(a[0] + (b[0] - a[0]) * fx, a[1] + (b[1] - a[1]) * fx); cr.stroke(); cr.set_dash([])
    for k, (x, y) in enumerate(pts):
        if p + 0.01 >= k:
            cr.set_source_rgb(*(TEAL if k < nf else AMB)); cr.arc(x, y, 11, 0, 6.2832); cr.fill()
            if k in (0, 4, nf - 1) or k == len(pts) - 1:
                fnt(cr, 'Anton', 46); text(cr, f'{ys[k]:.1f}\u00a2', x + (30 if k == 0 else 0), y - 30 + (86 if k == 0 else 0), TEAL if k < nf else AMB, ease((u - 0.3 - k * 3.2 / len(pts)) / 0.4), 'c')
    a = ease((u - 3.6) / 0.6)
    if nf < len(xs):
        fnt(cr, 'Inter', 30, True); text(cr, '\u2014 measured', 300, 310, TEAL, a); text(cr, '- - EIA estimate / forecast', 300, 352, AMB, a)
    source(cr, src, u)
def d_cols(cr, v, u):
    # ('cols', title, rows[(label, value, colour)], prefix, note, source): vertical columns from zero with a cap note
    _, title, rows, pre, note, src = v
    fnt(cr, 'Inter', 50, True); text(cr, title, 160, 220, INK, ease(u / 0.5))
    X0, X1, Y0, Y1 = 220, 1700, 870, 430; mx = max(r[1] for r in rows); n = len(rows); cw = (X1 - X0) / n
    cr.set_source_rgba(*MUT, 0.5); cr.set_line_width(2); cr.move_to(X0 - 20, Y0 + 1); cr.line_to(X1, Y0 + 1); cr.stroke()
    for k, (lab, val, col) in enumerate(rows):
        p = ease((u - 0.4 - k * 0.35) / 0.9); h = (Y0 - Y1) * val / mx * p; x = X0 + k * cw + cw * 0.18; w = cw * 0.64
        cr.rectangle(x, Y0 - h, w, h); g = cairo.LinearGradient(0, Y0 - h, 0, Y0); c = hexc(col); g.add_color_stop_rgba(0, *c, 1); g.add_color_stop_rgba(1, *c, 0.55); cr.set_source(g); cr.fill()
        fnt(cr, 'Anton', 52); text(cr, f'{pre}{val * p:,.0f}', x + w / 2, Y0 - h - 22, INK, ease((u - 0.5 - k * 0.35) / 0.4), 'c')
        fnt(cr, 'Inter', 34, True); text(cr, lab, x + w / 2, Y0 + 52, MUT, ease((u - 0.2 - k * 0.2) / 0.4), 'c')
    if note:
        a = ease((u - 2.8) / 0.6); xs = X0 + 2 * cw + cw * 0.1; cr.set_source_rgba(*AMB, a); cr.set_line_width(3); cr.set_dash([10, 8])
        yc = Y1 - 100; cr.move_to(xs, yc); cr.line_to(X1, yc); cr.stroke(); cr.set_dash([])
        fnt(cr, 'Inter', 32, True); text(cr, note, X1, yc - 16, AMB, a, 'r')
    source(cr, src, u)
def d_donut(cr, v, u):
    # ('donut', title, part, total, part_label, rest_label, source): ring with the part swept in, % in the middle
    _, title, part, total, pl, rl, src = v
    fnt(cr, 'Inter', 50, True); text(cr, title, W / 2, 200, INK, ease(u / 0.5), 'c')
    cx, cy, R = 700, 590, 270; p = ease((u - 0.5) / 1.8)
    cr.new_path(); cr.set_line_width(95); cr.set_source_rgba(*MUT, 0.22); cr.arc(cx, cy, R, 0, 6.2832); cr.stroke()
    a0 = -math.pi / 2; cr.new_path(); cr.set_source_rgb(*TEAL); cr.arc(cx, cy, R, a0, a0 + 6.2832 * part / total * p); cr.stroke()
    fnt(cr, 'Anton', 140); text(cr, f'{100 * part / total * p:.0f}%', cx, cy + 50, INK, ease(u / 0.6), 'c')
    a = ease((u - 1.6) / 0.6)
    cr.new_path(); cr.set_source_rgba(*TEAL, a); cr.rectangle(1130, 430, 40, 40); cr.fill()
    fnt(cr, 'Anton', 80); text(cr, f'${part:.1f}B', 1200, 470, TEAL, a); fnt(cr, 'Inter', 36); text(cr, pl, 1200, 522, INK, a)
    a = ease((u - 2.1) / 0.6)
    cr.set_source_rgba(*MUT, 0.5 * a); cr.rectangle(1130, 620, 40, 40); cr.fill()
    fnt(cr, 'Anton', 80); text(cr, f'${total - part:.1f}B', 1200, 660, MUT, a); fnt(cr, 'Inter', 36); text(cr, rl, 1200, 712, INK, a)
    fnt(cr, 'Inter', 30); text(cr, f'Total: ${total:.1f}B', 1200, 790, MUT, a)
    source(cr, src, u)
def d_dots(cr, v, u):
    # ('dots', title, n, of, label, note): a 10x10 grid where n dots light up one by one ("N in 100")
    _, title, n, tot, lab, note = v
    fnt(cr, 'Inter', 48, True); text(cr, title, W / 2, 200, INK, ease(u / 0.5), 'c')
    cols = 10; rows = tot // cols; sp = 56; x0 = 330; y0 = 300
    for k in range(tot):
        r_, c_ = divmod(k, cols); x = x0 + c_ * sp; y = y0 + r_ * sp; on = k < n and u > 1.0 + k * 0.25
        a = ease((u - 0.2 - k * 0.006) / 0.3)
        if on: cr.set_source_rgb(*AMB); cr.arc(x, y, 20, 0, 6.2832); cr.fill()
        else: cr.set_source_rgba(*MUT, 0.35 * a); cr.arc(x, y, 17, 0, 6.2832); cr.fill()
    a = ease((u - 1.0 - n * 0.25) / 0.6)
    fnt(cr, 'Anton', 190); text(cr, f'${n}', 1270, 560, AMB, a, 'c')
    fnt(cr, 'Inter', 40, True)
    for k, l in enumerate(wrap(cr, lab, 700)): text(cr, l, 1270, 640 + k * 54, INK, a, 'c')
    if note:
        fnt(cr, 'Inter', 27)
        for k, l in enumerate(wrap(cr, note, 1500)): text(cr, l, W / 2, 890 + k * 36, MUT, ease((u - 2.5) / 0.6), 'c')
def d_split(cr, v, u):
    # ('split', head1, num1, sub1, head2, num2, sub2, source): two half-screen panels, a big number each, divider line
    _, h1, n1, s1, h2, n2, s2, src = v[:8]; extra = v[8] if len(v) > 8 else None   # optional smaller line under panel 2
    cr.set_source_rgba(*TEAL, 0.5 * ease(u / 0.8)); cr.set_line_width(3); cr.move_to(W / 2, 250); cr.line_to(W / 2, 250 + 600 * ease(u / 0.8)); cr.stroke()
    for c, (h, n, sb, col) in enumerate(((h1, n1, s1, TEAL), (h2, n2, s2, AMB))):
        cx = W / 4 + c * W / 2; a = ease((u - 0.3 - c * 0.7) / 0.6)
        fnt(cr, 'Inter', 36, True); text(cr, h, cx, 330, col, a, 'c')
        fnt(cr, 'Anton', 170 if len(n) < 7 else 130); text(cr, n, cx - 40 * (1 - a) * (1 if c == 0 else -1), 560, INK, a, 'c')
        fnt(cr, 'Inter', 38)
        for k, l in enumerate(wrap(cr, sb, 700)): text(cr, l, cx, 650 + k * 52, MUT, ease((u - 0.6 - c * 0.7) / 0.6), 'c')
    if extra:
        fnt(cr, 'Inter', 34, True); text(cr, extra, 3 * W / 4, 800, AMB, ease((u - 2.2) / 0.6), 'c')
    source(cr, src, u)
def d_range(cr, v, u):
    # ('range', title, rows[(label, lo, hi, mid|None)], unit, source): horizontal low–high bands on a zero-based axis
    _, title, rows, unit, src = v
    fnt(cr, 'Inter', 50, True); text(cr, title, 160, 220, INK, ease(u / 0.5))
    X0, X1 = 640, 1700; mx = max(r[2] for r in rows) * 1.12; n = len(rows)
    tick = 5 if mx < 30 else (500 if mx > 1500 else 250)
    for g in np.arange(0, mx, tick):
        x = X0 + (X1 - X0) * g / mx; cr.set_source_rgba(*MUT, 0.16); cr.set_line_width(1.5); cr.move_to(x, 310); cr.line_to(x, 860); cr.stroke()
        _axis_text(cr, f'{g:,.0f}{unit.strip() if unit.strip() == "%" else ""}', x, 900, ease(u / 0.6))
    if unit.strip() != '%': _axis_text(cr, unit.strip(), X1 + 40, 900, ease(u / 0.6), 'l')
    for k, (lab, lo, hi, mid) in enumerate(rows):
        y = 380 + k * (440 / max(1, n - 1) if n > 1 else 0); a = ease((u - 0.4 - k * 0.6) / 0.6); p = ease((u - 0.6 - k * 0.6) / 0.9)
        fnt(cr, 'Inter', 38, True); text(cr, lab, 160, y + 14, INK, a)
        xl = X0 + (X1 - X0) * lo / mx; xh = X0 + (X1 - X0) * hi / mx; xm = (xl + xh) / 2
        if hi > lo:
            l2 = xm - (xm - xl) * p; h2 = xm + (xh - xm) * p
            rrect(cr, l2, y - 26, max(4, h2 - l2), 52, 26); cr.set_source_rgba(*TEAL, 0.35 * a); cr.fill()
            cr.set_source_rgba(*TEAL, a); cr.set_line_width(3); rrect(cr, l2, y - 26, max(4, h2 - l2), 52, 26); cr.stroke()
            fnt(cr, 'Inter', 32, True); text(cr, f'{lo:,g}{unit}', l2 - 16, y + 12, TEAL, a * p, 'r'); text(cr, f'{hi:,g}{unit}', h2 + 16, y + 12, TEAL, a * p)
            if mid is not None:
                xmm = X0 + (X1 - X0) * mid / mx; cr.set_source_rgba(*AMB, p); cr.arc(xmm, y, 17, 0, 6.2832); cr.fill()
                fnt(cr, 'Inter', 28, True); text(cr, f'central {mid:,g}{unit}', xmm, y - 40, AMB, p, 'c')
        else:
            cr.set_source_rgba(*AMB, a); cr.arc(xl, y, 17, 0, 6.2832); cr.fill()
            fnt(cr, 'Inter', 32, True); text(cr, f'{lo:,g}{unit}', xl + 30, y + 12, AMB, a)
    source(cr, src, u)
def d_meter2(cr, v, u):
    # Hype Meter, design 2 (Episode 2): a horizontal scale with the claim and the evidence as markers; the rating band lights up
    _, claim, who, rating, marks = v; rv = CUR['reveal'] if rating else 1e9
    ea = (lambda x: 1.0) if rating else ease
    fnt(cr, 'Anton', 60); text(cr, 'HYPE METER', 160, 170, AMB, ea(u / 0.4))
    fnt(cr, 'Lora', 46, False, True); ls = wrap(cr, '\u201c' + claim + '\u201d', 1600)
    for k, l in enumerate(ls): text(cr, l, 160, 250 + k * 60, INK, ea((u - 0.2) / 0.5))
    fnt(cr, 'Inter', 28); text(cr, '\u2014 ' + who, 160, 250 + len(ls) * 60 + 6, MUT, ea((u - 0.4) / 0.5))
    X0, X1, Y = 260, 1660, 700; top = 120
    zones = (('GROUNDED', GRN, 0, 70), ('STRETCH', AMB, 70, 100), ('MOONSHOT', RED, 100, 120))
    for nm, col, a0, a1 in zones:
        on = nm == rating and u > rv; xa = X0 + (X1 - X0) * a0 / top; xb = X0 + (X1 - X0) * a1 / top
        cr.rectangle(xa + 2, Y - 18, xb - xa - 4, 36); cr.set_source_rgba(*col, 0.9 if on else 0.28); cr.fill()
        fnt(cr, 'Inter', 28, True); text(cr, nm, (xa + xb) / 2, Y + 74, col if on else MUT, 1.0, 'c')
    for g in range(0, top + 1, 20):
        x = X0 + (X1 - X0) * g / top; _axis_text(cr, f'{g}', x, Y + 122, ease(u / 0.6))
    _axis_text(cr, 'gigawatts of new data-center demand by 2030  \u00b7  rating zones are our judgement', (X0 + X1) / 2, Y + 165, ease(u / 0.6))
    for k, (lab, val) in enumerate(marks):
        a = 1.0 if rating else ease((u - 0.8 - k * 0.5) / 0.5); x = X0 + (X1 - X0) * val / top; y2 = Y - 90 - 62 * k
        cr.set_source_rgba(*INK, a); cr.set_line_width(3); cr.move_to(x, Y - 20); cr.line_to(x, y2 + 10); cr.stroke()
        cr.arc(x, Y, 13, 0, 6.2832); cr.fill()
        fnt(cr, 'Inter', 30, True); text(cr, f'{lab}: ~{val} GW', x + 8, y2, TEAL if 'Schmidt' in lab else INK, a, 'r')
    if u > rv:
        fnt(cr, 'Inter', 32, True); text(cr, 'OUR RATING', 1700, 180, MUT, ease((u - rv) / 0.4), 'r')
        fnt(cr, 'Anton', 96); text(cr, rating, 1700, 280, AMB, ease((u - rv) / 0.4), 'r')
    fnt(cr, 'Inter', 24); text(cr, 'Sources: House Energy & Commerce hearing, Apr 9 2025 \u00b7 Grid Strategies, Nov 2025', W / 2, 930, MUT, ease((u - 1.0) / 0.6) * 0.9, 'c')
def d_multiples(cr, v, u):
    # ('multiples', title, panels[(panel title, [(label, value, value text)])], source): small multiples, each panel its own zero-based scale and unit
    _, title, panels, src = v
    fnt(cr, 'Inter', 46, True); ls = wrap(cr, title, 1600)
    for k, l in enumerate(ls): text(cr, l, 160, 210 + k * 58, INK, ease(u / 0.5))
    n = len(panels); PW = 1600 / n
    for c, (pt, rows) in enumerate(panels):
        x0 = 160 + c * PW + 40; w = PW - 120; Y0, Y1 = 850, 450; mx = max(r[1] for r in rows) * 1.15; a0 = ease((u - 0.3 - c * 0.8) / 0.5)
        rrect(cr, x0 - 30, 340, w + 60, 620, 18); cr.set_source_rgba(1, 1, 1, 0.035 * a0); cr.fill()
        fnt(cr, 'Inter', 36, True); text(cr, pt, x0 + w / 2, 400, TEAL if c == 0 else AMB, a0, 'c')
        cr.set_source_rgba(*MUT, 0.5 * a0); cr.set_line_width(2); cr.move_to(x0, Y0 + 1); cr.line_to(x0 + w, Y0 + 1); cr.stroke()
        bw = w / len(rows)
        for k, (lab, val, vt) in enumerate(rows):
            p = ease((u - 0.7 - c * 0.8 - k * 0.5) / 0.8); h = (Y0 - Y1) * val / mx * p; bx = x0 + k * bw + bw * 0.22
            cr.rectangle(bx, Y0 - h, bw * 0.56, h); cr.set_source_rgba(*(TEAL if c == 0 else AMB), 0.55 + 0.45 * k / max(1, len(rows) - 1)); cr.fill()
            fnt(cr, 'Anton', 56); text(cr, vt, bx + bw * 0.28, Y0 - h - 20, INK, p, 'c')
            fnt(cr, 'Inter', 28, True); text(cr, lab, bx + bw * 0.28, Y0 + 44, MUT, a0, 'c')
    source(cr, src, u)
def d_balance(cr, v, u):
    # ('balance', left_head, [left points], right_head, [right points], source): a scale with two pans, tilting a little
    _, lh, lp, rh, rp, src = v
    cx, cy = W / 2, 330; tilt = 0.05 * math.sin(min(u, 3.0) * 1.6) * (1 - ease((u - 2.6) / 1.0))
    cr.set_source_rgba(*MUT, ease(u / 0.5)); cr.set_line_width(8); cr.move_to(cx, cy); cr.line_to(cx, 560); cr.stroke()
    cr.move_to(cx - 90, 570); cr.line_to(cx + 90, 570); cr.stroke()
    dx, dy = 560 * math.cos(tilt), 560 * math.sin(tilt)
    cr.move_to(cx - dx, cy - dy); cr.line_to(cx + dx, cy + dy); cr.stroke(); cr.arc(cx, cy, 16, 0, 6.2832); cr.fill()
    for c, (h, pts, col, sgn) in enumerate(((lh, lp, TEAL, -1), (rh, rp, AMB, 1))):
        px, py = cx + sgn * dx, cy + sgn * dy; a = ease((u - 0.4 - c * 0.6) / 0.6)
        cr.set_source_rgba(*col, a); cr.set_line_width(3); cr.move_to(px, py); cr.line_to(px - 150, py + 110); cr.move_to(px, py); cr.line_to(px + 150, py + 110); cr.stroke()
        cr.move_to(px - 170, py + 110); cr.curve_to(px - 120, py + 160, px + 120, py + 160, px + 170, py + 110); cr.close_path(); cr.set_source_rgba(*col, 0.5 * a); cr.fill()
        fnt(cr, 'Inter', 36, True); text(cr, h, px, py + 220, col, a, 'c')
        fnt(cr, 'Inter', 32)
        yy = py + 280
        for k, it in enumerate(pts):
            for l in wrap(cr, it, 640): text(cr, l, px, yy, INK, ease((u - 0.9 - c * 0.6 - k * 0.3) / 0.5), 'c'); yy += 42
            yy += 14
    source(cr, src, u)
DRAW.update(line=d_line, cols=d_cols, donut=d_donut, dots=d_dots, split=d_split, range=d_range, meter2=d_meter2, multiples=d_multiples, balance=d_balance)

# ---------- 🌫 Ambient layer behind text-only cards (Jan 1 2027, owner: "there needs to be something in the background instead
# of a fully black … it can be faint … when there is a graph or chart the background does not matter"). script.py may set
# AMBIENT = list of motifs: 'network' (faint connected nodes, default), 'towers' (power-line silhouettes), 'city' (skyline),
# 'waves' (soft flowing lines), 'circuit' (chip traces). Drawn once into a large layer that drifts slowly, plus soft light orbs.
AMB_KINDS = {'text', 'chapter', 'title', 'quote', 'step', 'scen', 'end', 'list', 'split', 'balance'}
AMBIENT = globals().get('AMBIENT', ['network'])
# 🌊 More motion (Jan 1 2027, owner: "slight motion in the background. A bit more motion than what is already there"):
# AMBIENT_MOTION = 2 in script.py (or env AMB_MOTION=2) adds light pulses travelling along the network lines and wires,
# two layers drifting at different speeds (far slower than near), a slow 4% push-in over each card and orbs twice as fast.
# AMBIENT_MOTION = 1 is the first version (one slow-drifting layer + slow orbs), kept for comparison. Text and charts never move.
AMB_MOTION = int(os.environ.get('AMB_MOTION', globals().get('AMBIENT_MOTION', 2)))   # 2 = default since Jan 1 2027 (owner: "Use this type of motion background for all future videos")
def _bez(p0, p1, p2, p3, n=24):
    return [tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3)) for t in np.linspace(0, 1, n)]
def make_ambient(seed=7):
    """returns (far surface, near surface, paths) — paths = [(layer 0 far / 1 near, colour, [(x, y), …]), …] in layer pixels"""
    rng = np.random.default_rng(seed); AW, AH = int(W * 1.25), int(H * 1.25)
    far = cairo.ImageSurface(cairo.FORMAT_ARGB32, AW, AH); near = cairo.ImageSurface(cairo.FORMAT_ARGB32, AW, AH)
    cf, cn = cairo.Context(far), cairo.Context(near); c1, c2 = TEAL, AMB; paths = []
    if 'network' in AMBIENT:
        cr = cf; pts = [(rng.uniform(0, AW), rng.uniform(0, AH * 0.7)) for _ in range(70)]
        cr.set_line_width(1.6)
        for i, (x, y) in enumerate(pts):
            for (x2, y2) in pts[i + 1:]:
                d = math.hypot(x - x2, y - y2)
                if d < 230:
                    cr.set_source_rgba(*c1, 0.60 * (1 - d / 230)); cr.move_to(x, y); cr.line_to(x2, y2); cr.stroke()
                    if d > 120: paths.append((0, c1, [(x, y), (x2, y2)]))
        for x, y in pts: cr.set_source_rgba(*c1, 0.95); cr.arc(x, y, rng.uniform(2, 4.5), 0, 6.2832); cr.fill()
    if 'towers' in AMBIENT:
        cr = cn; base = AH * 0.96; xs = list(np.arange(-80, AW + 300, 330)); tops = []
        for k, x in enumerate(xs):
            h = 330 + 40 * math.sin(k * 1.7); top = base - h; tops.append((x, top)); cr.set_source_rgba(*c2, 0.45); cr.set_line_width(3)
            cr.move_to(x - 55, base); cr.line_to(x - 12, top + 40); cr.line_to(x, top); cr.line_to(x + 12, top + 40); cr.line_to(x + 55, base); cr.stroke()
            for f in (0.25, 0.5, 0.75):
                yy = base - h * f; ww = 55 * (1 - f) + 12 * f; cr.move_to(x - ww, yy); cr.line_to(x + ww, yy); cr.stroke()
            for arm in (45, 95):
                cr.move_to(x - 70, top + arm); cr.line_to(x + 70, top + arm); cr.stroke()
        cr.set_line_width(1.6)
        for arm in (45, 95):
            for side in (-70, 70):
                wire = []
                for (xa, ya), (xb, yb) in zip(tops, tops[1:]):
                    p0, p1, p2, p3 = (xa + side, ya + arm), (xa + side + 110, ya + arm + 60), (xb + side - 110, yb + arm + 60), (xb + side, yb + arm)
                    cr.set_source_rgba(*c2, 0.36); cr.move_to(*p0); cr.curve_to(*p1, *p2, *p3); cr.stroke(); wire += _bez(p0, p1, p2, p3)
                paths.append((1, c2, wire))
    if 'city' in AMBIENT:
        cr = cn; x = -20
        while x < AW:
            w_ = rng.uniform(60, 150); h = rng.uniform(120, 420); cr.set_source_rgba(*c2, 0.35); cr.rectangle(x, AH - h, w_ - 8, h); cr.fill()
            for wy in np.arange(AH - h + 20, AH - 10, 34):
                for wx in np.arange(x + 10, x + w_ - 20, 24):
                    if rng.random() < 0.35: cr.set_source_rgba(*c1, 0.6); cr.rectangle(wx, wy, 8, 12); cr.fill()
            x += w_
    if 'waves' in AMBIENT:
        cr = cf; cr.set_line_width(2)
        for k in range(9):
            cr.set_source_rgba(*(c1 if k % 2 else c2), 0.35); y0 = AH * (0.25 + 0.07 * k); line = []
            for x in range(0, AW + 30, 30): line.append((x, y0 + 45 * math.sin(x / 260 + k * 0.8) + 20 * math.sin(x / 90 + k)))
            cr.move_to(*line[0]); [cr.line_to(*q) for q in line[1:]]; cr.stroke(); paths.append((0, c1 if k % 2 else c2, line))
    if 'circuit' in AMBIENT:
        cr = cf; cr.set_line_width(2.2)
        for _ in range(60):
            x, y = rng.uniform(0, AW), rng.uniform(0, AH); cr.set_source_rgba(*c1, 0.45); cr.move_to(x, y); tr = [(x, y)]
            for _s in range(4):
                if rng.random() < 0.5: x += rng.choice([-1, 1]) * rng.uniform(40, 160)
                else: y += rng.choice([-1, 1]) * rng.uniform(40, 160)
                cr.line_to(x, y); tr.append((x, y))
            cr.stroke(); cr.arc(x, y, 5, 0, 6.2832); cr.fill(); paths.append((0, c1, tr))
    # resample every path to evenly spaced points so pulses move at an even speed
    out = []
    for layer, col, pl in paths:
        seg = [math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pl, pl[1:])]; L = sum(seg)
        if L < 60: continue
        cum = np.concatenate([[0], np.cumsum(seg)]); ss = np.arange(0, L, 6.0)
        xs_ = np.interp(ss, cum, [q[0] for q in pl]); ys_ = np.interp(ss, cum, [q[1] for q in pl]); out.append((layer, col, np.stack([xs_, ys_], 1), L))
    return far, near, out
AMB_LAYER = None
ORBS = [(np.random.default_rng(3 + k).uniform(0, 1), np.random.default_rng(50 + k).uniform(0.1, 0.9), 180 + 90 * (k % 3), k) for k in range(7)]
def _glow(cr, x, y, r, col, a):
    g = cairo.RadialGradient(x, y, 0, x, y, r); g.add_color_stop_rgba(0, *col, a); g.add_color_stop_rgba(0.25, *col, a * 0.6); g.add_color_stop_rgba(1, *col, 0.0)
    cr.set_source(g); cr.rectangle(x - r, y - r, 2 * r, 2 * r); cr.fill()
def ambient(cr, t, a, u=0.0, dur=6.0):
    global AMB_LAYER
    if AMB_LAYER is None: AMB_LAYER = make_ambient()
    far, near, paths = AMB_LAYER
    if AMB_MOTION < 2:
        dx = -W * 0.125 + W * 0.1 * math.sin(t / 37.0); dy = -H * 0.125 + H * 0.08 * math.sin(t / 29.0 + 1)
        for sf_ in (far, near): cr.save(); cr.set_source_surface(sf_, dx, dy); cr.paint_with_alpha(0.20 * a); cr.restore()
        orb_speed = 1.0
    else:
        cr.save()
        p = max(0.0, min(1.0, u / max(dur, 1.0))); sc = 1 + 0.04 * (p * p * (3 - 2 * p))   # slow push-in over the card
        cr.translate(W / 2, H / 2); cr.scale(sc, sc); cr.translate(-W / 2, -H / 2)
        offs = []
        for layer, amp in ((0, 0.55), (1, 1.0)):   # far layer drifts about half as much as the near one (depth)
            dx = -W * 0.125 + W * 0.1 * amp * math.sin(t / 18.0 + layer); dy = -H * 0.125 + H * 0.08 * amp * math.sin(t / 14.0 + 1 + layer)
            offs.append((dx, dy)); cr.save(); cr.set_source_surface(far if layer == 0 else near, dx, dy); cr.paint_with_alpha(0.20 * a); cr.restore()
        if paths:   # light pulses travelling along lines and wires
            life = 3.2
            for k in range(18):
                ph = t + k * life / 18 * 3.1; cyc = int(ph // life); f = (ph % life) / life
                layer, col, pts, L = paths[(k * 7919 + cyc * 104729) % len(paths)]
                n = len(pts); idx = f * (n - 1); i0 = int(idx); fr = idx - i0; q = pts[i0] * (1 - fr) + pts[min(i0 + 1, n - 1)] * fr
                dx, dy = offs[layer]; _glow(cr, q[0] + dx, q[1] + dy, 16 if layer else 13, col, 0.55 * a * math.sin(math.pi * f))
        cr.restore(); orb_speed = 2.0
    for fx, fy, r, k in ORBS:   # soft light orbs drifting across
        x = ((fx + orb_speed * t / (140 + 20 * k)) % 1.2 - 0.1) * W; y = fy * H + 40 * math.sin(orb_speed * t / 11 + k)
        col = TEAL if k % 2 else AMB; g = cairo.RadialGradient(x, y, 0, x, y, r)
        g.add_color_stop_rgba(0, *col, 0.13 * a); g.add_color_stop_rgba(1, *col, 0.0); cr.set_source(g); cr.rectangle(x - r, y - r, 2 * r, 2 * r); cr.fill()   # only the orb's square, not the whole frame

def captions(cr, t):
    for (a, b, c) in CAP:
        if a - 0.05 <= t < b + 0.05:
            fnt(cr, 'Inter', 46, True); ls = wrap(cr, c, 1500)
            for k, l in enumerate(ls):
                y = 1000 - (len(ls) - 1 - k) * 60; w = tw(cr, l)
                rrect(cr, W / 2 - w / 2 - 22, y - 44, w + 44, 60, 10); cr.set_source_rgba(0, 0, 0, 0.62); cr.fill()
                text(cr, l, W / 2, y, (1, 1, 1), 1.0, 'c')
            return

enc = None if os.environ.get('STILLS') else subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', OUT], stdin=subprocess.PIPE)
surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); buf = np.ndarray((H, W, 4), np.uint8, surf.get_data())
cur = None; rdr = None
n0, n1 = int(round(T0 * FPS)), int(round(T1 * FPS))
STILLS = [float(x) for x in os.environ.get('STILLS', '').split()]
FR = [int(x * FPS) for x in STILLS] if STILLS else range(n0, n1)
for fi in FR:
    t = fi / FPS
    while cur is None or not (cur['t0'] <= t < cur['t1']):
        cur = next(s for s in SEG if s['t0'] <= t < s['t1']) if t < END else SEG[-1]
        rdr = None
        if cur['v'][0] == 'gem':
            p = gem_prepare(cur['v'][1], cur['t1'] - cur['t0']); rdr = Reader(p, t - cur['t0'])
        break
    u = t - cur['t0']; v = cur['v']; CUR = cur
    if v[0] == 'gem':
        f = rdr.frame(); np.copyto(buf, f)
        cv2.multiply(buf, vignette(), buf, scale=1 / 255)
        cr = cairo.Context(surf); surf.mark_dirty(); brand(cr, 0.8)
        fnt(cr, 'Inter', 24); text(cr, 'AI-generated illustration, not real footage', W - 64, 78, (1, 1, 1), 0.75, 'r')   # never passed off as real
    else:
        np.copyto(buf, BG[cur['mood']]); surf.mark_dirty(); cr = cairo.Context(surf)
        if v[0] in AMB_KINDS: ambient(cr, t, 1.0, u, cur['t1'] - cur['t0'])
        brand(cr); DRAW[v[0]](cr, v, u)
    # fade from/to black at segment cuts
    k = cur['k']; same_prev = k > 0 and SEG[k - 1]['v'][0] == v[0] in ('meter', 'meter2'); same_next = k + 1 < len(SEG) and SEG[k + 1]['v'][0] == v[0] in ('meter', 'meter2')
    fade = min(1.0, 1.0 if same_prev else u / 0.25, 1.0 if same_next else (cur['t1'] - t) / 0.2) if k > 0 else min(1.0, u / 1.0, (cur['t1'] - t) / 0.2)
    if t > END - 1.5: fade = min(fade, (END - t) / 1.5)
    if fade < 1: cr.set_source_rgba(0, 0, 0, 1 - max(0, fade)); cr.paint()
    captions(cr, t)
    surf.flush()
    if STILLS: cv2.imwrite(f'{OUT}_{fi // FPS:04d}.jpg', cv2.resize(buf[:, :, :3], (960, 540), interpolation=cv2.INTER_AREA)); cur = None; continue
    enc.stdin.write(cv2.cvtColor(buf, cv2.COLOR_BGRA2RGB).tobytes())
    if fi % 900 == 0: print(f'{t:.0f}s', flush=True)
if enc: enc.stdin.close(); enc.wait()
