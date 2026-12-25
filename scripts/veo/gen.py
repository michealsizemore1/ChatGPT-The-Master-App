"""Veo clips for the Calloway Files (Dec 25 2026, owner chose Veo 3.1 Lite 720p for scene-setting shots).
python3 gen.py data.json outdir — data = {"model": "...", "items": [{"name", "prompt", "dur" 4|6|8, "aspect" "16:9", "res" "720p", "neg"?}]}.
Key from env GEMINI_API_KEY (repository secret); never printed. Veo's own sound is dropped later (we keep our voices and mix)."""
import json, os, sys, time, urllib.request
KEY = os.environ['GEMINI_API_KEY']; BASE = 'https://generativelanguage.googleapis.com/v1beta'
d = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
model = d.get('model', 'veo-3.1-lite-generate-preview')
def call(url, body=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers={'x-goog-api-key': KEY, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)
    except urllib.error.HTTPError as e: return {'error': {'code': e.code, 'message': e.read().decode()[:600]}}
ops = {}
for it in d['items']:
    if os.path.exists(f"{out}/{it['name']}.mp4"): continue
    par = {'aspectRatio': it.get('aspect', '16:9'), 'resolution': it.get('res', '720p'), 'durationSeconds': it.get('dur', 8)}
    if it.get('neg'): par['negativePrompt'] = it['neg']
    r = call(f'{BASE}/models/{model}:predictLongRunning', {'instances': [{'prompt': it['prompt']}], 'parameters': par})
    if 'error' in r and par.get('durationSeconds'):           # older parameter sets: retry without duration/resolution
        par.pop('durationSeconds', None); r2 = call(f'{BASE}/models/{model}:predictLongRunning', {'instances': [{'prompt': it['prompt']}], 'parameters': par}); r = r2 if 'name' in r2 else r
    if 'name' not in r: print('START FAILED', it['name'], json.dumps(r)[:600]); continue
    ops[it['name']] = r['name']; print('started', it['name'], flush=True); time.sleep(2)
t0 = time.time()
while ops and time.time() - t0 < 1500:
    time.sleep(12)
    for n, op in list(ops.items()):
        r = call(f'{BASE}/{op}')
        if not r.get('done'): continue
        del ops[n]
        if 'error' in r: print('FAILED', n, json.dumps(r['error'])[:600]); continue
        resp = r.get('response', {}); s = (resp.get('generateVideoResponse', {}).get('generatedSamples') or resp.get('generatedVideos') or [{}])[0]
        uri = (s.get('video') or {}).get('uri')
        if not uri: print('NO VIDEO', n, json.dumps(resp)[:600]); continue
        req = urllib.request.Request(uri, headers={'x-goog-api-key': KEY})
        with urllib.request.urlopen(req, timeout=300) as v, open(f'{out}/{n}.mp4', 'wb') as f: f.write(v.read())
        print('saved', n, os.path.getsize(f'{out}/{n}.mp4'), 'bytes', flush=True)
print('left unfinished:', list(ops))
