#!/bin/bash
# Re-sings a song's vocals in another voice (Dec 24 2026, owner: "take the male narrator's voice from the books"):
# Demucs splits vocals / band, Seed-VC (singing model, f0-conditioned, zero-shot from a 12-s reference) converts the
# vocals, ffmpeg mixes them back.  voice.sh SONG.wav REF.wav OUT.wav   (runs in the /tmp/vcenv venv)
set -e
S="$1"; REF="$2"; OUT="$3"; W=/tmp/vcw/$(basename "$S" .wav); mkdir -p "$W"
. /tmp/vcenv/bin/activate
python -m demucs -q --two-stems=vocals -n htdemucs -o "$W/sep" "$S"
D=$(dirname "$(find "$W/sep" -name vocals.wav | head -1)")
cd /tmp/seedvc
python inference.py --source "$D/vocals.wav" --target "$REF" --output "$W/vc" --diffusion-steps 30 \
  --length-adjust 1.0 --inference-cfg-rate 0.7 --f0-condition True --auto-f0-adjust False --semi-tone-shift 0 --fp16 False
V=$(ls -t "$W"/vc/*.wav | head -1)
ffmpeg -v error -y -i "$V" -i "$D/no_vocals.wav" -filter_complex \
  "[0]aresample=44100,highpass=f=90,volume=1.05[a];[1]aresample=44100[b];[a][b]amix=inputs=2:normalize=0,alimiter=limit=0.95" "$OUT"
