"""Even out the loudness of recorded takes before the timeline, lip sync and mix (Jan 2 2027: ElevenLabs voices came
back 15 dB apart — Episode 2's widow at −27.5 dB, the clock-mender at −12.5 — so quiet characters were hard to hear and
their mouths barely moved). Usage: level_takes.py WAVDIR [target_dB=-17] — edits every itemNNNN.wav in place: the
speech (20-ms frames above −40 dB) is brought to the target RMS, gain limited to ±15 dB, peaks kept under −1 dBFS."""
import sys, glob, numpy as np, soundfile as sf
T = float(sys.argv[2]) if len(sys.argv) > 2 else -17.0
for f in sorted(glob.glob(sys.argv[1] + '/item*.wav')):
    a, sr = sf.read(f, dtype='float64'); h = sr // 50
    e = np.array([np.sqrt(np.mean(a[k:k + h] ** 2)) for k in range(0, len(a) - h, h)]); act = e[e > 0.01]
    if not len(act): continue
    lv = 20 * np.log10(np.sqrt(np.mean(act ** 2))); g = 10 ** (np.clip(T - lv, -15, 15) / 20); b = a * g
    pk = np.abs(b).max()
    if pk > 0.89: b = np.where(np.abs(b) > 0.6, np.sign(b) * (0.6 + 0.29 * np.tanh((np.abs(b) - 0.6) / 0.29)), b)   # soft knee over −4.4 dB
    sf.write(f, b.astype('float32'), sr, subtype='PCM_16'); print(f.split('/')[-1], round(lv, 1), '->', T)
