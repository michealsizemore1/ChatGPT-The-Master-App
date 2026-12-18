"""Rebuilds the voice sample Chatterbox copies (the first 12 s of Kokoro am_michael reading sample_lines.json, same as
sample "A" of Dec 15 2026; Kokoro is deterministic, so it's the same clip every time).  python ref.py OUT.wav [VOICE]
(VOICE defaults to am_michael; the books' second voice for women's lines uses af_heart, Dec 17 2026)."""
import json, os, re, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro("/tmp/kok/kokoro-v1.0.onnx", "/tmp/kok/voices-v1.0.bin")
L = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sample_lines.json")))
HEAD = {"8:17:0": "1 Samuel 17, from verse 32.", "17:38:0": "Job 38, from verse 4."}
parts = []; sr = 24000
for lid, t in L[:4]:
    t = HEAD.get(lid, t); t = re.sub(r"[֐-׿]+", "", t).replace("’", "'").replace("‘", "'").replace("*", "")
    t = re.sub(r"\s+", " ", t.replace("“", '"').replace("”", '"').replace("—", ", ").replace(" ,", ",")).strip()
    a, sr = k.create(t, voice=(sys.argv[2] if len(sys.argv) > 2 else "am_michael"), speed=0.95, lang="en-us"); parts += [np.asarray(a, dtype=np.float32), np.zeros(int(sr * (0.8 if lid.endswith(":0") else 0.3)), dtype=np.float32)]
d = np.concatenate(parts); sf.write(sys.argv[1], d[: sr * 12], sr)
