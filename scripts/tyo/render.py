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
    words = L[ln['i']][2].split(); chunks, cur = [], []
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
    fnt(cr, 'Inter', 78, True)
    for k, l in enumerate(wrap(cr, t, 1100)): text(cr, l, 660, 450 + k * 92, INK, ease((u - 0.25) / 0.6))
    fnt(cr, 'Inter', 42)
    for k, l in enumerate(wrap(cr, sub, 1100)): text(cr, l, 660, 600 + k * 56, MUT, ease((u - 0.6) / 0.6))
def d_end(cr, v, u):
    _, t, sub = v
    fnt(cr, 'Anton', 170); text(cr, t, W / 2, 540, INK, ease(u / 0.8), 'c')
    cr.set_source_rgba(*TEAL, 1); w = 600 * ease((u - 0.4) / 0.8); cr.rectangle(W / 2 - w / 2, 590, w, 6); cr.fill()
    fnt(cr, 'Inter', 44); text(cr, sub, W / 2, 680, MUT, ease((u - 0.9) / 0.6), 'c')
DRAW = dict(big=d_big, bars=d_bars, quote=d_quote, title=d_title, chapter=d_chapter, text=d_text, list=d_list, compare=d_compare,
            meter=d_meter, bundle=d_bundle, scen=d_scen, step=d_step, end=d_end)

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
    else:
        np.copyto(buf, BG[cur['mood']]); surf.mark_dirty(); cr = cairo.Context(surf)
        brand(cr); DRAW[v[0]](cr, v, u)
    # fade from/to black at segment cuts
    k = cur['k']; same_prev = k > 0 and SEG[k - 1]['v'][0] == v[0] == 'meter'; same_next = k + 1 < len(SEG) and SEG[k + 1]['v'][0] == v[0] == 'meter'
    fade = min(1.0, 1.0 if same_prev else u / 0.25, 1.0 if same_next else (cur['t1'] - t) / 0.2) if k > 0 else min(1.0, u / 1.0, (cur['t1'] - t) / 0.2)
    if t > END - 1.5: fade = min(fade, (END - t) / 1.5)
    if fade < 1: cr.set_source_rgba(0, 0, 0, 1 - max(0, fade)); cr.paint()
    captions(cr, t)
    surf.flush()
    if STILLS: cv2.imwrite(f'{OUT}_{fi // FPS:04d}.jpg', cv2.resize(buf[:, :, :3], (960, 540), interpolation=cv2.INTER_AREA)); cur = None; continue
    enc.stdin.write(cv2.cvtColor(buf, cv2.COLOR_BGRA2RGB).tobytes())
    if fi % 900 == 0: print(f'{t:.0f}s', flush=True)
if enc: enc.stdin.close(); enc.wait()
