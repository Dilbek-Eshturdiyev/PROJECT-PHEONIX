#!/bin/bash
# build.sh [workers] -> out/phoenix-explainer.mp4 (1080p 120 fps, silent, for the site) + 720p 60 fps copy + poster + out/cues.json
# Sound is added afterwards with ./mux-sfx.sh once the effects exist (cue times are in cues.json / SFX-CUES.md).
set -e
cd "$(dirname "$0")"
WK=${1:-4}; FPS=120
export NODE_PATH=${NODE_PATH:-$(npm root -g)}
mkdir -p frames out
[ -f frames/s150.jpg ] || ffmpeg -loglevel error -y -i ../../frontend/assets/res/slovo-demo.mp4 -vf "crop=480:356:0:0" -q:v 2 frames/s%03d.jpg
node render.js cues out/cues.json
N=$(node -e "console.log(Math.round(require('./out/cues.json').duration*$FPS))")
mkdir -p fr
CH=$(( (N + WK - 1) / WK ))
for i in $(seq 0 $((WK-1))); do node render.js $FPS fr $((i*CH)) $(((i+1)*CH)) & done
wait
ffmpeg -y -hide_banner -loglevel error -framerate $FPS -i fr/f%06d.jpg -an \
  -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -profile:v high -level 5.2 -tune animation -g 240 -movflags +faststart out/phoenix-explainer.mp4
ffmpeg -y -hide_banner -loglevel error -i out/phoenix-explainer.mp4 -vf "fps=60,scale=1280:-2" -an -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -tune animation -movflags +faststart out/phoenix-explainer-720p.mp4
ffmpeg -y -hide_banner -loglevel error -i fr/f$(printf %06d $((FPS*39+60))).jpg -vf scale=1280:-2 -q:v 4 out/phoenix-explainer-poster.jpg
rm -rf fr
node -e "const c=require('./out/cues.json');const f=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0');console.log('# SFX joylari\n\nHar qator: qaysi soniyada qanday tovush kerak. Tovushlarni tayyorlagach \`./mux-sfx.sh\` bilan videoga qo\'shiladi.\n\n| Vaqt | Tur | Nima bo\'layapti |\n|---|---|---|');c.cues.forEach(x=>console.log('| '+f(x.t)+' | '+x.type+' | '+x.note+' |'))" > SFX-CUES.md
ls -la out/
