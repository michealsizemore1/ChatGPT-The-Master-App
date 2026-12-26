"""Join the video parts with the mix, write subtitles from the timeline, and pack a .show for Premiere (series id from
spec.series_id; Premiere ADDS a new episode to the series already on the phone).
python3 pack.py spec.json timeline.json mix.m4a outdir part0.mp4 [part1.mp4 …]   → outdir/<Series> S01E<NN>.show
env VARIANT=cartoon (Dec 25 2026): a second copy of the same episode next to the 3D one — file s01e<NN>t.mp4, title "… (cartoon)"; VLETTER picks the file letter (default t),
outdir/<Series> S01E<NN> cartoon.show (its own file name, so Premiere adds it instead of replacing the 3D episode).
spec "kind": "movie" (Dec 25 2026, weekly short films): packs outdir/<title>.movie instead — title.json {id: spec.id, kind movie, file, dur, subs}; Premiere lists it under Movies."""
import sys, json, os, subprocess, re, shutil
spec = json.load(open(sys.argv[1])); TLD = json.load(open(sys.argv[2])); mix = sys.argv[3]; od = sys.argv[4]; parts = sys.argv[5:]
VAR = os.environ.get("VARIANT", ""); VL = os.environ.get("VLETTER", "t")
ep = int(spec.get("ep", 1)); fn = f"s01e{ep:02d}" + (VL if VAR else ""); d = os.path.join(od, "pkg" + ("_" + VAR if VAR else "")); os.makedirs(d, exist_ok=True)
here = os.path.dirname(os.path.abspath(__file__))
open(os.path.join(od, "parts" + VAR + ".txt"), "w").write("".join(f"file '{os.path.abspath(p)}'\n" for p in parts))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", os.path.join(od, "parts" + VAR + ".txt"), "-i", mix, "-map", "0:v", "-map", "1:a",
                "-c:v", "copy", "-c:a", "copy", "-shortest", "-movflags", "+faststart", os.path.join(d, fn + ".mp4")], check=True)
def ts(s): return "%02d:%02d:%06.3f" % (s // 3600, (s % 3600) // 60, s % 60)
cues = ["WEBVTT", ""]
for ln in TLD["lines"]:
    words = ln["text"].replace('"', '').split(); n = len(words); per = ln["len"] / max(1, n)
    for a in range(0, n, 11):
        t0 = ln["speak"] + a * per; t1 = ln["speak"] + min(n, a + 11) * per
        cues += [f"{ts(t0)} --> {ts(t1)}", " ".join(words[a:a + 11]), ""]
open(os.path.join(d, fn + ".vtt"), "w").write("\n".join(cues))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(TLD["total"] * 0.35), "-i", os.path.join(d, fn + ".mp4"), "-frames:v", "1", "-vf", "scale=480:-1", "-q:v", "3", os.path.join(d, f"thumb{ep:02d}{VL if VAR else ''}.jpg")], check=True)
for f in ("poster.jpg", "backdrop.jpg"):
    for src in (od, os.path.dirname(os.path.abspath(sys.argv[1]))):
        if os.path.exists(os.path.join(src, f)): shutil.copy(os.path.join(src, f), d); break
cast = [v.get("name") for k, v in spec.get("cast", {}).items() if k != "m" and v.get("name")]
t = {"id": spec["series_id"], "title": spec["series"], "kind": spec.get("kind", "series"), "year": "2026", "genre": spec.get("genre", "Mystery"), "rating": spec.get("rating", "TV-PG"), "cast": cast[:6],
     "desc": spec.get("series_desc", "An original animated mystery, new every week."), "poster": "poster.jpg", "backdrop": "backdrop.jpg",
     "seasons": [{"n": 1, "title": spec.get("season_title", "Season One"), "episodes": [{"title": spec["title"] + (f" ({VAR})" if VAR else ""), "file": fn + ".mp4", "dur": int(TLD["total"] * 1000), "subs": fn + ".vtt", "thumb": f"thumb{ep:02d}{VL if VAR else ''}.jpg", "desc": spec.get("logline", "")}]}]}
if spec.get("kind") == "movie":
    t = {"id": spec.get("id") or re.sub(r"[^a-z0-9]+", "-", spec["title"].lower()).strip("-"), "title": spec["title"], "kind": "movie", "year": spec.get("year", "2026"), "genre": spec.get("genre", "Drama"),
         "rating": spec.get("rating", "TV-PG"), "cast": cast[:6], "desc": spec.get("logline", ""), "poster": "poster.jpg", "backdrop": "backdrop.jpg", "file": fn + ".mp4", "dur": int(TLD["total"] * 1000), "subs": fn + ".vtt"}
json.dump(t, open(os.path.join(d, "title.json"), "w"), indent=1)
name = os.path.join(od, (re.sub(r'[\\/:*?"<>|]', '', spec["title"]) + ".movie") if spec.get("kind") == "movie" else f"{spec['series']} S01E{ep:02d}" + (f" {VAR}" if VAR else "") + ".show")
if os.path.exists(name): os.remove(name)
subprocess.run(["zip", "-q0", os.path.abspath(name)] + [f for f in ["title.json", "poster.jpg", "backdrop.jpg", f"thumb{ep:02d}{VL if VAR else ''}.jpg", fn + ".mp4", fn + ".vtt"] if os.path.exists(os.path.join(d, f))], cwd=d, check=True)
print(name, os.path.getsize(name))
