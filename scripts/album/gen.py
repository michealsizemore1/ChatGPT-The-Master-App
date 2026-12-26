"""Makes songs with ACE-Step 1.5 (MIT, github.com/ACE-Step/ACE-Step-1.5) on a CPU runner (Dec 24 2026, owner: a 12-song
80s hair band album with AI singing). The song list arrives in the workflow's dispatch input (never committed):
[{n, title, caption, lyrics, bpm, key, duration, seed}]. Usage: python gen.py SONGS.json INDEX OUTDIR
Default: the turbo DiT (8 steps, shift 3) without the 5Hz LM; bpm/key/duration are given instead.
Dec 25 2026 (owner: the rock and grunge albums sounded like country): a song may ask for the quality path —
"dit": "acestep-v15-sft" (50 steps, follows the prompt with CFG "cfg"), "steps", "lm": "acestep-5Hz-lm-0.6B" (the planner that
writes the song's audio codes from the caption/lyrics; pt backend on CPU), "neg": a negative prompt for the LM (e.g. "country, twang, banjo")."""
import json, os, sys, time, glob, shutil
sys.path.insert(0, os.environ.get("ACE_DIR", "/tmp/ace"))
from acestep.handler import AceStepHandler
from acestep.inference import GenerationParams, GenerationConfig, generate_music
songs = json.load(open(sys.argv[1])); i = int(sys.argv[2]); out = sys.argv[3]; os.makedirs(out, exist_ok=True)
s = songs[i]
t0 = time.time()
dit = AceStepHandler()
ACE = os.environ.get("ACE_DIR", "/tmp/ace"); DIT = s.get("dit", "acestep-v15-turbo"); turbo = "turbo" in DIT
if not turbo:
    from acestep.model_downloader import ensure_dit_model
    print("dit", ensure_dit_model(DIT, checkpoints_dir=os.path.join(ACE, "checkpoints")), flush=True)
r = dit.initialize_service(project_root=ACE, config_path=DIT, device="cpu")
print("init", r, round(time.time() - t0), "s", flush=True)
class NoLM:   # generate_music only asks whether the LM is ready
    llm_initialized = False
lm = NoLM()
if s.get("lm"):
    from acestep.model_downloader import ensure_lm_model
    from acestep.llm_inference import LLMHandler
    print("lm", ensure_lm_model(s["lm"], checkpoints_dir=os.path.join(ACE, "checkpoints")), flush=True)
    lm = LLMHandler(); print("lm init", lm.initialize(checkpoint_dir=os.path.join(ACE, "checkpoints"), lm_model_path=s["lm"], backend="pt", device="cpu"), round(time.time() - t0), "s", flush=True)
params = GenerationParams(task_type="text2music", caption=s["caption"], lyrics=s["lyrics"], vocal_language="en",
                          bpm=s.get("bpm"), keyscale=s.get("key", ""), timesignature="4", duration=s.get("duration", 180),
                          inference_steps=s.get("steps", 8 if turbo else 50), shift=3.0 if turbo else s.get("shift", 1.0), infer_method="ode",
                          guidance_scale=s.get("cfg", 7.0), thinking=bool(s.get("lm")), lm_negative_prompt=s.get("neg", "NO USER INPUT"),
                          use_cot_metas=False, use_cot_caption=False, use_cot_language=False, seed=s.get("seed", 7))
cfg = GenerationConfig(batch_size=1, use_random_seed=False, seeds=[s.get("seed", 7)], audio_format="wav")
t1 = time.time()
res = generate_music(dit, lm, params, cfg, save_dir=out + "/raw")
print("generate", round(time.time() - t1), "s ok=", res.success, getattr(res, "error", ""), flush=True)
if not res.success: sys.exit(1)
src = res.audios[0]["path"]
dst = os.path.join(out, "%02d %s.wav" % (s["n"], s["title"]))
shutil.move(src, dst); print("saved", dst)
