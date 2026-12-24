"""Makes songs with ACE-Step 1.5 (MIT, github.com/ACE-Step/ACE-Step-1.5) on a CPU runner (Dec 24 2026, owner: a 12-song
80s hair band album with AI singing). The song list arrives in the workflow's dispatch input (never committed):
[{n, title, caption, lyrics, bpm, key, duration, seed}]. Usage: python gen.py SONGS.json INDEX OUTDIR
Uses the turbo DiT (8 steps, shift 3) without the 5Hz LM (too slow on CPU); bpm/key/duration are given instead."""
import json, os, sys, time, glob, shutil
sys.path.insert(0, os.environ.get("ACE_DIR", "/tmp/ace"))
from acestep.handler import AceStepHandler
from acestep.inference import GenerationParams, GenerationConfig, generate_music
songs = json.load(open(sys.argv[1])); i = int(sys.argv[2]); out = sys.argv[3]; os.makedirs(out, exist_ok=True)
s = songs[i]
t0 = time.time()
dit = AceStepHandler()
r = dit.initialize_service(project_root=os.environ.get("ACE_DIR", "/tmp/ace"), config_path="acestep-v15-turbo", device="cpu")
print("init", r, round(time.time() - t0), "s", flush=True)
class NoLM:   # generate_music only asks whether the LM is ready
    llm_initialized = False
params = GenerationParams(task_type="text2music", caption=s["caption"], lyrics=s["lyrics"], vocal_language="en",
                          bpm=s.get("bpm"), keyscale=s.get("key", ""), timesignature="4", duration=s.get("duration", 180),
                          inference_steps=s.get("steps", 8), shift=3.0, infer_method="ode", thinking=False,
                          use_cot_metas=False, use_cot_caption=False, use_cot_language=False, seed=s.get("seed", 7))
cfg = GenerationConfig(batch_size=1, use_random_seed=False, seeds=[s.get("seed", 7)], audio_format="wav")
t1 = time.time()
res = generate_music(dit, NoLM(), params, cfg, save_dir=out + "/raw")
print("generate", round(time.time() - t1), "s ok=", res.success, getattr(res, "error", ""), flush=True)
if not res.success: sys.exit(1)
src = res.audios[0]["path"]
dst = os.path.join(out, "%02d %s.wav" % (s["n"], s["title"]))
shutil.move(src, dst); print("saved", dst)
