import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {add} from "../src/backend.js";
import {exportQueue} from "../src/export-queue.js";
import {probeEncoders,videoOptions,webmAlphaOptions,supportsWebMAlpha} from "../src/video-encoding.js";

test("Encoder selection and actual CPU encode",async()=>{
  assert.ok((await probeEncoders()).includes("libx264"));
  assert.throws(()=>videoOptions("bad",16));
  assert.ok(!videoOptions("h264_nvenc",12).includes("-crf"));
});
test("Transparent VP9 settings are bounded and reported only after an encode probe",async()=>{
  assert.throws(()=>webmAlphaOptions(41),/quality/);
  assert.deepEqual(webmAlphaOptions(20).slice(-4),["-pix_fmt","yuva420p","-auto-alt-ref","0"]);
  const supported=await supportsWebMAlpha();
  assert.equal(typeof supported,"boolean");
});
test("Serial queue, active and pending cancellation, previous output preserved",async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"anim-queue-"));
  try{
    const p=await add(null,"motion-manga.png");
    p.fps=30;p.duration=3000;
    const a=path.join(dir,"a.mp4"),b=path.join(dir,"b.mp4"),c=path.join(dir,"c.mp4");
    fs.writeFileSync(a,"original");
    const states=[];
    const queue=exportQueue(job=>{
      states.push(job);
      if(job.id===1&&job.frame===1)queue.cancel(1);
    });
    const first=queue.enqueue(p,a,true);
    await assert.rejects(queue.enqueue(p,a,true),/already queued/);
    const second=queue.enqueue(p,b,true);
    const last=queue.enqueue({...p,duration:200},c,true,{preset:"Fast"});
    queue.cancel(2);
    assert.deepEqual(await Promise.all([first,second,last]),[undefined,undefined,c]);
    assert.equal(fs.readFileSync(a,"utf8"),"original");
    assert.deepEqual(fs.readdirSync(dir).sort(),["a.mp4","c.mp4"]);
    assert.ok(states.some(j=>j.id===3&&j.done&&j.frame===6&&j.total===6));
    assert.ok(!queue.busy);
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

test("Work area audio stops at the final output frame",async()=>{
  const {execFile}=await import("node:child_process");
  const {promisify}=await import("node:util");
  const run=promisify(execFile);
  const {render}=await import("../src/backend.js");
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"anim-audio-"));
  try{
    const p=await add(null,"motion-manga.png"),wav=path.join(dir,"tone.wav"),out=path.join(dir,"range.mp4");
    p.fps=30;p.duration=2000;p.workArea=[500,1000];
    await run("ffmpeg",["-v","error","-f","lavfi","-i","sine=duration=2",wav]);
    await render(p,out,null,wav,true,{workArea:true,preset:"Master"});
    const {streams}=JSON.parse((await run("ffprobe",["-v","error","-show_streams","-of","json",out])).stdout);
    assert.equal(Number(streams[0].nb_frames),15);
    assert.equal(streams[0].pix_fmt,"yuv444p");
    assert.ok(Math.abs(Number(streams[1].duration)-.5)<.03);
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

test("Hold schedule preserves cut, stepped, camera and eased frames on trimmed timelines",async()=>{
  const {holdPlan}=await import("../src/export-holds.js");
  const {project,layer,key}=await import("../src/engine.js");
  const {renderFrames}=await import("../src/renderer.js");
  const p=project(32,18),n=layer("Ink",2,3),from=117;
  p.height=18;p.duration=5500;
  n.src="data:image/png;base64,AAAA";
  n.inPoint=148;n.outPoint=4877;p.layers.push(n);
  key(n,0,"opacity",100,"stepped");key(n,1350,"opacity",50);
  key(n,2000,"rotation",0);key(n,2222,"rotation",10);
  key(p.camera,3001,"x",0);key(p.camera,3490,"x",3);
  const read=()=>({w:5,h:4,data:Buffer.alloc(80,91)});
  for(const fps of [24,25,30,48,50,60]){
    p.fps=fps;
    const total=Math.ceil((p.duration-from)*fps/1000);
    const {send}=holdPlan(p,from,total);
    assert.equal(send.length,total);
    assert.ok(send[0]&&send[total-1]&&send.includes(0));
    let previous,i=0;
    for(const {data} of renderFrames(p,null,false,read,false,[from,p.duration])){
      if(!send[i])assert.ok(previous.equals(data),"changed frame "+i+" at "+fps);
      previous=Buffer.from(data);
      i++;
    }
  }
  n.effects=[{type:"Sparks"}];
  assert.equal(holdPlan(p,0,330),undefined);
  delete n.effects;
  for(const prop of ["adjustment","comp","pin","matte","blur","maskKeys"]){
    n[prop]=true;
    assert.equal(holdPlan(p,0,330),undefined);
    delete n[prop];
  }
  p.scenes=[{start:0,fade:0}];
  assert.equal(holdPlan(p,0,330),undefined);
});

test("Held video, audio and final frame match a full stream on an offset Work Area",async()=>{
  const {execFile}=await import("node:child_process");
  const runMedia=(await import("node:util")).promisify(execFile);
  const {encode}=await import("../src/renderer.js");
  const {key}=await import("../src/engine.js");
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"anim-holds-"));
  try{
    const p=await add(null,"motion-manga.png");
    const wav=path.join(dir,"silence.wav");
    await runMedia("ffmpeg",["-v","error","-f","lavfi","-i","anullsrc=r=48000","-t","4",wav]);
    p.duration=4000;p.fps=24;p.workArea=[121,3268];
    key(p.camera,1075,"x",0,"linear");key(p.camera,1430,"x",71);
    const run=async name=>{
      let last;
      const out=path.join(dir,name+".mp4");
      await encode(p,out,null,wav,true,{workArea:true,onProgress:s=>last=s});
      const {stdout:frames}=await runMedia("ffprobe",["-v","error","-count_frames","-select_streams","v:0","-show_entries","stream=nb_read_frames","-of","csv=p=0",out]);
      assert.equal(+frames,76);
      return {last,bytes:fs.readFileSync(out)};
    };
    const held=await run("held");
    // A stationary pin produces no deformation and forces the normal pipe.
    p.layers[0].pin={x:10,y:10,radius:8};
    const full=await run("full");
    assert.ok(held.last.transferred<76);
    assert.equal(full.last.transferred,76);
    assert.ok(held.bytes.equals(full.bytes));
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

test("Isolated ink keeps straight RGBA even on an integer pan",async()=>{
  const {composite}=await import("../src/renderer.js");
  const out=Buffer.alloc(12);
  const image={w:1,h:1,data:Buffer.from([98,65,33,128]),bounds:{x:0,y:0,width:1,height:1}};
  composite(out,3,1,1,0,0,image,{m:[1,0,0,1,1,0],alpha:1,isolate:true});
  assert.deepEqual(out.subarray(4,8),image.data);
});

test("Transparent export composites alpha on the native-scale pan path",async()=>{
  const {composite}=await import("../src/renderer.js");
  const out=Buffer.alloc(4),image={w:1,h:1,data:Buffer.from([240,40,20,128]),bounds:{x:0,y:0,width:1,height:1}};
  const op={m:[1,0,0,1,0,0],alpha:1,alphaOut:true};
  composite(out,1,1,1,0,0,image,op);
  assert.equal(out[3],128);
  const overlay={...image,data:Buffer.from([20,80,240,128])};
  composite(out,1,1,1,0,0,overlay,op);
  assert.equal(out[3],192);
});

test("Transparent horizontal pans match the general sampler at soft edges",async()=>{
  const {composite}=await import("../src/renderer.js");
  const image={w:3,h:1,ox:1,oy:0,bounds:{x:1,y:0,width:3,height:1},
    data:Buffer.from([28,80,200,128,255,15,39,0,89,142,255,255])};
  for(const shift of [-1.75,0,.375,1])for(const alpha of [1,.57]){
    const fast=Buffer.alloc(24,Buffer.from([30,110,96,117]));
    const reference=Buffer.from(fast);
    const op={m:[1,0,0,1,shift,0],alpha,alphaOut:true};
    composite(fast,6,1,1,0,0,image,op);
    // Zero displacement rows force the bilinear mesh sampler.
    composite(reference,6,1,1,0,0,image,{...op,rows:[[0,0],[0,1]]});
    assert.deepEqual(fast,reference);
  }
});
