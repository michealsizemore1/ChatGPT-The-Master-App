"""Sound for a 2D Calloway episode with ElevenLabs sound effects (Jan 2 2027, Episode 2).
python3 mix_sfx.py EPDIR WAVDIR SFXDIR out.m4a
EPDIR has spec.json, tl.json and sfx.json:
  {"beds":   {"<place id or place kind or shot type>": ["<sfx name>", gain], ...},   looped under each shot span, crossfaded
   "events": [{"sfx": name, "shot": id, "line": i (optional), "at": "start"|"end", "offset": s, "gain": g}, ...],
   "silence": [[t0, t1], ...]}    optional spans (seconds) where the bed drops out (e.g. the clock stops)
SFXDIR/<name>.mp3 come from eleven-voice.yml mode sfx. Voices sit on top, the bed ducks under them, −16 LUFS."""
import json, sys, subprocess, numpy as np, soundfile as sf, os
from scipy.ndimage import uniform_filter1d, maximum_filter1d
ep, wd, sd, out = sys.argv[1:5]
spec = json.load(open(f"{ep}/spec.json")); TL = json.load(open(f"{ep}/tl.json")); plan = json.load(open(f"{ep}/sfx.json"))
SR = 44100; END = TL["total"]; N = int(END * SR) + SR
def load(name):
    p = f"{sd}/{name}.mp3"; tmp = f"/tmp/sfx_{name}.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-ac", "1", "-ar", str(SR), tmp], check=True)
    a, _ = sf.read(tmp, dtype="float32"); return a / max(1e-4, np.abs(a).max())
CACHE = {}
def S(name):
    if name not in CACHE: CACHE[name] = load(name)
    return CACHE[name]
spans = []
for ln in TL["lines"]:
    if spans and spans[-1][0] == ln["shot"]: spans[-1][2] = ln["start"] + ln["dur"]
    else: spans.append([ln["shot"], ln["start"], ln["start"] + ln["dur"]])
if spans[-1][2] < END: spans.append(["end", spans[-1][2], END])
def bed_for(shot):
    sh = spec["shots"].get(shot, {"type": "end"}); pl = sh.get("place"); B = plan["beds"]
    for k in (shot, pl, spec["places"].get(pl, {}).get("kind") if pl else None, sh.get("type")):
        if k and k in B: return B[k]
    return None
bed = np.zeros(N)
fade = int(0.6 * SR)
for shot, a, b in spans:
    bd = bed_for(shot)
    if not bd: continue
    x = S(bd[0]); i0, i1 = int(a * SR), min(N, int(b * SR)); n = i1 - i0
    if n <= 0: continue
    # loop with a short crossfade at each join
    loop = np.zeros(n); pos = 0; cf = min(int(0.25 * SR), len(x) // 4)
    while pos < n:
        m = min(len(x), n - pos); seg = x[:m].copy()
        if pos > 0: k = min(cf, m); seg[:k] *= np.linspace(0, 1, k)                         # fade in over the last one's tail
        if pos + len(x) - cf < n and m == len(x): seg[-cf:] *= np.linspace(1, 0, cf)          # fade out into the next one
        loop[pos:pos + m] += seg; pos += len(x) - cf
    env = np.ones(n); k = min(fade, n // 2); env[:k] = np.linspace(0, 1, k); env[-k:] = np.linspace(1, 0, k)
    bed[i0:i1] += loop * env * bd[1]
for s0, s1 in plan.get("silence", []):
    i0, i1 = int(s0 * SR), int(s1 * SR); k = int(0.08 * SR); bed[i0:i1] = 0; bed[max(0, i0 - k):i0] *= np.linspace(1, 0, min(k, i0))
voice = np.zeros(N)
for ln in TL["lines"]:
    a, sr = sf.read(f"{wd}/item{ln['i']:04d}.wav", dtype="float32")
    if a.ndim > 1: a = a.mean(1)
    if sr != SR: a = np.interp(np.arange(int(len(a) * SR / sr)) / SR, np.arange(len(a)) / sr, a)
    i = int(ln["speak"] * SR); voice[i:i + len(a)] += a[: max(0, N - i)]
fx = np.zeros(N)
for e in plan.get("events", []):
    L = [ln for ln in TL["lines"] if ln["shot"] == e["shot"] and ("line" not in e or ln["i"] == e["line"])]
    if not L: print("no shot for event", e); continue
    if e.get("at", "start") == "start": t = L[0]["start"] if "line" not in e else L[0]["speak"]
    else: t = L[-1]["speak"] + L[-1]["len"]
    t += e.get("offset", 0); x = S(e["sfx"]) * e.get("gain", 0.5); i = max(0, int(t * SR)); m = min(len(x), N - i); fx[i:i + m] += x[:m]
v_env = uniform_filter1d(maximum_filter1d(np.abs(voice), int(0.3 * SR)), int(0.25 * SR))
duck = 1 - 0.7 * np.clip(v_env * 6, 0, 1)
m = voice * 0.95 + bed * 0.22 * duck + fx * 0.6 * (1 - 0.4 * np.clip(v_env * 6, 0, 1))
end = int(END * SR); fl = int(2 * SR); m = m[:end]; m[-fl:] *= np.linspace(1, 0, fl)
m /= max(1e-6, np.abs(m).max() / 0.92); sf.write("/tmp/mix_raw.wav", m.astype(np.float32), SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/mix_raw.wav", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "160k", out], check=True)
print("ok", round(END / 60, 2), "min")
