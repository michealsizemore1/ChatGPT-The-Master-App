"""Make a starting cast.json for build.py from a 3D-kit spec, and switch the spec's people to the realistic figures.
usage: python3 from_spec.py spec.json cast.json [spec_out.json]
Each cast member (not the narrator "m") gets gender from its Kokoro voice (af_/bf_ = woman), age from look.age or look.old,
hair from look.hair/hairColor, clothes from look.top/tint, beard/glasses/lipstick from the look. Edit cast.json by hand to taste
(gender 0..1, age in years, weight/muscle/height 0..1, skin/hair/top/pants colours, hairStyle short|bob|bun|long|bald)."""
import sys, json
spec = json.load(open(sys.argv[1])); out = {}
for cid, c in spec.get('cast', {}).items():
    if cid == 'm': continue
    L = c.get('look', {}); v = str(c.get('voice', L.get('voice', ''))); fem = v[:2] in ('af', 'bf') or L.get('dress') or L.get('hair') in ('bob', 'bun', 'long', 'ponytail')
    hs = L.get('hair') if L.get('hair') in ('short', 'bob', 'bun', 'long', 'bald') else ('bun' if L.get('hair') == 'ponytail' else ('bob' if fem else 'short'))
    age = L.get('age', 72 if L.get('old') else (45 if not fem else 42))
    out[cid] = {'gender': 0.0 if fem else 1.0, 'age': age, 'weight': 0.62 if L.get('build') == 'big' else (0.4 if L.get('build') == 'slim' else 0.5),
                'muscle': 0.5, 'height': min(1, max(0, 0.5 + (L.get('h', 1) - 1) * 4)), 'skin': L.get('skin', '#dcae92'),
                'hair': L.get('hairColor', '#bcbcbc' if L.get('old') else '#4a3a2a'), 'hairStyle': hs, 'top': L.get('top', c.get('tint', '#3a4a5a')),
                'pants': L.get('pants', '#2a2a30'), 'eyes': 'brown', 'brows': 0.8, 'beard': bool(L.get('beard')), 'glasses': bool(L.get('glasses')), 'lipstick': 0.3 if fem else 0}
    L['mh'] = True; L.setdefault('top', out[cid]['top']); L.setdefault('hairStyle', hs); c['look'] = L
json.dump(out, open(sys.argv[2], 'w'), indent=1)
if len(sys.argv) > 3: json.dump(spec, open(sys.argv[3], 'w'), indent=1)
print(len(out), 'people')
