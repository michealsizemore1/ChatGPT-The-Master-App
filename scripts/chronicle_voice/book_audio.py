"""Audiobook narration in the Chronicle expressive voice (Chatterbox, exaggeration 0.85, cfg 0.3, Michael clone).
Used by .github/workflows/book-audio.yml. The book's text never lives in this (public) repo: it comes from a DRAFT
release (visible only to the repo owner) as speech.json = [[story, kind(head|p|break), text], ...]; results go back
to the same draft release.
  python book_audio.py plan speech.json            -> prints the chunk matrix (JSON list of indexes)
  python book_audio.py record speech.json K REF OUT -> OUT/chunkKKK.wav (+ .json story id)
  python book_audio.py assemble speech.json DIR OUT -> OUT/NN Title.mp3 per story + full-book.mp3"""
import json, os, re, subprocess, sys
WORDS = 420
# Two voices (Dec 17 2026, book two): an item's text may be a list of [voice, text] segments, "m" = Michael (the
# narrator), "f" = the women's lines in quotes, read by a woman's voice cloned the same way (ref_f.wav next to ref.wav,
# Kokoro af_heart) with the same expressive settings.
def text_of(t): return " ".join(x[1] for x in t) if isinstance(t, list) else t
def chunks(items):
    out, cur, n, story = [], [], 0, None
    for i, (s, kind, t) in enumerate(items):
        if cur and (s != story or n >= WORDS) and kind != 'break':
            out.append(cur); cur, n = [], 0
        story = s; cur.append(i); n += len(text_of(t).split())
    if cur: out.append(cur)
    return out
mode, sp = sys.argv[1], sys.argv[2]
items = json.load(open(sp)); CH = chunks(items)
# Corrections (Dec 16 2026): only.json = item numbers to re-record on their own (one chunk each); assemble then
# hands back itemNNNN.wav files instead of whole stories, and the new takes are spliced into the book locally.
_only = os.path.join(os.path.dirname(os.path.abspath(sp)), "only.json")
ONLY = json.load(open(_only)) if os.path.exists(_only) else []
# Seed offset (Dec 19 2026): the takes were seeded only by the try number, so re-recording a line gave back the very
# same flawed take (owner: "listed previously but never fixed"). Corrections pass a new "seed" to get new takes.
_seed = os.path.join(os.path.dirname(os.path.abspath(sp)), "seed.json")
SEED = int(json.load(open(_seed))) if os.path.exists(_seed) else 0
# Calm items (Dec 19 2026, owner: "way too much excitement in the narrator's voice" on plain lists like "Cindy, Mike,
# Luis," and "the autopsy worksheet. The bench sheet."): these items are read with much lower exaggeration.
_calm = os.path.join(os.path.dirname(os.path.abspath(sp)), "calm.json")
CALM = set(json.load(open(_calm))) if os.path.exists(_calm) else set()
if ONLY: CH = [[i] for i in ONLY]
if mode == 'plan':
    print(json.dumps(list(range(len(CH))))); sys.exit(0)
import numpy as np, soundfile as sf
if mode == 'record':
    k, ref, out = int(sys.argv[3]), sys.argv[4], sys.argv[5]
    os.makedirs(out, exist_ok=True)
    import torch
    _load = torch.load
    torch.load = lambda *a, **kw: _load(*a, **{**kw, "map_location": "cpu"})
    from chatterbox.tts import ChatterboxTTS
    m = ChatterboxTTS.from_pretrained(device="cpu"); SR = m.sr
    EX, CFG = 0.85, 0.3
    m.prepare_conditionals(ref, exaggeration=EX); CONDS = {"m": m.conds}
    ref_f = os.path.join(os.path.dirname(os.path.abspath(ref)), "ref_f.wav")
    if os.path.exists(ref_f):
        m.prepare_conditionals(ref_f, exaggeration=EX); CONDS["f"] = m.conds
    # One voice per character (Dec 18 2026): every ref_<tag>.wav made by voices.py becomes voice <tag>.
    import glob
    for rp in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(ref)), "ref_*.wav"))):
        tag = os.path.basename(rp)[4:-4]
        if tag not in CONDS: m.prepare_conditionals(rp, exaggeration=EX); CONDS[tag] = m.conds
    m.conds = CONDS["m"]
    def takes(t, limit=220):
        if len(t) <= limit: return [t]
        res, cur = [], ""
        for s in re.split(r"(?<=[.?!;:])\s+", t):
            if len(cur) + len(s) + 1 > limit and cur: res.append(cur); cur = s
            else: cur = (cur + " " + s).strip()
        if cur: res.append(cur)
        fin = []
        for c in res:
            while len(c) > limit * 1.4:
                cut = c.rfind(", ", 0, limit)
                if cut < 40: break
                fin.append(c[:cut + 1]); c = c[cut + 2:]
            fin.append(c)
        return fin
    # 🔎 Every take is checked by speech recognition (Dec 15 2026: the owner heard "A sprinkler head." read twice):
    # a take that repeats words, adds words or drops many is recorded again (up to 5 tries, best one kept).
    # The same check gives each word's start time, so the reader can highlight the exact word being read.
    from faster_whisper import WhisperModel
    # Dec 19 2026 (quirk pass, owner: "minimize the quirks so less editing is needed"): small.en hears more exactly than
    # base.en, and its per-word confidence flags odd-sounding words (a mispronounced name, a strange "Okay,").
    asr = WhisperModel(os.environ.get("ASR_MODEL", "small.en"), device="cpu", compute_type="int8")
    norm = lambda x: re.sub(r"[^a-z0-9']", "", x.lower())
    # The recogniser writes numbers as digits ("2028", "2:40", "9th") while the book's speech text spells them out, so a
    # correct take looked wrong and was re-recorded (Dec 19 2026 trial). Digits are spelled out before comparing.
    ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
    TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
    ORD = {"one": "first", "two": "second", "three": "third", "five": "fifth", "eight": "eighth", "nine": "ninth", "twelve": "twelfth"}
    def n2w(n):
        if n < 20: return [ONES[n]]
        if n < 100: return [TENS[n // 10] + ("" if n % 10 == 0 else ONES[n % 10])]
        if n < 1000: return [ONES[n // 100], "hundred"] + (n2w(n % 100) if n % 100 else [])
        if 1100 <= n <= 2099 and not 2000 <= n <= 2009:     # years: nineteen fiftyeight, twenty twentyeight
            hi, lo = divmod(n, 100)
            return n2w(hi) + (["hundred"] if lo == 0 else (["oh"] + n2w(lo) if lo < 10 else n2w(lo)))
        if n < 1000000: return n2w(n // 1000) + ["thousand"] + (n2w(n % 1000) if n % 1000 else [])
        return [str(n)]
    def spell(word):
        wl = word.lower().strip()
        if not re.search(r"\d", wl): return [norm(wl)] if norm(wl) else []
        out = []
        for part in re.findall(r"\d+(?:st|nd|rd|th)?|[a-z']+", wl.replace(",", "")):
            m_ = re.match(r"(\d+)(st|nd|rd|th)?$", part)
            if not m_: out.append(norm(part)); continue
            ws = n2w(int(m_.group(1)))
            if m_.group(2):
                last = ws[-1]
                for k_ in sorted(ORD, key=len, reverse=True):
                    if last.endswith(k_): ws[-1] = last[:-len(k_)] + ORD[k_]; break
                else: ws[-1] = last[:-1] + "ieth" if last.endswith("y") else last + "th"
            out += ws
        # "2:40" -> two forty; "7:05" -> seven oh five; "8:00" -> eight
        if re.match(r"^\d{1,2}:\d{2}", wl):
            h, mi = wl.split(":")[0], re.sub(r"\D", "", wl.split(":")[1])[:2]
            out = n2w(int(h)) + ([] if mi == "00" else (["oh"] + n2w(int(mi)) if mi[0] == "0" else n2w(int(mi))))
        return [x for x in out if x]
    def check(w, text):
        sf.write("/tmp/take.wav", w, SR)
        segs, _ = asr.transcribe("/tmp/take.wav", language="en", word_timestamps=True, beam_size=1, vad_filter=False)
        segs = list(segs)
        aw, probs = [], []
        for sg in segs:
            for x in (sg.words or []):
                for tok in spell(x.word):      # "2028" → twenty twentyeight, "2:40" → two forty (Dec 19 2026)
                    aw.append((tok, x.start)); probs.append(x.probability)
        # respellings that only steer the voice (Dec 26 2026: "wownd" = wound, as in winding a clock; "redd" = past-tense read); the recogniser hears the real word
        SAY = {"wownd": "wound", "redd": "read"}
        tw = [SAY.get(norm(x), norm(x)) for x in text.split()]; tw = [x for x in tw if x]
        a = [x[0] for x in aw]
        import difflib
        sm = difflib.SequenceMatcher(None, tw, a, autojunk=False)
        match = sum(b.size for b in sm.get_matching_blocks())
        bad = 0.0
        for n in (2, 3, 4):   # a phrase heard more often than it is written = a repeat
            def grams(L): return [tuple(L[j:j + n]) for j in range(len(L) - n + 1)]
            tg = grams(tw); ag = grams(a)
            for g in set(ag):
                if len(g[0]) > 1 and ag.count(g) > tg.count(g): bad += 3
        # Speech the recogniser left out: whisper tends to drop a repeated phrase ("A sprinkler head. A sprinkler head."),
        # so voiced audio not covered by any recognised word counts as a repeat too (owner heard it again, Dec 16 2026).
        ends = [(x.start, x.end) for sg in segs for x in (sg.words or []) if norm(x.word)]
        fr = int(SR * 0.02); nf = len(w) // fr
        if nf:
            en = np.sqrt((w[:nf * fr].reshape(nf, fr) ** 2).mean(1)); voiced = en > max(0.012, float(np.percentile(en, 90)) * 0.12)
            cov = np.zeros(nf, bool)
            for s0, s1 in ends: cov[max(0, int((s0 - 0.2) / 0.02)):min(nf, int((s1 + 0.2) / 0.02) + 1)] = True
            if ends: cov[:max(0, int((ends[0][0] - 0.2) / 0.02))] = True   # lead-in breath isn't a repeat
            # only a solid stretch of speech counts (Dec 17 2026: breaths and word tails made nearly every take "off",
            # so every take was recorded five times): 0.45 s in a row between words, 0.6 s after the last word
            run, longest_mid, tail = 0, 0, 0
            last = int((ends[-1][1] + 0.2) / 0.02) if ends else 0
            for f_ in range(nf):
                if voiced[f_] and not cov[f_]: run += 1
                else:
                    if run: longest_mid = max(longest_mid, run) if f_ <= last else longest_mid
                    run = 0
            tail = run
            if longest_mid * 0.02 >= 0.45 or tail * 0.02 >= 0.6: bad += 3
        extra = len(a) - len(tw)
        if extra > max(2, len(tw) * 0.1): bad += extra
        bad += max(0, (len(tw) - match) - max(2, len(tw) * 0.15))   # many words missing
        # Short lines (Dec 18 2026, owner heard "Cindy said … Do", a noise before "I know.", "Cin — Cin"): one or two
        # words is where the voice model adds sounds, so up to 8 words every word must be heard once, nothing extra.
        if len(tw) <= 8:
            if extra > 0: bad += 3 * extra
            if match < len(tw): bad += 2 * (len(tw) - match)
        # A one- or two-word line must be one or two sounds, not more (Dec 18 2026: "Go." came out as "Go … go").
        if len(tw) <= 2 and nf:
            v2 = voiced.copy(); last_v = None
            for f_ in range(nf):
                if v2[f_]:
                    if last_v is not None and 0 < f_ - last_v - 1 <= 3: v2[last_v + 1:f_] = True
                    last_v = f_
            runs, r = [], 0
            for x in list(v2) + [False]:
                if x: r += 1
                else:
                    if r >= 3: runs.append(r)
                    r = 0
            if len(runs) > len(tw): bad += 3 * (len(runs) - len(tw))
        # unsure words (Dec 19 2026): a matched word the recogniser is unsure of usually sounds odd to a listener
        mp = [probs[blk.b + j] for blk in sm.get_matching_blocks() for j in range(blk.size)]
        for pr in mp:
            if pr < 0.45: bad += 2.0 if len(tw) <= 4 else 1.0
            elif pr < 0.65 and len(tw) <= 4: bad += 0.5
        LP[0] = min(mp) if mp else 0.0
        # each written word's start time (s): matched words from the recogniser, the rest spread between them
        st = [None] * len(tw)
        for blk in sm.get_matching_blocks():
            for j in range(blk.size): st[blk.a + j] = aw[blk.b + j][1]
        dur = len(w) / SR; known = [(-1, 0.0)] + [(j, t) for j, t in enumerate(st) if t is not None] + [(len(tw), dur)]
        for (j0, t0), (j1, t1) in zip(known, known[1:]):
            for j in range(j0 + 1, j1): st[j] = t0 + (t1 - t0) * (j - j0) / (j1 - j0)
        return bad, st, ends
    def trim(w, st, ends):
        """Cut the take to the words actually spoken (Dec 18 2026): drops noises before the first word and anything
        after the last (owner heard a noise before "I know." and "I"); short fades so the cut never clicks."""
        if not ends: return w, st
        a0 = max(0, int((ends[0][0] - 0.12) * SR)); a1 = min(len(w), int((ends[-1][1] + 0.3) * SR))
        # Dec 18 2026 (owner heard "Cindy said … Doooo" all through Book Two): the recogniser stretches the last word's
        # end over a hum the voice model adds after it, so also go by the sound itself — from the last word's start, the
        # word ends at the first 0.15 s of quiet; anything after that is dropped. Likewise a separate sound before the
        # first word.
        fr = int(SR * 0.01); nf = len(w) // fr
        if nf:
            vo = np.sqrt((w[:nf * fr].reshape(nf, fr) ** 2).mean(1)) > 0.006   # Dec 20 2026: soft word endings ("Mikey.", "four.") fell under 0.010
            f = int(ends[-1][0] * 100); q = 0
            while f < nf:
                q = 0 if vo[f] else q + 1
                if q >= 22: a1 = min(a1, (f - 22 + 1) * fr + int(0.18 * SR)); break
                f += 1
            g = max(0, int(ends[0][0] * 100) - 1); q = 0
            while g > 0 and vo[g]: g -= 1
            h = g
            while h > 0 and not vo[h]: h -= 1
            if g - h >= 10: a0 = max(a0, (g + 1) * fr - int(0.1 * SR))
        a1 = max(a1, min(len(w), int((ends[-1][0] + 0.28) * SR)))   # never cut into the last word (Dec 19 2026)
        if a1 - a0 < int(0.2 * SR): return w, st
        w = w[a0:a1].copy(); f = min(len(w) // 4, int(0.012 * SR))
        if f > 1: w[:f] *= np.linspace(0, 1, f, dtype=np.float32); w[-f:] *= np.linspace(1, 0, f, dtype=np.float32)
        return w, [max(0.0, x - a0 / SR) for x in st]
    LP = [1.0]; SEEDKEY = [0]
    CARRIERS = ["And then the room went quiet.", "That was all there was to it."]
    def carrier_take(text, seed):
        """Short lines (Dec 19 2026: nearly every "sounds weird" line in Book Two was one to four words — "Okay,",
        "Yes,", "Name them."): say the line with a plain carrier sentence after it in the same voice, then keep only
        the line's own words, cut at the quietest point before the carrier begins."""
        torch.manual_seed(seed)
        full = text + " " + CARRIERS[seed % len(CARRIERS)]
        w = m.generate(full, exaggeration=(0.4 if cur_i in CALM else EX), cfg_weight=(0.5 if cur_i in CALM else CFG)).squeeze(0).numpy().astype(np.float32)
        sf.write("/tmp/take.wav", w, SR)
        segs, _ = asr.transcribe("/tmp/take.wav", language="en", word_timestamps=True, beam_size=1, vad_filter=False)
        ws = [x for sg in segs for x in (sg.words or []) if norm(x.word)]
        n = len([x for x in text.split() if norm(x)])
        if len(ws) < n + 2: return None
        # Dec 20 2026 (owner, Book Three: "Tuesday,", "Understood.", "Priya." written but not spoken): looking from 0.2 s
        # after the last word's START let the cut land inside the word (a stop like the d of "Understood" is quiet);
        # now the cut can only come after the word has ended
        lo, hi = int((ws[n - 1].end + 0.05) * SR), int(ws[n].start * SR)
        if hi - lo < int(0.04 * SR): return None
        fr = int(SR * 0.01); e = [float(np.sqrt((w[i:i + fr] ** 2).mean())) for i in range(lo, hi - fr, fr)]
        if not e: return None
        cut = lo + int(np.argmin(e)) * fr
        if min(e) > 0.02: return None            # no real pause before the carrier: words run together
        return w[:cut + fr]
    def say(text):
        want = max(0.6, len(text.split()) / 2.6); best = None
        nw = len([x for x in text.split() if norm(x)]); short = nw <= 4
        base_seed = 4321 + SEED * 1009 + SEEDKEY[0] * 131   # every line its own seeds (one bad take can't repeat 40 times)
        tries = 8 if short else 5
        for tr in range(tries):
            if short and tr % 2 == 1:
                w = carrier_take(text, base_seed + tr * 77)
                if w is None: continue
            else:
                torch.manual_seed(base_seed + tr * 77)
                w = m.generate(text, exaggeration=(0.4 if cur_i in CALM else EX), cfg_weight=(0.5 if cur_i in CALM else CFG)).squeeze(0).numpy().astype(np.float32)
            d = len(w) / SR
            hi = want * 1.9 + 1.5 if nw > 4 else want * 1.6 + 0.8   # a 1–4 word line can't run long
            if not (want * 0.45 <= d <= hi): bad, st, ends = 99.0, None, []; LP[0] = 0.0
            else: bad, st, ends = check(w, text)
            if st is not None:
                # Dec 20 2026 (owner, Book Three: words cut off at the end of lines, "metformin.", "reverted.", a missing
                # half sentence): the take was checked before trimming, so a bad trim was never caught. Check the trimmed
                # take too and keep the untrimmed one if trimming made it worse.
                w2, st2 = trim(w, st, ends); lp = LP[0]
                if len(w2) < len(w):
                    bad2, _s, _e = check(w2, text)
                    if bad2 <= bad: w, st, bad = w2, st2, bad2
                    else: LP[0] = lp; print("trim lost words, kept untrimmed:", "item", cur_i, bad, "->", bad2, flush=True)
                else: w, st = w2, st2
            if best is None or bad < best[0]: best = (bad, w, st, LP[0])
            # a long line keeps its first clean take; a short line records at least 4 and keeps the best
            if bad == 0 and (not short or tr >= 3): break
        if best[0] > 0: print("still off:", k, "item", cur_i, "score", best[0], flush=True)
        QUAL.append((best[0], best[3]))
        w = best[1]; st = best[2]
        if st is None: st = [len(w) / SR * j / max(1, nw) for j in range(nw)]
        return w, st
    gap = lambda s: np.zeros(int(SR * s), dtype=np.float32)
    parts, pos, meta = [], 0, []
    def add(a):
        global pos
        parts.append(a); pos += len(a)
    for cur_i in CH[k]:
        s, kind, t = items[cur_i]
        if kind == 'break': add(gap(1.3)); continue
        rec = {"i": cur_i, "t0": round(pos / SR * 1000), "w": []}; QUAL = []
        segs = t if isinstance(t, list) else [["m", t]]
        for si_, (voice, seg) in enumerate(segs):
            m.conds = CONDS.get(voice, CONDS["m"])
            if si_: add(gap(0.15))
            for j, c in enumerate(takes(seg)):
                if j: add(gap(0.2))
                SEEDKEY[0] = cur_i * 7 + si_ * 3 + j
                w, st = say(c); base = pos
                rec["w"] += [round((base / SR + x) * 1000) for x in st]
                add(w)
        m.conds = CONDS["m"]
        rec["q"] = [round(max(q[0] for q in QUAL), 2), round(min(q[1] for q in QUAL), 3)] if QUAL else [0, 1]
        meta.append(rec)
        add(gap(1.3 if kind == 'head' else 0.5))
        print(k, cur_i, flush=True)
    sf.write(os.path.join(out, "chunk%03d.wav" % k), np.concatenate(parts), SR)
    json.dump({"story": items[CH[k][0]][0], "items": meta}, open(os.path.join(out, "chunk%03d.json" % k), "w"))
def review(d, out):
    """review.json (Dec 19 2026): the lines the checker was least sure of — leftover problems after all the tries and
    the least confident words — so the owner checks a short list instead of listening to the whole book for quirks."""
    rows = []
    for k in range(len(CH)):
        p = os.path.join(d, "chunk%03d.json" % k)
        if not os.path.exists(p): continue
        for r in json.load(open(p)).get("items", []):
            if "q" in r: rows.append({"i": r["i"], "score": r["q"][0], "minp": r["q"][1]})
    rows.sort(key=lambda r: (-r["score"], r["minp"]))
    json.dump(rows[:40], open(os.path.join(out, "review.json"), "w"))
if mode == 'assemble' and ONLY:
    d, out = sys.argv[3], sys.argv[4]; os.makedirs(out, exist_ok=True); times = {}
    for k, i in enumerate(ONLY):
        w, SR = sf.read(os.path.join(d, "chunk%03d.wav" % k), dtype="float32")
        sf.write(os.path.join(out, "item%04d.wav" % i), w, SR)
        for r in json.load(open(os.path.join(d, "chunk%03d.json" % k))).get("items", []): times[str(r["i"])] = {"s": items[i][0], "t0": r["t0"], "w": r["w"]}
    json.dump(times, open(os.path.join(out, "times.json"), "w")); review(d, out); sys.exit(0)
if mode == 'assemble':
    d, out = sys.argv[3], sys.argv[4]; os.makedirs(out, exist_ok=True)
    titles = json.load(open(os.path.join(os.path.dirname(sp), "titles.json")))
    _al = os.path.join(os.path.dirname(sp), "album.json")
    ALBUM = json.load(open(_al)) if os.path.exists(_al) else "Murder at The Village"
    by, times, off = {}, {}, {}
    for k in range(len(CH)):
        w, SR = sf.read(os.path.join(d, "chunk%03d.wav" % k), dtype="float32")
        st = items[CH[k][0]][0]; o = off.get(st, 0)
        mt = json.load(open(os.path.join(d, "chunk%03d.json" % k)))
        for r in mt.get("items", []):   # item index -> start and word starts (ms) in that story's file
            times[str(r["i"])] = {"s": st, "t0": r["t0"] + o, "w": [x + o for x in r["w"]]}
        off[st] = o + round(len(w) / SR * 1000)
        by.setdefault(st, []).append(w)
    json.dump(times, open(os.path.join(out, "times.json"), "w")); review(d, out)
    full = []
    # Story keys are normally indexes into titles; a podcast dispatch (Dec 24 2026) used the story's name instead.
    if isinstance(titles, str): titles = [titles]
    names = [k for k in by if not isinstance(k, int)]
    for j, k in enumerate(sorted(names, key=str)):
        titles = list(titles) + [k]; by[len(titles) - 1 + 10000] = by.pop(k)
    if names:
        by = {i: by[k] for i, k in enumerate(sorted(by))}; titles = titles[-len(by):] if len(titles) >= len(by) else (titles + ["Part"] * len(by))[:len(by)]
    for s in sorted(by):
        a = np.concatenate(by[s]); full += [a, np.zeros(int(SR * 2), dtype=np.float32)]
        sf.write("/tmp/s.wav", a, SR)
        name = "%02d %s.mp3" % (s + 1, titles[s])
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", "/tmp/s.wav", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k",
                        "-metadata", "title=" + titles[s], "-metadata", "album=" + ALBUM, "-metadata", "track=%d" % (s + 1),
                        os.path.join(out, name)], check=True)
    sf.write("/tmp/full.wav", np.concatenate(full), SR)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", "/tmp/full.wav", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "48k",
                    "-metadata", "title=" + ALBUM, os.path.join(out, ALBUM + " (full).mp3")], check=True)
