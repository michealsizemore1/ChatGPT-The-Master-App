#!/usr/bin/env python3
"""Video podcast (Dec 25 2026, owner: "for the 10 year tech podcast make it a video using both Claude 3D and cartoon").
Turns an assembled episode into a 3D-kit spec + timeline + mouth envelopes, for scripts/mystery3d/render3d.py (studio set).
usage: video.py lines.json times.json episode.mp3 video.json OUTDIR
  lines.json  = [[voice, text], …] in recording order (the S list)
  times.json  = written by assemble.py beside the mp3 ({starts, end, total})
  video.json  = {series, series_id, title, ep, desc, next, cast:{voice:{name, role, look, tint}}, segments:{index: caption},
                 fiction:[first, last] (lines shown as the imagined part, sepia), screen, screen_sub, genre,
                 look ('warm' = sunrise/wood studio, The Long Run; default blue), end_line, season_title, series_desc}
Writes OUTDIR/spec.json, tl.json, env3d.json, mix.m4a. Then render both looks and pack with VARIANT="Claude 3D" VLETTER=d / VARIANT=cartoon VLETTER=t."""
import sys, json, os, subprocess, numpy as np
S, T, mp3, V, out = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])), sys.argv[3], json.load(open(sys.argv[4])), sys.argv[5]
os.makedirs(out, exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp3, '-c:a', 'aac', '-b:a', '160k', os.path.join(out, 'mix.m4a')], check=True)
P = T['starts'] + [T['end']]; SEG = {int(k): v for k, v in V.get('segments', {}).items()}
F = set(range(V['fiction'][0], V['fiction'][1] + 1)) if V.get('fiction') else set()
voices = list(V['cast'].keys())
lines = [{'shot': 'title', 'voice': 'm', 'start': 0.0, 'dur': round(min(4.0, P[0]), 3), 'speak': 0.0, 'len': 0.1, 'i': 100000, 'text': ''}]
shots = {'title': {'type': 'title', 'place': 'studio'}, 'end': {'type': 'end'}}
blk = 0; cur = None
for i, (v, t) in enumerate(S):
    s0, s1 = P[i], P[i + 1]
    if i in SEG:
        a = max(lines[-1]['start'] + 0.5, s0 - 3.0); lines[-1]['dur'] = round(a - lines[-1]['start'], 3)
        k = 'seg%d' % i; shots[k] = {'type': 'establish', 'place': 'studio', 'caption': SEG[i]}
        lines.append({'shot': k, 'voice': 'm', 'start': round(a, 3), 'dur': round(s0 - a, 3), 'speak': round(a, 3), 'len': 0.1, 'i': 200000 + i, 'text': ''}); blk = 0
    if i in F:
        sh = 'fiction'; shots['fiction'] = {'type': 'flashback', 'place': 'studio', 'who': voices, 'caption': V.get('fiction_caption', 'Imagined')}
    else:
        if i in SEG or blk % 4 == 0 or cur is None:
            cur = 'c%d' % i
            shots[cur] = {'type': 'two', 'place': 'studio', 'a': voices[0], 'b': voices[1]} if (i // 4) % 3 and len(voices) == 2 else {'type': 'group', 'place': 'studio', 'who': voices}
        sh = cur
    blk += 1
    lines.append({'shot': sh, 'voice': v, 'start': round(s0, 3), 'dur': round(s1 - s0, 3), 'speak': round(s0, 3), 'len': round(s1 - s0 - 0.3, 3), 'i': i, 'text': t})
tl = {'lines': lines, 'total': T['total']}
cast = {'m': {'name': 'Narrator'}}; cast.update(V['cast'])
nxt = V.get('next', ''); nxt = nxt[:1].upper() + nxt[1:]
spec = {'series': V['series'], 'series_id': V['series_id'], 'kind': 'podcast', 'genre': V.get('genre', 'Technology'), 'rating': 'TV-G', 'ep': V['ep'], 'ep_label': 'Episode %d' % V['ep'],
        'title': V['title'], 'season_title': V.get('season_title', 'Season One'), 'series_desc': V.get('series_desc', ''), 'logline': V.get('desc', ''), 'next': nxt, 'next_label': 'Next week: ',
        'end_line': V.get('end_line', ''), 'title_place': 'studio', 'cast': cast,
        'places': {'studio': {'kind': 'studio', 'time': 'night', 'screen': V.get('screen', V['series'].upper()), 'screen_sub': V.get('screen_sub', ''), 'look': V.get('look', ''), 'seated': V.get('seated', True)}}, 'shots': shots}
json.dump(spec, open(os.path.join(out, 'spec.json'), 'w'), indent=1); json.dump(tl, open(os.path.join(out, 'tl.json'), 'w'), indent=1)
a = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', os.path.join(out, 'mix.m4a'), '-ac', '1', '-ar', '24000', '-f', 's16le', '-']), np.int16).astype(np.float32) / 32768
env = {}
for L in lines:
    seg = a[int(L['start'] * 24000): int((L['start'] + L['dur']) * 24000)]; n = len(seg) // 1000
    if n == 0: env[str(L['i'])] = []; continue
    r = np.sqrt(np.array([np.mean(seg[k * 1000:(k + 1) * 1000] ** 2) for k in range(n)]) + 1e-9); r = r / (np.percentile(r, 95) + 1e-6) * 0.3
    env[str(L['i'])] = [round(float(x), 3) for x in np.clip(r, 0, 1)]
json.dump(env, open(os.path.join(out, 'env3d.json'), 'w'))
print('ok', len(lines), 'lines', len(shots), 'shots')
