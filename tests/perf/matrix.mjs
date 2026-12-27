// Run one case per process to isolate the RSS high-water mark. Node 22+.
import {deflateSync,crc32} from "node:zlib";
import {createHash} from "node:crypto";
import {mkdtempSync,rmSync,statSync,readFileSync} from "node:fs";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {project,layer,key,validate} from "../../src/engine.js";
import {solve} from "../../src/rigging.js";
import {renderFrames,encode} from "../../src/renderer.js";
import assert from "node:assert/strict";

const run=promisify(execFile);
const id=process.argv[2],count={A:50,B:100,C:200,D:500,E:32,F:50,G:50}[id];
if(!count)throw Error("Choose one case A to G");
const p=id==="E"?project(3840,2160):project();
p.height=p.h;p.fps=30;p.duration=id==="G"?30000:id==="F"?10000:1000;
const raw=Buffer.alloc((4*p.w+1)*p.h);
function chunk(type,data){
  const out=Buffer.alloc(data.length+12);
  out.writeUInt32BE(data.length);
  out.write(type,4);data.copy(out,8);
  out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4);
  return out;
}
function stamp(i,x,y){
  raw.fill(0);
  for(let row=y;row<y+24;row++){
    const start=row*(4*p.w+1)+1+4*x;
    raw.fill(Buffer.from([i&255,20+(i>>8),89,210]),start,start+160);
  }
  const hdr=Buffer.alloc(13);
  hdr.writeUInt32BE(p.w);hdr.writeUInt32BE(p.h,4);hdr[8]=8;hdr[9]=6;
  return "data:image/png;base64,"+Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),
    chunk("IHDR",hdr),chunk("IDAT",deflateSync(raw,{level:1})),chunk("IEND",Buffer.alloc(0))]).toString("base64");
}
for(let i=0;i<count;i++){
  const x=30+i%25*73,y=20+Math.floor(i/25)*50;
  const n=layer("Part "+i,x+20,y+12);
  n.src=stamp(i,x,y);
  n.box={x,y,width:40,height:24};
  if(id==="A"||(id==="B"&&i<20)||(id==="F"&&i<10)){
    key(n,0,"rotation",0,"linear");key(n,p.duration,"rotation",30);
  }
  p.layers.push(n);
}
if(id==="C"){
  const [a,b,c,hair,eye]=p.layers;
  b.parent=a.id;c.parent=b.id;
  solve(p,c,0,[160,80]);solve(p,c,900,[180,50]);
  hair.mesh=true;hair.pin={x:hair.px,y:hair.py,radius:28};
  for(const prop of ["bend","pinX"]){key(hair,0,prop,0,"linear");key(hair,1000,prop,5)}
  eye.maskKeys=[eye.src,p.layers[6].src].map((src,i)=>({src,mask:src,maskSource:eye.src,time:i*500}));
}
if(id==="D"){
  const parts=p.layers.splice(0);
  for(let i=0;i<5;i++){
    const n=layer("Actor "+i,0,0);
    n.comp=project();n.comp.layers=parts.slice(i*100,i*100+100);
    n.comp.layers[0].blend="multiply";n.comp.layers[0].blur=true;
    key(n.comp.layers[0],0,"x",0,"linear");key(n.comp.layers[0],1000,"x",50);
    p.layers.push(n);
  }
  key(p.camera,0,"x",0,"linear");key(p.camera,1000,"x",10);
}
if(id==="G"){
  const [eye,hair]=p.layers;
  for(const [time,v] of [[0,100],[1500,100],[1580,0],[1660,100],[15000,100],[15080,0],[15160,100]])key(eye,time,"opacity",v);
  for(const [time,v] of [[0,0],[7000,0],[8200,12],[9000,0]])key(hair,time,"rotation",v);
  for(const [time,v] of [[0,0],[23000,0],[24500,20]])key(p.camera,time,"x",v);
}
validate(p);
const result={id,count};
if(id==="F"||id==="G"){
  const dir=mkdtempSync(join(tmpdir(),"manga-perf-"));
  try{
    const out=join(dir,"video.mp4"),wav=id==="F"?join(dir,"tone.wav"):null;
    if(wav)await run("ffmpeg",["-v","error","-f","lavfi","-i","sine=duration=10",wav]);
    await encode(p,out,null,wav,false,{onProgress:s=>result.timings=s});
    result.size=statSync(out).size;
    result.sha=createHash("sha256").update(readFileSync(out)).digest("hex");
    const probe=await run("ffprobe",["-v","error","-count_frames","-show_entries","stream=codec_name,duration,nb_read_frames","-of","json",out]);
    result.streams=JSON.parse(probe.stdout).streams;
    assert.equal(+result.streams[0].nb_read_frames,p.duration*p.fps/1000);
    if(wav)assert.ok(Math.abs(+result.streams[1].duration-10)<.03);
  }finally{rmSync(dir,{recursive:true,force:true})}
}else{
  const frames=renderFrames(p,null,false),hash=createHash("sha256"),times=[];
  for(let i=0;i<30;i++){
    const start=performance.now(),frame=frames.next().value;
    times.push(performance.now()-start);
    hash.update(frame.data);
  }
  result.sha=hash.digest("hex");
  result.cold=times.shift();
  times.sort((a,b)=>a-b);
  result.p50=times[14];result.p95=times[27];result.p99=times[28];
}
result.rss=process.resourceUsage().maxRSS/1024;
console.log(JSON.stringify(result));
