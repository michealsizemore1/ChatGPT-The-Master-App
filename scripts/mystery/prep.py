"""Spec → book-audio.yml dispatch file (only mode: one item####.wav per line).
python3 prep.py spec.json tag seed out.json
A spec line is [shot, voice, text]; voice 'm' = Mike (the narrator, built into book-audio), any other tag must be in
spec.cast with voice [kokoro_voice, semitones, tempo, vibrato]."""
import json, sys, gzip, base64
spec = json.load(open(sys.argv[1])); tag, seed, out = sys.argv[2], int(sys.argv[3]), sys.argv[4]
lines = spec["lines"]; cast = spec.get("cast", {})
voices = {k: v["voice"] for k, v in cast.items() if k != "m" and v.get("voice")}
for sh, v, t in lines:
    if sh not in spec["shots"]: sys.exit(f"line uses unknown shot {sh}")
    if v != "m" and v not in voices: sys.exit(f"line uses voice {v} with no cast voice")
d = {"s": [[0, "p", [[v, t]]] for _, v, t in lines], "t": [spec["title"]], "only": list(range(len(lines))),
     "album": spec.get("series", "Mystery"), "seed": seed, "voices": voices}
if spec.get("calm"): d["calm"] = spec["calm"]
data = base64.b64encode(gzip.compress(json.dumps(d).encode())).decode()
if len(data) > 64000: sys.exit(f"too big for one input ({len(data)} chars): shorten or split")
json.dump({"ref": "main", "inputs": {"tag": tag, "data": data}}, open(out, "w")); print("lines", len(lines), "data", len(data))
