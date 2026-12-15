"""Chronicle voice samples (Dec 15 2026, owner: "add inflection where it's needed, like the Audible Bible").
Records the same passage (1 Samuel 17:32-37 dialogue, Psalm 23, Job 38:4-7 questions; World English Bible) several ways:
  A  Michael as now (Kokoro am_michael, one take per verse)
  B  Michael + tone cues (sentence by sentence so each ends with its own fall/rise, quoted speech set apart with a
     slightly different pace and short pauses, longer breaths at ; : and dashes, psalms slower, a slower close)
  C  Chatterbox (expressive model) in a voice cloned from A, moderate expression
  D  Chatterbox, stronger expression
Usage: python samples.py kokoro|chatterbox OUTDIR"""
import json, os, re, subprocess, sys
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
LINES = json.load(open(os.path.join(HERE, "sample_lines.json")))
HEAD = {"8:17:0": "1 Samuel 17, from verse 32.", "17:38:0": "Job 38, from verse 4."}
LINES = [(lid, HEAD.get(lid, t)) for lid, t in LINES]
mode, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
HEB = re.compile(r"[֐-׿]+")
def plain(t):
    t = HEB.sub("", t).replace("’", "'").replace("‘", "'").replace("*", "")
    return re.sub(r"\s+", " ", t).strip()
def speakable(t):  # exactly what the year's recording uses today
    t = plain(t).replace("“", '"').replace("”", '"').replace("—", ", ").replace(" ,", ",")
    return t or "."
def silence(sr, s): return np.zeros(int(sr * s), dtype=np.float32)
def mp3(name, parts, sr):
    wav = os.path.join(out, name + ".wav"); sf.write(wav, np.concatenate(parts), sr)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", os.path.join(out, name + ".mp3")], check=True)
    return wav

def is_head(lid): return lid.endswith(":0")
def is_poem(lid): return lid.startswith("18:") or lid.startswith("17:")
def last_of_section(i): return i == len(LINES) - 1 or is_head(LINES[i + 1][0])

# Pieces of a verse for the tone-cue version: (text, kind) where kind = "say" (narration) or "quote" (someone speaking).
def pieces(t):
    t = plain(t); out_ = []; inq = False; buf = ""
    for ch in t:
        if ch in "“”":
            if buf.strip(): out_.append((buf.strip(), "quote" if inq else "say"))
            buf = ""; inq = (ch == "“")
        else: buf += ch
    if buf.strip(): out_.append((buf.strip(), "quote" if inq else "say"))
    res = []
    for txt, kind in out_:
        # sentence ends: each gets its own take so questions rise and statements fall
        for s in re.split(r"(?<=[.?!])\s+", txt):
            # a breath at ; : — (said as separate phrases)
            for j, ph in enumerate(re.split(r"\s*(?:;|—|:)\s*", s)):
                if ph.strip(): res.append((ph.strip(), kind, j > 0))
    return res

if mode == "kokoro":
    from kokoro_onnx import Kokoro
    k = Kokoro("/tmp/kok/kokoro-v1.0.onnx", "/tmp/kok/voices-v1.0.bin")
    V = "am_michael"
    # A: as now
    parts = []; sr = 24000
    for i, (lid, t) in enumerate(LINES):
        a, sr = k.create(speakable(t), voice=V, speed=0.95, lang="en-us"); parts.append(np.asarray(a, dtype=np.float32))
        parts.append(silence(sr, 0.8 if is_head(lid) else 0.3))
    wavA = mp3("A-michael-now", parts, sr)
    # B: tone cues
    parts = []
    for i, (lid, t) in enumerate(LINES):
        if is_head(lid):
            parts.append(silence(sr, 0.6)); a, sr = k.create(plain(t), voice=V, speed=0.92, lang="en-us"); parts += [np.asarray(a, dtype=np.float32), silence(sr, 1.0)]; continue
        ps = pieces(t); base = 0.90 if is_poem(lid) else 0.96
        for j, (txt, kind, breath) in enumerate(ps):
            if j and (kind != ps[j - 1][1]): parts.append(silence(sr, 0.28))          # into / out of someone speaking
            elif breath: parts.append(silence(sr, 0.22))
            sp = base - (0.05 if kind == "quote" else 0)
            if last_of_section(i) and j == len(ps) - 1: sp -= 0.06                   # slower close
            if txt[-1] not in ".?!,": txt += "," if j < len(ps) - 1 else "."
            a, sr = k.create(txt, voice=V, speed=max(0.75, sp), lang="en-us"); parts.append(np.asarray(a, dtype=np.float32))
            parts.append(silence(sr, 0.12 if txt.endswith(",") else 0.2))
        parts.append(silence(sr, 1.1 if last_of_section(i) else (0.55 if is_poem(lid) else 0.35)))
    mp3("B-michael-tone-cues", parts, sr)
    # reference clip for Chatterbox: the first ~12 s of A
    d, sr = sf.read(wavA); sf.write(os.path.join(out, "ref.wav"), d[: sr * 12], sr)
    for f in os.listdir(out):
        if f.endswith(".wav") and f != "ref.wav": os.remove(os.path.join(out, f))
else:
    import torch, torchaudio as ta
    _load = torch.load
    torch.load = lambda *a, **kw: _load(*a, **{**kw, "map_location": "cpu"})
    from chatterbox.tts import ChatterboxTTS
    m = ChatterboxTTS.from_pretrained(device="cpu")
    ref = os.environ.get("REF", "/tmp/ref/ref.wav")
    for name, ex, cfg in (("C-expressive-moderate", 0.6, 0.45), ("D-expressive-strong", 0.85, 0.3)):
        parts = []
        for i, (lid, t) in enumerate(LINES):
            w = m.generate(plain(t).replace("“", '"').replace("”", '"'), audio_prompt_path=ref, exaggeration=ex, cfg_weight=cfg)
            parts.append(w.squeeze(0).numpy().astype(np.float32)); parts.append(silence(m.sr, 0.9 if is_head(lid) or last_of_section(i) else 0.35))
            print(name, lid, flush=True)
        mp3(name, parts, m.sr)
        for f in os.listdir(out):
            if f.endswith(".wav"): os.remove(os.path.join(out, f))
