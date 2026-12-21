// Linux only. Measure one real export in a fresh process, without a hash warm-up.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {createHash} from "node:crypto";
import {measureCommand} from "./process.mjs";
import {readProject} from "../../src/project-files.js";
import {encode} from "../../src/renderer.js";
import {useMediaBinary} from "../../src/media.js";

const [file,wav,encoder="libx264"]=process.argv.slice(2);
if(process.platform!=="linux"||!file||!wav)
  throw Error("Linux usage: node tests/perf/profile.mjs PROJECT WAV [ENCODER]");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"export-profile-"));
const output=path.join(dir,"sample.mp4");
try{
  if(process.argv[5]==="worker"){
    const p=readProject(file);
    p.fps=30;p.duration=10000;p.height=1080;
    // Keep FFmpeg logs, including any absolute media paths, inside the test directory.
    const wrapper=path.join(dir,"measure");
    fs.writeFileSync(wrapper,'#!/bin/sh\nfor last do :; done\n[ "$last" = "$PROFILE_OUTPUT" ] || exec ffmpeg "$@"\nexec ffmpeg "$@" -nostats -benchmark -v info 2>"$PROFILE_LOG"\n',{mode:0o700});
    useMediaBinary(wrapper);
    await encode(p,process.env.PROFILE_OUTPUT,null,wav,false,{encoder,onProgress:s=>{
      if(s.done)console.log(JSON.stringify(s));
    }});
  }else{
    const log=path.join(dir,"stats"),report=path.join(dir,"ffmpeg");
    const fd=fs.openSync(log,"wx");
    let tree;
    try{
      tree=await measureCommand(process.execPath,[import.meta.filename,file,wav,encoder,"worker"],{
        log:fd,env:{PROFILE_LOG:report,PROFILE_OUTPUT:output}
      });
    }finally{fs.closeSync(fd)}
    const stats=JSON.parse(fs.readFileSync(log,"utf8"));
    const timings=/utime=([\d.]+)s stime=([\d.]+)s rtime=([\d.]+)s/.exec(fs.readFileSync(report,"utf8"));
    assert(timings,"FFmpeg did not return benchmark statistics");
    const {stdout}=await promisify(execFile)("ffprobe",["-v","error","-count_frames",
      "-show_entries","stream=codec_name,width,height,duration,nb_read_frames","-of","json",output]);
    const [video,audio]=JSON.parse(stdout).streams;
    assert.equal(+video.nb_read_frames,300);
    assert.equal(video.height,1080);
    assert.equal(audio.codec_name,"aac");
    for(const stream of [video,audio])assert(Math.abs(+stream.duration-10)<.03);
    const hash=createHash("sha256");
    for await(const chunk of fs.createReadStream(output))hash.update(chunk);
    const [,user,system,wall]=timings.map(Number);
    console.log(JSON.stringify({stats,tree,video,audio,ffmpegSeconds:{user,system,wall},
      bytes:fs.statSync(output).size,sha256:hash.digest("hex")}));
  }
}finally{
  fs.rmSync(dir,{recursive:true,force:true});
}
