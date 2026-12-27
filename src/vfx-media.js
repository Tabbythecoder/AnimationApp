// The decoder accepts embedded media only. No paths, filter expressions or URLs from a project.
import {spawnSync,execFile} from "node:child_process";
import {promisify} from "node:util";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {ffmpeg} from "./media.js";
import {videoBatches} from "./vfx-assets.js";
const run=promisify(execFile);
const opts={encoding:"buffer",timeout:20000,maxBuffer:44*1024*1024,windowsHide:true};
function input({source,start,fps,divisor=1}){
 if(![1,2,4,8].includes(divisor))throw Error("Invalid preview divisor");
 const scale=divisor===1?"":",scale=iw/"+divisor+":ih/"+divisor+":flags=area";
 if(typeof source!=="string"||source.length>33554432||!/^data:video\/(mp4|webm|quicktime|gif);base64,[A-Za-z0-9+/=]+$/.test(source)||
   !Number.isInteger(start)||start<0||start>36000||!Number.isFinite(fps)||fps<1||fps>60)throw Error("Invalid VFX media");
 const format=source.startsWith("data:video/webm")?"matroska":source.startsWith("data:video/gif")?"gif":"mov";
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"aafx-")),file=path.join(dir,"clip");
 const clean=()=>fs.rmSync(dir,{force:true,recursive:true});
 try{
   fs.writeFileSync(file,Buffer.from(source.split(",")[1],"base64"),{mode:0o600});
   return {clean,args:["-nostdin","-hide_banner","-max_alloc","134217728","-protocol_whitelist","file",
     "-threads","2","-filter_threads","1","-f",format,"-ss",String(start/fps),"-i",file,
     "-map","0:v:0","-an","-sn","-dn","-vf","fps="+fps+":round=up"+scale,"-frames:v","4","-pix_fmt","rgba",
     "-threads","1","-c:v","png","-f","image2pipe","pipe:1"]};
 }catch(error){clean();throw error}
}
function unpack(stdout,stderr,divisor=1){
 const info=stderr.toString(),d=info.match(/Duration: (\d+):(\d+):([\d.]+)/);
 if(/alpha_mode\s*:\s*1/i.test(info))throw Error("WebM alpha needs libvpx. Use a PNG sequence or ProRes 4444.");
 const frames=[];
 for(let i=0;i<stdout.length;){
   const start=i;
   if(stdout.readUInt32BE(i)!==0x89504e47||stdout.readUInt32BE(i+16)*stdout.readUInt32BE(i+20)*divisor*divisor>4194304)throw Error("Invalid video frame or above 4 MP");
   i+=8;
   while(i+12<=stdout.length){
     const len=stdout.readUInt32BE(i),end=stdout.toString("ascii",i+4,i+8)==="IEND";
     i+=12+len;
     if(end)break;
   }
   if(i>stdout.length)throw Error("Truncated frame");
   frames.push("data:image/png;base64,"+stdout.toString("base64",start,i));
 }
 if(!frames.length)throw Error("Empty VFX video frame");
 return {frames,width:stdout.readUInt32BE(16),height:stdout.readUInt32BE(20),duration:d?Math.round((+d[1]*3600+d[2]*60+Number(d[3]))*1000):0};
}
let busy=0;
export async function framesAsync(request){
 if(busy>=3)throw Error("Decoder busy");
 const {args,clean}=input(request);
 busy++;
 try{
   const {stdout,stderr}=await run(ffmpeg(),args,opts).catch(()=>{throw Error("Cannot decode clip with installed FFmpeg")});
   return unpack(stdout,stderr,request.divisor);
 }finally{busy--;clean()}
}
export function frameReader(){
 const cache=videoBatches();
 return (asset,index,fps)=>{
   if(asset.frames)return asset.frames[index];
   const start=index-index%4,id=cache.key(asset,start,fps,1);
   let frames=cache.get(id);
   if(!frames){
     const {args,clean}=input({source:asset.source,start,fps});
     try{
       const result=spawnSync(ffmpeg(),args,opts);
       if(result.error||result.status!==0)throw Error("Cannot decode clip with installed FFmpeg");
       frames=unpack(result.stdout,result.stderr).frames;
       cache.put(id,frames);
     }finally{clean()}
   }
   return frames[index-start]||frames.at(-1);
 };
}
