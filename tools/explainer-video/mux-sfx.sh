#!/bin/bash
# mux-sfx.sh sound.wav|mp3 [in.mp4] [out.mp4] -> puts a finished soundtrack onto the silent video (video is copied, not re-encoded)
set -e
cd "$(dirname "$0")"
S=$1; IN=${2:-out/phoenix-explainer.mp4}; OUT=${3:-out/phoenix-explainer-sound.mp4}
ffmpeg -y -hide_banner -loglevel error -i "$IN" -i "$S" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT"
echo "$OUT"
