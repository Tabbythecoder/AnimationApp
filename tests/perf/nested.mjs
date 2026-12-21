// A moving title above a static 100-layer clipped composition at 1080p.
import {createHash} from "node:crypto";
import {project,layer,key} from "../../src/engine.js";
import {renderFrames} from "../../src/renderer.js";
const p=project(1920,1080);
p.height=1080;p.fps=30;p.duration=2000;
const actor=layer("Panel",0,0),title=layer("Title",0,0);
actor.comp=project(p.w,p.h);
p.layers.push(title,actor);
title.src="data:image/png;base64,AQ==";
key(title,0,"x",0,"linear");key(title,p.duration,"x",900);
for(let i=0;i<100;i++){
  const n=layer(String(i),0,0);
  n.src="data:image/png;base64,AA==";
  key(n,0,"x",184*(i%10));key(n,0,"y",104*Math.floor(i/10));
  actor.comp.layers.push(n);
}
const read=([id])=>({w:120,h:64,data:Buffer.alloc(120*64*4,Buffer.from([30+180*id,128,115,172]))});
const frames=renderFrames(p,null,false,read,process.argv[2]!=="full");
const hash=createHash("sha256"),times=[];
for(let i=0;i<60;i++){
  const start=performance.now(),frame=frames.next().value;
  times.push(performance.now()-start);
  hash.update(frame.data);
}
const cold=times.shift();
times.sort((a,b)=>a-b);
console.log(JSON.stringify({cold,p50:times[29],p95:times[56],p99:times[58],
  rss:process.resourceUsage().maxRSS/1024,sha:hash.digest("hex")}));
