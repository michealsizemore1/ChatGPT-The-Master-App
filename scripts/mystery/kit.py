"""Drawing kit for the weekly silhouette mysteries (the look of "The Last Toast at Harrow Hall"): cairo helpers, a
configurable silhouette figure, places (interiors/exteriors with weather) and paper props. Used by render.py."""
import math, random
import cairocffi as cairo
from collections import namedtuple
W, H, FPS = 1280, 720, 24
SERIF = "DejaVu Serif"
_E = namedtuple('E', 'x_bearing y_bearing width height x_advance y_advance')
def TE(c, s): return _E(*c.text_extents(s))
def lerp(a, b, t): return a + (b - a) * t
def ease(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def rgb(h, a=1): h = h.lstrip('#'); return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)
def grad(c, y0, y1, stops):
    g = cairo.LinearGradient(0, y0, 0, y1)
    for o, col in stops: g.add_color_stop_rgba(o, *col)
    return g
def glow(c, x, y, r, col, a):
    if r <= 0 or a <= 0: return
    g = cairo.RadialGradient(x, y, 0, x, y, r); g.add_color_stop_rgba(0, *col[:3], a); g.add_color_stop_rgba(1, *col[:3], 0)
    c.set_source(g); c.arc(x, y, r, 0, 2 * math.pi); c.fill()
def flick(t, seed=0): return 0.85 + 0.15 * math.sin(t * 13 + seed) * math.sin(t * 7.3 + seed * 2) + 0.05 * math.sin(t * 31 + seed)
def vignette(c, s=0.75):
    g = cairo.RadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); g.add_color_stop_rgba(0, 0, 0, 0, 0); g.add_color_stop_rgba(1, 0, 0, 0, s)
    c.set_source(g); c.paint()
def zoom(c, t, D, amt=0.05, cx=W / 2, cy=H / 2):
    z = 1 + amt * ease(t / max(D, 1)); c.translate(cx, cy); c.scale(z, z); c.translate(-cx, -cy)
def text_c(c, txt, size, y, col=(0.95, 0.85, 0.6), a=1.0, bold=True, italic=False, maxw=W - 120):
    if a <= 0 or not txt: return
    c.select_font_face(SERIF, 1 if italic else 0, 1 if bold else 0); c.set_font_size(size)
    words = txt.split(); lines = []; cur = ""
    for w_ in words:
        t2 = (cur + " " + w_).strip()
        if TE(c, t2).width > maxw and cur: lines.append(cur); cur = w_
        else: cur = t2
    if cur: lines.append(cur)
    for i, ln in enumerate(lines):
        e = TE(c, ln); c.set_source_rgba(0, 0, 0, 0.55 * a); c.move_to(W / 2 - e.width / 2 - e.x_bearing + 2, y + i * size * 1.3 + 2); c.show_text(ln)
        c.set_source_rgba(*col[:3], a); c.move_to(W / 2 - e.width / 2 - e.x_bearing, y + i * size * 1.3); c.show_text(ln)
def write(c, x, y, text, size, rot=0, col=(0.12, 0.08, 0.15), a=1, italic=True, bold=False, font=SERIF):
    c.save(); c.translate(x, y); c.rotate(rot); c.select_font_face(font, 1 if italic else 0, 1 if bold else 0); c.set_font_size(size)
    c.set_source_rgba(*col[:3], a); c.move_to(0, 0); c.show_text(text); c.restore()
def paper(c, x, y, w, h, rot, col=(0.93, 0.89, 0.78)):
    c.save(); c.translate(x, y); c.rotate(rot); c.set_source_rgba(0, 0, 0, 0.4); c.rectangle(-w / 2 + 8, -h / 2 + 10, w, h); c.fill()
    c.set_source_rgba(*col, 1); c.rectangle(-w / 2, -h / 2, w, h); c.fill(); c.restore()
def desk(c, wood='#2a1a10'):
    c.set_source(grad(c, 0, H, [(0, rgb(wood)), (1, rgb('#0e0806'))])); c.paint()
    c.set_source_rgba(1, 1, 1, 0.03)
    for k in range(0, H, 22): c.rectangle(0, k, W, 2); c.fill()

# ---------- weather ----------
random.seed(9)
FLAKES = [(random.random() * W, random.random() * H, 0.5 + random.random() * 1.2) for _ in range(240)]
DROPS = [(random.random() * W, random.random() * H, 0.6 + random.random() * 0.8) for _ in range(260)]
def snow(c, T, a=0.7):
    for x0, y0, s in FLAKES:
        y = (y0 + T * 38 * s) % (H + 20) - 10; x = (x0 + 18 * math.sin(T * 0.5 + x0)) % W
        c.set_source_rgba(0.95, 0.96, 1, a * (0.4 + 0.5 * s / 1.7)); c.arc(x, y, 1.1 * s, 0, 2 * math.pi); c.fill()
def rain(c, T, a=0.35):
    c.set_line_width(1.2)
    for x0, y0, s in DROPS:
        y = (y0 + T * 900 * s) % (H + 60) - 30; x = (x0 + T * 120 * s) % (W + 40) - 20
        c.set_source_rgba(0.75, 0.8, 0.95, a * s * 0.6); c.move_to(x, y); c.line_to(x + 6 * s, y + 26 * s); c.stroke()
def fog(c, T, a=0.25):
    for k in range(5):
        x = (k * 380 + T * 12) % (W + 600) - 300; glow(c, x, 470 + 40 * math.sin(k), 380, (0.75, 0.78, 0.85), a * 0.5)
def flash(T, storm):
    if not storm: return 0.0
    v = 0.0
    for k in range(int(T / 9) - 1, int(T / 9) + 1):   # one strike every ~9-20 s, deterministic
        if k < 0: continue
        r = random.Random(k * 7919); at = k * 9 + r.uniform(0, 8)
        if r.random() < 0.55: continue
        d = T - at
        if 0 <= d < 0.9: v = max(v, math.exp(-d * 7) + (0.6 * math.exp(-(d - 0.18) * 9) if d > 0.18 else 0))
    return min(1.0, v)
def storm_times(dur, storm):
    out = []
    if not storm: return out
    for k in range(int(dur / 9) + 1):
        r = random.Random(k * 7919); at = k * 9 + r.uniform(0, 8)
        if r.random() >= 0.55: out.append(at)
    return out

# ---------- the figure ----------
def person(c, x, y, s, look, T, talk=0.0, face=1, col=(0.02, 0.02, 0.03), hold=None):
    """A silhouette with feet at (x, y), ~300*s tall. look = {build big|slim|avg|stout, h, dress, hair, glasses, pipe,
    cane, apron, collar, scarf, hat}; hair: short|bob|bun|long|curls|ponytail|bald|beard|wild; hat: cloche|bowler|tophat|cap|helmet|flat|wide|veil."""
    L = look or {}
    c.save(); c.translate(x, y); c.scale(s * face, s); c.set_source_rgba(*col, 1)
    br = math.sin(T * 1.6 + x) * 1.5; nod = (1 if talk else 0) * math.sin(T * 9) * 3
    c.scale(1, L.get('h', 1.0))
    b = L.get('build', 'avg'); w = {'big': 48, 'stout': 50, 'slim': 34}.get(b, 40)
    if L.get('dress'):
        c.move_to(-w - 8, 0); c.line_to(-w + 6, -150); c.curve_to(-w + 6, -205 + br, w - 6, -205 + br, w - 6, -150); c.line_to(w + 8, 0); c.fill()
    else:
        c.rectangle(-w + 10, -110, 24, 110); c.fill(); c.rectangle(w - 34, -110, 24, 110); c.fill()
        c.move_to(-w, -100); c.curve_to(-w - 4, -200 + br, w + 4, -200 + br, w, -100); c.fill()
        if b == 'stout': c.arc(0, -120, 52, 0, math.pi); c.fill()
    if L.get('stoop'): c.translate(0, 6)
    c.save(); c.translate(0, nod)
    c.arc(0, -226 + br, 24, 0, 2 * math.pi); c.fill()
    hair = L.get('hair', 'short')
    if hair == 'bob': c.move_to(-27, -230 + br); c.curve_to(-30, -266 + br, 30, -266 + br, 27, -230 + br); c.line_to(28, -206 + br); c.line_to(-28, -206 + br); c.close_path(); c.fill()
    if hair == 'bun': c.arc(0, -256 + br, 12, 0, 2 * math.pi); c.fill()
    if hair == 'long':
        c.move_to(-27, -232 + br); c.curve_to(-30, -270 + br, 30, -270 + br, 27, -232 + br); c.line_to(32, -170 + br); c.line_to(20, -176 + br); c.line_to(20, -208 + br); c.line_to(-20, -208 + br); c.line_to(-20, -176 + br); c.line_to(-32, -170 + br); c.close_path(); c.fill()
    if hair == 'curls':
        for dx, dy in ((-20, -238), (-11, -248), (0, -251), (11, -248), (20, -238)): c.arc(dx, dy + br, 9, 0, 2 * math.pi); c.fill()
    if hair == 'ponytail': c.move_to(-20, -238 + br); c.curve_to(-50, -236 + br, -52, -200 + br, -40, -186 + br); c.curve_to(-36, -206 + br, -30, -222 + br, -18, -226 + br); c.fill()
    if hair == 'wild':
        for k in range(7): a = math.pi + k / 6 * math.pi; c.arc(26 * math.cos(a), -228 + br + 26 * math.sin(a), 9, 0, 2 * math.pi); c.fill()
    if hair == 'beard' or L.get('beard'): c.move_to(-20, -222 + br); c.curve_to(-22, -190 + br, 22, -190 + br, 20, -222 + br); c.fill()
    hat = L.get('hat')
    if hat == 'cloche':
        c.save(); c.translate(0, -240 + br); c.scale(1, 0.32); c.arc(0, 0, 38, 0, 2 * math.pi); c.fill(); c.restore(); c.arc(0, -246 + br, 24, math.pi, 2 * math.pi); c.fill()
    if hat == 'bowler': c.save(); c.translate(0, -244 + br); c.scale(1, 0.25); c.arc(0, 0, 36, 0, 2 * math.pi); c.fill(); c.restore(); c.arc(0, -250 + br, 21, math.pi, 2 * math.pi); c.fill()
    if hat == 'tophat': c.rectangle(-36, -250 + br, 72, 8); c.fill(); c.rectangle(-22, -296 + br, 44, 48); c.fill()
    if hat == 'flat': c.arc(0, -244 + br, 25, math.pi, 2 * math.pi); c.fill(); c.rectangle(0, -246 + br, 36, 6); c.fill()
    if hat == 'cap': c.rectangle(-26, -250 + br, 52, 10); c.fill(); c.rectangle(0, -244 + br, 40, 6); c.fill()
    if hat == 'wide': c.save(); c.translate(0, -244 + br); c.scale(1, 0.2); c.arc(0, 0, 52, 0, 2 * math.pi); c.restore(); c.fill(); c.arc(0, -248 + br, 22, math.pi, 2 * math.pi); c.fill()
    if hat == 'helmet': c.move_to(-26, -238 + br); c.curve_to(-24, -290 + br, 24, -290 + br, 26, -238 + br); c.fill(); c.arc(0, -290 + br, 5, 0, 2 * math.pi); c.fill()
    if hat == 'veil': c.save(); c.set_source_rgba(*col, 0.6); c.move_to(-28, -250 + br); c.line_to(28, -250 + br); c.line_to(34, -200 + br); c.line_to(-34, -200 + br); c.fill(); c.restore()
    if L.get('glasses'): c.save(); c.set_source_rgba(0.85, 0.78, 0.55, 0.85); c.set_line_width(2.2); c.arc(10, -228 + br, 6.5, 0, 2 * math.pi); c.stroke(); c.restore()
    if L.get('pipe'): c.set_line_width(4); c.move_to(18, -212 + br); c.line_to(34, -206 + br); c.stroke(); c.rectangle(32, -214 + br, 8, 10); c.fill()
    if L.get('collar'): c.save(); c.set_source_rgba(0.95, 0.95, 0.95, 0.9); c.rectangle(-8, -204 + br, 16, 6); c.fill(); c.restore()
    c.restore()
    if L.get('apron'): c.save(); c.set_source_rgba(0.85, 0.82, 0.75, 0.55); c.rectangle(-22, -140, 44, 120); c.fill(); c.restore()
    if L.get('scarf'): c.save(); c.set_source_rgba(*rgb(L.get('scarf') if isinstance(L.get('scarf'), str) else '#7a1c1c')[:3], 0.9); c.rectangle(-20, -200, 40, 12); c.fill(); c.rectangle(8, -190, 12, 46); c.fill(); c.restore()
    if L.get('cane'): c.set_line_width(5); c.move_to(w + 14, 0); c.line_to(w + 8, -120); c.stroke(); c.arc(w + 14, -122, 7, math.pi, 2 * math.pi); c.stroke()
    if hold == 'glass': c.save(); c.set_source_rgba(0.85, 0.15, 0.2, 0.8); c.rectangle(30, -170, 12, 18); c.fill(); c.restore()
    if hold == 'notebook': c.save(); c.set_source_rgba(0.9, 0.86, 0.74, 0.95); c.rectangle(22, -158, 26, 32); c.fill(); c.restore()
    if hold == 'candle': c.save(); glow(c, 38, -190, 46, (1, .8, .45), 0.5 * flick(T, x)); c.set_source_rgba(0.95, 0.9, 0.8, 1); c.rectangle(34, -175, 8, 26); c.fill(); c.restore()
    if hold == 'lamp': glow(c, 40, -150, 80, (1, .85, .5), 0.45)
    c.restore()
    if L.get('pipe'):
        for k in range(4):
            u = (T * 0.4 + k / 4) % 1; c.set_source_rgba(0.8, 0.8, 0.85, 0.16 * (1 - u)); c.arc(x + face * (40 + 10 * math.sin(T + k)) * s, y - (215 + u * 90) * s, (6 + u * 14) * s, 0, 2 * math.pi); c.fill()
def rim(c, x, y, s, a=1.0, col=(1, .8, .5)): glow(c, x, y - 200 * s, 150 * s, col, 0.17 * a)

# ---------- places ----------
PAL = {   # wall top, wall bottom, floor top, floor bottom, light colour
    'warm': ('#2a1810', '#120a06', '#2a1a10', '#0d0805', (1, .78, .45)),
    'cool': ('#1c2026', '#0a0c10', '#22262c', '#0a0b0e', (0.9, 0.95, 1)),
    'green': ('#16221a', '#08100a', '#1e2a20', '#0a100a', (1, .85, .55)),
    'red': ('#2a1214', '#100608', '#2a1416', '#0e0606', (1, .7, .45)),
    'blue': ('#141a2a', '#070a12', '#1a2030', '#080a10', (0.8, 0.85, 1)),
    'pale': ('#6a6458', '#3a3630', '#5a5246', '#2a2620', (1, .95, .85)),
}
def _wall(c, o):
    p = PAL.get(o.get('pal', 'warm'), PAL['warm'])
    c.set_source(grad(c, 0, 520, [(0, rgb(p[0])), (1, rgb(p[1]))])); c.paint()
    c.set_source(grad(c, 520, H, [(0, rgb(p[2])), (1, rgb(p[3]))])); c.rectangle(0, 520, W, 200); c.fill()
    return p
def _window(c, x, y, w, h, T, o, light=False):
    night = o.get('time', 'night') == 'night'; f = flash(T, o.get('storm'))
    if night: c.set_source_rgba(0.08 + f * .6, 0.1 + f * .6, 0.18 + f * .6, 1)
    else: c.set_source_rgba(0.6, 0.68, 0.78, 1)
    c.rectangle(x, y, w, h); c.fill()
    if o.get('weather') == 'rain':
        c.save(); c.rectangle(x, y, w, h); c.clip(); rain(c, T, 0.5); c.restore()
    if o.get('weather') == 'snow':
        c.save(); c.rectangle(x, y, w, h); c.clip(); snow(c, T, 0.8); c.restore()
    c.set_source_rgba(0.04, 0.03, 0.02, 1); c.set_line_width(6); c.rectangle(x, y, w, h); c.stroke()
    c.move_to(x + w / 2, y); c.line_to(x + w / 2, y + h); c.stroke(); c.move_to(x, y + h / 2); c.line_to(x + w, y + h / 2); c.stroke()
def _shelves(c, bx, by, bw, bh, seed):
    r = random.Random(seed); c.set_source_rgba(0.13, 0.08, 0.05, 1); c.rectangle(bx, by, bw, bh); c.fill()
    for sh in range(int(bh / 66)):
        y = by + 20 + sh * 66; x = bx + 8
        while x < bx + bw - 12:
            ww = r.randint(8, 16); hh = r.randint(40, 58); col = r.choice([(.45, .12, .1), (.15, .25, .4), (.2, .35, .2), (.55, .45, .2), (.35, .3, .28)])
            c.set_source_rgba(*col, 0.85); c.rectangle(x, y + 60 - hh, ww - 1, hh); c.fill(); x += ww
def _fire(c, x, y, T):
    c.set_source_rgba(0.12, 0.08, 0.06, 1); c.rectangle(x - 110, y - 200, 220, 200); c.fill(); c.set_source_rgba(0.02, 0.02, 0.02, 1); c.rectangle(x - 70, y - 120, 140, 120); c.fill()
    glow(c, x, y - 40, 230, (1, .55, .2), 0.4 * flick(T, 9))
    for k in range(5): u = (T * 1.7 + k / 5) % 1; c.set_source_rgba(1, 0.6 + 0.3 * (1 - u), 0.15, 0.8 * (1 - u)); c.arc(x - 40 + k * 20, y - 20 - u * 70, 14 * (1 - u) + 3, 0, 2 * math.pi); c.fill()
def _lamp(c, x, y, T, lc):
    c.set_source_rgba(0.06, 0.04, 0.03, 1); c.rectangle(x - 4, y, 8, 520 - y); c.fill(); c.move_to(x - 40, y); c.line_to(x + 40, y); c.line_to(x + 24, y - 50); c.line_to(x - 24, y - 50); c.fill()
    glow(c, x, y - 10, 200, lc, 0.3 * flick(T, x))
def _chandelier(c, T, lc, a=1.0):
    glow(c, 640, 70, 240, lc, 0.25 * a * flick(T, 3)); c.set_source_rgba(0.9, 0.75, 0.35, 0.9 * a)
    for k in range(7): an = k / 7 * math.pi; c.arc(640 + 70 * math.cos(an), 80 + 18 * math.sin(an), 4, 0, 2 * math.pi); c.fill()
def _painting(c, x, y, w, h, seed):
    r = random.Random(seed); c.set_source_rgba(0.55, 0.42, 0.2, 1); c.rectangle(x - 8, y - 8, w + 16, h + 16); c.fill()
    c.set_source_rgba(0.15 + r.random() * .2, 0.12 + r.random() * .15, 0.1 + r.random() * .15, 1); c.rectangle(x, y, w, h); c.fill()
    c.set_source_rgba(0.05, 0.04, 0.04, 0.8); c.arc(x + w / 2, y + h * 0.4, w * 0.18, 0, 2 * math.pi); c.fill(); c.rectangle(x + w * 0.28, y + h * 0.55, w * 0.44, h * 0.45); c.fill()
def _table(c, x0, x1, y=480, col=(0.28, 0.18, 0.1)):
    c.set_source_rgba(*col, 1); c.rectangle(x0, y, x1 - x0, 22); c.fill(); c.rectangle(x0 + 20, y + 22, 14, 110); c.fill(); c.rectangle(x1 - 34, y + 22, 14, 110); c.fill()

def interior(c, T, o):
    """Generic room. o: kind, pal, time, weather, storm, features (list) — features: windows, shelves, fire, stairs,
    lamps, chandelier, paintings, table, bar, counter, clock, curtains, door, bed, desk, steel."""
    p = _wall(c, o); lc = p[4]; F = set(o.get('features') or [])
    if 'windows' in F:
        for x in (120, 980): _window(c, x, 120, 180, 260, T, o)
    if 'curtains' in F:
        c.set_source_rgba(0.35, 0.06, 0.08, 1)
        for x in (90, 290, 950, 1150): c.move_to(x, 100); c.curve_to(x + 30, 250, x - 10, 400, x + 20, 520); c.line_to(x + 50, 520); c.curve_to(x + 30, 400, x + 70, 250, x + 40, 100); c.fill()
    if 'shelves' in F:
        for i, bx in enumerate((40, 300, 860, 1080) if 'windows' not in F else (330, 760)): _shelves(c, bx, 80, 180, 420, i + 3)
    if 'paintings' in F:
        for i, x in enumerate((420, 760) if 'shelves' not in F else (560,)): _painting(c, x, 150, 110, 140, i + 7)
    if 'stairs' in F:
        c.set_source_rgba(0.07, 0.035, 0.02, 1); c.move_to(900, 520); c.line_to(1180, 160); c.line_to(1280, 160); c.line_to(1280, 520); c.fill()
        c.set_source_rgba(0.25, 0.15, 0.07, 1); c.set_line_width(4)
        for k in range(9): xx = 920 + k * 30; c.move_to(xx, 520 - k * 40); c.line_to(xx, 470 - k * 40); c.stroke()
    if 'fire' in F: _fire(c, 640 if 'clock' not in F else 420, 520, T)
    if 'clock' in F:
        cx = 860 if 'fire' in F else 640; c.set_source_rgba(0.12, 0.07, 0.04, 1); c.rectangle(cx - 45, 160, 90, 360); c.fill()
        c.set_source_rgba(0.9, 0.85, 0.7, 1); c.arc(cx, 220, 34, 0, 2 * math.pi); c.fill(); c.set_source_rgba(0.1, 0.1, 0.1, 1); c.set_line_width(3)
        hh = o.get('clock_at', T / 60); c.move_to(cx, 220); c.line_to(cx + 18 * math.sin(hh), 220 - 18 * math.cos(hh)); c.stroke(); c.move_to(cx, 220); c.line_to(cx + 28 * math.sin(hh * 12), 220 - 28 * math.cos(hh * 12)); c.stroke()
    if 'chandelier' in F: _chandelier(c, T, lc)
    if 'lamps' in F:
        for x in (150, 1130): _lamp(c, x, 300, T, lc)
    if 'bar' in F or 'counter' in F:
        c.set_source_rgba(0.22, 0.13, 0.08, 1); c.rectangle(760, 430, 520, 90); c.fill()
        if 'bar' in F:
            for k in range(10): c.set_source_rgba(0.3 + 0.4 * (k % 3 == 0), 0.2 + 0.3 * (k % 2), 0.15, 0.8); c.rectangle(800 + k * 44, 300, 16, 50); c.fill()
            c.set_source_rgba(0.15, 0.1, 0.06, 1); c.rectangle(780, 355, 480, 8); c.fill()
    if 'desk' in F: _table(c, 420, 860, 470)
    if 'table' in F: _table(c, 300, 980)
    if 'bed' in F: c.set_source_rgba(0.25, 0.2, 0.25, 1); c.rectangle(760, 400, 440, 120); c.fill(); c.set_source_rgba(0.12, 0.08, 0.06, 1); c.rectangle(1180, 300, 30, 220); c.fill()
    if 'door' in F: c.set_source_rgba(0.08, 0.05, 0.03, 1); c.rectangle(560, 200, 160, 320); c.fill(); c.set_source_rgba(0.8, 0.7, 0.3, 1); c.arc(700, 370, 5, 0, 2 * math.pi); c.fill()
    if 'steel' in F:
        c.set_source_rgba(0.5, 0.52, 0.56, 1); c.rectangle(380, 470, 520, 20); c.fill(); c.rectangle(620, 490, 40, 130); c.fill()
        for k in range(3): c.set_source_rgba(0.6, 0.62, 0.65, 1); c.rectangle(80 + k * 90, 140, 70, 300); c.fill()
    if o.get('kind') == 'cellar':
        c.set_source_rgba(0, 0, 0, 0.35); c.paint()
        for x in range(0, W, 120):
            for y in range(40, 520, 60): c.set_source_rgba(0.2, 0.17, 0.15, 0.3); c.rectangle(x + (y // 60 % 2) * 60, y, 112, 52); c.fill()
    if o.get('time') == 'night' and not ({'lamps', 'chandelier', 'fire'} & F): glow(c, 640, 60, 340, lc, 0.22)

def exterior(c, T, o):
    """Outdoor places. o.kind: manor (house on a hill), street, dock, station, garden, cliff, church, field, cottage."""
    k = o.get('kind', 'street'); night = o.get('time', 'night') == 'night'; f = flash(T, o.get('storm')); wx = o.get('weather')
    if night: top, bot = (0.04 + f * .5, 0.05 + f * .5, 0.12 + f * .55), (0.12 + f * .3, 0.1 + f * .3, 0.18 + f * .3)
    elif o.get('time') == 'dusk': top, bot = (0.25, 0.22, 0.38), (0.85, 0.5, 0.35)
    elif o.get('time') == 'dawn': top, bot = (0.3, 0.35, 0.55), (0.95, 0.75, 0.55)
    else: top, bot = (0.45, 0.55, 0.68), (0.8, 0.82, 0.84)
    if wx in ('rain', 'fog', 'snow') and not night: top, bot = (0.45, 0.48, 0.52), (0.7, 0.72, 0.74)
    c.set_source(grad(c, 0, H, [(0, (*top, 1)), (1, (*bot, 1))])); c.paint()
    if night and not wx: c.set_source_rgba(0.92, 0.92, 0.85, 1); c.arc(980, 140, 30, 0, 2 * math.pi); c.fill(); glow(c, 980, 140, 80, (0.9, 0.9, 1), 0.4)
    for i in range(5 if wx else 3):
        x = (i * 290 + T * (10 + i * 4)) % (W + 500) - 250; y = 80 + (i % 3) * 50
        c.set_source_rgba(top[0] + .05 + f * .3, top[1] + .05 + f * .3, top[2] + .05 + f * .3, 0.85)
        for dx, r in ((0, 55), (60, 70), (125, 50), (-50, 40)): c.arc(x + dx, y, r, 0, 2 * math.pi); c.fill()
    if f > 0.5:
        r = random.Random(int(T * 3)); x, y = r.uniform(200, 1100), 0; c.set_source_rgba(1, 1, 1, f); c.set_line_width(3); c.move_to(x, y)
        while y < 330: x += r.uniform(-30, 30); y += r.uniform(20, 45); c.line_to(x, y)
        c.stroke()
    dark = (0.02, 0.02, 0.035) if night else (0.12, 0.12, 0.14)
    win = lambda i: (1, 0.72, 0.3, (0.85 if night else 0.35) * flick(T, i))
    if k in ('manor', 'cottage', 'church', 'field'):
        c.set_source_rgba(*dark, 1); c.move_to(0, 520); c.curve_to(300, 430, 520, 440, 700, 470); c.curve_to(900, 500, 1100, 430, W, 480); c.line_to(W, H); c.line_to(0, H); c.fill()
    if k == 'manor':
        c.set_source_rgba(*dark, 1); c.rectangle(470, 330, 360, 160); c.fill(); c.move_to(455, 335); c.line_to(650, 240); c.line_to(845, 335); c.fill()
        c.rectangle(560, 210, 26, 60); c.fill(); c.rectangle(740, 225, 22, 60); c.fill(); c.rectangle(810, 280, 70, 210); c.fill(); c.move_to(800, 285); c.line_to(845, 230); c.line_to(890, 285); c.fill()
        for i, (x, y) in enumerate([(500, 360), (560, 360), (680, 360), (740, 360), (500, 420), (740, 420), (830, 320), (830, 380), (620, 300)]):
            c.set_source_rgba(*win(i)); c.rectangle(x, y, 26, 34); c.fill(); glow(c, x + 13, y + 17, 40, (1, .7, .3), 0.18 if night else 0.05)
    if k == 'cottage':
        c.set_source_rgba(*dark, 1); c.rectangle(520, 380, 240, 120); c.fill(); c.move_to(500, 385); c.line_to(640, 300); c.line_to(780, 385); c.fill(); c.rectangle(700, 310, 22, 50); c.fill()
        for i, x in enumerate((550, 690)): c.set_source_rgba(*win(i)); c.rectangle(x, 410, 34, 34); c.fill()
    if k == 'church':
        c.set_source_rgba(*dark, 1); c.rectangle(500, 360, 300, 140); c.fill(); c.move_to(490, 365); c.line_to(650, 290); c.line_to(810, 365); c.fill(); c.rectangle(740, 200, 60, 200); c.fill(); c.move_to(730, 205); c.line_to(770, 120); c.line_to(810, 205); c.fill()
        c.set_source_rgba(*win(1)); c.arc(650, 400, 22, 0, 2 * math.pi); c.fill()
    if k in ('manor', 'cottage', 'church', 'field', 'garden'):
        c.set_source_rgba(*dark, 1)
        for x, s_ in ((380, 1), (930, 1.2), (1000, .9), (330, .8), (150, 1.1)): c.move_to(x, 505); c.line_to(x - 40 * s_, 505); c.line_to(x, 505 - 170 * s_); c.line_to(x + 40 * s_, 505); c.fill()
    if k == 'street':
        c.set_source_rgba(*dark, 1); c.rectangle(0, 150, W, 400); c.fill()
        for i in range(7):
            x = 20 + i * 182
            for row, yy in ((0, 200), (1, 380)):
                c.set_source_rgba(*win(i + row * 7)); c.rectangle(x + 30, yy, 120, 90 if row else 80); c.fill()
        for x in (180, 640, 1100):
            c.set_source_rgba(0.05, 0.05, 0.06, 1); c.rectangle(x - 4, 330, 8, 230); c.fill(); glow(c, x, 330, 110, (1, .85, .55), 0.35 if night else 0.05)
        c.set_source(grad(c, 550, H, [(0, rgb('#2a2a36')), (1, rgb('#0c0c12'))])); c.rectangle(0, 550, W, 170); c.fill()
    if k in ('dock', 'cliff'):
        c.set_source(grad(c, 460, H, [(0, (0.1, 0.14, 0.2, 1)), (1, (0.03, 0.05, 0.08, 1))])); c.rectangle(0, 460, W, 260); c.fill()
        for i in range(30): c.set_source_rgba(0.7, 0.8, 0.9, 0.15); xx = (i * 97 + T * 20) % W; c.rectangle(xx, 470 + (i * 37) % 200, 40, 2); c.fill()
    if k == 'dock':
        c.set_source_rgba(0.08, 0.06, 0.05, 1); c.rectangle(0, 540, 760, 30); c.fill()
        for x in range(30, 760, 90): c.rectangle(x, 540, 14, 180); c.fill()
        c.set_source_rgba(*dark, 1); c.move_to(860, 520); c.line_to(1200, 520); c.line_to(1160, 470); c.line_to(900, 470); c.fill(); c.rectangle(1000, 330, 8, 140); c.fill()
        glow(c, 120, 400, 90, (1, .85, .5), 0.35)
    if k == 'cliff':
        c.set_source_rgba(*dark, 1); c.move_to(0, 380); c.line_to(520, 400); c.line_to(560, H); c.line_to(0, H); c.fill()
        c.rectangle(300, 160, 50, 230); c.fill(); c.move_to(290, 165); c.line_to(325, 125); c.line_to(360, 165); c.fill()
        an = T * 0.8; glow(c, 325, 150, 40, (1, .95, .7), 0.8); c.set_source_rgba(1, 0.95, 0.7, 0.15); c.move_to(325, 150); c.line_to(325 + 900 * math.cos(an), 150 + 120 * math.sin(an)); c.line_to(325 + 900 * math.cos(an + 0.12), 150 + 120 * math.sin(an + 0.12)); c.fill()
    if k == 'station':
        c.set_source_rgba(*dark, 1); c.rectangle(0, 200, W, 30); c.fill()
        for x in range(60, W, 240): c.rectangle(x, 200, 16, 330); c.fill(); glow(c, x + 8, 250, 90, (1, .85, .55), 0.3)
        c.set_source_rgba(0.1, 0.1, 0.12, 1); c.rectangle(0, 400, W, 130); c.fill()
        for x in range(20, W, 150): c.set_source_rgba(1, 0.8, 0.5, 0.6 * flick(T, x)); c.rectangle(x, 425, 100, 50); c.fill()
        c.set_source(grad(c, 530, H, [(0, rgb('#30303c')), (1, rgb('#101016'))])); c.rectangle(0, 530, W, 190); c.fill()
    if k == 'garden':
        c.set_source_rgba(0.06, 0.1, 0.06, 1); c.rectangle(0, 470, W, 250); c.fill()
        c.set_source_rgba(*dark, 1)
        for x in range(0, W, 26): c.rectangle(x, 430, 8, 80); c.fill()
        c.rectangle(0, 440, W, 6); c.fill()
        for x in (500, 760): c.move_to(x - 30, 600); c.curve_to(x - 30, 520, x + 30, 520, x + 30, 600); c.fill()   # stones
    if wx == 'rain': rain(c, T, 0.4)
    if wx == 'snow':
        if k not in ('dock', 'cliff'): c.set_source_rgba(0.85, 0.87, 0.92, 0.18); c.rectangle(0, 560, W, 160); c.fill()
        snow(c, T)
    if wx == 'fog': fog(c, T, 0.35)

PLACES_EXT = {'manor', 'street', 'dock', 'station', 'garden', 'cliff', 'church', 'field', 'cottage'}
ROOMS = {   # ready-made rooms (kind → default features/palette)
    'hall': (['stairs', 'chandelier', 'paintings'], 'warm'), 'library': (['shelves', 'fire', 'lamps'], 'warm'),
    'drawing_room': (['windows', 'curtains', 'fire', 'paintings'], 'red'), 'dining': (['table', 'chandelier', 'paintings', 'windows'], 'warm'),
    'kitchen': (['windows', 'table'], 'green'), 'study': (['shelves', 'desk', 'lamps'], 'warm'), 'bedroom': (['windows', 'bed', 'lamps'], 'blue'),
    'pub': (['bar', 'lamps', 'paintings'], 'warm'), 'office': (['windows', 'desk'], 'cool'), 'interview': (['desk'], 'cool'),
    'lab': (['steel', 'windows'], 'cool'), 'hotel_lobby': (['chandelier', 'counter', 'paintings', 'windows'], 'warm'),
    'cellar': (['lamps'], 'warm'), 'theatre': (['curtains', 'chandelier'], 'red'), 'shop': (['counter', 'shelves', 'windows'], 'warm'),
    'train_car': (['windows', 'lamps', 'table'], 'green'), 'ballroom': (['chandelier', 'windows', 'curtains'], 'pale'), 'chapel': (['windows', 'lamps'], 'blue'),
}
def place(c, T, o):
    o = dict(o or {}); k = o.get('kind', 'hall')
    if k in PLACES_EXT: exterior(c, T, o); return
    if k in ROOMS:
        f, pal = ROOMS[k]; o.setdefault('features', f); o.setdefault('pal', pal)
    interior(c, T, o)
    if o.get('weather') == 'fog': fog(c, T, 0.15)
