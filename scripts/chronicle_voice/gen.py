"""Chronicle voice (Dec 12 2026): records the year's readings and recaps in one AI voice (Kokoro v1.0, am_michael).
Run by .github/workflows/chronicle-voice.yml, one shard per job:  python gen.py items.json SHARD SHARDS OUTDIR [skip.txt]
For each plan day it writes d###.mp3 + d###.json (the reading) and r###.mp3 + r###.json (the recap).
The .json holds the line ids (same as the app's CRA.build) and the start time of each line in ms, so the app can
follow along, skip by verse and check that the recording matches its text."""
import json, os, re, subprocess, sys, time
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

VOICE, SPEED, VERSION = "am_michael", 0.95, 1
PAUSE = {"head": 0.8, "verse": 0.3, "recap": 0.6}
items_path, shard, shards, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
skip = set(open(sys.argv[5]).read().split()) if len(sys.argv) > 5 and os.path.exists(sys.argv[5]) else set()
items = json.load(open(items_path))
model = os.environ.get("KOKORO_DIR", "/tmp/kok")
k = Kokoro(os.path.join(model, "kokoro-v1.0.onnx"), os.path.join(model, "voices-v1.0.bin"))
os.makedirs(out, exist_ok=True)

def words(n): return sum(len(t.split()) for kind in ("day", "recap") for _, t in items[str(n)][kind])
# Same deterministic split in every job: biggest days first, each to the lightest shard.
load = [0] * shards; mine = []
for n in sorted(range(1, 366), key=lambda n: (-words(n), n)):
    s = load.index(min(load)); load[s] += words(n)
    if s == shard: mine.append(n)

HEB = re.compile(r"[֐-׿]+")
def speakable(t):
    t = HEB.sub("", t).replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("*", "")
    t = t.replace("—", ", ").replace(" ,", ",")
    return re.sub(r"\s+", " ", t).strip() or "."

def record(kind, n):
    name = ("d" if kind == "day" else "r") + "%03d" % n
    if name + ".mp3" in skip and name + ".json" in skip: return None
    lines = items[str(n)][kind]; parts = []; times = []; pos = 0; sr = 24000
    for i, (lid, text) in enumerate(lines):
        a, sr = k.create(speakable(text), voice=VOICE, speed=SPEED, lang="en-us")
        a = np.asarray(a, dtype=np.float32)
        times.append(round(pos / sr * 1000)); parts.append(a); pos += len(a)
        gap = PAUSE["recap"] if kind == "recap" else PAUSE["head"] if lid.endswith(":0") else PAUSE["verse"]
        if i < len(lines) - 1: z = np.zeros(int(sr * gap), dtype=np.float32); parts.append(z); pos += len(z)
    wav = os.path.join(out, name + ".wav"); sf.write(wav, np.concatenate(parts), sr)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-ac", "1", "-c:a", "libmp3lame", "-b:a", "48k", os.path.join(out, name + ".mp3")], check=True)
    os.remove(wav)
    json.dump({"v": VERSION, "voice": VOICE, "speed": SPEED, "ids": [x[0] for x in lines], "times": times, "dur": round(pos / sr * 1000)},
              open(os.path.join(out, name + ".json"), "w"), separators=(",", ":"))
    return name

t0 = time.time()
print(f"shard {shard}/{shards}: days {sorted(mine)}", flush=True)
for n in sorted(mine):
    for kind in ("recap", "day"):
        nm = record(kind, n)
        if nm:
            print(f"{nm} done ({time.time() - t0:.0f}s)", flush=True)
            if os.environ.get("UPLOAD"): subprocess.run(["bash", os.environ["UPLOAD"], out, nm], check=True)
