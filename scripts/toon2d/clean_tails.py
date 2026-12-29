"""Cut the clipped half-sounds ElevenLabs sometimes leaves after a line's last word (Dec 28 2026, owner heard
"someone speaking and instantly cut off" at sentence ends). Usage: clean_tails.py wavdir — edits every itemNNNN.wav
in place: a trailing sound after a pause that is very short (<=0.16 s) or quiet is removed, then a 0.15 s tail + fade.
Check the printed list by ear: a real one-syllable last word can look like a blip."""
import sys, glob, numpy as np, soundfile as sf
for f in sorted(glob.glob(sys.argv[1] + '/item*.wav')):
    a, sr = sf.read(f); h = int(.02 * sr)
    e = np.array([np.sqrt(np.mean(a[k:k + h] ** 2)) for k in range(0, len(a) - h, h)]); on = e > 0.004; S = []; k = 0
    while k < len(on):
        if on[k]:
            j = k
            while j < len(on) and (on[j] or (j + 2 < len(on) and on[j:j + 2].any())): j += 1
            S.append([k, j, e[k:j].max()]); k = j
        else: k += 1
    n = 0
    while len(S) > 1 and (S[-1][0] - S[-2][1]) * .02 >= .04 and ((S[-1][1] - S[-1][0]) * .02 <= .16 or S[-1][2] < .02): S.pop(); n += 1
    if n:
        end = min(len(a), S[-1][1] * h + int(.15 * sr)); a = a[:end].copy(); f5 = int(.05 * sr); a[-f5:] *= np.linspace(1, 0, f5)
        sf.write(f, a.astype('float32'), sr, subtype='PCM_16'); print(f.split('/')[-1], 'cut', n)
