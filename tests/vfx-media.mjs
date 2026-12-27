import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {framesAsync,frameReader} from "../src/vfx-media.js";
import {useMediaBinary} from "../src/media.js";
import {layer,project,validate} from "../src/engine.js";
import {effect} from "../src/vfx-model.js";
import {frameIndex,validateAsset} from "../src/vfx-assets.js";
import {presetData,parsePreset,adapted} from "../src/vfx-presets.js";
import {decodeRaster,renderFrames} from "../src/renderer.js";
if(process.argv[2])useMediaBinary(process.argv[2]);
const src=execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","testsrc2=s=64x36:r=12:d=1","-c:v","libx264","-movflags","frag_keyframe+empty_moov","-f","mp4","pipe:1"]);
const source="data:video/mp4;base64,"+src.toString("base64");
const a=await framesAsync({source,start:0,fps:12});
assert.equal(a.frames.length,4);
const video={name:"test",source,duration:1000},seq={name:"seq",frames:a.frames};
validateAsset(video);validateAsset(seq);
const reader=frameReader();
for(const start of [4,0,8,4]){
 const d=await framesAsync({source,start,fps:12});
 assert.equal(reader(video,start,12),d.frames[0]);
}
assert.equal(frameIndex(seq,{fps:12,reverse:true},0),3);
assert.equal(frameIndex(seq,{fps:12,loop:false},1),-1);
assert.equal(frameIndex(seq,{fps:12},.35),0);
const p=project(64,36),l=layer("Grade",32,18);l.adjustment=true;p.layers=[l];
const f=Object.assign(effect("Overlay",l),{asset:video,fit:true,fps:12,rate:1,loop:true,trim:0,trimEnd:0,keyMode:"Alpha",keyColor:"#00ff00"});
l.effects=[f];
const frame=t=>renderFrames(validate(p),t,false).next().value.data;
const first=frame(0);
assert(!first.equals(frame(410)));
f.asset=seq;
assert.deepEqual(frame(0),first);
f.keyMode="Chroma Key";assert(!first.equals(frame(0)));
f.keyMode="Remove black";assert(!first.equals(frame(0)));
const pack=presetData(l,[f],"Overlay");
const loaded=parsePreset(JSON.stringify(pack));
assert.equal(adapted(loaded,l,p)[0].effect.asset.frames[0],a.frames[0]);
assert.throws(()=>parsePreset(JSON.stringify({...pack,path:"../bad"})));
assert.throws(()=>parsePreset(JSON.stringify({...pack,version:2})));
await assert.rejects(framesAsync({source:"file:///bad",start:0,fps:12}));
await assert.rejects(framesAsync({source:"data:video/mp4;base64,AAAA",start:0,fps:12}));
console.log("VFX video, sequence, keyers, preset validation OK");

await assert.rejects(framesAsync({source,start:0,fps:12,decoder:"libvpx"}),/decoder/);
for(const decoder of ["libvpx","libvpx-vp9"]){
 const rgba=Buffer.alloc(64*36*4*8,255);
 for(let i=0;i<rgba.length;i+=4){
   rgba[i+1]=0;
   rgba[i+3]=[0,128,255,255][Math.floor(i/4/16)%4];
 }
 const webm=execFileSync("ffmpeg",["-v","error","-f","rawvideo","-pix_fmt","rgba","-s","64x36","-r","8",
   "-i","pipe:0","-pix_fmt","yuva420p","-c:v",decoder,"-auto-alt-ref","0","-f","webm","pipe:1"],{input:rgba});
 const source="data:video/webm;base64,"+webm.toString("base64");
 const asset={name:"alpha.webm",source,duration:1000};
 const read=frameReader();
 for(const start of [0,4]){
   const batch=await framesAsync({source,start,fps:8,decoder:start?decoder:undefined});
   assert.equal(batch.decoder,decoder);
   assert.equal(read(asset,start,8),batch.frames[0]);
   const {data}=decodeRaster(Buffer.from(batch.frames[0].split(",")[1],"base64"));
   for(const [x,a] of [[8,0],[24,128],[48,255]])assert(Math.abs(data[4*x+3]-a)<5,decoder+" alpha "+x);
 }
 const small=await framesAsync({source,start:0,fps:8,divisor:2});
 assert.equal(small.width,32);
 assert(decodeRaster(Buffer.from(small.frames[0].split(",")[1],"base64")).data[3]<5);
}
console.log("VP8/VP9 alpha, proxy and CPU frame reader OK");

const fs=await import("node:fs"),os=await import("node:os"),path=await import("node:path");
const {readProject,writeProject}=await import("../src/project-files.js");
const {previewSource}=await import("../src/vfx-assets.js");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"aa-vfx-"));
try{
 f.asset=video;
 const copy={...f,id:crypto.randomUUID()};
 l.effects.push(copy);
 writeProject(p,tmp,true);
 const assets=fs.readdirSync(path.join(tmp,"assets"));
 assert.equal(assets.length,1);
 assert(assets[0].endsWith(".vmp4"));
 assert.deepEqual(readProject(tmp),p);
 const doc=fs.readFileSync(path.join(tmp,"scene.json"),"utf8");
 assert(!doc.includes("base64"));
 video.duration=0;
 assert.throws(()=>validate(p));
 video.duration=1000;
 let calls=0;
 globalThis.window={desktop:{action:async (_,q)=>{
   calls++;
   return {frames:[0,1,2,3].map(i=>String(i+q.start))};
 }}};
 const read=(f,index)=>previewSource({asset:video,f,index,fps:12},()=>{});
 read(f,0);read(copy,0);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,1);
 assert.equal(read(f,1),"1");
 read(copy,6);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(read(copy,7),"7");
 assert.equal(read(f,2),"2");
 assert.equal(calls,2);
}finally{
 delete globalThis.window;
 fs.rmSync(tmp,{recursive:true,force:true});
}
console.log("Portable VFX deduplication and independent video cursors OK");

const {videoBatches,clearVideoPreview}=await import("../src/vfx-assets.js");
const lru=videoBatches(16);
lru.put("a",["1234"]);lru.put("b",["1234"]);lru.get("a");lru.put("c",["abcd"]);
assert.equal(lru.get("b"),undefined);
assert.deepEqual(lru.stats(),{count:2,bytes:16});
lru.put("c",["123456789"]);
assert.deepEqual(lru.stats(),{count:1,bytes:8});
lru.clear();assert.equal(lru.stats().bytes,0);
await assert.rejects(framesAsync({source,start:0,fps:12,divisor:3}));
const proxy=await framesAsync({source,start:0,fps:12,divisor:4});
assert.deepEqual([proxy.width,proxy.height],[16,9]);
assert.deepEqual([a.width,a.height],[64,36]);
const seen=[];
globalThis.window={desktop:{action:async(_,q)=>{
 seen.push(q.divisor);
 return q.divisor===4?proxy:a;
}}};
try{
 clearVideoPreview();
 const fx={asset:video,f,index:0,fps:12};
 const request=ratio=>new Promise(resolve=>{
   const url=previewSource(fx,()=>resolve(),ratio);
   if(url)resolve(url);
 });
 await request(1);
 assert.equal(await request(1),a.frames[0]);
 await request(.25);
 assert.equal(await request(.25),proxy.frames[0]);
 assert.equal(fx.proxy,4);
 assert.equal(await request(1),a.frames[0]);
 assert.equal(fx.proxy,1);
 assert.deepEqual(seen,[1,4]);
 assert.equal(frameReader()(video,0,12),a.frames[0]);
}finally{clearVideoPreview();delete globalThis.window}
console.log("Byte budget, preview proxy, resolution switch and full export OK");

const timed={name:"Uneven.webp",frames:[a.frames[0],reader(video,4,12)],frameEnds:[400,600]};
validateAsset(timed);
assert.throws(()=>validateAsset({...timed,frameEnds:[400,399]}));
assert.throws(()=>validateAsset({...timed,frameEnds:[400]}));
assert.deepEqual([0,.399,.4,.599,.6].map(t=>frameIndex(timed,{},t)),[0,0,1,1,0]);
assert.deepEqual([0,.099,.1,.2].map(t=>frameIndex(timed,{reverse:true,trim:300,trimEnd:500,loop:false},t)),[1,1,0,-1]);
f.asset=timed;f.keyMode="Alpha";l.effects=[f];
assert.deepEqual(frame(0),frame(399));
assert.notDeepEqual(frame(0),frame(400));
assert.deepEqual(frame(0),frame(600));
assert.deepEqual(parsePreset(JSON.stringify(presetData(l,[f],"Timed"))).items[0].effect.asset,timed);
console.log("Variable WebP timing, trimmed reverse playback, presets and render OK");
{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"aafx-timed-"));
 try{
   writeProject(p,folder,true);
   const reopened=readProject(folder);
   assert.deepEqual(reopened,p);
   const outside=project(128,72);
   const holder={...layer("Child",0,0),comp:reopened};
   const {key}=await import("../src/engine.js");
   key(holder,0,"x",60);
   outside.layers=[holder];
   const out=renderFrames(validate(outside),400,false).next().value.data;
   assert.deepEqual(out.subarray(0,60*4),Buffer.alloc(60*4,255));
   assert.deepEqual(out.subarray(60*4,124*4),frame(400).subarray(0,64*4));
 }finally{fs.rmSync(folder,{recursive:true,force:true})}
}
console.log("Timed frames in a translated composition and folder round trip OK");

{
 const scene=project(64,36);
 scene.height=36;scene.fps=12;scene.duration=500;
 const art={...layer("Two textures",32,18),adjustment:true};
 scene.layers=[art];
 art.effects=timed.frames.map(src=>({...f,id:crypto.randomUUID(),asset:{name:"Texture",frames:[src]}}));
 const draw=cached=>{
   let count=0;
   const read=bytes=>{count++;return decodeRaster(bytes)};
   const frames=Array.from(renderFrames(scene,null,false,read,cached),frame=>Buffer.from(frame.data));
   return {frames,count};
 };
 const cached=draw(true),direct=draw(false);
 assert.equal(cached.count,2);
 assert.equal(direct.count,12);
 assert.deepEqual(cached.frames,direct.frames);
 console.log("Two overlay textures decoded once each with matching RGBA");
}
