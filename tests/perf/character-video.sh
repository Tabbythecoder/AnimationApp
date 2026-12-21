#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=${1:?Pass the prefix used for the character browser test}
./manga draft "$out-character.json" "$out.mp4"
ffmpeg -v error -i "$out.mp4" -vf 'select=eq(n\,0)+eq(n\,12)+eq(n\,24)' -fps_mode passthrough -pix_fmt rgba -f rawvideo pipe:1 |
  node --input-type=module -e '
import fs from "node:fs";
import assert from "node:assert/strict";
import {decode} from "./src/pixels.js";
const video=fs.readFileSync(0),size=640*360*4;
assert.equal(video.length,3*size);
for(const [i,frame] of [0,12,24].entries()){
  const {data}=decode(fs.readFileSync(process.argv[1]+"-frame"+frame+".png"));
  const actual=video.subarray(i*size,(i+1)*size);
  let sum=0;
  for(let j=0;j<size;j+=4)sum+=Math.abs(data[j]-actual[j]);
  console.log("Frame",frame,"mean gray error",sum/(size/4));
  assert.ok(sum/(size/4)<2);
}
assert.notDeepEqual(video.subarray(0,size),video.subarray(size,2*size));
' "$out"
