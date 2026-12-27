import { checkCube } from "./vfx-lut.js";
import { validateAsset } from "./vfx-assets.js";
// Effect values are in layer coordinates. Animated values live on ordinary layer tracks.
export const ranges={
 opacity:[100,0,100],intensity:[70,0,300],radius:[16,1,200],threshold:[50,0,255],
 red:[59,0,255],green:[178,0,255],blue:[255,0,255],x:[0,-8192,8192],y:[0,-8192,8192],
 feather:[0,0,128],expand:[0,-128,128]
};
export const catalog={
 "Color Tint":["Color","intensity","red","green","blue"],
 "Exposure":["Color","stops"]
};
ranges.stops=[1,-5,5];
export const blends=["normal","screen","add","multiply"];
export const maskModes=["none","inside","outside","edge"];
export function channel(f,k){return "fx:"+f.id+":"+k}
export function parameter(l,name){
 if(!name.startsWith("fx:"))return;
 const [,id,k,extra]=name.split(":");
 if(extra!==undefined)return;
 const f=l.effects?.find(a=>a.id===id);
 if(f&&Object.hasOwn(f.values,k))return {f,k};
}
export function effect(type,l){
 if(!Object.hasOwn(catalog,type))throw Error("Unknown VFX type");
 const values={};
 for(const k of ["opacity","feather","expand",...catalog[type].slice(1)])values[k]=ranges[k][0];
 if("x" in values){values.x=Math.max(-8192,Math.min(8192,l.px));values.y=Math.max(-8192,Math.min(8192,l.py))}
 if(type==="Comic Split Screen")Object.assign(values,{direction:15,thickness:8,red:12,green:12,blue:12});
 if(type==="Screen Crack")Object.assign(values,{length:320,thickness:2,branches:9,red:16,green:16,blue:16});
 if(type==="Outline")Object.assign(values,{red:0,green:0,blue:0});
 if(type==="Inner Shadow")Object.assign(values,{red:0,green:0,blue:0,length:6,direction:50});
 if(type==="Drop Shadow")Object.assign(values,{red:0,green:0,blue:0,length:16,direction:55});
 if(type==="Rim Light")values.length=6;
 if(type==="Light Sweep")Object.assign(values,{radius:57,direction:25});
 if(type==="Energy Slash")values.bendY=-35;
 if(type==="Vignette")values.intensity=115;
 if(type==="Manga Halftone")values.radius=6;
 if(type==="Sparks"||type==="Embers")Object.assign(values,{red:255,green:212,blue:98,red2:241,green2:54,blue2:6,spin:0});
 if(type==="Dust"||type==="Ash")Object.assign(values,{velocity:18,radius:140,gravity:4,life:5,red:236,green:230,blue:204});
 if(type==="Sprite Particles")Object.assign(values,{red:255,green:255,blue:255,red2:255,green2:255,blue2:255,size:24});
 if(type==="Ink Fragments")Object.assign(values,{red:4,green:4,blue:4,red2:0,green2:0,blue2:0,spread:6});
 if(type==="Electric Lightning"||type==="Energy Slash"){values.endX=Math.min(8192,values.x+155);values.endY=Math.min(8192,values.y+45)}
 if(type==="Eye Trail")values.direction=180;
 if(type==="Motion Blur")values.delay=55;
 if(type==="Impact Frame")values.threshold=128;
 if(type==="Radial Speed Lines"){values.red=values.green=values.blue=10;values.length=240}
 return {id:crypto.randomUUID(),type,enabled:true,blend:"normal",mask:"none",values,
   start:0,end:600000,fadeIn:0,fadeOut:0};
}
export function checkEffects(l){
 if(l.adjustment!=null&&(l.adjustment!==true||l.src||l.comp))throw Error("Invalid adjustment");
 if(l.effects==null)return;
 if(!l.src&&!l.adjustment&&l.effects.length)throw Error("Effects need an image or adjustment layer");
 if(!Array.isArray(l.effects)||l.effects.length>32)throw Error("Maximum 32 effects per layer");
 const ids=new Set();
 for(const f of l.effects){
   if(!f||!Object.hasOwn(catalog,f.type)||typeof f.type!=="string"||typeof f.id!=="string"||
      !/^[a-zA-Z0-9-]{1,64}$/.test(f.id)||ids.has(f.id)||typeof f.enabled!=="boolean"||
      !blends.includes(f.blend)||!maskModes.includes(f.mask)||!f.values||
      [f.anchor,f.maskId].some(id=>id!=null&&typeof id!=="string")||
      ![f.start,f.end,f.fadeIn,f.fadeOut].every(x=>Number.isInteger(x)&&x>=0&&x<=600000)||f.end<=f.start)
      throw Error("Invalid VFX settings");
   if(f.side!=null&&(f.type!=="Comic Split Screen"||!["Both","Left","Right"].includes(f.side)))throw Error("Invalid panel side");
   if(["behind","fit","loop","reverse"].some(k=>f[k]!=null&&typeof f[k]!=="boolean")||
      f.shape!=null&&!["Disk","Line","Point"].includes(f.shape)||
      f.style!=null&&!["B&W","Inverted","Threshold","Color","Silhouette"].includes(f.style))throw Error("Invalid VFX option");
   if(f.type==="3D LUT")checkCube(f.lut);
   else if(f.lut)throw Error("Unexpected LUT");
   if(f.asset)validateAsset(f.asset);
   if(["Sprite Particles","Displacement Map"].includes(f.type)){
     if(!f.asset?.frames)throw Error("Image texture required");
   }else if(f.asset&&f.type!=="Overlay")throw Error("Unexpected VFX media");
   if(f.type==="Overlay"&&(!f.asset||!["Alpha","Remove black","Luma Key","Chroma Key"].includes(f.keyMode)||
      !/^#[0-9a-f]{6}$/i.test(f.keyColor)||!Number.isFinite(f.fps)||f.fps<1||f.fps>60||
      !Number.isFinite(f.rate)||f.rate<.05||f.rate>10||![f.trim,f.trimEnd].every(v=>Number.isInteger(v)&&v>=0&&v<=600000)||
      f.trimEnd&&f.trimEnd<=f.trim))throw Error("Invalid overlay settings");
   ids.add(f.id);
   const keys=["opacity","feather","expand",...catalog[f.type].slice(1)];
   if(keys.length!==Object.keys(f.values).length||keys.some(k=>!Number.isFinite(f.values[k])||
      f.values[k]<ranges[k][1]||f.values[k]>ranges[k][2]))throw Error("Invalid effect parameter");
 }
}
export function removeEffect(l,f){
 l.effects=l.effects.filter(a=>a!==f);
 for(const k in f.values)delete l.tracks[channel(f,k)];
 if(l.fxSolo===f.id)delete l.fxSolo;
}
export function stack(l,subset=l.effects||[]){
 return subset.map(f=>({effect:f,tracks:Object.fromEntries(Object.keys(f.values)
   .filter(k=>l.tracks[channel(f,k)]).map(k=>[k,l.tracks[channel(f,k)]]))}));
}
export function insertStack(l,items){
 if(items.length+(l.effects?.length||0)>32)throw Error("Maximum 32 effects per layer");
 for(const item of items){
   const f={...item.effect,id:crypto.randomUUID(),values:{...item.effect.values}};
   (l.effects??=[]).push(f);
   for(const [k,v] of Object.entries(item.tracks))l.tracks[channel(f,k)]=structuredClone(v);
 }
}

Object.assign(ranges,{
 growth:[100,0,100],offset:[0,-500,500],shiftX:[12,-300,300],shiftY:[12,-300,300],
 zoom:[100,1,1000],tolerance:[48,0,255],spill:[75,0,100],
 thickness:[4,.3,45],height:[54,1,340],speed:[1,-8,8],direction:[-90,-360,360],
 red2:[132,0,255],green2:[71,0,255],blue2:[255,0,255],seed:[17,0,65535],
 endX:[160,-8192,8192],endY:[0,-8192,8192],delay:[220,1,1500],
 length:[95,1,700],bendX:[-32,-600,600],bendY:[-40,-600,600],
 tip:[1.6,.1,6],scatter:[4,0,80],branches:[4,0,18],chaos:[19,0,128],
 count:[90,2,400],frames:[3,1,120],contrast:[1.8,.1,6],
 frequency:[9,.1,40],amplitude:[14,0,180],rotation:[1.3,0,15],
 decay:[3,0,16],smoothness:[.7,0,1],samples:[5,2,14],falloff:[1.5,.1,6],
 softness:[6,0,80],spread:[1.4,.1,6]
});
const rgb=["red","green","blue"],pointKeys=["x","y"],beam=["intensity","radius","thickness",...rgb];
Object.assign(catalog,{
 "3D LUT":["Color"],
 Overlay:["Imported Effects","x","y","zoom","threshold","softness","tolerance","spill"],
 Glow:["Lighting","intensity","radius","threshold","falloff",...rgb],
 "Eye Glow":["Lighting",...pointKeys,...beam],
 "Energy Aura":["Energy","intensity","radius","height","direction","speed","thickness","seed",...rgb,"red2","green2","blue2"],
 "Eye Trail":["Energy",...pointKeys,...beam,"length","direction","bendX","bendY","delay","tip","scatter","seed"],
 "Electric Lightning":["Energy",...pointKeys,"endX","endY",...beam,"branches","chaos","speed","seed"],
 "Radial Speed Lines":["Manga",...pointKeys,"count","length","thickness","radius","speed","seed",...rgb],
 "Impact Frame":["Manga","frames","contrast","threshold",...rgb],
 "Camera Shake":["Motion","amplitude","frequency","rotation","decay","smoothness","seed"],
 "Motion Blur":["Motion","delay","samples","intensity"],
 Afterimage:["Motion","delay","samples","intensity","falloff"]
});

Object.assign(ranges,{
 rate:[36,1,360],life:[2,.1,10],velocity:[85,0,800],wind:[16,-400,400],gravity:[22,-800,800],
 turbulence:[12,0,200],spin:[80,-720,720],size:[4,.3,64],endSize:[.5,0,64],endOpacity:[0,0,100],
 brightness:[10,-100,100],amount:[8,0,100],midpoint:[.5,0,1]
});
export const particles=["Sparks","Dust","Ash","Embers","Ink Fragments","Glass Fragments","Energy Fragments","Sprite Particles"];
for(const name of particles)catalog[name]=["Particles",...pointKeys,"radius","rate","life","velocity","direction","spread","wind","gravity","turbulence","spin","size","endSize","endOpacity","seed",...rgb,"red2","green2","blue2"];
for(const name of ["Outer Glow","Inner Glow","Rim Light","Drop Shadow","Bloom"])
 catalog[name]=["Lighting","radius","intensity",...rgb,...(["Rim Light","Drop Shadow"].includes(name)?["direction","length"]:name==="Bloom"?["threshold"]:[])];
Object.assign(catalog,{
 "Energy Slash":["Energy",...pointKeys,"endX","endY","bendY",...beam],
 Shockwave:["Energy",...pointKeys,"radius","speed","thickness","intensity",...rgb],
 "Brightness / Contrast":["Color","brightness","contrast"],
 "Gradient Map":["Color",...rgb,"red2","green2","blue2"],
 Vignette:["Color","intensity","midpoint"],
 "Film Grain":["Color","amount","seed"],
 "RGB Split":["Motion","amount","direction"],
 "Manga Halftone":["Manga","radius","contrast"],
 "Ink Dissolve":["Manga","amount","seed","radius"],
 "Light Sweep":["Lighting","radius","direction","speed","intensity",...rgb],
 "Zoom Punch":["Motion","amplitude","decay"]
});

Object.assign(catalog,{
 "Comic Split Screen":["Manga",...pointKeys,"direction","thickness","offset",...rgb],
 "Screen Crack":["Manga",...pointKeys,"direction","length","thickness","branches","chaos","growth","seed",...rgb],
 "Displacement Map":["Distort",...pointKeys,"zoom","shiftX","shiftY"],
 Outline:["Manga","thickness",...rgb],
 "Black & White Invert":["Manga"],
 "Inner Shadow":["Lighting","radius","length","direction","intensity",...rgb],
 "Gaussian Blur":["Blur","radius"],
 "Directional Blur":["Blur","radius","direction","samples"],
 "Turbulent Displace":["Distort","amount","radius","speed","seed"]
});
