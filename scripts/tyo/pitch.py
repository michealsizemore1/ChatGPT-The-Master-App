# Ten Years Out: pitch check for narration takes (Jan 1 2027, owner heard too much inflection at 10:10). python3 pitch.py take.wav … → sd/range in semitones + median F0.
# Pick the take whose numbers sit near the episode median (Ep2: sd ~4.0, median ~93 Hz for Brian); a raised question can jump to 170 Hz.
import librosa, numpy as np, sys
def stats(f, t0=None, t1=None):
    y, sr = librosa.load(f, sr=16000, offset=t0 or 0.0, duration=(t1 - t0) if t1 else None)
    f0, vf, _ = librosa.pyin(y, fmin=60, fmax=300, sr=sr, frame_length=1024)
    f0 = f0[vf & ~np.isnan(f0)]
    if len(f0) < 20: return None
    st = 12 * np.log2(f0 / np.median(f0))
    return dict(sd=float(np.std(st)), rng=float(np.percentile(st, 95) - np.percentile(st, 5)), med=float(np.median(f0)))
if __name__ == '__main__':
    for f in sys.argv[1:]:
        s = stats(f); print(f, {k: round(v, 2) for k, v in s.items()} if s else None, flush=True)
