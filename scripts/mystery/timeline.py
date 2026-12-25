"""timeline.json from the recorded lines (dir/item####.wav). python3 timeline.py spec.json wavdir out.json
Each entry: {shot, voice, start, dur, speak, len, i}. Shot spans run from the first line's start to the next shot."""
import json, sys, soundfile as sf
spec = json.load(open(sys.argv[1])); wd = sys.argv[2]; out = []; t = 0.0; prev = None; L = spec["lines"]
for i, (shot, v, text) in enumerate(L):
    info = sf.info(f"{wd}/item{i:04d}.wav"); d = info.frames / info.samplerate
    typ = spec["shots"][shot].get("type")
    lead = 0.7 if shot != prev else 0.3; tail = 0.4
    if typ == "title": lead, tail = 1.2, 2.6
    if typ in ("clue", "card"): tail = 0.9
    if i + 1 < len(L) and L[i + 1][0] != shot: tail += 0.7
    if i + 1 == len(L): tail += 1.5
    out.append({"shot": shot, "voice": v, "start": round(t, 3), "dur": round(lead + d + tail, 3), "speak": round(t + lead, 3), "len": round(d, 3), "i": i, "text": text})
    t += lead + d + tail; prev = shot
end = spec["shots"].get("end") and 9.0 or 0
json.dump({"lines": out, "total": round(t + end, 3)}, open(sys.argv[3], "w"), indent=0); print(len(out), "lines", round((t + end) / 60, 2), "min")
