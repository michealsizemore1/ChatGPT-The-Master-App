"""Realistic illustrations for a private book (Bookshelf). Runs on a CPU runner with SDXL-Turbo.
  python gen.py prompts.json K OUT   -> OUT/<name>_<seed>.png for every item whose index % N == K
prompts.json = {"n": jobs, "items": [{"name", "prompt", "w", "h", "seeds": [..], "neg" (optional, replaces the default)}]}"""
import json, os, sys, torch
from diffusers import AutoPipelineForText2Image
cfg = json.load(open(sys.argv[1])); k = int(sys.argv[2]); out = sys.argv[3]; os.makedirs(out, exist_ok=True)
torch.set_num_threads(os.cpu_count())
pipe = AutoPipelineForText2Image.from_pretrained("stabilityai/sdxl-turbo", torch_dtype=torch.float32)
pipe.set_progress_bar_config(disable=True)
NEG = "text, words, letters, watermark, logo, signature, cartoon, illustration, painting, drawing, blurry, deformed, extra fingers"
for i, it in enumerate(cfg["items"]):
    if i % cfg["n"] != k: continue
    for s in it.get("seeds", [1, 2, 3]):
        g = torch.Generator().manual_seed(s)
        img = pipe(prompt=it["prompt"], negative_prompt=it.get("neg", NEG), num_inference_steps=4, guidance_scale=0.0,
                   width=it.get("w", 768), height=it.get("h", 512), generator=g).images[0]
        img.save(os.path.join(out, "%s_%d.png" % (it["name"], s))); print(it["name"], s, flush=True)
