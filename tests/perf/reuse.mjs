// Time draw-list evaluation separately from raster work. No private assets.
import {createHash} from "node:crypto";
import {layer,project,key} from "../../src/engine.js";
import {drawList} from "../../src/composite.js";
import {renderFrames,decodeRaster} from "../../src/renderer.js";
import {png} from "../../src/pixels.js";

const p=project(1920,1080);
p.height=1080;p.duration=2000;p.fps=30;
const eye=layer("Blink",900,500);
p.layers.push(eye);
const sources=[4,36].map(height=>{
  const data=Buffer.alloc(p.w*p.h*4);
  for(let y=500;y<500+height;y++)data.fill(255,(y*p.w+900)*4,(y*p.w+980)*4);
  return "data:image/png;base64,"+png({w:p.w,h:p.h,data}).toString("base64");
});
eye.src=sources[0];
eye.maskKeys=Array.from({length:20},(_,i)=>({time:i*100,src:sources[i%2]}));
let reads=0,ms=0;
const it=renderFrames(p,null,false,bytes=>{reads++;return decodeRaster(bytes)});
const hash=createHash("sha256");
for(;;){
  const start=performance.now(),frame=it.next();
  if(frame.done)break;
  ms+=performance.now()-start;
  hash.update(frame.value.data);
}
console.log(JSON.stringify({reads,ms,rss:process.resourceUsage().maxRSS/1024,sha:hash.digest("hex")}));
for(const count of [50,100,200,500,1000]){
  const q=project(1920,1080);
  for(let i=0;i<count;i++){
    const n=layer("Part "+i,i,i);
    n.src=eye.src;
    key(n,0,"rotation",0,"linear");key(n,2000,"rotation",i);
    q.layers.push(n);
  }
  for(let i=0;i<count/2;i++)q.layers[i].matte=q.layers[count-1-i].id;
  const samples=[];
  for(let i=0;i<120;i++){
    const start=performance.now();
    drawList(q,i*16);
    if(i>=20)samples.push(performance.now()-start);
  }
  samples.sort((a,b)=>a-b);
  console.log(count,samples[49].toFixed(3),samples[94].toFixed(3),samples[98].toFixed(3));
}
