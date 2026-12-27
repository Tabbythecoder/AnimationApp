#!/usr/bin/env bash
# Only fixture generation and output inspection use the host tools.
set -euo pipefail
cd "$(dirname "$0")/.."
binary=${1:-build/media-linux/ffmpeg}
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
ffmpeg -v error -f lavfi -i sine=duration=0.3 "$dir/tone.wav"
node --input-type=module - "$binary" "$dir" <<'JS'
import assert from "node:assert/strict";
import path from "node:path";
import {useMediaBinary} from "./src/media.js";
import {soundtrack} from "./src/sound.js";
import {add,render} from "./src/backend.js";
const [binary,dir]=process.argv.slice(2);
useMediaBinary(path.resolve(binary));
process.env.PATH=dir;
const p=await add(null,"motion-manga.png");
p.duration=200;
p.fps=30;
p.audio=await soundtrack(path.join(dir,"tone.wav"));
assert.ok(p.audio.src.startsWith("data:audio/mpeg;base64,"));
for(const codec of ["H.264","H.265"]){
  p.codec=codec;
  await render(p,path.join(dir,codec+".mp4"),null,null,true);
  let stats;
  await render({...p,duration:1000},path.join(dir,codec+"-hold.mp4"),null,null,true,{onProgress:s=>stats=s});
  assert.ok(stats.done&&stats.transferred===2&&stats.frame===30);
}
JS
for codec in H.264 H.265; do
  file="$dir/$codec.mp4"
  expected=h264
  if [[ "$codec" == H.265 ]]; then expected=hevc; fi
  test "$(ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,nb_read_frames -of csv=p=0 "$file")" = "$expected,6"
  test "$(ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,nb_read_frames -of csv=p=0 "$dir/$codec-hold.mp4")" = "$expected,30"
  test "$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of csv=p=0 "$file")" = aac
done
