// Run each variant in a fresh process. Keep source generation outside timings.
import {deflateSync,crc32} from "node:zlib";
import {createHash} from "node:crypto";
import {decodeRaster} from "../../src/renderer.js";
import {alphaBounds} from "../../src/raster-data.js";
import assert from "node:assert/strict";

function chunk(type,data){
  const out=Buffer.alloc(12+data.length);
  out.writeUInt32BE(data.length);out.write(type,4);data.copy(out,8);
  out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4);
  return out;
}
const dense=process.argv[2]==="dense",w=3840,h=2160;
const header=Buffer.alloc(13);
header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=6;
const raw=Buffer.alloc((4*w+1)*h);
for(let y=0;y<h;y++){
  const start=y*(4*w+1)+1;
  if(dense)raw.fill(198,start,start+4*w);
  else if(y>=1200&&y<1210)raw.fill(123,start+800,start+960);
}
const bytes=Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",header),
  chunk("IDAT",deflateSync(raw,{level:1})),chunk("IEND",Buffer.alloc(0))]);
const times=[],bounds=[];
let sha;
for(let i=0;i<32;i++){
  const start=performance.now();
  const {data}=decodeRaster(bytes);
  const ready=performance.now(),box=alphaBounds(data,w,h);
  bounds.push(performance.now()-ready);
  times.push(ready-start);
  assert.deepEqual(box,dense?{x:0,y:0,width:w,height:h}:{x:200,y:1200,width:40,height:10});
  if(!i)sha=createHash("sha256").update(data).digest("hex");
}
const cold=times.shift();bounds.shift();
times.sort((a,b)=>a-b);bounds.sort((a,b)=>a-b);
console.log(JSON.stringify({id:dense?"dense":"sparse",cold,p50:times[15],p95:times[29],
  p99:times[30],bounds:bounds[15],rss:process.resourceUsage().maxRSS/1024,sha}));
