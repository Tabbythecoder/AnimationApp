import {project,layer,key} from "../src/engine.js";
import {renderFrames} from "../src/renderer.js";
import {png} from "../src/pixels.js";
const p=project(640,360),l=layer("Ink",64,64),data=Buffer.alloc(128*128*4);
for(let i=0;i<128*128;i++)if(Math.hypot(i%128-64,(i>>7)-64)<58)data.writeUInt32BE(0x5093ffff,i*4);
p.layers=[l];
l.src="data:image/png;base64,"+png({w:128,h:128,data}).toString("base64");
p.fps=30;p.duration=2000;
key(l,0,"x",80);key(l,2000,"x",420);key(l,0,"y",90);
if(process.argv[2]){const {effect}=await import("../src/vfx-model.js");l.effects=[effect(process.argv[2],l)]}
const runs=[];
for(let j=0;j<6;j++){
 const start=performance.now();
 for(const frame of renderFrames(p,null,true))if(frame.w!==640)throw Error("Unexpected size");
 if(j)runs.push((performance.now()-start)/60);
}
console.log("CPU 640x360 ms/frame",runs.sort((a,b)=>a-b).map(v=>+v.toFixed(3)));

if(process.argv[3]==="background"){
 const {createHash}=await import("node:crypto");
 const bg={...layer("still",64,64),src:l.src,effects:l.effects};
 delete l.effects;
 p.layers.push(bg);
 const times=[[],[]];
 let reference;
 for(let j=0;j<6;j++)for(const useCache of [!!(j%2),!(j%2)]){
   const hash=createHash("sha256");
   let elapsed=0;
   const frames=renderFrames(p,null,true,undefined,useCache);
   for(let i=0;i<60;i++){
     const start=performance.now(),frame=frames.next().value;
     elapsed+=performance.now()-start;
     hash.update(frame.data);
   }
   const digest=hash.digest("hex");
   reference??=digest;
   if(digest!==reference)throw Error("VFX cache changed pixels");
   if(j)times[+useCache].push(+(elapsed/60).toFixed(3));
 }
 console.log({uncached:times[0],cached:times[1],reference});
}
