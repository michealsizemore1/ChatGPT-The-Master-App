"""Sound for an episode: weather and room ambience by place (rain, wind, sea, fire, crowd), thunder after each storm
flash, a soft minor drone, every recorded line at its time, ducking under the voices, loudness to −16 LUFS.
python3 mix.py spec.json timeline.json wavdir out.m4a"""
import json, sys, subprocess, numpy as np, soundfile as sf
from scipy.signal import lfilter
from scipy.ndimage import uniform_filter1d, maximum_filter1d
sys.argv_ = sys.argv; spec = json.load(open(sys.argv[1])); TLD = json.load(open(sys.argv[2])); wd = sys.argv[3]; out = sys.argv[4]
import kit
SR = 44100; TL = TLD["lines"]; END = TLD["total"]; N = int(END * SR) + SR; t = np.arange(N) / SR; rng = np.random.default_rng(7)
PL = spec.get("places", {}); SH = spec["shots"]
def op(x, a): return lfilter([1 - a], [1, -a], x)
def seg(a, b): return slice(max(0, int(a * SR)), min(N, int(b * SR)))
spans = []
for ln in TL:
    if spans and spans[-1][0] == ln["shot"]: spans[-1][2] = ln["start"] + ln["dur"]
    else: spans.append([ln["shot"], ln["start"], ln["start"] + ln["dur"]])
def pl(shot): p = SH[shot].get("place"); return PL.get(p, {"kind": p}) if isinstance(p, str) else (p or {})
lay = {k: np.zeros(N) for k in ("rain", "wind", "sea", "fire", "crowd")}
for shot, a, b in spans:
    o = pl(shot); kd = o.get("kind", ""); wx = o.get("weather"); out_ = kd in kit.PLACES_EXT; f = o.get("features") or kit.ROOMS.get(kd, ([], ''))[0]
    if wx == "rain": lay["rain"][seg(a, b)] = 1.0 if out_ else 0.35
    if wx in ("snow", "fog") or kd in ("cliff", "field"): lay["wind"][seg(a, b)] = 0.8 if out_ else 0.25
    if kd in ("dock", "cliff"): lay["sea"][seg(a, b)] = 1
    if "fire" in f: lay["fire"][seg(a, b)] = 1
    if kd in ("pub", "station", "dining", "ballroom", "hotel_lobby", "street"): lay["crowd"][seg(a, b)] = 0.6
for k in lay: lay[k] = uniform_filter1d(lay[k], SR * 2)
bed = np.zeros(N)
bed += lay["rain"] * (op(rng.standard_normal(N), 0.6) * 0.008 + op(rng.standard_normal(N), 0.97) * 0.18)
bed += lay["wind"] * op(rng.standard_normal(N), 0.995) * 0.9 * (0.6 + 0.4 * np.sin(2 * np.pi * t / 7) ** 2)
bed += lay["sea"] * op(rng.standard_normal(N), 0.99) * 0.6 * (0.5 + 0.5 * np.sin(2 * np.pi * t / 6) ** 2)
crk = np.zeros(N); idx = rng.integers(0, N, int(END * 9)); crk[idx] = rng.standard_normal(len(idx)) * 0.5; crk = lfilter([1], [1, -0.6], crk)
bed += lay["fire"] * (crk * 0.25 + op(rng.standard_normal(N), 0.98) * 0.05)
bab = sum(op(rng.standard_normal(N), 0.9) * np.sin(2 * np.pi * (180 + 60 * k) * t + k) * 0.01 for k in range(4)); bed += lay["crowd"] * bab
f0 = 55.0; drone = 0.04 * np.sin(2 * np.pi * f0 * t) + 0.028 * np.sin(2 * np.pi * f0 * 1.5 * t + 1) + 0.014 * np.sin(2 * np.pi * f0 * 2.4 * t + 2)
bed += drone * (0.6 + 0.4 * np.sin(2 * np.pi * t / 11) ** 2)
# Dec 25 2026 (owner: "why is there background noise", picked "much quieter"): the weather/room bed is softened (high
# hiss filtered out), kept at about a third of its old level and ducked almost away under the voices; thunder stays.
bed = op(op(bed, 0.55), 0.55) * 0.35
thun = np.zeros(N)
for shot, a, b in spans:
    o = pl(shot)
    if o.get("storm"):
        for L in kit.storm_times(END, True):
            if a <= L < b:
                i = int((L + 0.6) * SR); n = min(int(3.5 * SR), N - i)
                if n > 0: thun[i:i + n] += op(rng.standard_normal(n), 0.995) * 1.4 * np.exp(-np.arange(n) / SR * 1.2) * (1 - np.exp(-np.arange(n) / SR * 12))
voice = np.zeros(N)
for ln in TL:
    a, sr = sf.read(f"{wd}/item{ln['i']:04d}.wav", dtype="float32")
    if a.ndim > 1: a = a.mean(1)
    if sr != SR: a = np.interp(np.arange(int(len(a) * SR / sr)) / SR, np.arange(len(a)) / sr, a)
    i = int(ln["speak"] * SR); voice[i:i + len(a)] += a[: max(0, N - i)]
v_env = uniform_filter1d(maximum_filter1d(np.abs(voice), int(0.3 * SR)), int(0.2 * SR))
bed *= 1 - 0.85 * np.clip(v_env * 6, 0, 1); bed += thun * (1 - 0.5 * np.clip(v_env * 6, 0, 1))
m = voice * 0.95 + bed * 0.8; end = int(END * SR); fl = int(2 * SR); m[end - fl:end] *= np.linspace(1, 0, fl); m = m[:end]
m /= max(1e-6, np.abs(m).max() / 0.92); sf.write("/tmp/mix_raw.wav", m.astype(np.float32), SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/mix_raw.wav", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "128k", out], check=True)
print("ok", round(END / 60, 2), "min")
