#!/bin/bash
# build.sh [workers] -> out/phoenix-explainer.mp4 (1080p 120 fps, for the site) + out/phoenix-explainer-720p.mp4 (60 fps) + poster
set -e
cd "$(dirname "$0")"
WK=${1:-4}; FPS=120
export NODE_PATH=${NODE_PATH:-$(npm root -g)}
mkdir -p frames out
[ -f frames/s150.jpg ] || ffmpeg -loglevel error -y -i ../../frontend/assets/res/slovo-demo.mp4 -vf "crop=480:356:0:0" -q:v 2 frames/s%03d.jpg
node render.js cues out/cues.json
python3 audio.py out/cues.json out/sound.wav
N=$(node -e "console.log(Math.round(require('./out/cues.json').duration*$FPS))")
mkdir -p fr
CH=$(( (N + WK - 1) / WK ))
for i in $(seq 0 $((WK-1))); do node render.js $FPS fr $((i*CH)) $(((i+1)*CH)) & done
wait
ffmpeg -y -hide_banner -loglevel error -framerate $FPS -i fr/f%06d.jpg -i out/sound.wav -map 0:v -map 1:a -shortest \
  -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -profile:v high -level 5.2 -tune animation -g 240 \
  -c:a aac -b:a 160k -movflags +faststart out/phoenix-explainer.mp4
ffmpeg -y -hide_banner -loglevel error -i out/phoenix-explainer.mp4 -vf "fps=60,scale=1280:-2" -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -tune animation \
  -c:a aac -b:a 128k -movflags +faststart out/phoenix-explainer-720p.mp4
ffmpeg -y -hide_banner -loglevel error -i fr/f$(printf %06d $((FPS*104))).jpg -vf scale=1280:-2 -q:v 4 out/phoenix-explainer-poster.jpg
rm -rf fr
ls -la out/
