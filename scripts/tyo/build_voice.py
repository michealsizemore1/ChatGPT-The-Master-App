# Ten Years Out Ep1 voice (Dec 27 2026 fix): pick the better of two Brian takes per line by the speech check (every word,
# every "AI"), clean each take (high-pass, gentle fades, quiet the gaps between sentences, no hard cut at the end),
# even loudness, 48 kHz → vc/item####.wav, then tl.json.
import json, re, subprocess, numpy as np, soundfile as sf, os
from scipy.signal import resample_poly, butter, sosfilt
exec(open('script.py').read()); A = json.load(open('/tmp/tyoasr/asr.json'))
NUM = re.compile(r"^\d|percent|point|oh$|hundred|thousand|million|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|teen$|^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|quarter)$")
def toks(x): return [w for w in re.sub(r"[^a-z0-9' ]", " ", x.lower().replace('a.i.', 'ai').replace('-', ' ')).split() if not NUM.search(w)]
def ed(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1]
sos = butter(2, 70, 'hp', fs=48000, output='sos'); os.makedirs('vc', exist_ok=True); rep = []; pick = {}
for i, (m, v, t) in enumerate(L):
    best = None
    for k in (0, 1):
        w = A.get(f'tyo1-fix/item{i * 10 + k:04d}.wav', []); got = ''.join(x[0] for x in w)
        ref = toks(t); g = toks(got); ai_ref = ref.count('ai'); ai_got = g.count('ai')
        stray = 3 if (w and not set(toks(w[-1][0])) & set(ref[-3:]) and re.search(r'\d', w[-1][0]) and not re.search(r'\d', ''.join(x[0] for x in w[-4:-1])) and not NUM.search(t.lower().split()[-1])) else 0
        sc = ed(ref, g) + 4 * abs(ai_ref - ai_got) + stray - 0.5 * (np.mean([x[3] for x in w]) if w else 0)
        if best is None or sc < best[0]: best = (sc, k, w, ed(ref, g), ai_ref, ai_got)
    sc, k, w, e, ar, ag = best; pick[i] = k; rep.append((i, k, e, ar, ag))
    # end the take at the line's real last word (a stray sound after it, e.g. a "1." the check heard, is cut off)
    tail = [x for x in toks(t)[-3:]]; jj = [j for j, x in enumerate(w) if set(toks(x[0])) & set(tail)]
    lastw = re.sub(r'[^a-z\-]', '', t.lower().split()[-1])
    if jj and jj[-1] < len(w) - 1 and len(w) - 1 - jj[-1] <= 2 and not NUM.search(lastw) and all(re.fullmatch(r'\s*[\d.,]+', x[0]) for x in w[jj[-1] + 1:]): print('cut stray end', i, [x[0] for x in w[jj[-1] + 1:]]); w = w[:jj[-1] + 1]
    a, sr = sf.read(f'voiceC/item{i * 10 + k:04d}.wav'); a = resample_poly(a, 48000, sr); a = sosfilt(sos, a); SR = 48000
    s0 = max(0, int((w[0][1] - 0.12) * SR)) if w else 0; s1 = min(len(a), int((w[-1][2] + 0.45) * SR)) if w else len(a)
    g = np.ones(len(a))
    for x, y in zip(w, w[1:]):   # quiet the pause between sentences (breaths, clicks) with soft ramps
        if y[1] - x[2] > 0.35:
            q0, q1 = int((x[2] + 0.2) * SR), int((y[1] - 0.1) * SR); r = int(0.05 * SR)
            if q1 - q0 > 2 * r: g[q0:q1] = np.minimum(g[q0:q1], np.concatenate([np.linspace(1, 0.08, r), np.full(q1 - q0 - 2 * r, 0.08), np.linspace(0.08, 1, r)]))
    a = (a * g)[s0:s1]; fi, fo = int(0.02 * SR), int(0.18 * SR); a[:fi] *= np.linspace(0, 1, fi); a[-fo:] *= np.linspace(1, 0, fo) ** 1.5
    sf.write('_t.wav', a.astype('float32'), SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '_t.wav', '-af', 'loudnorm=I=-18:TP=-2:LRA=7', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', f'vc/item{i:04d}.wav'], check=True)
# timeline (gaps as before, a little more air)
lines = []; t = 1.3
for i, (m, v, tx) in enumerate(L):
    d = sf.info(f'vc/item{i:04d}.wav').duration; lines.append({'i': i, 't': round(t, 3), 'd': round(d, 3), 'mood': m})
    if i + 1 < len(L):
        nv = L[i + 1][1]; gap = 0.5 if nv == v else 0.85
        if nv[0] in ('chapter', 'title', 'end'): gap = 1.4
        if v[0] in ('chapter', 'title'): gap = 1.6
        t += d + gap
json.dump({'lines': lines, 'end': t + d + 7.0}, open('tl.json', 'w'))
for r in rep:
    if r[2] > 1 or r[3] != r[4]: print('CHECK line %d take %d: word diffs %d, AI %d/%d' % r)
json.dump(pick, open('picks.json', 'w')); print('end', round(t + d + 7.0, 1))
