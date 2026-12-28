#!/usr/bin/env python3
"""ElevenLabs voices for The Calloway Files (Dec 26 2026, owner's test; key = repository secret ELEVENLABS_API_KEY).
python3 tts.py list               → prints the account's credits and every voice (id, name, labels) — costs nothing
python3 tts.py sfx data.json out  → data {items:[{name, text, dur?}]} → out/<name>.mp3 (sound effects)
python3 tts.py tts data.json out  → data {model, settings, items:[{i, voice, text, prev?, next?}]} → out/item####.wav (mono 24 kHz)
Each line is one request; prev/next text helps the voice keep the flow between lines. Stops before spending
more credits than the account has left."""
import json, os, sys, time, urllib.request, urllib.error, wave
KEY = "".join(os.environ["ELEVENLABS_API_KEY"].split());   # pasted keys sometimes carry spaces/line breaks
KEY = "sk_" + KEY[3:] if KEY[:3].lower() == "sk_" else KEY   # a phone keyboard capitalised the first letter (Dec 26 2026)
print("key length", len(KEY), "starts", KEY[:3] + "…", flush=True); API = "https://api.elevenlabs.io"
def call(path, body=None, raw=False, soft=False):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"xi-api-key": KEY, "Content-Type": "application/json", "Accept": "*/*"}, method="POST" if body is not None else "GET")
    for t in range(4):
        try:
            with urllib.request.urlopen(req, timeout=180) as r: b = r.read(); return b if raw else json.loads(b)
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")[:400]
            if e.code in (429, 500, 502, 503) and t < 3: time.sleep(8 * (t + 1)); continue
            if soft: print(f"HTTP {e.code} on {path}: {msg}"); return None
            raise SystemExit(f"HTTP {e.code} on {path}: {msg}")
mode = sys.argv[1]
sub = call("/v1/user/subscription"); left = sub.get("character_limit", 0) - sub.get("character_count", 0)
print("plan", sub.get("tier"), "credits used", sub.get("character_count"), "of", sub.get("character_limit"), "left", left, flush=True)
if mode == "list":
    v = call("/v1/voices")
    for x in v.get("voices", []):
        L = x.get("labels") or {}
        print(x["voice_id"], "|", x["name"], "|", x.get("category"), "|", L.get("gender"), L.get("age"), L.get("accent"), L.get("descriptive") or L.get("description"), L.get("use_case") or L.get("use case"))
    try:
        m = call("/v1/models", soft=True)
        for x in m or []: print("model", x.get("model_id"), "|", x.get("name"), "| tts", x.get("can_do_text_to_speech"), "| cost", x.get("token_cost_factor"))
    except Exception as e: print("models: not readable with this key")
    sys.exit(0)
if mode == "lib":   # search the Voice Library: python3 tts.py lib '<json list of query dicts>'
    import urllib.parse
    for q in json.loads(sys.argv[2]):
        r = call("/v1/shared-voices?" + urllib.parse.urlencode({"page_size": 12, **q}), soft=True) or {}
        print("== search", q)
        for x in r.get("voices", []):
            print(x.get("public_owner_id"), x.get("voice_id"), "|", x.get("name"), "|", x.get("gender"), x.get("age"), x.get("accent"), "|", (x.get("descriptive") or ""), "|", (x.get("description") or "")[:110].replace("\n", " "), "| uses", x.get("cloned_by_count"))
    sys.exit(0)
if mode == "add":   # add library voices to the account: python3 tts.py add '[[owner_id, voice_id, name], …]'
    for o, v, n in json.loads(sys.argv[2]):
        r = call(f"/v1/voices/add/{o}/{v}", {"new_name": n}, soft=True); print("added", n, r)
    sys.exit(0)
d = json.load(open(sys.argv[2])); out = sys.argv[3]; os.makedirs(out, exist_ok=True)
if mode == "sfx":   # 🔊 sound effects (Dec 27 2026, owner: "Lock it in"): data {items:[{name, text, dur?, influence?}]} → out/<name>.mp3
    for x in d["items"]:
        body = {"text": x["text"], "prompt_influence": x.get("influence", 0.4)}
        if x.get("dur"): body["duration_seconds"] = max(0.5, min(22.0, float(x["dur"])))
        mp3 = call("/v1/sound-generation?output_format=mp3_44100_128", body, raw=True)
        open(f"{out}/{x['name']}.mp3", "wb").write(mp3); print("sfx", x["name"], len(mp3), "bytes", flush=True)
    sub = call("/v1/user/subscription"); print("credits left", sub.get("character_limit", 0) - sub.get("character_count", 0)); sys.exit(0)
need = sum(len(x["text"]) for x in d["items"])
print("this run needs about", need, "credits", flush=True)
if need > left: raise SystemExit(f"not enough credits: need {need}, have {left}")
for x in d["items"]:
    body = {"text": x["text"], "model_id": d.get("model", "eleven_multilingual_v2"), "voice_settings": d.get("settings", {"stability": 0.45, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": True})}
    if x.get("settings"): body["voice_settings"] = dict(body["voice_settings"], **x["settings"])   # per-line settings
    if x.get("speed"): body["voice_settings"] = dict(body["voice_settings"], speed=x["speed"])   # 0.7–1.2
    if x.get("prev"): body["previous_text"] = x["prev"]
    if x.get("next"): body["next_text"] = x["next"]
    if x.get("seed") is not None: body["seed"] = x["seed"]
    pcm = call(f"/v1/text-to-speech/{x['voice']}?output_format=pcm_24000", body, raw=True)
    with wave.open(f"{out}/item{x['i']:04d}.wav", "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(pcm)
    print("item", x["i"], len(x["text"]), "chars", round(len(pcm) / 48000, 2), "s", flush=True)
sub = call("/v1/user/subscription"); print("credits left", sub.get("character_limit", 0) - sub.get("character_count", 0))
