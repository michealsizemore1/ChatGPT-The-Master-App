"""Chronicle voice 2 (Dec 15 2026, owner picked sample "D" for more inflection): the year's readings and recaps
recorded with Chatterbox (Resemble AI, MIT) in a voice cloned from Kokoro's am_michael, exaggeration 0.85, cfg 0.3.
Run by .github/workflows/chronicle-voice-2.yml:  python gen2.py items.json SHARD SHARDS OUTDIR skip.txt REF.wav
Works through the remaining recordings in listening order (the current plan days first), shard k taking every
SHARDS-th one, and stops before the job's time limit (BUDGET seconds); the next run carries on.
Each recording = <name>.mp3 + <name>.json ({v:2, ids, times(ms), dur}) exactly like version 1, so the app plays it the same way."""
import json, os, re, subprocess, sys, time, datetime
import numpy as np, soundfile as sf, torch

VERSION, EXAG, CFG = 2, 0.85, 0.3
items_path, shard, shards, out, skip_path, ref = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5], sys.argv[6]
BUDGET = float(os.environ.get("BUDGET", 5.4 * 3600)); T0 = time.time()
skip = set(open(skip_path).read().split()) if os.path.exists(skip_path) else set()
items = json.load(open(items_path))
os.makedirs(out, exist_ok=True)

# Listening order: today's plan day onward (plan days 1–365 run Jan 1–Dec 31; Dec 2026 finishes days 341–365), then wrap.
today = datetime.date.today()
start = (today - datetime.date(today.year, 1, 1)).days + 1
order = [((start - 1 + i) % 365) + 1 for i in range(365)]
todo = [(k, n) for n in order for k in ("day", "recap") if not ({"%s%03d.mp3" % ("d" if k == "day" else "r", n), "%s%03d.json" % ("d" if k == "day" else "r", n)} <= skip)]
mine = todo[shard::shards]
print(f"shard {shard}/{shards}: {len(mine)} of {len(todo)} remaining; first {mine[:4]}", flush=True)
if not mine: sys.exit(0)

_load = torch.load
torch.load = lambda *a, **kw: _load(*a, **{**kw, "map_location": "cpu"})
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained(device="cpu"); SR = m.sr
m.prepare_conditionals(ref, exaggeration=EXAG)

HEB = re.compile(r"[֐-׿]+")
def plain(t):
    t = HEB.sub("", t).replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("*", "")
    return re.sub(r"\s+", " ", t).strip() or "."
def chunks(t, limit=220):
    """Chatterbox handles ~30 s per take: split long text at sentence ends, then at ; : , if still long."""
    if len(t) <= limit: return [t]
    out_, cur = [], ""
    for s in re.split(r"(?<=[.?!;:])\s+", t):
        if len(cur) + len(s) + 1 > limit and cur: out_.append(cur); cur = s
        else: cur = (cur + " " + s).strip()
    if cur: out_.append(cur)
    res = []
    for c in out_:
        while len(c) > limit * 1.4:
            cut = c.rfind(", ", 0, limit)
            if cut < 40: break
            res.append(c[: cut + 1]); c = c[cut + 2:]
        res.append(c)
    return res
def say(text):
    """One take, checked: a take far longer or shorter than the words need (a rare stutter or dropout) is redone."""
    want = max(0.6, len(text.split()) / 2.6)   # seconds at ~156 words/min
    best = None
    for tries in range(3):
        torch.manual_seed(1234 + tries * 77)
        w = m.generate(text, exaggeration=EXAG, cfg_weight=CFG).squeeze(0).numpy().astype(np.float32)
        d = len(w) / SR
        if want * 0.45 <= d <= want * 1.9 + 1.5: return w
        if best is None or abs(d - want) < abs(len(best) / SR - want): best = w
    return best
def gap(s): return np.zeros(int(SR * s), dtype=np.float32)

for kind, n in mine:
    if time.time() - T0 > BUDGET: print("time budget reached; the next run continues", flush=True); break
    name = ("d" if kind == "day" else "r") + "%03d" % n
    lines = items[str(n)][kind]; parts, times, pos = [], [], 0
    for i, (lid, text) in enumerate(lines):
        times.append(round(pos / SR * 1000))
        for j, c in enumerate(chunks(plain(text))):
            if j: z = gap(0.18); parts.append(z); pos += len(z)
            w = say(c); parts.append(w); pos += len(w)
        if i < len(lines) - 1:
            z = gap(0.6 if kind == "recap" else 0.9 if lid.endswith(":0") else 0.35); parts.append(z); pos += len(z)
    wav = os.path.join(out, name + ".wav"); sf.write(wav, np.concatenate(parts), SR)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-ac", "1", "-c:a", "libmp3lame", "-b:a", "48k", os.path.join(out, name + ".mp3")], check=True)
    os.remove(wav)
    json.dump({"v": VERSION, "voice": "michael-expressive", "ids": [x[0] for x in lines], "times": times, "dur": round(pos / SR * 1000)},
              open(os.path.join(out, name + ".json"), "w"), separators=(",", ":"))
    subprocess.run(["bash", os.path.join(os.path.dirname(os.path.abspath(__file__)), "upload2.sh"), out, name], check=True)
    print(f"{name} done ({time.time() - T0:.0f}s)", flush=True)
