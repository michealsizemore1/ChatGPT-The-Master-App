"""AI film clips for the Calloway Files (Dec 25 2026). Veo was shut down on the Gemini API (Oct 22 2026), so this uses
Gemini Omni 1.2 Flash through the Interactions API (720p, 16:9, ~$0.07/s). python3 gen.py data.json outdir
data = {"model": "gemini-omni-1.2-flash", "items": [{"name", "prompt", "aspect", "res", "refs": [file, ...]}]}. Key from env GEMINI_API_KEY
(repository secret), sent only as a header and never printed. The clips' own sound is dropped later.
Dec 25 2026: "refs" = reference pictures (people, rooms) from env REFS (a folder the workflow fills from a draft release);
they go first in the input and the prompt names them <IMAGE_REF_0>, <IMAGE_REF_1>, … (task reference_to_video)."""
import json, os, sys, base64, urllib.request, concurrent.futures as cf
KEY = os.environ['GEMINI_API_KEY']; URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'
d = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
model = d.get('model', 'gemini-omni-1.2-flash')
def one(it):
    if os.path.exists(f"{out}/{it['name']}.mp4"): return it['name'] + ' already there'
    refs = it.get('refs') or []
    if refs:
        rd = os.environ.get('REFS', '/tmp/refs'); inp = []
        for f in refs:
            mt = 'image/png' if f.lower().endswith('.png') else 'image/jpeg'
            inp.append({'type': 'image', 'data': base64.b64encode(open(os.path.join(rd, f), 'rb').read()).decode(), 'mime_type': mt})
        inp.append({'type': 'text', 'text': it['prompt']})
    else: inp = it['prompt']
    body = {'model': model, 'input': inp, 'response_format': {'type': 'video', 'aspect_ratio': it.get('aspect', '16:9'), 'resolution': it.get('res', '720p')},
            'store': False, 'background': False, 'stream': False}
    if refs: body['generation_config'] = {'video_config': {'task': 'reference_to_video'}}
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'x-goog-api-key': KEY, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=900) as r: res = json.load(r)
    except urllib.error.HTTPError as e: return f"FAILED {it['name']} HTTP {e.code} {e.read().decode()[:500]}"
    except Exception as e: return f"FAILED {it['name']} {e}"
    for st in res.get('steps', []):
        if st.get('type') == 'model_output':
            for c in st.get('content', []):
                if c.get('type') == 'video' and c.get('data'):
                    open(f"{out}/{it['name']}.mp4", 'wb').write(base64.b64decode(c['data']))
                    u = res.get('usage') or res.get('usage_metadata') or {}
                    return f"saved {it['name']} {os.path.getsize(out + '/' + it['name'] + '.mp4')} bytes usage {json.dumps(u)[:300]}"
    return f"NO VIDEO {it['name']} status {res.get('status')} {json.dumps(res)[:400]}"
with cf.ThreadPoolExecutor(5) as ex:
    for msg in ex.map(one, d['items']): print(msg, flush=True)
