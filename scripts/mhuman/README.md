# Realistic people for the 3D kit (Dec 25 2026)

Owner: "make the people look better" — the mannequin figures in `scripts/mystery3d` are replaced by MakeHuman figures (CC0 base
mesh, macro/expression targets, rig weights and eyes from github.com/makehumancommunity/makehuman, `makehuman/data`).
The asset-pack repos (hair, clothes, skins) are not reachable from sessions, so hair, clothes and skin are made here.

1. `GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 https://github.com/makehumancommunity/makehuman /tmp/mh` (public, read-only).
2. `python3 from_spec.py spec.json cast.json spec.json` — a starting cast.json and `"mh": true` on every cast look. Tune cast.json.
3. `python3 build.py /tmp/mh/makehuman/data cast.json mhout` → `mhout/mh_<id>.js` (~2–4 MB each, ~30 s for two).
4. Render as usual with `MH_DIR=mhout python3 ../mystery3d/render3d.py …` (or `"mh_dir"` in the spec).

What build.py makes: macro shape (gender, age in years, weight, muscle, height), arms lowered by skinning, skin texture painted in
UV space (per-pixel 3D position → brows as arcs, lips, cheeks, stubble/beard, hair-coloured scalp), clothes on the tights helper
(top/pants colours in world.js), strand hair cards grown from the scalp (short swept back, bob/long from a side parting, kept off
the face), teeth/tongue/eyelashes, fitted high-poly eyes with the iris texture, 7 bones (root, spine, head, arms) and morphs
talk/blink/smile/brows that world.js `pose()` drives from the voice. Glasses and a bun are added in world.js.
Old figures stay available: a look without `"mh": true` uses the original builder.
