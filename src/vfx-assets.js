import { svgFrame } from "./vfx-svg.js";
// Embedded media only. A pack is bounded UTF-8 JSON, never an archive or executable.
const checked=new WeakMap();
export function validateAsset(asset){
 if(!asset||typeof asset.name!=="string"||asset.name.length>200)throw Error("Invalid VFX asset");

 if(asset.source){
   if(!Number.isInteger(asset.duration)||asset.duration<1||asset.duration>600000||asset.frames!=null||asset.frameEnds!=null)throw Error("Invalid video asset");
   if(checked.get(asset)===asset.source)return;
   if(typeof asset.source!=="string"||asset.source.length>33554432||
      !/^data:video\/(mp4|webm|quicktime|gif);base64,[a-zA-Z0-9+/=]+$/.test(asset.source))throw Error("Invalid video asset");
   checked.set(asset,asset.source);
 }else{
   if(!Array.isArray(asset.frames)||!asset.frames.length||asset.frames.length>300)throw Error("Invalid PNG sequence");
   const ends=asset.frameEnds;
   if(ends!=null&&(!Array.isArray(ends)||ends.length!==asset.frames.length||
     ends.some((t,i)=>!Number.isInteger(t)||t<1||t>600000||i>0&&t<=ends[i-1])))
     throw Error("Invalid WebP timing");
   const prev=checked.get(asset);
   let size=0;
   asset.frames.forEach((src,i)=>{
     if(typeof src!=="string"||(size+=src.length)>33554432)throw Error("Sequence exceeds 24 MiB");
     if(prev?.[i]===src)return;
     if(!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(src))throw Error("Invalid PNG");
     const head=Uint8Array.from(atob(src.split(",")[1].slice(0,32)),c=>c.charCodeAt(0));
     const v=new DataView(head.buffer);
     if(!v.getUint32(16)||!v.getUint32(20)||v.getUint32(16)*v.getUint32(20)>16777216)throw Error("PNG exceeds 16 MP");
   });
   checked.set(asset,asset.frames.slice());
 }
}
export function frameIndex(asset,f,time){
 if(asset.frameEnds){
   const ends=asset.frameEnds,duration=ends.at(-1);
   const start=Math.min(duration-1,f.trim||0),end=Math.min(duration,f.trimEnd||duration);
   const elapsed=Math.floor(time*1000*(f.rate??1)+1e-8);
   if(f.loop===false&&elapsed>=end-start)return -1;
   const offset=elapsed%(end-start);
   const stamp=f.reverse?end-1-offset:start+offset;
   return ends.findIndex(t=>stamp<t);
 }
 const fps=f.fps||24,n=asset.frames?.length||Math.ceil(asset.duration*fps/1000);
 const first=Math.min(n-1,Math.floor((f.trim||0)*fps/1000));
 const end=Math.min(n,Math.max(first+1,Math.ceil((f.trimEnd||600000)*fps/1000)));
 let i=Math.floor(time*(f.rate??1)*fps+1e-8);
 if(f.loop===false&&i>=end-first)return -1;
 i%=end-first;
 return f.reverse?end-1-i:first+i;
}
// Retain compressed batches by byte cost. Keys do not keep editors or clips alive.
// Current cursors hold one visible URL each even when their prefetch is evicted.
export function videoBatches(limit=64*1024*1024){
 const entries=new Map();
 let ids=new WeakMap(),serial=0,bytes=0;
 function key(asset,start,fps,divisor){
   if(!ids.has(asset))ids.set(asset,++serial);
   return [ids.get(asset),start,fps,divisor].join("/");
 }
 function remove(k){
   const old=entries.get(k);
   if(old){bytes-=old.cost;entries.delete(k)}
 }
 return {
   key,
   get(k){
     const entry=entries.get(k);
     if(entry){entries.delete(k);entries.set(k,entry);return entry.frames}
   },
   put(k,frames){
     const cost=frames.reduce((n,src)=>n+2*src.length,0);
     remove(k);
     if(cost>limit)return;
     while(bytes+cost>limit||entries.size>=128)remove(entries.keys().next().value);
     entries.set(k,{frames,cost});bytes+=cost;
   },
   clear(){entries.clear();ids=new WeakMap();bytes=0},
   stats:()=>({bytes,count:entries.size})
 };
}
const batches=videoBatches(),reads=new Map(),sizes=new WeakMap();
let cursors=new WeakMap(),generation=0;
export function clearVideoPreview(){
 generation++;batches.clear();cursors=new WeakMap();
}
function previewDivisor(asset,ratio){
 const size=sizes.get(asset);
 if(!size)return 1;
 // Integral division preserves the aspect ratio and the local anchor exactly.
 return [8,4,2].find(d=>ratio<=1/d&&size.width%d===0&&size.height%d===0)||1;
}
export function previewSource(fx,redraw,ratio=1){
 const {asset,index,fps}=fx;
 if(asset.frames)return asset.frames[index];
 const start=index-index%4;
 const owner=fx.f||asset;
 let state=cursors.get(owner);
 if(!state||state.asset!==asset){
   state={asset};cursors.set(owner,state);
 }
 const divisor=previewDivisor(asset,ratio),id=batches.key(asset,start,fps,divisor);
 fx.proxy=divisor;
 if(state.id===id&&state.index===index)return state.url;
 const cached=batches.get(id);
 if(cached)return cached[index-start]||cached.at(-1);
 if(state.busy||state.error||!window.desktop)return;
 let promise=reads.get(id);
 const version=generation;
 if(!promise){
   if(reads.size>=2)return;
   promise=window.desktop.action("vfx-frames",{source:asset.source,start,fps,divisor,decoder:sizes.get(asset)?.decoder}).then(batch=>{
     if(version===generation){
       if(divisor===1&&batch.width)sizes.set(asset,{width:batch.width,height:batch.height,decoder:batch.decoder});
       batches.put(id,batch.frames);
     }
     return batch;
   }).finally(()=>reads.delete(id));
   reads.set(id,promise);
 }
 state.busy=true;
 promise.then(({frames})=>{
   Object.assign(state,{id,index,url:frames[index-start]||frames.at(-1)});
 }).catch(err=>{
   if(version===generation){state.error=true;alert(err.message)}
 }).finally(()=>{state.busy=false;redraw()});
}
async function asURL(file){
 return new Promise((resolve,reject)=>{
   const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);
   reader.readAsDataURL(file);
 });
}
// Decode animated WebP once at import. Saved scenes and CLI exports then use
// the existing PNG sequence path even on machines without WebCodecs.
async function animatedWebP(file){
 const head=new Uint8Array(await file.slice(0,30).arrayBuffer());
 if(head.length<30||String.fromCharCode(...head.subarray(8,16))!=="WEBPVP8X"||!(head[20]&2))return false;
 const dimension=i=>1+head[i]+256*head[i+1]+65536*head[i+2];
 if(dimension(24)*dimension(27)>16777216)throw Error("Image exceeds 16 MP");
 return true;
}
async function readAnimation(file,asset){
 if(!globalThis.ImageDecoder||!await ImageDecoder.isTypeSupported("image/webp"))
   throw Error("Animated WebP needs WebCodecs. Import a PNG sequence instead.");
 const decoder=new ImageDecoder({data:await file.arrayBuffer(),type:"image/webp",preferAnimation:true});
 const canvas=document.createElement("canvas");
 let end=0,size=0;
 try{
   await decoder.tracks.ready;
   const total=decoder.tracks.selectedTrack?.frameCount;
   if(!total||total>300)throw Error("Animated WebP needs 1–300 frames");
   asset.frameEnds=[];
   for(let frameIndex=0;frameIndex<total;frameIndex++){
     const {image}=await decoder.decode({frameIndex});
     try{
       const {displayWidth:w,displayHeight:h}=image;
       if(w*h>16777216)throw Error("Image exceeds 16 MP");
       if(!frameIndex){canvas.width=w;canvas.height=h}
       const ctx=canvas.getContext("2d");
       ctx.clearRect(0,0,w,h);ctx.drawImage(image,0,0);
       end+=Math.max(1,Math.round(image.duration/1000));
       if(end>600000)throw Error("Clip exceeds 10 minutes");
       asset.frameEnds.push(end);
     }finally{image.close()}
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
     if(!blob)throw Error("Cannot encode WebP frame");
     const url=await asURL(blob);
     if((size+=url.length)>33554432)throw Error("Decoded sequence exceeds 24 MiB");
     asset.frames.push(url);
   }
 }finally{decoder.close();canvas.width=0}
}
export async function importAsset(files){
 const list=[...files].sort((a,b)=>a.name.localeCompare(b.name,"en",{numeric:true}));
 const file=list[0],asset={name:file.name};
 if(list.length>300||list.reduce((v,a)=>v+a.size,0)>24*1024*1024)throw Error("Import up to 300 images or 24 MiB");
 const ext=file.name.split(".").at(-1).toLowerCase();
 const mime=new Map([["mp4","mp4"],["webm","webm"],["mov","quicktime"],["gif","gif"]]).get(ext);
 if(mime&&list.length===1){
   if(!window.desktop)throw Error("Video effects require AnimationApp desktop");
   asset.source="data:video/"+mime+";base64,"+(await asURL(file)).split(",")[1];
   const {duration,width,height,decoder,frames}=await window.desktop.action("vfx-frames",{source:asset.source,start:0,fps:24});
   if(!duration||duration>600000)throw Error("Clip must have a duration up to 10 minutes");
   asset.duration=duration;
   sizes.set(asset,{width,height,decoder});
   batches.put(batches.key(asset,0,24,1),frames);
 }else{
   asset.frames=[];
   let encoded=0;
   for(const a of list){
     if(/\.svg$/i.test(a.name)){
       const url=await svgFrame(a);
       if((encoded+=url.length)>33554432)throw Error("Sequence exceeds 24 MiB");
       asset.frames.push(url);
       continue;
     }
     if(!/\.(png|webp)$/i.test(a.name))throw Error("Unsupported format. Use PNG, SVG, WebP, GIF, MP4, MOV, WebM or an AnimationApp preset.");
     if(/\.webp$/i.test(a.name)&&await animatedWebP(a)){
       if(list.length!==1)throw Error("Import animated WebP separately");
       await readAnimation(a,asset);
       break;
     }
     const image=await createImageBitmap(a);
     try{
       if(image.width*image.height>16777216)throw Error("Image exceeds 16 MP");
       if(/\.png$/i.test(a.name))asset.frames.push(await asURL(a));
       else{
         const c=document.createElement("canvas");c.width=image.width;c.height=image.height;
         c.getContext("2d").drawImage(image,0,0);asset.frames.push(c.toDataURL());
       }
     }finally{image.close()}
     if((encoded+=asset.frames.at(-1).length)>33554432)throw Error("Sequence exceeds 24 MiB");
   }
 }
 validateAsset(asset);
 return asset;
}
