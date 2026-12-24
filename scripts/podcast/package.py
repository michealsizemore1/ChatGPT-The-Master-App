#!/usr/bin/env python3
"""Build a .podcast file for Encore (one or more episodes; Encore adds them to a show with the same id).
usage: package.py OUT.podcast SHOW.json COVER.jpg EP1.mp3 EP1.json [EP2.mp3 EP2.json ...]
SHOW.json = {id, title, artist, about, genre, year}; EPn.json = {title, desc, date}"""
import sys, json, zipfile, subprocess, os

out, show_p, cover = sys.argv[1], sys.argv[2], sys.argv[3]
show = json.load(open(show_p))
eps = sys.argv[4:]
tracks = []
with zipfile.ZipFile(out, "w", zipfile.ZIP_STORED) as z:
    z.write(cover, "cover.jpg")
    for k in range(0, len(eps), 2):
        mp3, meta = eps[k], json.load(open(eps[k + 1]))
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3],
                                   capture_output=True, text=True).stdout.strip() or 0)
        name = os.path.basename(mp3)
        z.write(mp3, name)
        tracks.append({"title": meta["title"], "file": name, "dur": int(dur * 1000), "desc": meta.get("desc", ""), "date": meta.get("date", "")})
    a = dict(show); a.update({"kind": "podcast", "cover": "cover.jpg", "tracks": tracks})
    z.writestr("album.json", json.dumps(a, ensure_ascii=False, indent=1))
print(out, len(tracks), "episode(s)")
