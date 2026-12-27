import { stack, checkEffects, ranges } from "./vfx-model.js";
import { copyState } from "./raster-data.js";
const limit=48*1024*1024;
function fields(a,names){
 if(!a||typeof a!=="object"||Array.isArray(a)||Object.keys(a).some(k=>!names.includes(k)))throw Error("Unexpected preset data");
}
export function presetData(l,list,name,folder=""){
 const [w,h]=[l.box?.width||2*l.px,l.box?.height||2*l.py];
 return {format:"AnimationApp VFX",version:1,name,folder,width:Math.max(1,w),height:Math.max(1,h),px:l.px,py:l.py,items:copyState(stack(l,list))};
}
export function parsePreset(text){
 if(typeof text!=="string"||text.length>limit)throw Error("Preset exceeds 48 MiB");
 const a=JSON.parse(text);
 fields(a,["version","format","name","folder","width","height","px","py","items"]);
 if(a.version!==1||a.format!=="AnimationApp VFX"||![a.name,a.folder].every(v=>typeof v==="string"&&v.length<=100)||
  ![a.px,a.py,a.width,a.height].every(Number.isFinite)||a.width<1||a.height<1||
  !Array.isArray(a.items)||!a.items.length||a.items.length>32)throw Error("Invalid VFX preset");
 checkEffects({adjustment:true,effects:a.items.map(i=>i.effect)});
 for(const i of a.items){
   fields(i,["effect","tracks"]);
   const f=i.effect;
   fields(f,["id","type","values","enabled","blend","mask","start","end","fadeIn","fadeOut","behind","style","maskId","anchor",
     "asset","lut","fps","rate","loop","trim","trimEnd","keyMode","keyColor","fit","reverse","shape","side"]);
   if(f.lut)fields(f.lut,["name","size","rgb"]);
   if(f.asset)fields(f.asset,["name","frames","frameEnds","duration","source"]);
   fields(i.tracks,Object.keys(f.values));
   for(const [k,track] of Object.entries(i.tracks)){
     if(!Array.isArray(track)||track.length>36000)throw Error("Invalid VFX track");
     let prev=-1;
     for(const key of track){
       fields(key,["value","time","easing"]);
       const e=key.easing;
       if(!Number.isFinite(key.value)||!Number.isInteger(key.time)||key.time<=prev||key.time>600000||
         key.value<ranges[k][1]||key.value>ranges[k][2]||
         !["linear","ease-in","ease-out","ease-both","stepped"].includes(e)&&!(Array.isArray(e)&&e.length===4&&e.every(x=>Number.isFinite(x)&&x>=0&&x<=1)))
         throw Error("Invalid VFX keyframe");
       prev=key.time;
     }
   }
 }
 return a;
}
export function adapted(a,l,p){
 const items=copyState(a.items);
 const sx=(l.box?.width||l.px*2||a.width)/a.width,sy=(l.box?.height||l.py*2||a.height)/a.height;
 for(const {effect:f,tracks} of items){
   for(const k of ["maskId","anchor"])if(!p.layers.some(n=>n.id===f[k]))delete f[k];
   for(const k in f.values){
     const [,min,max]=ranges[k];
     const scale=v=>Math.max(min,Math.min(max,["x","endX"].includes(k)?l.px+(v-a.px)*sx:
       ["y","endY"].includes(k)?l.py+(v-a.py)*sy:
       ["thickness","radius","length","height","shiftX","shiftY","offset","bendX","bendY"].includes(k)?v*Math.min(sx,sy):v));
     f.values[k]=scale(f.values[k]);
     for(const key of tracks[k]||[])key.value=scale(key.value);
   }
 }
 return items;
}
export function downloadPreset(preset){
 const text=JSON.stringify(preset);parsePreset(text);
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([text],{type:"application/json"}));
 a.download=preset.name.replace(/[^a-z0-9 _-]/gi,"_")+(preset.items.some(i=>i.effect.asset)||preset.items.length>1?".aafxpack":".aafx");
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}

const sky={red:55,green:191,blue:255},violet={red:172,green:87,blue:255};
export const recipes={
 "Blue Energy Awakening":[["Energy Aura",{...sky,height:105,thickness:7,intensity:105,red2:14,green2:37,blue2:191}],["Energy Fragments",{...sky,radius:160,velocity:131,gravity:-25,rate:25,size:5}]],
 "Green Instinct":[["Rim Light",{red:156,green:255,blue:90,intensity:42,length:5}],["Energy Aura",{red:94,green:246,blue:98,red2:12,green2:134,blue2:68,speed:1.6,height:86}]],
 "Purple Pressure":[["Energy Aura",{...violet,red2:57,green2:22,blue2:102,height:125,speed:.55}],["Dust",{...violet,radius:188,wind:-15,rate:15}]],
 "Red Rage":[["Energy Aura",{red:242,green:53,blue:30,red2:155,green2:10,blue2:8,speed:2.2,height:91}],["Embers",{rate:65,velocity:165,gravity:-34}]],
 "White Focus":[["Radial Speed Lines",{red:255,green:255,blue:255,radius:170,count:146,opacity:78}],["Zoom Punch",{amplitude:6,decay:4}]],
 "Electric Eyes":[["Eye Trail",{...sky,length:108,bendY:-15,scatter:2,delay:180}],["Eye Glow",{red:214,green:252,blue:255,thickness:6,intensity:140}]],
 "Manga Impact":[["Impact Frame",{threshold:133,frames:3,contrast:4}],["Camera Shake",{amplitude:17,frequency:12,decay:6}]],
 "Cinematic Manga":[["Brightness / Contrast",{brightness:1,contrast:1.07}],["Vignette",{intensity:68}],["Film Grain",{amount:9}]],
 "Dark Oppression":[["Exposure",{stops:-.62}],["Vignette",{intensity:165,midpoint:.24}],["Ash",{velocity:22,rate:10,opacity:44}]],
 "Ink Explosion":[["Ink Fragments",{spread:6,velocity:323,gravity:280,rate:124,life:.82,size:11}],["Camera Shake",{amplitude:10,decay:5}]],
 "Sword Slash":[["Energy Slash",{red:184,green:236,blue:255,thickness:7,bendY:-52}],["Sparks",{direction:-20,spread:1.2,velocity:256,life:.6,rate:62}]],
 "Speed Burst":[["Radial Speed Lines",{count:168,length:306,thickness:3,radius:126,speed:2}],["RGB Split",{amount:2}],["Zoom Punch",{amplitude:19,decay:6}]]
};
