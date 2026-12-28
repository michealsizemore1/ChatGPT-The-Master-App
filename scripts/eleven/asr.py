# Speech check for recorded takes (Dec 27 2026): every .wav under DIR (DIR/<tag>/itemNNNN.wav) → words with times and
# confidence, so stutters, repeats and dropped words can be found. Usage: asr.py DIR out.json
import json, os, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
d, out = sys.argv[1], sys.argv[2]
m = WhisperModel(os.environ.get('ASR_MODEL', 'small.en'), device='cpu', compute_type='int8')
R = {}
for tag in sorted(os.listdir(d)):
    for f in sorted(os.listdir(os.path.join(d, tag))):
        if not f.endswith('.wav'): continue
        a, sr = sf.read(os.path.join(d, tag, f), dtype='float32', always_2d=True); a = resample_poly(a.mean(1), 16000, sr).astype('float32')
        segs, _ = m.transcribe(a, word_timestamps=True, beam_size=5, condition_on_previous_text=False)
        R[tag + '/' + f] = [[w.word, round(w.start, 2), round(w.end, 2), round(w.probability, 2)] for s in segs for w in s.words]
        print(tag, f, ''.join(w[0] for w in R[tag + '/' + f])[:120], flush=True)
json.dump(R, open(out, 'w'))
