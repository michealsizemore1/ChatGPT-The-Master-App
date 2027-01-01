# Ten Years Out Ep1 voice (Dec 27 2026 fix): pick the better of two Brian takes per line by the speech check (every word,
# every "AI"), clean each take (high-pass, gentle fades, quiet the gaps between sentences, no hard cut at the end),
# even loudness, 48 kHz → vc/item####.wav, then tl.json.
import json, re, subprocess, numpy as np, soundfile as sf, os
from scipy.signal import resample_poly, butter, sosfilt
# Jan 1 2027: run inside the episode folder; ASR = merged asr.json, TAGS = release tag of take 0 and take 1 (asr keys '<tag>/item####.wav')
exec(open('script.py').read()); A = json.load(open(os.environ.get('ASR', '/tmp/tyoasr/asr.json')))
TAGS = os.environ.get('TAGS', 'tyo1-fix,tyo1-fix').split(',')   # take k = item line*10+k in release TAGS[k]
DIRS = os.environ.get('DIRS', 'voiceC,voiceD').split(',')        # folder holding take k (the last one repeats)
NUM = re.compile(r"^\d|percent|point|oh$|hundred|thousand|million|billion|dollars?$|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|teen$|^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|quarter)$")
def toks(x): return [w for w in re.sub(r"[^a-z0-9' ]", " ", x.lower().replace('a.i.', 'ai').replace('p j m', 'pjm').replace('d.c.', 'dc').replace('-', ' ')).split() if not NUM.search(w)]
def ed(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1]
sos = butter(2, 70, 'hp', fs=48000, output='sos'); os.makedirs('vc', exist_ok=True); rep = []; pick = {}
for i, (m, v, t) in enumerate(L):
    best = None
    for k in range(len(TAGS)):
        if f'{TAGS[k]}/item{i * 10 + k:04d}.wav' not in A: continue
        w = A.get(f'{TAGS[k]}/item{i * 10 + k:04d}.wav', []); got = ''.join(x[0] for x in w)
        ref = toks(t); g = toks(got); ai_ref = ref.count('ai'); ai_got = g.count('ai')
        stray = 3 if (w and not set(toks(w[-1][0])) & set(ref[-3:]) and re.search(r'\d', w[-1][0]) and not re.search(r'\d', ''.join(x[0] for x in w[-4:-1])) and not NUM.search(t.lower().split()[-1])) else 0
        # Jan 1 2027 (owner heard skips): also count stretched words (a short word held > 0.9 s) and unsure words
        drawl = sum(1 for x in w if x[2] - x[1] > 0.9 and len(x[0].strip()) < 9 and not re.search(r'\d', x[0]))
        unsure = sum(1 for x in w if x[3] < 0.35)
        extra = max(0, len(g) - len(ref))
        sc = ed(ref, g) + 4 * abs(ai_ref - ai_got) + stray + 1.5 * drawl + unsure + 2 * extra - 0.5 * (np.mean([x[3] for x in w]) if w else 0)
        if best is None or sc < best[0]: best = (sc, k, w, ed(ref, g), ai_ref, ai_got)
    FORCE = json.loads(os.environ.get('PICK', '{}'))   # {line: take} chosen by hand after reading the speech check
    if str(i) in FORCE:
        k = FORCE[str(i)]; w = A[f'{TAGS[k]}/item{i * 10 + k:04d}.wav']; best = (0, k, w, ed(toks(t), toks(''.join(x[0] for x in w))), toks(t).count('ai'), toks(''.join(x[0] for x in w)).count('ai'))
    sc, k, w, e, ar, ag = best; pick[i] = k; rep.append((i, k, e, ar, ag))
    # end the take at the line's real last word (a stray sound after it, e.g. a "1." the check heard, is cut off)
    tail = [x for x in toks(t)[-3:]]; jj = [j for j, x in enumerate(w) if set(toks(x[0])) & set(tail)]
    lastw = re.sub(r'[^a-z\-]', '', t.lower().split()[-1])
    if jj and jj[-1] < len(w) - 1 and len(w) - 1 - jj[-1] <= 2 and not NUM.search(lastw) and all(re.fullmatch(r'\s*[\d.,]+', x[0]) for x in w[jj[-1] + 1:]): print('cut stray end', i, [x[0] for x in w[jj[-1] + 1:]]); w = w[:jj[-1] + 1]
    src = f'{DIRS[min(k, len(DIRS) - 1)]}/item{i * 10 + k:04d}.wav'
    a, sr = sf.read(src); a = resample_poly(a, 48000, sr); a = sosfilt(sos, a); SR = 48000
    # Dec 27 2026 (owner: first words after a pause sounded silent): no gap dimming; trims by sound, not by the recogniser.
    F = int(0.01 * SR); rms = np.sqrt(np.convolve(a ** 2, np.ones(F) / F, 'same')); thr = rms.max() * 0.02
    # Jan 1 2027 (owner heard a sound after a sentence): the take ends just after the script's own last word, not the file's end
    lastw = re.sub(r'[^a-z\-]', '', t.lower().split()[-1]); lw = toks(t)[-1:]
    jl = [j for j, x in enumerate(w) if lw and toks(x[0])[-1:] == lw]
    if NUM.search(lastw) or not jl or jl[-1] < len(w) - 3: endw, pad = (w[-1][2] if w else len(a) / SR), 0.7   # line ends on a number: recogniser writes digits
    else: endw, pad = w[jl[-1]][2], 0.45
    lim = min(len(a), int((endw + pad) * SR)); loud = np.where(rms[:lim] > thr)[0]
    s0 = max(0, loud[0] - int(0.06 * SR)); s1 = min(lim, loud[-1] + int(0.28 * SR))
    # a real breath at each sentence end inside the line: at least 0.4 s of pause after . ? !
    cuts = []
    import difflib
    nz = lambda z: re.sub(r"[^a-z0-9']", '', z.lower().replace('a.i.', 'ai'))
    sw = re.sub(r'A\.I\.(?=\s+[A-Z]|"|$)', 'AI.', t).replace('A.I.', 'AI').split(); ends = set()
    sm = difflib.SequenceMatcher(None, [nz(z) for z in sw], [nz(x[0]) for x in w], autojunk=False)
    for bl in sm.get_matching_blocks():
        for o in range(bl.size):
            z = sw[bl.a + o].rstrip('"\'')
            if z[-1:] in '.?!' and not re.fullmatch(r'(?:[A-Za-z]\.){2,}|Dr\.|Mr\.|Mrs\.|Ms\.|St\.', z): ends.add(bl.b + o)   # not after U.S. etc.
    for n, (x, y) in enumerate(zip(w, w[1:])):
        if (n in ends or (x[0].strip()[-1:] in '.?!' and not re.fullmatch(r'\s*(?:[A-Za-z]\.){2,}', x[0]))) and y[1] - x[2] < 0.32:
            lo, hi = int((x[2] - 0.06) * SR), int((y[1] + 0.06) * SR)
            # never split where there is sound (Jan 1 2027: a cut landed inside a stray sound)
            if hi - lo > F:
                j = lo + int(np.argmin(rms[lo:hi]))
                if rms[j] < 0.03 * rms.max(): cuts.append((j, 0.42 - max(0, y[1] - x[2])))
    out = []; p0 = s0
    for j, gap in cuts:
        if s0 < j < s1: out += [a[p0:j], np.zeros(int(gap * SR))]; p0 = j
    out.append(a[p0:s1]); q = int(0.006 * SR)
    for n, seg in enumerate(out):
        if len(seg) > 2 * q and seg.any():
            seg = seg.copy()
            if n: seg[:q] *= np.linspace(0, 1, q)
            if n < len(out) - 1: seg[-q:] *= np.linspace(1, 0, q)
            out[n] = seg
    a = np.concatenate(out)
    fi, fo = int(0.01 * SR), int(0.12 * SR); a[:fi] *= np.linspace(0, 1, fi); a[-fo:] *= np.linspace(1, 0, fo)
    if cuts: print('pause added', i, len(cuts))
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
        if nv[0] == 'step' and v[0] != 'step': gap = 1.5   # room before "What does this mean for you"
        t += d + gap
json.dump({'lines': lines, 'end': t + d + 7.0}, open('tl.json', 'w'))
for r in rep:
    if r[2] > 1 or r[3] != r[4]: print('CHECK line %d take %d: word diffs %d, AI %d/%d' % r)
json.dump(pick, open('picks.json', 'w')); print('end', round(t + d + 7.0, 1))
