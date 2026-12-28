"""The Calloway Files in 3D. python3 render3d.py spec.json tl.json wavdir MODE ...
  MODE stills OUT_PREFIX t1 t2 …      → OUT_PREFIX_<t>.jpg
  MODE video OUT.mp4 PART NPARTS      → silent video of that part of the episode (24 fps)
  MODE range OUT.mp4 T0 T1            → silent video of T0–T1 seconds only
  MODE blender OUT.mp4 T0 T1 [FPS]   → T0–T1 rendered frame by frame in Blender Cycles (scripts/blender/render_glb.py; env BL_SAMPLES, BL_W, BL_H)
  MODE glb OUT_PREFIX t1 t2 …         → OUT_PREFIX_<t>.glb, the posed scene + camera for Blender (scripts/blender)
  env TOON=1 → cartoon look (flat shading + ink outlines); TOON=2 → full cartoon (bold colours, ink on people, big heads, squash and stretch)
  env MH_DIR=dir (or spec "mh_dir") → load dir/mh_*.js realistic people for cast looks with "mh": true
Needs google-chrome + playwright and three.min.js beside this file (copied from android-app/stickschool/www)."""
import sys, os, json, base64, subprocess, time
import numpy as np, soundfile as sf
from playwright.sync_api import sync_playwright
D = os.path.dirname(os.path.abspath(__file__)); FPS = 24
spec = json.load(open(sys.argv[1])); tl = json.load(open(sys.argv[2])); wd = sys.argv[3]; mode = sys.argv[4]
envf = os.path.join(os.path.dirname(os.path.abspath(sys.argv[2])), 'env3d.json')
if os.path.exists(envf): env = json.load(open(envf))
else:
    env = {}
    for L in tl['lines']:
        a, sr = sf.read(f"{wd}/item{L['i']:04d}.wav", dtype='float32'); a = a.mean(1) if a.ndim > 1 else a
        hop = sr // FPS; n = len(a) // hop; r = np.sqrt(np.array([np.mean(a[k * hop:(k + 1) * hop] ** 2) for k in range(n)]) + 1e-9)
        r = r / (np.percentile(r, 95) + 1e-6) * 0.3; env[str(L['i'])] = [round(float(x), 3) for x in np.clip(r, 0, 1)]
    json.dump(env, open(envf, 'w'))
three = os.path.join(D, 'three.min.js')
if not os.path.exists(three):
    import shutil; shutil.copy(os.path.join(D, '../../android-app/stickschool/www/three.min.js'), three)
import glob
mhd = os.environ.get('MH_DIR') or spec.get('mh_dir') or ''   # realistic people (scripts/mhuman/build.py output): cast looks with "mh": true
mhs = ''.join(f'<script src="file://{os.path.abspath(f)}"></script>' for f in sorted(glob.glob(os.path.join(mhd, 'mh_*.js')))) if mhd else ''
html = f'<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#000"><script src="file://{three}"></script>{mhs}<script src="file://{D}/../blender/GLTFExporter.js"></script><script src="file://{D}/world.js"></script></body></html>'
hp = '/tmp/m3d_page.html'; open(hp, 'w').write(html)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    pg.goto('file://' + hp); pg.wait_for_function('window.ready===true', timeout=60000)
    info = pg.evaluate('([s,t,e,o]) => M3D.init(s,t,e,o)', [spec, tl, env, {'toon': int(os.environ.get('TOON') or 0)}]); print('init', info, flush=True)
    if mhs: pg.wait_for_timeout(2500)   # let the people's texture pictures decode
    if mode == 'glb':
        pre = sys.argv[5]
        for t in map(float, sys.argv[6:]):
            d = pg.evaluate(f'M3D.glb({t})'); open(f'{pre}_{t:06.1f}.glb', 'wb').write(base64.b64decode(d)); print(t, 'glb', flush=True)
    elif mode == 'blender':
        out, a, z = sys.argv[5], float(sys.argv[6]), float(sys.argv[7]); fps = int(sys.argv[8]) if len(sys.argv) > 8 else FPS
        fd = out + '.frames'; os.makedirs(fd, exist_ok=True); n = int(round((z - a) * fps)); t0 = time.time()
        from PIL import Image; import io
        skip = json.loads(os.environ.get('BL_SKIP', '[]'))   # [[t0,t1],…] spans covered later by film clips: drawn the quick way
        bw, bh = int(os.environ.get('BL_W', '1280')), int(os.environ.get('BL_H', '720'))
        pg.evaluate('window.__splitFx = true')
        from PIL import ImageOps
        for i in range(n):
            png = f'{fd}/{i:05d}.png'
            if os.path.exists(png): continue
            t = a + i / fps
            if any(s0 <= t < s1 for s0, s1 in skip):
                d = pg.evaluate(f'M3D.frame({t})'); Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB').resize((bw, bh)).save(png); continue
            d = pg.evaluate(f'M3D.glb({t})'); open('/tmp/bl_frame.glb', 'wb').write(base64.b64decode(d))
            subprocess.run(['python3', os.path.join(D, '../blender/render_glb.py'), '/tmp/bl_frame.glb', png, os.environ.get('BL_SAMPLES', '24'), str(bw), str(bh)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            o = pg.evaluate(f'M3D.overlay({t})'); ov = Image.open(io.BytesIO(base64.b64decode(o.split(',')[1]))).convert('RGBA')
            sep = float(pg.evaluate('window.__fxSepia || 0'))
            g = pg.evaluate(f'M3D.bg({t})'); bgi = Image.open(io.BytesIO(base64.b64decode(g.split(',')[1]))).convert('RGBA')
            if os.path.exists(png):
                im = Image.open(png).convert('RGBA'); ov = ov.resize(im.size) if ov.size != im.size else ov; bgi = bgi.resize(im.size) if bgi.size != im.size else bgi
                base_ = Image.alpha_composite(bgi, im).convert('RGB')
                if sep > 0:   # flashback: sepia tone on the finished picture (keeps its contrast), then the overlay
                    tone = ImageOps.colorize(ImageOps.grayscale(base_), black=(28, 18, 10), white=(246, 226, 188), mid=(150, 110, 66))
                    base_ = Image.blend(base_, tone, min(1.0, sep * 1.6))
                Image.alpha_composite(base_.convert('RGBA'), ov).convert('RGB').save(png)
            if i % 12 == 0: print(i, n, round(time.time() - t0), 's', flush=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(fps), '-i', f'{fd}/%05d.png', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', str(FPS), out])
    elif mode == 'stills':
        pre = sys.argv[5]
        for t in map(float, sys.argv[6:]):
            t0 = time.time(); d = pg.evaluate(f'M3D.frame({t})'); open(f'{pre}_{t:06.1f}.jpg', 'wb').write(base64.b64decode(d.split(',')[1])); print(t, round(time.time() - t0, 2), 's', flush=True)
    else:
        out = sys.argv[5]
        if mode == 'range': a, z = int(float(sys.argv[6]) * FPS), int(float(sys.argv[7]) * FPS)
        else:
            part, nparts = int(sys.argv[6]), int(sys.argv[7]); N = int(tl['total'] * FPS); a, z = N * part // nparts, N * (part + 1) // nparts
            part = part
        ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
        t0 = time.time()
        for i in range(a, z):
            d = pg.evaluate(f'M3D.frame({i / FPS})'); ff.stdin.write(base64.b64decode(d.split(',')[1]))
            if (i - a) % 240 == 0: print(i - a, z - a, round(time.time() - t0), 's', flush=True)
        ff.stdin.close(); ff.wait()
    print('\n'.join(errs[:15])); b.close()
