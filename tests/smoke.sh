#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
p=$dir/test.json
python tests/sample.py "$dir/Background.png"
./manga import "$p" "$dir/Background.png"
./manga split "$p" 0 face '[[100,30],[225,30],[225,150],[100,150]]'
./manga preview "$p" "$dir/rest.png"
python - "$dir" <<'PY'
from PIL import Image,ImageChops
import sys
a,b=[Image.open(sys.argv[1]+'/'+s+'.png').convert('RGB') for s in ['Background','rest']]
assert ImageChops.difference(a,b).getbbox() is None
PY
./manga rig "$p"
./manga list "$p"
./manga key "$p" 3 0 x 0
./manga key "$p" 3 200 x 40
./manga ease "$p" 3 0 x linear
./manga preview "$p" "$dir/mid.png" 100
python - "$dir" <<'PY'
from PIL import Image
import sys
a=Image.open(sys.argv[1]+'/mid.png')
assert a.getpixel((225,90))==(0,0,0,255) and a.getpixel((115,90))==(255,255,255,255)
PY
./manga check "$p"
for h in 1080 1440 2160; do
  ./manga settings "$p" 100 30 "$h"
  ./manga render "$p" "$dir/$h.mp4"
  ffprobe -v error -show_entries stream=width,height,nb_frames,r_frame_rate "$dir/$h.mp4"
done
ffmpeg -loglevel error -f lavfi -i sine=duration=0.2 "$dir/a.wav"
./manga settings "$p" 200 60 1080
./manga render "$p" "$dir/sound.mp4" "$dir/a.wav"
ffprobe -v error -show_entries stream=codec_name,r_frame_rate,nb_frames "$dir/sound.mp4"
