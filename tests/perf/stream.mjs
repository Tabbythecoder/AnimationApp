// Run with a private project, ten-second WAV and fresh MP4 path.
import {key} from "../../src/engine.js";
import {readProject} from "../../src/project-files.js";
import {encode,renderFrames,decodeRaster} from "../../src/renderer.js";
import {createHash} from "node:crypto";
const [file,wav,target]=process.argv.slice(2);
const p=readProject(file);
p.fps=30;p.duration=10000;p.height=1080;
if(process.argv[5]==="motion"){
  for(const n of p.layers.filter(n=>n.src&&n.visible!==false).slice(0,6)){
    key(n,0,"rotation",0,"linear");key(n,10000,"rotation",12);
  }
}
let reads=0,ms=0,first=0,count=0;
const hash=createHash("sha256");
const it=renderFrames(p,null,false,b=>{reads++;return decodeRaster(b)});
for(;;){
  const t=performance.now(),frame=it.next();
  if(frame.done)break;
  ms+=performance.now()-t;
  if(!count++)first=ms;
  hash.update(frame.value.data);
}
const start=performance.now();
let timings;
await encode(p,target,null,wav,false,{onProgress:stats=>timings=stats});
console.log(JSON.stringify({reads,count,first,ms,timings,exportMs:performance.now()-start,
  rssMiB:process.resourceUsage().maxRSS/1024,sha:hash.digest("hex")}));
