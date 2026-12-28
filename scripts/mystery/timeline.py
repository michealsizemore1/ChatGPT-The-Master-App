"""timeline.json from the recorded lines (dir/item####.wav). python3 timeline.py spec.json wavdir out.json
Each entry: {shot, voice, start, dur, speak, len, i}. Shot spans run from the first line's start to the next shot."""
import json, sys, soundfile as sf
spec = json.load(open(sys.argv[1])); wd = sys.argv[2]; out = []; t = 0.0; prev = None; L = spec["lines"]
for i, (shot, v, text) in enumerate(L):
    info = sf.info(f"{wd}/item{i:04d}.wav"); d = info.frames / info.samplerate
    typ = spec["shots"][shot].get("type")
    # Dec 27 2026 (owner: "some scenes seem to be rushed with almost no pause between scenes"): a real breath between
    # scenes (2.4 s from one scene's last word to the next one's first) and a short beat when the speaker changes.
    lead = 1.0 if shot != prev else (0.65 if i and L[i - 1][1] != v else 0.35); tail = 0.4
    if typ == "title": lead, tail = 1.2, 2.6
    if typ in ("clue", "card"): tail = 1.2
    if i + 1 < len(L) and L[i + 1][0] != shot: tail += 1.0
    if i + 1 == len(L): tail += 1.5
    out.append({"shot": shot, "voice": v, "start": round(t, 3), "dur": round(lead + d + tail, 3), "speak": round(t + lead, 3), "len": round(d, 3), "i": i, "text": text})
    t += lead + d + tail; prev = shot
end = spec["shots"].get("end") and 9.0 or 0
json.dump({"lines": out, "total": round(t + end, 3)}, open(sys.argv[3], "w"), indent=0); print(len(out), "lines", round((t + end) / 60, 2), "min")
