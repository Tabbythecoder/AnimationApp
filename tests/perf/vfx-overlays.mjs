// Two static textures in a changing overlay stack. Each run is a fresh process.
import {createHash} from "node:crypto";
import {project,layer,key} from "../../src/engine.js";
import {effect,channel} from "../../src/vfx-model.js";
import {png} from "../../src/pixels.js";
import {renderFrames} from "../../src/renderer.js";
const p=project(640,360),l={...layer("Grade",320,180),adjustment:true};
p.layers=[l];p.height=360;p.duration=1000;p.fps=30;
l.effects=[1,2].map((n)=>{
  const data=Buffer.alloc(p.w*p.h*4);
  for(let i=0;i<data.length;i+=4)data.writeUInt32BE(((i*n*123457)&0xffffff00|128)>>>0,i);
  const src="data:image/png;base64,"+png({w:p.w,h:p.h,data}).toString("base64");
  return {...effect("Overlay",l),asset:{frames:[src],name:"overlay"+n},fit:true,
    fps:24,rate:1,trim:0,trimEnd:0,keyMode:"Alpha",keyColor:"#00ff00"};
});
key(l,0,channel(l.effects[1],"zoom"),100,"linear");
key(l,1000,channel(l.effects[1],"zoom"),115);
const cached=process.argv[2]!=="direct",frames=renderFrames(p,null,false,undefined,cached);
const hash=createHash("sha256"),times=[];
for(let i=0;i<30;i++){
  const start=performance.now(),{data}=frames.next().value;
  times.push(performance.now()-start);hash.update(data);
}
const cold=times.shift();
times.sort((a,b)=>a-b);
console.log(JSON.stringify({cached,cold,median:times[14],p95:times[27],rss:process.resourceUsage().maxRSS/1024,sha256:hash.digest("hex")}));
