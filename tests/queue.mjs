import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {add} from "../src/backend.js";
import {exportQueue} from "../src/export-queue.js";
import {probeEncoders,videoOptions} from "../src/video-encoding.js";

test("Encoder selection and actual CPU encode",async()=>{
  assert.ok((await probeEncoders()).includes("libx264"));
  assert.throws(()=>videoOptions("bad",16));
  assert.ok(!videoOptions("h264_nvenc",12).includes("-crf"));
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
