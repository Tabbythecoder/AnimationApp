#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
cli=${MANGA_CLI:-./manga}
project="$dir/project.json"
run_command(){
  if [[ $cli == *.AppImage ]];then "$cli" --cli "$@";else "$cli" "$@";fi
}
ffmpeg -v error -f lavfi -i color=white:s=320x180 -vf 'drawbox=x=110:y=40:w=100:h=100:c=black:t=fill' -frames:v 1 "$dir/Background.png"
run_command import "$project" "$dir/Background.png"
run_command split "$project" 0 face '[[100,30],[225,30],[225,150],[100,150]]'
run_command mask "$project" 0 "$dir/mask.png"
run_command preview "$project" "$dir/rest.png"
run_command suggest "$project" 0 160 136
run_command pivot "$project" 0 160 136
run_command rig "$project"
run_command list "$project"
run_command key "$project" 3 0 x 0 linear
run_command key "$project" 3 200 x 40
run_command preview "$project" "$dir/mid.png" 100
run_command check "$project"
node --input-type=module - "$dir" <<'JS'
import {decode} from "./src/pixels.js"
import fs from "node:fs"
import assert from "node:assert/strict"
const read=name=>decode(fs.readFileSync(process.argv[2]+"/"+name+".png")).data
const pixel=(d,x,y,k=0)=>d[(320*y+x)*4+k]
assert.deepEqual(read("rest"),read("Background"))
const mask=read("mask"),mid=read("mid")
assert.equal(pixel(mask,115,90,3),255)
assert.equal(pixel(mask,15,90,3),0)
assert.equal(pixel(mid,115,90),255)
assert.equal(pixel(mid,225,90),0)
JS
run_command settings "$project" 200 30 1080
ffmpeg -v error -f lavfi -i sine=duration=0.2 "$dir/tone.wav"
run_command render "$project" "$dir/movie.mp4" "$dir/tone.wav"
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames -of csv=p=0 "$dir/movie.mp4" |tee "$dir/result"
grep -q 'h264,1920,1080,6' "$dir/result"
grep -q aac "$dir/result"
run_command draft "$project" "$dir/draft.mp4"
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames -of csv=p=0 "$dir/draft.mp4" |grep 'h264,640,360,6'
ffmpeg -v error -i "$dir/draft.mp4" -pix_fmt gray -f rawvideo "$dir/frames.bin"
node --input-type=module - "$dir" <<'JS'
import fs from "node:fs"
import assert from "node:assert/strict"
import {decode} from "./src/pixels.js"
import {edgeMap,snap} from "./src/contours.js"
const dir=process.argv[2]
const frames=fs.readFileSync(dir+"/frames.bin")
const {w,h,data}=decode(fs.readFileSync(dir+"/Background.png"))
const map=edgeMap(data,w,h)
assert.ok(Math.abs(snap(map,[108,88],6,true)[0]-110.5)<1)
for(let i=0;i<6;i++){
  const row=frames.subarray(i*640*360+180*640,i*640*360+181*640)
  const edge=row.findIndex(v=>v<128)
  assert.ok(Math.abs(edge-(220+40*i/3))<=2,"Incorrect frame "+i+" edge "+edge)
}
console.log("Verified motion in all six decoded draft frames")
JS
