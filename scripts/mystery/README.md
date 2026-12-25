# Weekly silhouette mysteries ("The Calloway Files")

Code only. Stories, audio and videos never go in the repo: the spec lives in the owner-only draft release `album-src`
(`cf-ledger.json`, `cf-epN.json`, `cf-poster.jpg`), the voices in a temporary draft release.

1. Write `spec.json` (see `render.py`'s docstring and an old `cf-epN.json` from album-src):
   `{series, series_id, ep, title, logline, next, title_place, series_desc, cast:{tag:{name, role, look, voice, tint, hold}},
   places:{id:{kind, time, weather, storm, features, pal}}, shots:{id:{type,…}}, lines:[[shot, voice, text], …]}`.
   Voice `m` = Mike, the narrator (built into book-audio.yml). Places: rooms `hall library drawing_room dining kitchen study
   bedroom pub office interview lab hotel_lobby cellar theatre shop train_car ballroom chapel` (or any name with
   `features`), outdoors `manor street dock station garden cliff church field cottage`; time night|day|dusk|dawn,
   weather rain|snow|fog, storm true = lightning + thunder.
2. `python3 prep.py spec.json cfN-voice <seed> d.json` → dispatch book-audio.yml with d.json; download every item####.wav.
3. `python3 timeline.py spec.json wavs tl.json`
4. `python3 render.py spec.json tl.json sheet.jpg sheet` (look at it), `… poster.jpg poster` (also writes backdrop.jpg),
   then `… e0.mp4 0 2` and `… e1.mp4 1 2` in parallel (brightness curve baked in).
5. `python3 mix.py spec.json tl.json wavs mix.m4a`
6. `python3 pack.py spec.json tl.json mix.m4a OUTDIR e0.mp4 e1.mp4` → `OUTDIR/<series> S01E<NN>.show`. Premiere adds it
   to the series already on the phone (episodes sort by file name s01eNN).
Needs: pip install cairocffi numpy scipy soundfile pillow (--break-system-packages); ffmpeg; fonts-dejavu.
