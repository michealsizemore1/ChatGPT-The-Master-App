#!/usr/bin/env python3
"""Assemble a podcast episode: theme intro under the cold open, the recorded lines with short gaps,
a short theme sting before each segment line, and the theme back for the outro.
usage: pod_assemble.py ITEMS_DIR THEME.mp3 OUT.mp3 [sting_indices comma list] [intro_lines]"""
import sys, subprocess, numpy as np, soundfile as sf, os

SR = 44100

def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()

def fade(a, fin, fout):
    n = len(a); fi = min(int(fin * SR), n); fo = min(int(fout * SR), n)
    if fi: a[:fi] *= np.linspace(0, 1, fi)[:, None]
    if fo: a[n - fo:] *= np.linspace(1, 0, fo)[:, None]
    return a

def main():
    d, theme_p, out = sys.argv[1], sys.argv[2], sys.argv[3]
    stings = set(int(x) for x in sys.argv[4].split(",") if x) if len(sys.argv) > 4 else set()
    intro_lines = int(sys.argv[5]) if len(sys.argv) > 5 else 3
    items = sorted(f for f in os.listdir(d) if f.startswith("item") and f.endswith(".wav"))
    theme = load(theme_p)
    lines = [load(os.path.join(d, f)) for f in items]
    pieces = []   # (start_sample, array, gain)
    t = 0
    # Intro: theme at full for 5 s, voices start at 4 s over a ducked theme
    th = fade(theme.copy(), 0.05, 3.0)
    env = np.ones(len(th)); duck_at, duck_len = int(4.0 * SR), int(1.2 * SR)
    env[duck_at:duck_at + duck_len] = np.linspace(1, 0.22, duck_len); env[duck_at + duck_len:] = 0.22
    pieces.append((0, th * env[:, None] * 0.8))
    t = int(4.0 * SR)
    intro_end = None; starts = []
    for i, a in enumerate(lines):
        if i in stings:
            if intro_end is None: intro_end = t
            t += int(0.35 * SR)
            st = fade(theme[int(2 * SR):int(5.5 * SR)].copy(), 0.15, 1.2) * 0.6
            pieces.append((t, st)); t += len(st) - int(0.6 * SR)
        pieces.append((t, a)); starts.append(round(t / SR, 3))
        t += len(a) + int(0.38 * SR)
        if i == intro_lines - 1 and intro_end is None:
            intro_end = t
    # cut the intro theme where the cold open ends (fade over 2 s)
    s0, a0 = pieces[0]; cut = max(int(6 * SR), intro_end or 0)
    if cut < len(a0):
        a0 = a0[:cut].copy(); fade(a0, 0, 2.0); pieces[0] = (0, a0)
    # Outro: theme fades in under the last line and plays out
    out_th = fade(theme.copy(), 2.5, 4.0) * 0.8
    start = t - int(1.5 * SR)
    pieces.append((start, out_th))
    total = max(s + len(a) for s, a in pieces) + int(0.5 * SR)
    mix = np.zeros((total, 2), np.float32)
    for s, a in pieces: mix[s:s + len(a)] += a
    peak = np.abs(mix).max()
    if peak > 0.98: mix *= 0.98 / peak
    tmp = out + ".wav"; sf.write(tmp, mix, SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "44100",
                    "-c:a", "libmp3lame", "-b:a", "128k", out], check=True)
    os.remove(tmp)
    # line start times (s) for the video version (Dec 25 2026): OUT.times.json {starts, end, total}
    import json; json.dump({"starts": starts, "end": round(t / SR, 3), "total": round(total / SR, 3)}, open(os.path.splitext(out)[0] + ".times.json", "w"))
    print(out, round(total / SR, 1), "s")

main()
