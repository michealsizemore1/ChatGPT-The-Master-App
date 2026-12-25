"""Book audio input: the dispatch's `data` (gzip+base64 JSON) or, when `src` names album-src assets (a book too big for one
input), those JSON parts joined in order (items appended; other keys from the first part that has them). Writes the plan files."""
import os, sys, json, gzip, base64
out = sys.argv[1]
if os.environ.get("SRC", "").strip():
    d = {"s": []}
    for a in os.environ["SRC"].split():
        p = json.load(open("/tmp/src/" + a)); d["s"] += p["s"]
        for k, v in p.items():
            if k != "s": d.setdefault(k, v)
else:
    d = json.loads(gzip.decompress(base64.b64decode(os.environ["DATA"])))
for name, key, default in (("speech", "s", None), ("titles", "t", None), ("only", "only", []), ("album", "album", "Murder at The Village"),
                           ("voices", "voices", {}), ("seed", "seed", 0), ("calm", "calm", [])):
    json.dump(d[key] if default is None else d.get(key, default), open(os.path.join(out, name + ".json"), "w"))
