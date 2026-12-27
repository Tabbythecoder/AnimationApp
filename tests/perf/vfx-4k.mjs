// One mode per process so RSS high water marks remain independent.
// Run each mode at least three times on the same machine.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {project,layer,key} from "../../src/engine.js";
import {effect} from "../../src/vfx-model.js";
import {renderFrames} from "../../src/renderer.js";
import {png} from "../../src/pixels.js";
import {framesAsync} from "../../src/vfx-media.js";
import {useMediaBinary} from "../../src/media.js";
const mode=process.argv[2];
if(process.argv[3])useMediaBinary(process.argv[3]);
const hash=createHash("sha256"),times=[];
let bytes=0;
if(["cache","direct"].includes(mode)){
  const p=project(3840,2160),art=layer("Page",0,0),ink=layer("Pan",0,0);
  p.height=p.h;p.duration=200;p.fps=30;
  const src=(w,h,pixel)=>"data:image/png;base64,"+png({w,h,data:Buffer.alloc(w*h*4,pixel)}).toString("base64");
  art.src=src(p.w,p.h,Buffer.from([95,86,73,255]));
  art.effects=[effect("Color Tint",art)];
  ink.src=src(160,96,Buffer.from([39,42,46,128]));
  key(ink,0,"x",64,"linear");key(ink,200,"x",800);
  p.layers=[ink,art];
  const frames=renderFrames(p,null,false,undefined,mode==="cache");
  for(let i=0;i<6;i++){
    const start=performance.now(),frame=frames.next().value;
    times.push(performance.now()-start);
    assert.equal(frame.data.length,3840*2160*4);
    hash.update(frame.data);bytes+=frame.data.length;
  }
  assert(frames.next().done);
}else{
  assert(["full","quarter"].includes(mode));
  const source="data:video/mp4;base64,"+execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","testsrc2=s=1920x1080:r=24:d=1","-c:v","libx264","-threads","2","-movflags","frag_keyframe+empty_moov","-f","mp4","pipe:1"],{maxBuffer:4*1024*1024}).toString("base64");
  const divisor=mode==="quarter"?4:1;
  for(let i=0;i<24;i+=4){
    const start=performance.now(),batch=await framesAsync({source,start:i,fps:24,divisor});
    times.push(performance.now()-start);
    assert.equal(batch.width,1920/divisor);assert.equal(batch.height,1080/divisor);
    assert.equal(batch.frames.length,4);
    for(const url of batch.frames){hash.update(url);bytes+=url.length}
  }
}
console.log(JSON.stringify({mode,cold:times[0],warm:times.slice(1),bytes,peakMiB:process.resourceUsage().maxRSS/1024,hash:hash.digest("hex")}));
