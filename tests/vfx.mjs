import assert from "node:assert/strict";
import {layer,project,validate,key,val,framePose,point} from "../src/engine.js";
import {effect,channel,removeEffect,insertStack,stack} from "../src/vfx-model.js";
import {drawList} from "../src/composite.js";
import {renderFrames} from "../src/renderer.js";
import {png} from "../src/pixels.js";
import {copyKeys,pasteKeys} from "../src/animation.js";
import {retime} from "../src/studio.js";

const p=project(96,54),l=layer("ink",12,12);
const rgba=Buffer.alloc(24*24*4);
for(let y=3;y<21;y++)for(let x=2;x<22;x++)rgba.writeUInt32BE(x===2?0xc0604080:0xc06040ff,(x+y*24)*4);
l.src="data:image/png;base64,"+png({data:rgba,w:24,h:24}).toString("base64");
p.layers=[l];p.duration=1000;
const frame=(time=0,doc=p)=>renderFrames(validate(doc),time,false).next().value.data;
const legacy=frame(),f=effect("Exposure",l),ch=channel(f,"stops");
l.effects=[f];key(l,0,ch,0,"linear");key(l,400,ch,1);
assert.equal(val(l,200,ch),.5);
assert.deepEqual(frame(),legacy);
assert.notDeepEqual(frame(300),legacy);
const reopened=validate(JSON.parse(JSON.stringify(p)));
assert.deepEqual(frame(300,reopened),frame(300));
const copied=copyKeys(p,new Map(),l,400);
pasteKeys(p,copied,l,800);retime(p,new Map([[l.id,new Set([800])]]),-100);
assert.equal(l.tracks[ch].at(-1).time,700);
insertStack(l,stack(l));removeEffect(l,l.effects[1]);validate(p);
l.fxBypass=true;assert.deepEqual(frame(300),legacy);delete l.fxBypass;
f.mask="outside";assert.equal(frame(300)[4*(96*12+12)],192);
removeEffect(l,f);assert.deepEqual(frame(),legacy);
const adjustment={...layer("Grade",48,27),adjustment:true};
adjustment.effects=[effect("Exposure",adjustment)];
p.layers.unshift(adjustment);assert.notDeepEqual(frame(),legacy);
adjustment.effects[0].enabled=false;assert.deepEqual(frame(),legacy);
p.layers.shift();
l.effects=[{...f,type:"unknown"}];assert.throws(()=>validate(p));l.effects=[];
console.log("VFX stack, alpha, timing, mask, adjustment, persistence and legacy OK");

const parent=layer("Bone",12,12);
l.parent=parent.id;p.layers.push(parent);
key(parent,0,"x",5,"linear");key(parent,700,"x",50);
key(parent,0,"y",12);key(parent,0,"scale",130);key(parent,0,"rotation",22);
const original=frame(300);
for(const type of ["Glow","Eye Trail","Eye Glow","Electric Lightning","Energy Aura","Camera Shake","Motion Blur","Afterimage","Radial Speed Lines","Impact Frame"]){
 const fx=effect(type,l);
 if(type==="Impact Frame")fx.start=300;
 if(type==="Electric Lightning"){fx.values.endX=40;fx.values.endY=15}
 if(type==="Radial Speed Lines"){fx.values.radius=2;fx.values.length=26}
 l.effects=[fx];
 const output=frame(300);
 assert(!output.equals(original),type+" must change output");
 frame(610);assert(output.equals(frame(300)),type+" seek determinism");
 if(type==="Impact Frame")assert.equal(drawList(p,500).some(o=>o.fx),false);
 if(type==="Eye Trail"){
   const a=drawList(p,300).find(o=>o.fx).fx[0];
   assert.deepEqual(point(a.m,12,12),point(framePose(p,300)(parent).m,12,12));
   assert.deepEqual(a.history(200),framePose(p,100)(l).m);
 }
}
console.log("VFX motion, attachment, timed impact and random access OK");

const {catalog,particles}=await import("../src/vfx-model.js");
for(const type of Object.keys(catalog)){
 if(["Overlay","3D LUT"].includes(type))continue;
 const fx=effect(type,l);
 if(type==="Sprite Particles"||type==="Displacement Map")fx.asset={frames:[l.src],name:"test.png"};
 if(type==="Energy Slash"){fx.values.endX=32;fx.values.endY=7}
 if(type==="Shockwave")fx.values.radius=4;
 if(type==="Light Sweep")fx.values.radius=64;
 if(type==="Impact Frame")fx.start=300;
 if(type==="Ink Dissolve")fx.values.amount=73;
 if(type==="Bloom")fx.values.threshold=25;
 if(type==="Drop Shadow")fx.values.length=5;
 if(type==="Vignette")fx.values.midpoint=0;
 if(particles.includes(type))Object.assign(fx.values,{radius:10,velocity:12,life:1,rate:20,gravity:2});
 l.effects=[fx];
 const output=frame(300);
 assert(!output.equals(original),type+" changed pixels");
 frame(900);assert(output.equals(frame(300)),type+" deterministic");
}
console.log(Object.keys(catalog).length+" implementations including separately tested overlays and LUTs");

const {parseCube,gradeCube}=await import("../src/vfx-lut.js");
const {parsePreset,presetData,adapted}=await import("../src/vfx-presets.js");
const cubeText="LUT_3D_SIZE 2\n"+Array.from({length:8},(_,i)=>[i>>2,(i>>1)&1,i&1].join(" ")).join("\n");
const lut=parseCube(cubeText,"swap.cube");
const pixel=Uint8ClampedArray.of(28,95,213,123,255,0,128,255),out=new Uint8ClampedArray(8);
gradeCube(lut,pixel,out);
assert.deepEqual([...out],[213,95,28,123,128,0,255,255]);
assert.throws(()=>parseCube("LUT_3D_SIZE 5000","bad"));
assert.throws(()=>parseCube(cubeText.slice(0,-6),"bad"));
assert.throws(()=>parseCube("DOMAIN_MIN 1 0 0\n"+cubeText,"bad"));
const grade=Object.assign(effect("3D LUT",l),{lut});
l.effects=[grade];
const graded=frame(300);
assert(!graded.equals(original));
const pack=parsePreset(JSON.stringify(presetData(l,l.effects,"Swap")));
removeEffect(l,grade);
insertStack(l,adapted(pack,l,p));
assert.deepEqual(frame(300),graded);
key(l,300,channel(l.effects[0],"opacity"),0);
assert.deepEqual(frame(300),original);
l.effects[0].lut.rgb="broken";
assert.throws(()=>validate(p));
removeEffect(l,l.effects[0]);
const {applyStack}=await import("../src/vfx.js");
for(const type of ["Gaussian Blur","Directional Blur","Turbulent Displace"]){
 const fx=effect(type,l);
 fx.values.radius=2;
 fx.values.amount!=null&&(fx.values.amount=1);
 const input=Uint8ClampedArray.from({length:9*9*4},(_,i)=>i%4===0?255:0);
 input.set([0,127,235,255],4*40);
 const result=applyStack(input,9,9,[1,0,0,1,0,0],[{f:fx,v:fx.values,time:0,m:[1,0,0,1,0,0],opacity:1}]);
 assert(result.some((v,i)=>i%4===3&&v>0));
 for(let i=0;i<result.length;i+=4)if(result[i+3])assert.deepEqual([...result.slice(i,i+3)],[0,127,235]);
}
console.log("3D LUT interpolation, preset and transparent-edge filtering OK");

const {commonPrefix}=await import("../src/composite.js");
const base=project(96,54);
const back={...layer("back",12,12),src:l.src};
const front={...layer("front",12,12),src:l.src};
base.layers=[front,back];
base.height=54;base.duration=600;
key(front,0,"x",15,"linear");key(front,600,"x",48);
const tint=effect("Color Tint",back);
back.effects=[tint];
const firstList=drawList(base,0);
assert.equal(commonPrefix(firstList,drawList(base,100)),1);
tint.values.red++;
assert.equal(commonPrefix(firstList,drawList(base,100)),0);
tint.values.red--;
tint.fadeIn=240;
assert.equal(commonPrefix(drawList(base,100),drawList(base,150)),0);
tint.fadeIn=0;
const render=(useCache)=>Array.from(renderFrames(base,null,false,undefined,useCache),f=>Buffer.from(f.data));
for(const type of ["Color Tint","Glow","Gaussian Blur","Dust","Turbulent Displace"]){
 back.effects=[effect(type,back)];
 if(["Dust","Turbulent Displace"].includes(type))
   assert.equal(commonPrefix(drawList(base,100),drawList(base,133)),0);
 assert.deepEqual(render(true),render(false),type+" cached frames");
}
back.effects=[tint];
tint.end=390;
key(back,200,channel(tint,"intensity"),70,"stepped");
key(back,300,channel(tint,"intensity"),15);
assert.deepEqual(render(true),render(false));
console.log("VFX background reuse, Inspector changes, effect timing and dynamic fallback OK");
const outline=effect("Outline",l);
outline.values.thickness=1;
const ink=Uint8ClampedArray.from({length:5*5*4},()=>0);
ink.set([255,164,14,255],48);
const border=applyStack(ink,5,5,[1,0,0,1,0,0],[{f:outline,v:outline.values,time:0,m:[1,0,0,1,0,0],opacity:1}]);
assert.deepEqual([...border.slice(48,52)],[255,164,14,255]);
assert.deepEqual([...border.slice(44,48)],[0,0,0,255]);
assert.equal(border[3],0);
assert.equal(ink[47],0);

{
 const child=project(16,16),parent=project(32,18);
 parent.background="#17293b";
 const art=layer("Translucent",0,0),grade={...layer("Grade",0,0),adjustment:true};
 const data=Buffer.alloc(16*16*4);
 data.writeUInt32BE(0x30507080,0);
 data.writeUInt32BE(0x305070ff,4);
 art.src="data:image/png;base64,"+png({w:16,h:16,data}).toString("base64");
 const exposure=effect("Exposure",grade);
 exposure.start=100;exposure.end=500;
 grade.effects=[exposure];key(grade,0,"opacity",50);
 child.layers=[grade,art];
 const wrapper={...layer("Child",0,0),comp:child};
 key(wrapper,0,"x",6);key(wrapper,0,"opacity",50);
 parent.layers=[wrapper];
 const pixel=(buffer,x)=>[...buffer.subarray(x*4,x*4+4)];
 const base=[23,41,59,255];
 const blend=(alpha,factor)=>base.map((v,k)=>k===3?v:Math.round(v*(1-alpha)+[48,80,112][k]*factor*alpha));
 for(const doc of [parent,JSON.parse(JSON.stringify(parent))]){
   for(const t of [0,100,300,500,100]){
     const result=frame(t,doc),gain=t>=100&&t<500?1.5:1;
     assert.deepEqual(pixel(result,6),blend(64/255,gain));
     assert.deepEqual(pixel(result,7),blend(.5,gain));
     for(const x of [0,5,8,20,31])assert.deepEqual(pixel(result,x),base);
   }
 }
 const outer=project(32,18);outer.background=parent.background;
 outer.layers=[{...layer("Outer",0,0),comp:parent}];
 assert.deepEqual(frame(300,outer),frame(300,parent));
 const identity={...layer("Outer grade",0,0),adjustment:true};
 identity.effects=[effect("Exposure",identity)];identity.effects[0].values.stops=0;
 parent.layers.unshift(identity);
 assert.deepEqual(pixel(frame(300,outer),6),blend(64/255,1.5));
 outer.height=18;outer.duration=600;
 const hashes=enabled=>Array.from(renderFrames(outer,null,false,undefined,enabled),x=>x.data.toString("base64"));
 assert.deepEqual(hashes(true),hashes(false));
 console.log("Nested grade, parent colour, translucent ink, fades and cache parity OK");
}

{
 const identity=[1,0,0,1,0,0],art=layer("Stripe",4,1);
 const stripe=Uint8ClampedArray.from({length:8*2*4},(_,i)=>i%4===3?255:Math.floor(i/4)*10);
 const apply=(f,media)=>applyStack(stripe,8,2,identity,[{f,v:f.values,time:0,m:identity,opacity:1,media}]);
 const split=effect("Comic Split Screen",art);
 Object.assign(split.values,{direction:0,thickness:1});
 split.side="Left";
 const left=apply(split);
 split.side="Right";
 const right=apply(split);
 for(let i=3;i<stripe.length;i+=4)assert.equal(left[i]+right[i],255);
 const fracture=effect("Screen Crack",art);
 fracture.values.growth=0;
 assert.deepEqual(apply(fracture),stripe);
 fracture.values.growth=100;
 assert.notDeepEqual(apply(fracture),stripe);
 const map=effect("Displacement Map",art);
 const media={w:2,h:2,data:Uint8ClampedArray.from([0,128,0,255,0,128,0,0,128,128,0,255,255,128,0,255])};
 map.values.shiftX=1;
 const warped=apply(map,media);
 assert.equal(warped[12],stripe[8]);
 assert.equal(warped[16],stripe[16]);
 assert.equal(warped[44],stripe[44]);
 assert.equal(warped[48],stripe[52]);
 map.asset={frames:[l.src],name:"Map"};
 art.src=l.src;art.effects=[map,fracture,split];
 key(art,0,channel(fracture,"growth"),0);key(art,300,channel(fracture,"growth"),100);
 const pack=presetData(art,art.effects,"Page");
 assert.deepEqual(parsePreset(JSON.stringify(pack)),pack);
 pack.items[2].effect.side="wrong";
 assert.throws(()=>parsePreset(JSON.stringify(pack)),/panel/);
 console.log("Panel coverage, fracture growth, displacement and preset checks OK");
}

{
  // A top-level WebM grade must affect translucent ink exactly once.
  const scene=project(16,9);
  const grade={...layer("Grade",0,0),adjustment:true};
  const exposure=effect("Exposure",grade);
  exposure.end=100;
  grade.effects=[exposure];
  const pixels=Buffer.alloc(16*9*4,Buffer.from([40,60,80,128]));
  const art={...layer("Ink",0,0),src:"data:image/png;base64,"+png({w:16,h:9,data:pixels}).toString("base64")};
  scene.layers=[grade,art];
  scene.height=9;scene.duration=250;scene.fps=20;
  const render=cache=>Array.from(renderFrames(scene,null,false,undefined,cache,null,true),
    frame=>[...frame.data.subarray(0,4)]);
  assert.deepEqual(render(true)[0],[80,120,160,128]);
  key(grade,0,"opacity",50);
  assert.deepEqual(render(true)[0],[60,90,120,128]);
  assert.deepEqual(render(true)[2],[40,60,80,128]);
  assert.deepEqual(render(true),render(false));
}
