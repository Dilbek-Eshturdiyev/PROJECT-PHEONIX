#!/bin/bash
# sheet.sh out.jpg t1 t2 ... -> contact sheet (3 columns) of stills, for checking
O=$1; shift; D=$(mktemp -d); export NODE_PATH=$(npm root -g)
node "$(dirname "$0")/render.js" stills $D "$@"
i=0; for t in "$@"; do ffmpeg -loglevel error -y -i $D/t$t.jpg -vf "scale=640:360,drawtext=text='$t':x=8:y=8:fontsize=22:fontcolor=black:box=1:boxcolor=yellow" $D/n$(printf %03d $i).jpg; i=$((i+1)); done
ffmpeg -loglevel error -y -pattern_type glob -i "$D/n*.jpg" -vf "tile=3x$(( ($#+2)/3 ))" -frames:v 1 $O; rm -rf $D
