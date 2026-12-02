#!/bin/sh
# Собрать ролик из кадров video/frames/ (их пишет /?demo&level=N&hook=…&lang=…).
# sh tools/make-video.sh <имя> [mute]  →  video/<имя>.mp4 (1080×1920, 30 к/с, с тихой музыкой игры)
set -e
cd "$(dirname "$0")/.."
NAME=${1:-uzelki-demo}
FR=$(python3 -c "import json;print(json.load(open('video/frames/done.json'))['frames'])")
DUR=$(python3 -c "print(round($FR/30, 2))")
FADE=$(python3 -c "print(max(0, round($FR/30 - 1.5, 2)))")
if [ "$2" = "mute" ]; then
  ffmpeg -y -loglevel error -framerate 30 -i video/frames/%05d.jpg -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart "video/$NAME.mp4"
else
  # музыка игры тихо (−14 дБ), затихает в последние 1,5 с
  ffmpeg -y -loglevel error -framerate 30 -i video/frames/%05d.jpg -i public/sounds/music.mp3 \
    -filter_complex "[1:a]volume=-14dB,afade=t=in:d=0.6,afade=t=out:st=$FADE:d=1.5,atrim=0:$DUR[a]" \
    -map 0:v -map "[a]" -c:v libx264 -pix_fmt yuv420p -crf 18 -c:a aac -b:a 128k -shortest -movflags +faststart "video/$NAME.mp4"
fi
echo "video/$NAME.mp4 — $DUR с"
