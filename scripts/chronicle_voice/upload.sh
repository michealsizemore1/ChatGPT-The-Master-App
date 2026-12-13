#!/bin/bash
# Uploads one recording (mp3 + json) to its release: d### → chronicle-voice-1-days, r### → chronicle-voice-1-recaps.
set -e; dir="$1"; name="$2"
case "$name" in d*) tag=chronicle-voice-1-days;; *) tag=chronicle-voice-1-recaps;; esac
for i in 1 2 3 4; do gh release upload "$tag" "$dir/$name.mp3" "$dir/$name.json" --clobber -R "$GITHUB_REPOSITORY" && break; sleep $((i*15)); done
rm -f "$dir/$name.mp3" "$dir/$name.json"
