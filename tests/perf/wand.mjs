// Run with node --expose-gc tests/perf/wand.mjs. The input buffer is excluded.
import { region } from "../../src/masks.js";
const w=3840,h=2160;
const data=new Uint8ClampedArray(w*h*4);
for(const kind of ["point","page","ink"]){
 data.fill(0);
 if(kind==="point")data[4]=255;
 if(kind==="ink")for(let i=0;i<w*h;i+=7)data[4*i]=173;
 let times=[],sizes=[];
 for(let i=0;i<9;i++){
  global.gc();
  const mem=process.memoryUsage().arrayBuffers;
  const start=performance.now();
  const result=region(data,w,h,1,0,24);
  times.push(performance.now()-start);sizes.push((process.memoryUsage().arrayBuffers-mem)/1048576);
  if(!result[1])throw Error();
 }
 console.log(kind, times.sort((a,b)=>a-b)[4].toFixed(2),"ms",sizes.sort((a,b)=>a-b)[4].toFixed(3),"MiB");
}
