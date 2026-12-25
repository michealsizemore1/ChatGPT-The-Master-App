# The Calloway Files in 3D (Dec 25 2026)

Owner, after a 3D test: "Remake Episode 1 too" — every episode from Episode 1 on is drawn in 3D.

Same spec, voices, timeline, mix and packaging as `scripts/mystery/` (prep.py → book-audio.yml `only` voices → timeline.py → mix.py → pack.py). Only the pictures come from here:

    python3 scripts/mystery3d/render3d.py spec.json tl.json wavs stills OUT/x 10 60 120   # check stills first
    python3 scripts/mystery3d/render3d.py spec.json tl.json wavs video e0.mp4 0 2 &        # two halves in parallel
    python3 scripts/mystery3d/render3d.py spec.json tl.json wavs video e1.mp4 1 2
    python3 scripts/mystery/pack.py spec.json tl.json mix.m4a OUT e0.mp4 e1.mp4            # poster/backdrop still from mystery/render.py

- `world.js` (three.js r149, headless Chrome with SwiftShader, ~0.24 s a frame; a 9-minute episode ≈ 26 min with two halves): people from `cast[].look` (build, h, dress, hair bob/bun/curls/long/ponytail/wild/short/bald, beard, mustache, hat cloche/bowler/tophat/flat/cap/helmet/wide, glasses, pipe, apron, scarf, cane, stoop, skin, hairColor, old), mouths moved by each line's voice level (`env3d.json`, made beside tl.json), blinking, head turns toward whoever is talking, a hand gesture while talking.
- Places by `places[].kind`: cliff (lighthouse, keeper's cottage, sea; `lit`), dock, cottage (inn on a snowy lane; street/manor/field/garden/church use it until they get their own), pub, drawing_room (study/library/hall/bedroom use it), cellar (lighthouse base), lamp_room, plus the close-up desk and the footprints ground. `time` night/dawn/day/dusk, `weather` snow. A new kind = a new `BUILD.<kind>` returning {g, out, fog, spots, cams.wide, tick}.
- Shot types as in the 2D kit: title, establish (camera move; `arrive` walks Calloway and Doyle in), portrait (name plate), two (over the shoulder of whoever is listening), group / flashback (sepia) / reveal (push in on the culprit), clue (ledger page with the lines handwritten, pencil lines grey), object (watch with hands at `at`; footprints), card, end.
- Captions are drawn over the frame; subtitles stay in the .vtt from pack.py.
