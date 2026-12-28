# Ten Years Out mix: vc/item####.wav at tl.json times + dark/light beds by mood + stings -> mix.wav (-19 LUFS)
import json, os, sys, subprocess, numpy as np, wave
EP = sys.argv[1]; os.chdir(EP)
exec(open('script.py').read()); TL = json.load(open('tl.json')); END = TL['end']; SR = 48000; N = int(END * SR) + SR
def rd(f):
    w = wave.open(f); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    return x.reshape(-1, w.getnchannels())
voice = np.zeros(N, np.float32)
for ln in TL['lines']:
    x = rd('vc/item%04d.wav' % ln['i'])[:, 0]; s = int(ln['t'] * SR); voice[s:s + len(x)] += x[:N - s]
def bed(src, lufs):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-stream_loop', '-1', '-i', src, '-t', f'{END + 1:.2f}', '-af', f'loudnorm=I={lufs}:TP=-3', '-ar', str(SR), '-ac', '2', '_' + src], check=True)
    x = rd('_' + src); out = np.zeros((N, 2), np.float32); out[:min(N, len(x))] = x[:N]; return out
dark = bed('dark.wav', -21); light = bed('light.wav', -23)
# mood envelope per segment start, 2.5 s crossfades; brief silence of music is never used
moods = np.zeros(N, np.float32)  # 1 = dark, 0 = light
segs = []
prev = None
for ln in TL['lines']:
    v = L[ln['i']][1]
    if v != prev: segs.append((max(0, ln['t'] - 0.3), ln['mood'])); prev = v
for k, (t0, m) in enumerate(segs):
    t1 = segs[k + 1][0] if k + 1 < len(segs) else END + 1
    moods[int(t0 * SR):int(t1 * SR)] = 1.0 if m == 'dark' else 0.0
K = int(2.5 * SR); c = np.concatenate([[0], np.cumsum(np.pad(moods.astype(np.float64), (K // 2, K - K // 2), 'edge'))]); moods = ((c[K:K + N] - c[:N]) / K).astype(np.float32)
music = dark * np.sqrt(moods)[:, None] + light * np.sqrt(1 - moods)[:, None]
# stings: low boom + reverse swell at each chapter card and the title, boom at the end card
def boom(at, amp=0.5):
    s = int(at * SR); m = min(N - s, int(3.0 * SR)); tt = np.arange(m) / SR
    b = amp * np.sin(2 * np.pi * (32 + 50 * np.exp(-tt * 5)) * tt) * np.exp(-tt * 1.6)
    rng = np.random.default_rng(int(at)); nz = rng.standard_normal(m) * np.exp(-tt * 3) * 0.05
    music[s:s + m, 0] += b + nz; music[s:s + m, 1] += b + nz * 0.9
def swell(at, dur=1.6, amp=0.12):
    s = int((at - dur) * SR); m = int(dur * SR); tt = np.arange(m) / SR
    rng = np.random.default_rng(int(at * 7)); nz = rng.standard_normal(m)
    nz = np.convolve(nz, np.ones(30) / 30, 'same') * (tt / dur) ** 2.5 * amp
    music[s:s + m, 0] += nz; music[s:s + m, 1] += nz
for ln in TL['lines']:
    v = L[ln['i']][1]
    if v[0] in ('chapter', 'title', 'end') and (ln['i'] == 0 or L[ln['i'] - 1][1] != v):
        swell(ln['t'] - 0.3); boom(ln['t'] - 0.3, 0.55 if v[0] != 'end' else 0.7)
# fade out music at the end, fade in at the start
fe = int((END - 3) * SR); music[fe:] *= np.linspace(1, 0, N - fe)[:, None]
music[:int(1.5 * SR)] *= np.linspace(0, 1, int(1.5 * SR))[:, None]
def wr(f, x):
    x = np.clip(x, -1, 1); w = wave.open(f, 'wb'); w.setnchannels(x.shape[1] if x.ndim > 1 else 1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x * 32767).astype(np.int16).tobytes())
wr('_voice.wav', voice)
# Dec 27 2026 (owner: a noise "like a tape recorder being stopped" after sentences; too loud): no fast sidechain pumping.
# The music dips smoothly (about 7 dB) while the voice talks and comes back slowly, over pauses of 1.5 s or more only.
act = np.abs(voice) > 0.01; W = int(0.05 * SR); blk = act[:N // W * W].reshape(-1, W).any(1).astype(np.float32)
hold = int(1.5 / 0.05); on = np.convolve(blk, np.ones(hold), 'full')[:len(blk)] > 0   # stays ducked until 1.5 s of silence
g = np.where(on, 0.45, 1.0).astype(np.float32); a = np.empty_like(g); a[0] = g[0]
for k in range(1, len(g)): a[k] = a[k - 1] + (g[k] - a[k - 1]) * (0.35 if g[k] < a[k - 1] else 0.04)   # down in ~0.15 s, up in ~1.2 s
env = np.repeat(a, W); env = np.pad(env, (0, N - len(env)), 'edge')
wr('_music.wav', music * 0.75 * env[:, None])
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '_music.wav', '-i', '_voice.wav', '-filter_complex',
    '[1:a]aformat=channel_layouts=stereo[vs];[0:a][vs]amix=inputs=2:normalize=0,loudnorm=I=-19:TP=-2:LRA=11[o]',
    '-map', '[o]', '-ar', '48000', 'mix.wav'], check=True)
print('mix done')
