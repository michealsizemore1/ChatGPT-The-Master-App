"""Audiobook narration in the Chronicle expressive voice (Chatterbox, exaggeration 0.85, cfg 0.3, Michael clone).
Used by .github/workflows/book-audio.yml. The book's text never lives in this (public) repo: it comes from a DRAFT
release (visible only to the repo owner) as speech.json = [[story, kind(head|p|break), text], ...]; results go back
to the same draft release.
  python book_audio.py plan speech.json            -> prints the chunk matrix (JSON list of indexes)
  python book_audio.py record speech.json K REF OUT -> OUT/chunkKKK.wav (+ .json story id)
  python book_audio.py assemble speech.json DIR OUT -> OUT/NN Title.mp3 per story + full-book.mp3"""
import json, os, re, subprocess, sys
WORDS = 420
def chunks(items):
    out, cur, n, story = [], [], 0, None
    for i, (s, kind, t) in enumerate(items):
        if cur and (s != story or n >= WORDS) and kind != 'break':
            out.append(cur); cur, n = [], 0
        story = s; cur.append(i); n += len(t.split())
    if cur: out.append(cur)
    return out
mode, sp = sys.argv[1], sys.argv[2]
items = json.load(open(sp)); CH = chunks(items)
if mode == 'plan':
    print(json.dumps(list(range(len(CH))))); sys.exit(0)
import numpy as np, soundfile as sf
if mode == 'record':
    k, ref, out = int(sys.argv[3]), sys.argv[4], sys.argv[5]
    os.makedirs(out, exist_ok=True)
    import torch
    _load = torch.load
    torch.load = lambda *a, **kw: _load(*a, **{**kw, "map_location": "cpu"})
    from chatterbox.tts import ChatterboxTTS
    m = ChatterboxTTS.from_pretrained(device="cpu"); SR = m.sr
    EX, CFG = 0.85, 0.3
    m.prepare_conditionals(ref, exaggeration=EX)
    def takes(t, limit=220):
        if len(t) <= limit: return [t]
        res, cur = [], ""
        for s in re.split(r"(?<=[.?!;:])\s+", t):
            if len(cur) + len(s) + 1 > limit and cur: res.append(cur); cur = s
            else: cur = (cur + " " + s).strip()
        if cur: res.append(cur)
        fin = []
        for c in res:
            while len(c) > limit * 1.4:
                cut = c.rfind(", ", 0, limit)
                if cut < 40: break
                fin.append(c[:cut + 1]); c = c[cut + 2:]
            fin.append(c)
        return fin
    def say(text):
        want = max(0.6, len(text.split()) / 2.6); best = None
        for tries in range(3):
            torch.manual_seed(4321 + tries * 77)
            w = m.generate(text, exaggeration=EX, cfg_weight=CFG).squeeze(0).numpy().astype(np.float32)
            d = len(w) / SR
            if want * 0.45 <= d <= want * 1.9 + 1.5: return w
            if best is None or abs(d - want) < abs(len(best) / SR - want): best = w
        return best
    gap = lambda s: np.zeros(int(SR * s), dtype=np.float32)
    parts = []
    for i in CH[k]:
        s, kind, t = items[i]
        if kind == 'break': parts.append(gap(1.3)); continue
        for j, c in enumerate(takes(t)):
            if j: parts.append(gap(0.2))
            parts.append(say(c))
        parts.append(gap(1.3 if kind == 'head' else 0.5))
        print(k, i, flush=True)
    sf.write(os.path.join(out, "chunk%03d.wav" % k), np.concatenate(parts), SR)
    json.dump({"story": items[CH[k][0]][0]}, open(os.path.join(out, "chunk%03d.json" % k), "w"))
if mode == 'assemble':
    d, out = sys.argv[3], sys.argv[4]; os.makedirs(out, exist_ok=True)
    titles = json.load(open(os.path.join(os.path.dirname(sp), "titles.json")))
    by = {}
    for k in range(len(CH)):
        w, SR = sf.read(os.path.join(d, "chunk%03d.wav" % k), dtype="float32")
        by.setdefault(items[CH[k][0]][0], []).append(w)
    full = []
    for s in sorted(by):
        a = np.concatenate(by[s]); full += [a, np.zeros(int(SR * 2), dtype=np.float32)]
        sf.write("/tmp/s.wav", a, SR)
        name = "%02d %s.mp3" % (s + 1, titles[s])
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", "/tmp/s.wav", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k",
                        "-metadata", "title=" + titles[s], "-metadata", "album=Murder at The Village", "-metadata", "track=%d" % (s + 1),
                        os.path.join(out, name)], check=True)
    sf.write("/tmp/full.wav", np.concatenate(full), SR)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", "/tmp/full.wav", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "48k",
                    "-metadata", "title=Murder at The Village", os.path.join(out, "Murder at The Village (full).mp3")], check=True)
