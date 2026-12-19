#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
p=$dir/demo.json
python tests/sample.py "$dir/art.png"
./manga import "$p" "$dir/art.png"
mask='[[145,70],[165,70],[165,100],[145,100]]'
./manga split "$p" 0 Patch "$mask"
./manga clone "$p" 1 110 0 "$mask"
python - "$p" <<'PY'
import sys,json,base64,io
from PIL import Image
l=json.load(open(sys.argv[1]))['layers'][1]
def pixel(src):
 return Image.open(io.BytesIO(base64.b64decode(src.split(',')[1]))).getpixel((150,85))
assert pixel(l['src'])==(255,255,255,255)
assert pixel(l['original']['src'])==(0,0,0,255)
PY
./manga restore "$p" 1
ffmpeg -loglevel error -f lavfi -i "aevalsrc=sin(440*2*PI*t)*lt(mod(t\,0.4)\,0.05):d=1.1" "$dir/drums.wav"
./manga audio "$p" "$dir/drums.wav"
./manga sync "$p" 0
./manga settings "$p" 500 30 1080
./manga render "$p" "$dir/audio.mp4"
ffprobe -v error -select_streams a -show_entries stream=codec_name "$dir/audio.mp4" |grep aac
python - "$p" <<'PY'
import json,sys
p=json.load(open(sys.argv[1]))
assert p['audio']['beats']==[0,400,800],p['audio']['beats']
assert len(p['layers'][0]['tracks']['y'])==8
PY
python - "$dir" <<'PY'
from PIL import Image
import sys
Image.new("RGB",(320,180),(60,60,60)).save(sys.argv[1]+"/other.png")
PY
./manga import "$dir/other.json" "$dir/other.png"
./manga append "$p" "$dir/other.json" 200
for t in 200 500 550 700;do ./manga preview "$p" "$dir/$t.png" "$t";done
python - "$dir" <<'PY'
from PIL import Image
import sys
for t,value in [(200,255),(500,0),(550,30),(700,60)]:
 pixel=Image.open(f"{sys.argv[1]}/{t}.png").getpixel((1,1))
 assert pixel==(value,value,value,255),(t,pixel)
PY
