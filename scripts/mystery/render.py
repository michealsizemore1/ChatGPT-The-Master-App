"""Render a weekly mystery episode from its spec + timeline. Every shot is drawn with cairo and piped to ffmpeg.
python3 render.py spec.json timeline.json out.mp4 [part nparts]    — one part of the video (no sound)
python3 render.py spec.json timeline.json sheet.jpg sheet          — contact sheet, one still per shot span
python3 render.py spec.json timeline.json poster.jpg poster        — 2:3 poster (600x900) and backdrop.jpg beside it
Shot types (spec.shots[id].type): title, establish{place,caption,who}, portrait{who}, two{place,a,b}, group{place,who,hi},
clue{style note|letter|ledger|telegram|photo|card, lines, caption}, object{obj clock|key|bottle|glass|ring|watch|candle|book|footprints, label, at},
card{text}, flashback{place,who,caption}, reveal{place,who,all}, end{}. Any shot may add caption (bottom/top text) and place."""
import sys, json, math, subprocess, random
import cairocffi as cairo
from kit import *
spec = json.load(open(sys.argv[1])); TLD = json.load(open(sys.argv[2])); OUT = sys.argv[3]
TL = TLD["lines"]; TOTAL = TLD["total"]; CAST = spec.get("cast", {}); PLACES = spec.get("places", {})
CURVE = "curves=all='0/0 0.03/0.09 0.08/0.24 0.2/0.42 0.5/0.7 1/1',eq=saturation=1.1"
SPANS = []
for ln in TL:
    if SPANS and SPANS[-1]["shot"] == ln["shot"]: SPANS[-1]["end"] = ln["start"] + ln["dur"]
    else: SPANS.append({"shot": ln["shot"], "start": ln["start"], "end": ln["start"] + ln["dur"]})
if "end" in spec["shots"]: SPANS.append({"shot": "end", "start": SPANS[-1]["end"], "end": TOTAL})
SPANS[-1]["end"] = TOTAL
def speaker(T):
    for ln in TL:
        if ln["speak"] - 0.1 <= T <= ln["speak"] + ln["len"] + 0.1: return ln["voice"]
    return None
def line_at(T):
    for ln in TL:
        if ln["start"] <= T < ln["start"] + ln["dur"]: return ln
    return None
def look(tag): return CAST.get(tag, {}).get("look", {})
def P(o): return PLACES.get(o, {"kind": o}) if isinstance(o, str) else (o or {})
def caption(c, s, t, top=False):
    txt = s.get("caption")
    if txt: text_c(c, txt, 22, 50 if top or s.get("type") in ("establish", "flashback") else H - 46, (0.92, 0.9, 0.85), ease(t / 0.8), bold=False)
def fig(c, x, y, sc, tag, T, face, dim=False):
    v = speaker(T)
    if v == tag and not dim: rim(c, x, y - 10, sc, 1)
    person(c, x, y, sc, look(tag), T, talk=(v == tag), face=face, col=(0.03, 0.03, 0.04) if not dim else (0.05, 0.05, 0.06), hold=CAST.get(tag, {}).get("hold"))

def s_title(c, t, D, T, s):
    place(c, T, P(s.get("place") or spec.get("title_place") or next(iter(PLACES), "manor"))); c.set_source_rgba(0, 0, 0, 0.55); c.paint()
    a = ease((t - 0.3) / 1.0) * (1 - ease((t - D + 0.8) / 0.8))
    text_c(c, spec.get("series", "").upper(), 58, 270, a=a)
    if s.get("series_only"): text_c(c, "An original mystery", 26, 340, (0.85, 0.8, 0.75), a, bold=False); vignette(c, 0.7); return
    text_c(c, f"Episode {spec.get('ep', 1)}", 22, 330, (0.85, 0.8, 0.75), a, bold=False)
    text_c(c, spec["title"], 34, 380, (1, 1, 1), a); vignette(c, 0.7)
def s_establish(c, t, D, T, s):
    c.save(); zoom(c, t, D, 0.08, W / 2, H * 0.55); place(c, T, P(s.get("place")))
    for i, tag in enumerate(s.get("who", [])): person(c, 420 + i * 120 + t * 6, 640, 0.5, look(tag), T, face=1)
    c.restore(); caption(c, s, t); vignette(c, 0.8)
def s_portrait(c, t, D, T, s):
    tag = s["who"]; info = CAST.get(tag, {}); tint = rgb(info.get("tint", "#4a3a3a"))
    c.set_source(grad(c, 0, H, [(0, rgb('#120c10')), (1, rgb('#050406'))])); c.paint()
    c.save(); zoom(c, t, D, 0.07); glow(c, 640, 230, 360, (1, .85, .6), 0.25)
    c.set_source_rgba(*tint[:3], 1); c.rectangle(470, 80, 340, 430); c.fill()
    c.set_source_rgba(0.75, 0.58, 0.28, 1); c.set_line_width(12); c.rectangle(470, 80, 340, 430); c.stroke()
    c.save(); c.rectangle(476, 86, 328, 418); c.clip(); person(c, 640, 760, 1.85, look(tag), T, talk=speaker(T) == tag, col=(0.03, 0.025, 0.03)); c.restore()
    c.restore(); a = ease((t - 0.4) / 0.8)
    text_c(c, info.get("name", tag).upper(), 30, 580, a=a); text_c(c, info.get("role", ""), 20, 618, (0.82, 0.78, 0.72), a, bold=False); vignette(c, 0.75)
def s_two(c, t, D, T, s):
    place(c, T, P(s.get("place"))); fig(c, 330, 660, 1.2, s["a"], T, 1); fig(c, 950, 660, 1.2, s["b"], T, -1); caption(c, s, t); vignette(c, 0.72)
def s_group(c, t, D, T, s):
    c.save(); zoom(c, t, D, 0.04); place(c, T, P(s.get("place"))); who = s.get("who", []); n = max(1, len(who))
    sc = 1.15 if n <= 3 else 0.95 if n <= 5 else 0.8
    for i, tag in enumerate(who):
        x = 640 + (i - (n - 1) / 2) * min(250, 1100 / n); fig(c, x, 665, sc, tag, T, 1 if x < 640 else -1, dim=bool(s.get("hi")) and tag != s.get("hi"))
    c.restore(); caption(c, s, t); vignette(c, 0.72)
def s_flashback(c, t, D, T, s):
    s_group(c, t, D, T, dict(s, caption=None)); c.set_operator(cairo.OPERATOR_MULTIPLY) if False else None
    c.set_source_rgba(0.35, 0.24, 0.1, 0.22); c.paint(); vignette(c, 0.85)
    text_c(c, s.get("caption") or "Earlier", 22, 50, (0.95, 0.88, 0.7), ease(t / 0.8), bold=False, italic=True)
def s_reveal(c, t, D, T, s):
    place(c, T, P(s.get("place"))); c.set_source_rgba(0, 0, 0, 0.5 * ease(t / 2)); c.paint()
    others = [x for x in s.get("all", []) if x != s["who"]]
    for i, tag in enumerate(others):
        x = 180 + i * (920 / max(1, len(others) - 1)) if len(others) > 1 else 200
        if abs(x - 640) < 140: x += 280 if x >= 640 else -280
        person(c, x, 650, 0.85, look(tag), T, face=1 if x < 640 else -1, col=(0.06, 0.06, 0.07))
    glow(c, 640, 380, 330, (1, 0.9, 0.65), 0.35 * ease(t / 1.5)); fig(c, 640, 690, 1.35, s["who"], T, 1)
    caption(c, s, t); vignette(c, 0.8)
def s_clue(c, t, D, T, s):
    desk(c); glow(c, 640, 300, 440, (1, .85, .6), 0.28); st = s.get("style", "note")
    col = {'telegram': (0.92, 0.86, 0.6), 'ledger': (0.9, 0.9, 0.82), 'photo': (0.95, 0.95, 0.92), 'card': (0.97, 0.95, 0.9)}.get(st, (0.94, 0.9, 0.8))
    c.save(); zoom(c, t, D, 0.06, 640, 360); w, h = (720, 460) if st != 'card' else (520, 320); paper(c, 640, 350, w, h, -0.012, col)
    x0, y0 = 640 - w / 2 + 50, 350 - h / 2 + 70; lines = s.get("lines", [])
    if st == 'ledger':
        for k in range(9): c.set_source_rgba(0.55, 0.65, 0.85, 0.45); c.rectangle(x0 - 20, y0 + 8 + k * 40, w - 60, 1.5); c.fill()
    if st == 'photo':
        c.set_source_rgba(0.2, 0.2, 0.22, 1); c.rectangle(x0 - 10, y0 - 30, w - 80, h - 140); c.fill()
        for i, tag in enumerate(s.get("who", [])): person(c, x0 + 120 + i * 140, y0 + h - 190, 0.75, look(tag), T, col=(0.08, 0.08, 0.09))
        y0 += h - 150
    per = max(0.6, (D - 1.5) / max(1, len(lines) + 1))
    for k, ln in enumerate(lines):
        font = "DejaVu Sans Mono" if st in ('telegram', 'ledger') else SERIF
        write(c, x0, y0 + k * 44, ln, 26 if st != 'ledger' else 22, rot=-0.012, a=ease((t - 0.4 - k * per) / 0.6), italic=st in ('note', 'letter', 'card', 'photo'), font=font)
    c.restore(); caption(c, s, t); vignette(c, 0.75)
def s_object(c, t, D, T, s):
    desk(c, '#22160e'); glow(c, 640, 330, 380, (1, .85, .6), 0.32); ob = s.get("obj", "key")
    c.save(); zoom(c, t, D, 0.1, 640, 360); c.translate(640, 360)
    if ob in ('clock', 'watch'):
        r = 150 if ob == 'clock' else 110; c.set_source_rgba(0.55, 0.42, 0.18, 1); c.arc(0, 0, r + 14, 0, 2 * math.pi); c.fill()
        c.set_source_rgba(0.93, 0.9, 0.8, 1); c.arc(0, 0, r, 0, 2 * math.pi); c.fill(); c.set_source_rgba(0.1, 0.1, 0.1, 1)
        for k in range(12): an = k / 6 * math.pi; c.arc(r * 0.85 * math.sin(an), -r * 0.85 * math.cos(an), 4, 0, 2 * math.pi); c.fill()
        hh, mm = [int(x) for x in str(s.get("at", "11:52")).split(":")]
        a_h = (hh % 12 + mm / 60) / 6 * math.pi; a_m = mm / 30 * math.pi; c.set_line_width(7); c.move_to(0, 0); c.line_to(r * 0.5 * math.sin(a_h), -r * 0.5 * math.cos(a_h)); c.stroke()
        c.set_line_width(4); c.move_to(0, 0); c.line_to(r * 0.78 * math.sin(a_m), -r * 0.78 * math.cos(a_m)); c.stroke()
        if ob == 'watch': c.set_source_rgba(0.55, 0.42, 0.18, 1); c.rectangle(-14, -r - 40, 28, 30); c.fill()
    elif ob == 'key':
        c.set_source_rgba(0.75, 0.6, 0.3, 1); c.set_line_width(14); c.arc(-120, 0, 50, 0, 2 * math.pi); c.stroke(); c.rectangle(-70, -10, 220, 20); c.fill(); c.rectangle(110, 10, 16, 40); c.fill(); c.rectangle(140, 10, 12, 28); c.fill()
    elif ob == 'bottle':
        c.set_source_rgba(0.35, 0.45, 0.4, 0.85); c.rectangle(-60, -120, 120, 240); c.fill(); c.rectangle(-22, -190, 44, 72); c.fill()
        c.set_source_rgba(0.95, 0.93, 0.85, 1); c.rectangle(-50, -40, 100, 80); c.fill(); write(c, -42, 6, s.get("label", "")[:12], 16, col=(0.3, 0.05, 0.05), italic=False, bold=True)
    elif ob == 'glass':
        c.set_source_rgba(0.85, 0.88, 0.95, 0.5); c.move_to(-70, -150); c.line_to(70, -150); c.line_to(40, 0); c.line_to(-40, 0); c.fill(); c.rectangle(-8, 0, 16, 110); c.fill(); c.rectangle(-60, 110, 120, 12); c.fill()
        c.set_source_rgba(0.55, 0.05, 0.12, 0.85); c.move_to(-58, -100); c.line_to(58, -100); c.line_to(40, 0); c.line_to(-40, 0); c.fill()
    elif ob == 'ring':
        c.set_source_rgba(0.85, 0.7, 0.3, 1); c.set_line_width(22); c.save(); c.scale(1, 0.55); c.arc(0, 0, 110, 0, 2 * math.pi); c.restore(); c.stroke(); glow(c, 0, -60, 40, (0.8, 0.9, 1), 0.9)
    elif ob == 'candle':
        c.set_source_rgba(0.95, 0.92, 0.82, 1); c.rectangle(-30, -60, 60, 220); c.fill(); glow(c, 0, -100, 160, (1, .8, .45), 0.6 * flick(T)); c.set_source_rgba(1, 0.85, 0.4, 1); c.move_to(0, -140); c.curve_to(-18, -100, -10, -70, 0, -66); c.curve_to(10, -70, 18, -100, 0, -140); c.fill()
    elif ob == 'book':
        c.set_source_rgba(0.35, 0.12, 0.1, 1); c.rectangle(-200, -130, 400, 260); c.fill(); c.set_source_rgba(0.92, 0.88, 0.76, 1); c.rectangle(-190, -120, 185, 240); c.fill(); c.rectangle(5, -120, 185, 240); c.fill()
        write(c, -170, -70, s.get("label", "")[:22], 18, col=(0.15, 0.1, 0.1))
    elif ob == 'footprints':
        for k in range(8): c.save(); c.translate(-420 + k * 120, 60 * math.sin(k) + (20 if k % 2 else -20)); c.set_source_rgba(0.85, 0.87, 0.9, 0.0) if False else c.set_source_rgba(0.05, 0.05, 0.06, ease((t - k * 0.4) / 0.4)); c.save(); c.scale(0.6, 1); c.arc(0, 0, 30, 0, 2 * math.pi); c.restore(); c.fill(); c.restore()
    c.restore(); caption(c, s, t); vignette(c, 0.75)
def s_card(c, t, D, T, s):
    c.set_source(grad(c, 0, H, [(0, rgb('#120c10')), (1, rgb('#040305'))])); c.paint(); snow(c, T, 0.25) if s.get("snow") else rain(c, T, 0.15)
    text_c(c, s.get("text", ""), 34, 330, a=ease(t / 0.8)); vignette(c, 0.7)
def s_end(c, t, D, T, s):
    c.set_source_rgb(0, 0, 0); c.paint(); rain(c, T, 0.15)
    text_c(c, spec.get("series", "").upper(), 46, 260, a=ease(t / 1.0))
    if spec.get("next"):
        text_c(c, "NEXT WEEK", 20, 350, (0.8, 0.78, 0.75), ease((t - 1.5) / 1), bold=False); text_c(c, spec["next"], 32, 395, (1, 1, 1), ease((t - 1.5) / 1))
    text_c(c, "An original mystery · new every Saturday", 18, 500, (0.7, 0.68, 0.65), ease((t - 2.5) / 1), bold=False)
    if t > D - 2: c.set_source_rgba(0, 0, 0, ease((t - D + 2) / 2)); c.paint()
KINDS = {"title": s_title, "establish": s_establish, "portrait": s_portrait, "two": s_two, "group": s_group, "flashback": s_flashback,
         "reveal": s_reveal, "clue": s_clue, "object": s_object, "card": s_card, "end": s_end}
def draw(c, k, T):
    sp = SPANS[k]; s = spec["shots"][sp["shot"]]; KINDS[s.get("type", "group")](c, T - sp["start"], sp["end"] - sp["start"], T, s)

if __name__ == "__main__":
    mode = sys.argv[4] if len(sys.argv) > 4 else ""
    if mode == "sheet":
        from PIL import Image; ims = []
        for k, sp in enumerate(SPANS):
            T = sp["start"] + min(5, (sp["end"] - sp["start"]) * 0.6)
            s_ = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); c = cairo.Context(s_); c.set_source_rgb(0, 0, 0); c.paint(); draw(c, k, T); s_.write_to_png('/tmp/sh.png')
            ims.append(Image.open('/tmp/sh.png').convert('RGB').resize((320, 180)))
        S = Image.new('RGB', (6 * 320, ((len(ims) + 5) // 6) * 180))
        for i, im in enumerate(ims): S.paste(im, ((i % 6) * 320, (i // 6) * 180))
        S.save('/tmp/sh_raw.jpg'); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/sh_raw.jpg", "-vf", CURVE, OUT]); sys.exit()
    if mode == "poster":
        import os
        s_ = cairo.ImageSurface(cairo.FORMAT_ARGB32, 600, 900); c = cairo.Context(s_); c.save(); c.scale(1.25, 1.25); c.translate(-272, 0)
        place(c, 30.0, P(spec.get("title_place") or next(iter(PLACES), "manor"))); c.restore()
        c.set_source(grad(c, 0, 900, [(0, (0, 0, 0, 0.1)), (0.6, (0, 0, 0, 0.5)), (1, (0, 0, 0, 0.9))])); c.paint()
        tags = [k for k in CAST if k != "m"][:4]
        for i, tg in enumerate(tags): person(c, 120 + i * 120, 860, 0.9, look(tg), 1.0, face=1 if i < 2 else -1)
        c.select_font_face(SERIF, 0, 1)
        for txt, size, y, col in ((spec.get("series", "").upper(), 40, 250, (0.95, 0.85, 0.6)), ("An original mystery", 20, 290, (0.9, 0.88, 0.84))):
            c.set_font_size(size); e = TE(c, txt); c.set_source_rgba(*col, 1); c.move_to(300 - e.width / 2 - e.x_bearing, y); c.show_text(txt)
        s_.write_to_png('/tmp/poster.png'); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/poster.png", "-vf", CURVE, "-q:v", "3", OUT])
        s2 = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); c = cairo.Context(s2); s_title(c, 2.0, 6.0, 2.0, {"type": "title", "series_only": 1}); s2.write_to_png('/tmp/bd.png')
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/bd.png", "-vf", CURVE, "-q:v", "3", os.path.join(os.path.dirname(os.path.abspath(OUT)), "backdrop.jpg")]); sys.exit()
    PART, NP = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (0, 1)
    N = int(TOTAL * FPS); a0 = N * PART // NP; a1 = N * (PART + 1) // NP
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-vf", CURVE, "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", OUT], stdin=subprocess.PIPE)
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); s2 = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); XF = 0.6; k = 0
    for n in range(a0, a1):
        T = n / FPS
        while k + 1 < len(SPANS) and SPANS[k + 1]["start"] <= T: k += 1
        c = cairo.Context(surf); c.set_source_rgb(0, 0, 0); c.paint(); draw(c, k, T)
        if k > 0 and T - SPANS[k]["start"] < XF:
            c2 = cairo.Context(s2); c2.set_source_rgb(0, 0, 0); c2.paint(); draw(c2, k - 1, T); c.set_source_surface(s2); c.paint_with_alpha(1 - (T - SPANS[k]["start"]) / XF)
        if T < 0.8: c.set_source_rgba(0, 0, 0, 1 - T / 0.8); c.paint()
        surf.flush(); ff.stdin.write(bytes(surf.get_data()))
    ff.stdin.close(); ff.wait(); print("part", PART, a1 - a0)
