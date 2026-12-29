// Run each revision three times with the same Node and FFmpeg.
import {createHash} from "node:crypto";
import {project,layer,key} from "../../src/engine.js";
import {png} from "../../src/pixels.js";
import {renderFrames} from "../../src/renderer.js";

const scene=project(1280,720);
scene.height=720;
scene.duration=1000;
scene.fps=30;
const data=Buffer.alloc(1024*576*4);
for(let i=0;i<data.length;i+=4){
  const x=(i/4)%1024;
  data.set([x%256,94,150,32+Math.floor(x/5)],i);
}
const sprite=layer("Glass",0,0);
sprite.src="data:image/png;base64,"+png({w:1024,h:576,data}).toString("base64");
key(sprite,0,"x",0,"linear");
key(sprite,1000,"x",245);
scene.layers=[sprite,{...layer("Backing",0,0),src:sprite.src}];
const frames=renderFrames(scene,null,false,undefined,true,null,true);
const hash=createHash("sha256"),times=[];
for(let i=0;i<scene.fps;i++){
  const start=performance.now();
  const frame=frames.next().value;
  times.push(performance.now()-start);
  hash.update(frame.data);
}
const cold=times.shift();
times.sort((a,b)=>a-b);
console.log({cold,median:times[14],p95:times[27],peakMiB:process.resourceUsage().maxRSS/1024,hash:hash.digest("hex")});
