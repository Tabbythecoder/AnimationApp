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
function input({source,start,fps,divisor=1,decoder}){
 if(![1,2,4,8].includes(divisor))throw Error("Invalid preview divisor");
 const scale=divisor===1?"":",scale=iw/"+divisor+":ih/"+divisor+":flags=area";
 if(typeof source!=="string"||source.length>33554432||!/^data:video\/(mp4|webm|quicktime|gif);base64,[A-Za-z0-9+/=]+$/.test(source)||
   !Number.isInteger(start)||start<0||start>36000||!Number.isFinite(fps)||fps<1||fps>60)throw Error("Invalid VFX media");
 const format=source.startsWith("data:video/webm")?"matroska":source.startsWith("data:video/gif")?"gif":"mov";
 if(decoder!=null&&(format!=="matroska"||!["libvpx","libvpx-vp9"].includes(decoder)))
   throw Error("Invalid WebM decoder");
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"aafx-")),file=path.join(dir,"clip");
 const clean=()=>fs.rmSync(dir,{force:true,recursive:true});
 try{
   fs.writeFileSync(file,Buffer.from(source.split(",")[1],"base64"),{mode:0o600});
   return {clean,args:codec=>["-nostdin","-hide_banner","-max_alloc","134217728","-protocol_whitelist","file",
     ...(codec?["-c:v",codec]:[]),"-threads","2","-filter_threads","1","-f",format,"-ss",String(start/fps),"-i",file,
     "-map","0:v:0","-an","-sn","-dn","-vf","fps="+fps+":round=up"+scale,"-frames:v","4","-pix_fmt","rgba",
     "-threads","1","-c:v","png","-f","image2pipe","pipe:1"]};
 }catch(error){clean();throw error}
}
// Native VPx drops the extra alpha plane. Select the matching libvpx decoder
// only for tagged WebM, then reuse the choice on subsequent seeks.
function alphaDecoder(source,stderr,decoder){
 if(decoder||!source.startsWith("data:video/webm;"))return;
 const stream=stderr.toString().split("Output #")[0].match(/Stream #\d+:\d+[^\n]*Video: (vp[89])\b[\s\S]*?(?=Stream #|Stream mapping:|$)/);
 if(stream&&/alpha_mode\s*:\s*1\b/i.test(stream[0]))return stream[1]==="vp9"?"libvpx-vp9":"libvpx";
}
function unpack(stdout,stderr,divisor=1,decoder){
 const info=stderr.toString(),d=info.match(/Duration: (\d+):(\d+):([\d.]+)/);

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
 return {frames,decoder,width:stdout.readUInt32BE(16),height:stdout.readUInt32BE(20),duration:d?Math.round((+d[1]*3600+d[2]*60+Number(d[3]))*1000):0};
}
let busy=0;
export async function framesAsync(request){
 if(busy>=3)throw Error("Decoder busy");
 const {args,clean}=input(request);
 busy++;
 try{
   let decoder=request.decoder;
   for(;;){
     const {stdout,stderr}=await run(ffmpeg(),args(decoder),opts).catch(()=>{
       throw Error(decoder?"WebM alpha requires FFmpeg with libvpx":"Cannot decode clip with installed FFmpeg");
     });
     const needed=alphaDecoder(request.source,stderr,decoder);
     if(!needed)return unpack(stdout,stderr,request.divisor,decoder);
     decoder=needed;
   }
 }finally{busy--;clean()}
}
export function frameReader(){
 const cache=videoBatches(),decoders=new WeakMap();
 return (asset,index,fps)=>{
   if(asset.frames)return asset.frames[index];
   const start=index-index%4,id=cache.key(asset,start,fps,1);
   let frames=cache.get(id);
   if(!frames){
     const {args,clean}=input({source:asset.source,start,fps});
     try{
       let decoder=decoders.get(asset);
       for(;;){
         const result=spawnSync(ffmpeg(),args(decoder),opts);
         if(result.error||result.status!==0)throw Error(decoder?"WebM alpha requires FFmpeg with libvpx":"Cannot decode clip with installed FFmpeg");
         const needed=alphaDecoder(asset.source,result.stderr,decoder);
         if(!needed){
           frames=unpack(result.stdout,result.stderr).frames;
           break;
         }
         decoder=needed;
         decoders.set(asset,decoder);
       }
       cache.put(id,frames);
     }finally{clean()}
   }
   return frames[index-start]||frames.at(-1);
 };
}
