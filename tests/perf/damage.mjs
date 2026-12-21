// 1080p held backdrop and one moving translucent strip.
import {project,layer,key} from "../../src/engine.js";
import {renderFrames} from "../../src/renderer.js";
import {createHash} from "node:crypto";
const p=project(),arm=layer("Arm",600,400),base=layer("Paper",0,0);
p.layers.push(arm,base);
p.fps=30;p.duration=5000;
arm.src="data:image/png;base64,AQ==";
base.src="data:image/png;base64,AA==";
key(arm,0,"rotation",0,"linear");key(arm,5000,"rotation",80);
function read([moving]){
  const data=Buffer.alloc(p.w*p.h*4,moving?0:240);
  if(moving)for(let y=390;y<410;y++)data.fill(120,(y*p.w+590)*4,(y*p.w+790)*4);
  return {w:p.w,h:p.h,data};
}
const frames=renderFrames(p,null,false,read),times=[],hash=createHash("sha256");
for(;;){
  const now=performance.now(),frame=frames.next();
  if(frame.done)break;
  times.push(performance.now()-now);
  hash.update(frame.value.data);
}
const cold=times.shift();
times.sort((a,b)=>a-b);
console.log(JSON.stringify({cold,p50:times[74],p95:times[141],rss:process.resourceUsage().maxRSS/1024,sha:hash.digest("hex")}));
