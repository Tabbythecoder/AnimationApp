#!/usr/bin/env bash
# Only fixture generation and output inspection use the host tools.
set -euo pipefail
cd "$(dirname "$0")/.."
binary=${1:-build/media-linux/ffmpeg}
host_ffmpeg=$(command -v ffmpeg)
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
ffmpeg -v error -f lavfi -i sine=duration=0.3 "$dir/tone.wav"
node --input-type=module - "$binary" "$dir" "$host_ffmpeg" <<'JS'
import assert from "node:assert/strict";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {useMediaBinary} from "./src/media.js";
import {supportsWebMAlpha} from "./src/video-encoding.js";
import {soundtrack} from "./src/sound.js";
import {add,render} from "./src/backend.js";
import {project,layer} from "./src/engine.js";
import {renderFrames,decodeRaster} from "./src/renderer.js";
import {png} from "./src/pixels.js";
import {effect} from "./src/vfx-model.js";
const [binary,dir,hostFFmpeg]=process.argv.slice(2);
useMediaBinary(path.resolve(binary));
process.env.PATH=dir;
assert.equal(await supportsWebMAlpha(),true,"bundled FFmpeg must encode VP9 alpha");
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
const transparentProject=project(16,8);transparentProject.height=720;transparentProject.fps=24;transparentProject.duration=125;
transparentProject.background="#ffffff";
const rgba=Buffer.alloc(16*8*4);
for(let y=0;y<8;y++)for(let x=0;x<16;x++){
  const i=(y*16+x)*4;rgba[i]=235;rgba[i+1]=70;rgba[i+2]=40;
  rgba[i+3]=x<5?0:x<11?128:255;
}
const sourcePNG=png({w:16,h:8,data:rgba});
const ink={...layer("Alpha test",8,4),src:"data:image/png;base64,"+sourcePNG.toString("base64"),box:{x:0,y:0,width:16,height:8}};
ink.effects=[effect("Color Tint",ink)];
transparentProject.layers.push(ink);
const overlay=Buffer.alloc(16*8*4);
for(let y=0;y<8;y++)for(let x=8;x<16;x++)overlay.set([30,180,245,128],(y*16+x)*4);
transparentProject.layers.push({...layer("Translucent overlay",8,4),
  src:"data:image/png;base64,"+png({w:16,h:8,data:overlay}).toString("base64"),box:{x:0,y:0,width:16,height:8}});
transparentProject.audio={src:"data:audio/mpeg;base64,AA==",name:"unused.mp3",wave:[],beats:[]};
const raw=[...renderFrames(transparentProject,null,true,undefined,false,null,true)][0].data;
assert.deepEqual([100,250,340,610].map(x=>raw[(180*640+x)*4+3]),[0,128,192,255]);
const webm=path.join(dir,"transparent.webm");
await render(transparentProject,webm,null,null,true,{format:"webm"});
const decoded=execFileSync(hostFFmpeg,["-v","error","-c:v","libvpx-vp9","-i",webm,"-frames:v","1","-pix_fmt","rgba","-f","rawvideo","pipe:1"]);
assert.equal(decoded.length,640*360*4);
const samples=[100,250,340,610].map(x=>decoded[(180*640+x)*4+3]);
for(const [i,a] of [0,128,192,255].entries())assert.ok(Math.abs(samples[i]-a)<=2,"alpha sample "+samples[i]+" at index "+i);
transparentProject.workArea=[42,125];
ink.outPoint=42;
await render(transparentProject,path.join(dir,"range.webm"),null,null,true,{format:"webm",workArea:true});
JS
for codec in H.264 H.265; do
  file="$dir/$codec.mp4"
  expected=h264
  if [[ "$codec" == H.265 ]]; then expected=hevc; fi
  test "$(ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,nb_read_frames -of csv=p=0 "$file")" = "$expected,6"
  test "$(ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,nb_read_frames -of csv=p=0 "$dir/$codec-hold.mp4")" = "$expected,30"
  test "$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of csv=p=0 "$file")" = aac
done
test "$(ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,nb_read_frames:stream_tags=alpha_mode -of csv=p=0 "$dir/transparent.webm")" = "vp9,3,1"
test -z "$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of csv=p=0 "$dir/transparent.webm")"
test "$(ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=nb_read_frames -of csv=p=0 "$dir/range.webm")" = 2
# Only the overlay remains from the cut at 42 ms onwards.
ffmpeg -v error -c:v libvpx-vp9 -i "$dir/range.webm" -frames:v 1 -pix_fmt rgba -f rawvideo "$dir/range.rgba"
node -e 'const data=require("node:fs").readFileSync(process.argv[1]);require("node:assert")(data[4*(180*640+250)+3]<=2)' "$dir/range.rgba"
