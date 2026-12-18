"""Builds one voice sample per character for the audiobooks (Dec 18 2026, owner: "different voices for each character,
even those with one line … if the person is old the voice should reflect"). DIR/voices.json = {tag: [kokoro voice,
semitones, tempo, vibrato]}; writes DIR/ref_<tag>.wav (12 s, the same clip ref.py makes, then shifted in pitch/tempo;
older people get a lower, slower voice with a slight tremor). Chatterbox then clones each one with the narrator's
expressive settings, so every character keeps the same inflection.  python voices.py DIR"""
import json, os, subprocess, sys
d = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__))
V = json.load(open(os.path.join(d, "voices.json"))) if os.path.exists(os.path.join(d, "voices.json")) else {}
for tag, (voice, st, tempo, vib) in V.items():
    raw = os.path.join(d, "raw_%s.wav" % tag)
    subprocess.run([sys.executable, os.path.join(here, "ref.py"), raw, voice], check=True)
    r = 2 ** (st / 12.0)
    af = "asetrate=%d,aresample=24000,atempo=%.4f" % (round(24000 * r), tempo / r)
    if vib: af += ",vibrato=f=5.5:d=%.3f" % (0.04 * vib)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "24000", "-ac", "1", os.path.join(d, "ref_%s.wav" % tag)], check=True)
    os.remove(raw); print("voice", tag, voice, st, tempo, vib)
