// Run once per fresh process. Pass an optional project and MP4 output path.
import {createHash} from "node:crypto";
import {project,layer,key} from "../../src/engine.js";
import {readProject} from "../../src/project-files.js";
import * as renderer from "../../src/renderer.js";
import {decode} from "../../src/pixels.js";
import {renderFrames,encode} from "../../src/renderer.js";
const [file,output]=process.argv.slice(2);
const p=file?readProject(file):project(1920,1080);
p.duration=500;
if(!file){
  p.fps=30;
  for(let i=0;i<50;i++){
    const x=30+(i%10)*185,y=40+Math.floor(i/10)*190;
    const l=layer("Part "+i,x,y);
    l.src="data:image/png;base64,"+Buffer.from([i]).toString("base64");
    if(i<12){
      l.pin={x,y,radius:65};
      key(l,0,"pinX",-11,"linear");key(l,500,"pinX",14);
    }
    key(l,0,"rotation",0,"linear");key(l,500,"rotation",i+1);
    p.layers.push(l);
  }
}
let decodes=0,decodeMs=0;
function read(bytes){
  const start=performance.now();
  decodes++;
  try{
    if(file)return (renderer.decodeRaster ?? decode)(bytes);
    const {px,py}=p.layers[bytes[0]],data=Buffer.alloc(p.w*p.h*4);
    for(let y=py-15;y<py+15;y++)for(let x=px-28;x<px+28;x++)
      data.writeUInt32BE(0x305060a0+bytes[0],4*(y*p.w+x));
    return {data,w:p.w,h:p.h};
  }finally{decodeMs+=performance.now()-start}
}
const hash=createHash("sha256"),times=[],frames=renderFrames(p,null,false,read);
for(;;){
  const start=performance.now(),frame=frames.next();
  if(frame.done)break;
  times.push(performance.now()-start);
  hash.update(frame.value.data);
}
const ms=times.reduce((a,b)=>a+b,0),cold=times.shift();
times.sort((a,b)=>a-b);
const q=n=>times[Math.ceil(times.length*n)-1];
const result={layers:p.layers.length,frames:times.length+1,ms,cold,p50:q(.5),p95:q(.95),p99:q(.99),decodes,decodeMs,
  peakMiB:process.resourceUsage().maxRSS/1024,hash:hash.digest("hex")};
if(output&&file){
  const start=performance.now();
  await encode(p,output,null,null,false);
  result.exportMs=performance.now()-start;
}
console.log(JSON.stringify(result));
