#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
python - "$dir" <<'PY'
import sys,json
from PIL import Image
from pathlib import Path
d=Path(sys.argv[1])
src=Image.new('RGB',(100,60),'white')
src.paste((21,21,21),(30,10,70,20))
src.paste((170,170,170),(25,20,75,50))
src.paste((43,43,43),(75,30,90,50))
src.putpixel((4,4),(7,7,7))
src.save(d/'source.png')
parts={}
for name,box,color,z in [('face',[25,30,75,70],180,.4),('front hair',[30,30,70,40],0,.2),('handwear-l',[70,50,90,70],40,.6)]:
 x,y,r,b=box
 Image.new('RGBA',(r-x,b-y),(color,color,color,255)).save(d/(name+'.png'))
 parts[name]=dict(tag=name,xyxy=box,depth_median=z)
(d/'info.json').write_text(json.dumps(dict(frame_size=[100,100],parts=parts)))
PY
./manga parts "$dir/p.json" "$dir" "$dir/source.png"
./manga preview "$dir/p.json" "$dir/frame.png"
python - "$dir" <<'PY'
import json,sys
from PIL import Image
d=sys.argv[1]
p=json.load(open(d+'/p.json'))
layers=p['layers']
by_id={l['id']:l for l in layers}
def parent(name):
 return by_id[next(l['parent'] for l in layers if l['name']==name)]['name']
assert parent('face')=='head'
assert parent('front hair')=='head'
assert parent('handwear-l') in ('leftElbow','leftArm')
im=Image.open(d+'/frame.png')
assert im.size==(100,60)
assert [im.getpixel((x,y))[0] for x,y in [(5,5),(50,15),(50,25),(80,40)]]==[255,21,170,43]
assert im.tobytes()==Image.open(d+'/source.png').convert('RGBA').tobytes()
assert layers[-1]['name']=='Background'
PY
./manga import "$dir/mesh.json" "$dir/front hair.png"
./manga key "$dir/mesh.json" 0 0 bend 0 linear
./manga key "$dir/mesh.json" 0 100 bend 20
./manga preview "$dir/mesh.json" "$dir/off.png" 50
./manga mesh "$dir/mesh.json" 0 on
./manga preview "$dir/mesh.json" "$dir/on.png" 50
python - "$dir" <<'PY'
from PIL import Image
import sys
d=sys.argv[1]
a,b=[Image.open(d+'/'+n+'.png') for n in ('off','on')]
assert a.getpixel((4,9))==(0,0,0,255)
assert b.getpixel((4,9))==(255,255,255,255)
assert b.getpixel((4,0))==(0,0,0,255)
PY
