"""Put Gemini film clips into a finished 3D episode video (Dec 25 2026; generalised from the lighthouse episode's comp2.py).
usage: python3 comp.py base.mp4 CLIPS_DIR plan.json out.mp4
  base.mp4  = the packed Claude 3D episode video (its sound is kept as it is)
  plan.json = [{"name": "i01_dinner", "start": 106.7, "end": 116.7, "look": "" | "sepia"}, ...]  (seconds on the base timeline)
Each clip CLIPS_DIR/<name>.mp4 is stretched (or squeezed) to exactly its span, graded a little warmer, given 0.25-s fades,
then overlaid on the base for that span. Missing clips are skipped, so a partly failed Gemini run still gives a whole episode."""
import subprocess, os, sys, json
base, cdir, plan, out = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3])), sys.argv[4]
def run(a): subprocess.run(a, check=True)
def probe(f, what):
    return subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', what, '-of', 'csv=p=0', f]).decode().strip()
W, H = map(int, probe(base, 'stream=width,height').split(','))
P = [p for p in plan if os.path.exists(f"{cdir}/{p['name']}.mp4")]
seg = os.path.join(os.path.dirname(os.path.abspath(out)), 'comp_seg'); os.makedirs(seg, exist_ok=True)
for p in P:
    a, b = p['start'], p['end']; dur = b - a
    src = f"{cdir}/{p['name']}.mp4"; L = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]))
    look = "curves=all='0/0 0.5/0.56 1/1'"
    if p.get('look') == 'sepia': look = "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131,noise=alls=10:allf=t"
    k = dur / L
    # a span much longer than the clip plays it forward then backward instead of crawling in slow motion
    pre = "[0:v]split[f][r];[r]reverse[rv];[f][rv]concat=n=2:v=1[pp];[pp]" if k > 1.6 else "[0:v]"
    if k > 1.6: k = dur / (2 * L)
    f = f"{pre}setpts={k:.4f}*PTS,fps=24,scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},{look},fade=in:st=0:d=0.25,fade=out:st={dur - 0.25:.2f}:d=0.25[v]"
    run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-filter_complex', f, '-map', '[v]', '-an', '-t', f'{dur:.3f}',
         '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', f"{seg}/{p['name']}.mp4"])
args = ['ffmpeg', '-v', 'error', '-y', '-i', base]; fc = []; prev = '0:v'
for i, p in enumerate(P, 1):
    args += ['-itsoffset', f"{p['start']:.3f}", '-i', f"{seg}/{p['name']}.mp4"]
    fc.append(f"[{prev}][{i}:v]overlay=0:0:eof_action=pass:enable='between(t,{p['start']:.3f},{p['end'] - 0.02:.3f})'[v{i}]"); prev = f'v{i}'
if not P: run(['cp', base, out]); print('no clips, copied the 3D video'); sys.exit(0)
args += ['-filter_complex', ';'.join(fc), '-map', f'[{prev}]', '-map', '0:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19',
         '-pix_fmt', 'yuv420p', '-c:a', 'copy', out]
run(args); print('ok', len(P), 'of', len(plan), 'clips')
