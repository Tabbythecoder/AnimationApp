// CPU only. Isolate clipping cost from PNG decoding and FFmpeg.
import {createHash} from "node:crypto";
import {composite} from "../../src/renderer.js";

const w=1920,h=1080,out=Buffer.alloc(w*h*4);
const image={w:80,h:48,data:Buffer.alloc(80*48*4,Buffer.from([99,180,40,197])),
  bounds:{x:0,y:0,width:80,height:48}};
const clips=[{m:[1,0,0,1,0,0],w,h},{m:[.98,.2,-.2,.98,220,-68],w:1300,h:940}];
const ops=Array.from({length:500},(_,i)=>({
  m:[1,0,0,1,i%25*73+.25,Math.floor(i/25)*50+.5],alpha:.75,clips
}));
const times=[],hash=createHash("sha256");
for(let i=0;i<60;i++){
  out.fill(255);
  const start=performance.now();
  for(const op of ops)composite(out,w,h,1,0,0,image,op);
  times.push(performance.now()-start);
  hash.update(out);
}
const cold=times.shift();
times.sort((a,b)=>a-b);
console.log(JSON.stringify({id:"clip",cold,p50:times[29],p95:times[56],p99:times[58],
  rss:process.resourceUsage().maxRSS/1024,sha:hash.digest("hex")}));
