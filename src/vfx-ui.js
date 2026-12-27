import { parseCube } from "./vfx-lut.js";
import { layer, key, val, easings, inverse, point, framePose } from "./engine.js";
import { blends, maskModes, ranges, catalog, effect, channel, removeEffect, stack, insertStack } from "./vfx-model.js";
import { copyState } from "./raster-data.js";
import { applyStack } from "./vfx.js";
import { archive } from "./archive.js";
import { recipes, presetData, parsePreset, adapted, downloadPreset } from "./vfx-presets.js";
import { importAsset } from "./vfx-assets.js";
import { icon } from "./icons.js";

function thumbnail(canvas,items,t){
 const w=64,h=36,c=canvas.getContext("2d");
 const data=new Uint8ClampedArray(w*h*4),x=32+6*Math.sin(3*t),m=[.14,0,0,.14,x-4.48,15.48];
 for(let i=0;i<w*h;i++)if((i%w-x)**2+(Math.floor(i/w)-18)**2<84){
   const k=i*4;
   data[k]=data[k+1]=data[k+2]=i%w>x?216:96;data[k+3]=255;
 }
 const stack=items.map(f=>({f,v:f.values,m,opacity:f.values.opacity/100,time:t,fps:24,
   history:d=>[.14,0,0,.14,27.52+6*Math.sin(3*(t-d/1000)),15.48]}));
 const pixels=applyStack(data,w,h,[1,0,0,1,0,0],stack,()=>data);
 c.putImageData(new ImageData(pixels,w,h),0,0);
}
const imported=["Overlay","Sprite Particles","3D LUT","Displacement Map"];
const mime="application/x-animationapp-effect";
const collapsed=new WeakSet();
let clipboard,search="",category="Built-in Effects",place,trial;
const readList=k=>{try{return JSON.parse(localStorage.getItem(k))||[]}catch{return []}};
const stars=new Set(readList("fx-stars")),recent=readList("fx-recent");
function remember(k,list){try{localStorage.setItem(k,JSON.stringify([...list]))}catch{}}
export function clearTrial(){place=trial=null}
export function previewTrial(p){
 if(!trial)return p;
 return {...p,layers:p.layers.map(n=>n===trial.l?{...n,effects:[...n.effects||[],...trial.items],fxSolo:null,fxBypass:false}:n)};
}
export function placePoint(p,l,t,xy,change){
 if(!place||place.l!==l)return false;
 const {f,x,y}=place;
 const n=p.layers.find(a=>a.id===f.anchor)||l;
 const local=point(inverse(framePose(p,t)(n).m),...xy);
 change(()=>{for(const [j,k] of [x,y].entries())write(l,f,k,t,local[j])});
 return true;
}
function write(l,f,k,t,value){
 const ch=channel(f,k),[,lo,hi]=ranges[k];
 value=Math.min(hi,Math.max(lo,value));
 if(l.tracks[ch]?.length)key(l,t,ch,value);
 else f.values[k]=value;
}
function accept(e){
 if(!e.dataTransfer.types.includes(mime))return false;
 e.preventDefault();e.stopPropagation();return true;
}
export function dropTarget(node,n,add){
 node.addEventListener("dragover",accept);
 node.addEventListener("drop",e=>{if(accept(e))add(e.dataTransfer.getData(mime),n)});
}
export function workspace(api){
 const {p,l,left,right,element:el,button:btn,row,field,change,refresh,draw,now,choose,readouts,prefs,popup,view,activate,prop}=api;
 clearTrial();
 const vi=prefs.language==="Tiếng Việt",tr=(a,b)=>vi?b:a;
 const target=n=>n&&(n.src||n.adjustment)&&!n.locked;
 function make(type,n){
   const items=Object.hasOwn(recipes,type)?recipes[type]:[[type,{}]];
   return items.map(([name,values])=>{
     const f=effect(name,n);
     Object.assign(f.values,values);
     f.start=now()<p.duration?now():0;
     if(type==="Sword Slash"||type==="Ink Explosion"){
       f.end=Math.min(f.start+850,p.duration);f.fadeOut=380;
     }
     return f;
   });
 }
 function add(type,n=l){
   if(!target(n))return alert(tr("Choose an unlocked image or adjustment layer","Chọn lớp ảnh hoặc lớp điều chỉnh chưa khóa"));
   if(imported.includes(type)){
     if(n!==l){activate(n);refresh()}
     return pick(null,type,n);
   }
   const items=make(type,n);
   change(()=>{activate(n);(n.effects??=[]).push(...items);delete n.fxSolo;n.fxBypass=false;choose(channel(items[0],"opacity"))});
   recent.splice(0,recent.length,...[type,...recent.filter(k=>k!==type)].slice(0,10));
   remember("fx-recent",recent);
 }
 const lib=el(left,"section","","fxLibrary");
 el(lib,"h3",tr("Effects","Hiệu ứng"));
 const query=el(lib,"input");query.type="search";query.placeholder=tr("Search Effects","Tìm hiệu ứng");query.value=search;
 const cats=["Built-in Effects","Favorites","Recently Used","Presets",...new Set(Object.values(catalog).map(a=>a[0]))];
 const filter=el(lib,"select");
 for(const c of cats)el(filter,"option",c).value=c;
 filter.value=category;
 const results=el(lib,"div","","fxResults");
 function show(){
   results.replaceChildren();
   for(const type of category==="Recently Used"?recent:[...Object.keys(recipes),...Object.keys(catalog)]){
     if(!Object.hasOwn(catalog,type)&&!Object.hasOwn(recipes,type)||!type.toLowerCase().includes(search.toLowerCase())||
       category==="Favorites"&&!stars.has(type)||cats.indexOf(category)>2&&(catalog[type]?.[0]||"Presets")!==category)continue;
     const r=row(results),b=btn(r,type,()=>add(type));
     b.draggable=true;
     b.ondragstart=e=>{trial=null;e.dataTransfer.setData(mime,type)};
     if(!imported.includes(type)){
       const canvas=el(r,"canvas");
       canvas.width=64;canvas.height=36;r.prepend(canvas);
       const sample=make(type,{px:32,py:18});
       thumbnail(canvas,sample,0);
       b.onmouseenter=()=>{
         if(target(l)){trial={l,items:make(type,l)};draw()}
         const start=performance.now();
         const run=()=>{
           if(!canvas.isConnected||!b.matches(":hover"))return;
           thumbnail(canvas,sample,(performance.now()-start)/1000);
           setTimeout(run,85);
         };
         run();
       };
     }
     b.onmouseleave=()=>{if(trial){trial=null;draw()}};
     btn(r,stars.has(type)?"★":"☆",()=>{
       if(stars.has(type))stars.delete(type);else stars.add(type);
       remember("fx-stars",stars);show();
     }).title=tr("Favorite","Yêu thích");
   }
 }
 query.oninput=()=>{search=query.value;show()};
 filter.onchange=()=>{category=filter.value;show()};show();
 const tools=row(lib);
 const ensure=()=>{if(!api.valid()||!target(l))throw Error(tr("Select an unlocked image or adjustment layer","Chọn lớp ảnh hoặc lớp điều chỉnh chưa khóa"))};
 function apply(a){
   ensure();
   change(()=>insertStack(l,adapted(a,l,p)));
 }
 async function load(files,replace,type,l=api.current()){
   const ensure=()=>{
     if(!api.valid(l)||!target(l))throw Error(tr("Layer selection changed","Đã đổi lớp đang chọn"));
   };
   ensure();
   if(!files.length)return;
   if(/\.(aafxpack|aafx|json)$/i.test(files[0].name)){
     if(files[0].size>48*1024*1024)throw Error("Preset exceeds 48 MiB");
     if(replace||type)throw Error(tr("Choose a media file","Hãy chọn tệp hình hoặc video"));
     const preset=parsePreset(await files[0].text());
     ensure();
     return apply(preset);
   }
   if(type==="3D LUT"||/\.cube$/i.test(files[0].name)){
     if(files.length!==1||files[0].size>12*1024*1024||!(/\.cube$/i.test(files[0].name))||replace&&replace.type!=="3D LUT"||type&&type!=="3D LUT")
       throw Error(tr("Choose a single .cube file up to 12 MiB","Chọn một tệp .cube tối đa 12 MiB"));
     const lut=parseCube(await files[0].text(),files[0].name);
     ensure();
     if(replace){
       if(!l.effects?.includes(replace))throw Error("Effect no longer exists");
       return change(()=>{replace.lut=lut});
     }
     const f={...effect("3D LUT",l),lut,start:now()===p.duration?0:now()};
     return change(()=>{(l.effects??=[]).push(f);choose(channel(f,"opacity"))});
   }
   const asset=await importAsset(files);
   ensure();
   if(replace){
     if(!l.effects?.includes(replace))throw Error("Effect no longer exists");
     if(replace.type!=="Overlay"&&!asset.frames)throw Error("Choose an image texture");
     return change(()=>{
       replace.asset=asset;
       if(replace.type==="Overlay")replace.trim=replace.trimEnd=0;
     });
   }
   if(type==="Sprite Particles"||type==="Displacement Map"){
     if(!asset.frames)throw Error("Choose an image texture");
     return change(()=>{(l.effects??=[]).push({...effect(type,l),asset,start:now()===p.duration?0:now()})});
   }
   const f=Object.assign(effect("Overlay",l),{asset,fit:true,fps:24,rate:1,trim:0,trimEnd:0,loop:true,
     keyMode:"Alpha",keyColor:"#00ff00",start:now()===p.duration?0:now()});
   const body=api.panel(tr("Import VFX","Nhập VFX"));
   el(body,"p",asset.name);
   field(body,"Mode","Alpha",v=>{f.keyMode=v},["Alpha","Remove black","Luma Key","Chroma Key"]);
   field(body,"Blend","normal",v=>{f.blend=v},blends);
   btn(body,tr("Apply","Áp dụng"),()=>{
     ensure();change(()=>{(l.effects??=[]).push(f);choose(channel(f,"opacity"))});api.dialog.close();
   });
 }
 function pick(replace,type,destination=l){
   const input=document.createElement("input");input.type="file";input.multiple=true;
   input.accept=type==="3D LUT"?".cube":".cube,.png,.svg,.webp,.gif,.mp4,.webm,.mov,.aafx,.aafxpack,.json";
   input.onchange=()=>load(input.files,replace,type,destination).catch(e=>alert(e.message));input.click();
 }
 lib.ondragover=e=>{if(e.dataTransfer.types.includes("Files"))e.preventDefault()};
 lib.ondrop=e=>{
   if(!e.dataTransfer.files.length)return;
   e.preventDefault();e.stopPropagation();load(e.dataTransfer.files).catch(err=>alert(err.message));
 };
 function save(list){
   const body=api.panel(tr("Save VFX preset","Lưu thiết lập VFX"));
   const name=field(body,"Name",list.length===1?list[0].type:"Stack",()=>{});
   const folder=field(body,"Folder","",()=>{});
   const make=()=>presetData(l,list,name.value,folder.value);
   btn(body,"Save",async()=>{
     const a=parsePreset(JSON.stringify(make()));
     await archive("vfx","add",a);api.dialog.close();
   });
   btn(body,"Export",()=>downloadPreset(make()));
 }
 btn(tools,tr("Import VFX","Nhập VFX"),()=>pick());
 btn(tools,tr("My Presets","Đã lưu"),async()=>{
   const body=api.panel(tr("My Presets","Đã lưu"));
   const keys=await archive("vfx","keys");
   if(!keys.length)el(body,"p",tr("Use the effect menu to save a preset.","Dùng menu hiệu ứng để lưu thiết lập."));
   for(const k of keys.reverse()){
     const a=parsePreset(JSON.stringify(await archive("vfx","get",k)));
     const r=row(body);
     btn(r,[a.folder,a.name].filter(Boolean).join(" / "),()=>{apply(a);api.dialog.close()});
     btn(r,"Export",()=>downloadPreset(a));
     btn(r,"×",async()=>{await archive("vfx","delete",k);r.remove()});
   }
 });
 btn(tools,tr("+ Adjustment","+ Lớp điều chỉnh"),()=>change(()=>{
   const a={...layer(tr("Adjustment","Điều chỉnh"),p.w/2,p.h/2),adjustment:true};
   p.layers.splice(Math.max(0,p.layers.indexOf(l)),0,a);activate(a);
 }));
 field(lib,tr("Preview","Xem thử"),prefs.resolution,v=>{prefs.resolution=v;draw()},
   [[0,"Auto"],[100,"Full"],[50,"Half"],[25,"Quarter"],...[75,33,12.5].map(n=>[n,n+"%"])]);
 const panel=el(right,"section","","fxControls");
 el(panel,"h3",tr("Effect Controls","Điều khiển hiệu ứng"));
 if(!target(l))el(panel,"p",tr("Select an unlocked image or adjustment layer.","Chọn lớp ảnh hoặc lớp điều chỉnh chưa khóa."));
 else controls(panel);
 view.ondragover=accept;
 view.ondrop=e=>{if(accept(e))add(e.dataTransfer.getData(mime))};
 return add;
 function controls(parent){
   const actions=row(parent);
   btn(actions,tr("Bypass","Bỏ qua"),()=>change(()=>l.fxBypass=!l.fxBypass),l.fxBypass);
   btn(actions,tr("Copy stack","Chép bộ"),()=>{clipboard=copyState(stack(l));refresh()});
   if(l.effects?.length)btn(actions,tr("Save stack","Lưu bộ"),()=>save(l.effects));
   if(clipboard?.length)btn(actions,tr("Paste","Dán"),()=>change(()=>insertStack(l,clipboard)));
   for(const f of l.effects||[]){
     const box=el(parent,"section","","fxItem"),top=row(box);
     const toggle=btn(top,"",()=>change(()=>f.enabled=!f.enabled));icon(toggle,f.enabled?"Show":"Hide");
     toggle.title=tr("Enable / Disable","Bật / tắt");
     const label=btn(top,(collapsed.has(f)?"▸ ":"▾ ")+f.type,()=>{
       if(collapsed.has(f))collapsed.delete(f);else collapsed.add(f);refresh()
     });
     label.draggable=true;
     label.ondragstart=e=>e.dataTransfer.setData("application/x-fx-order",f.id);
     box.ondragover=e=>{if(e.dataTransfer.types.includes("application/x-fx-order"))e.preventDefault()};
     box.ondrop=e=>{
       const i=l.effects.findIndex(a=>a.id===e.dataTransfer.getData("application/x-fx-order"));
       if(i<0)return;
       e.stopPropagation();e.preventDefault();
       change(()=>{const j=l.effects.indexOf(f);l.effects.splice(j,0,...l.effects.splice(i,1))});
     };
     btn(top,"S",()=>change(()=>l.fxSolo=l.fxSolo===f.id?null:f.id),l.fxSolo===f.id).title="Solo";
     const commands={
       "Save as preset":()=>save([f]),
       Duplicate:()=>change(()=>insertStack(l,stack(l,[f]))),
       Copy:()=>{clipboard=copyState(stack(l,[f]));refresh()},
       Reset:()=>change(()=>{
         for(const k in f.values)delete l.tracks[channel(f,k)];
         f.values=effect(f.type,l).values;
       }),
       Delete:()=>change(()=>removeEffect(l,f))
     };
     btn(top,"⋯",e=>popup(e,commands));
     top.oncontextmenu=e=>{e.stopPropagation();e.preventDefault();popup(e,commands)};
     if(collapsed.has(f))continue;
     const setting=(parent,k,title,options)=>field(parent,title,f[k]??"",v=>change(()=>f[k]=v),options);
     setting(box,"blend",tr("Blend","Hòa trộn"),blends);
     if(catalog[f.type][0]==="Particles")field(box,"Emitter",f.shape||"Disk",v=>change(()=>f.shape=v),["Point","Line","Disk"]);
     if(f.lut)btn(box,tr("Change LUT","Đổi LUT")+" · "+f.lut.name,()=>pick(f,"3D LUT")).title=f.lut.name;
     if(f.asset){
       btn(box,tr("Replace source","Thay nguồn"),()=>pick(f)).title=f.asset.name;
       if(f.type==="Overlay"){
         setting(box,"keyMode","Key",["Alpha","Remove black","Luma Key","Chroma Key"]);
         if(f.keyMode==="Chroma Key")setting(box,"keyColor","Key color").type="color";
         for(const [k,title] of [["fit","Fit to comp"],["loop","Loop"],["reverse","Reverse"]])
           field(box,title,f[k]?"On":"Off",v=>change(()=>f[k]=v==="On"),["On","Off"]);
         if(!f.asset.frameEnds)setting(box,"fps","fps");
         for(const k of ["rate","trim","trimEnd"])setting(box,k,k+(k.startsWith("trim")?" (ms)":""));
       }
     }
     if(f.type==="Comic Split Screen")field(box,tr("Panel","Khung"),f.side||"Both",v=>change(()=>f.side=v),
       [["Both",tr("Both","Cả hai")],["Left",tr("Left","Trái")],["Right",tr("Right","Phải")]]);
     if(f.type==="Impact Frame")field(box,"Style",f.style||"B&W",x=>change(()=>f.style=x),["B&W","Inverted","Threshold","Color","Silhouette"]);
     if(["Energy Slash","Shockwave","Eye Glow","Eye Trail","Electric Lightning","Glow","Overlay","Radial Speed Lines"].includes(f.type)||catalog[f.type][0]==="Particles")
       field(box,"Depth",f.behind?"Behind":"Front",v=>change(()=>f.behind=v==="Behind"),["Front","Behind"]);
     const basic=el(box,"div");
     for(const k of Object.keys(f.values)){
       if(["feather","expand"].includes(k))continue;
       if(f.type==="Overlay"&&(f.fit&&["x","y"].includes(k)||f.keyMode!=="Chroma Key"&&["tolerance","spill"].includes(k)||
         ["Alpha","Chroma Key"].includes(f.keyMode)&&k==="threshold"||f.keyMode==="Alpha"&&k==="softness"))continue;
       if(k==="red"||k==="red2"){
         const keys=k==="red"?["red","green","blue"]:["red2","green2","blue2"];
         const hex="#"+keys.map(c=>Math.round(val(l,now(),channel(f,c))).toString(16).padStart(2,"0")).join("");
         field(basic,k==="red"?tr("Color","Màu"):tr("End color","Màu cuối"),hex,value=>change(()=>{
           keys.forEach((c,i)=>write(l,f,c,now(),parseInt(value.slice(1+i*2,3+i*2),16)));
         })).type="color";
       }
       parameter(basic,f,k);
     }
     const details=el(box,"details");
     el(details,"summary",tr("Timing, links & mask","Thời gian, liên kết và mặt nạ"));
     for(const k of ["start","end","fadeIn","fadeOut"])setting(details,k,k+" (ms)");
     const links=items=>items.map(n=>[n.id,n.name]);
     if("x" in f.values||["Afterimage","Motion Blur"].includes(f.type))setting(details,"anchor","Anchor",[["","Layer"],...links(p.layers.filter(n=>n!==l))]);
     setting(details,"mask","Mask",maskModes);
     setting(details,"maskId","Alpha",[["","Self"],...links(p.layers.filter(n=>n.src))]);
     for(const k of ["feather","expand"])parameter(details,f,k);
     if(prop.startsWith("fx:"+f.id+":")){
       const track=l.tracks[prop],hit=track?.find(a=>a.time===now());
       if(hit){
         field(box,"Easing",Array.isArray(hit.easing)?"Custom":hit.easing,v=>change(()=>hit.easing=v==="Custom"?[.33,0,.67,1]:v),
           [...easings.map(k=>[k,k==="stepped"?"Hold":k]),"Custom"]);
         if(Array.isArray(hit.easing))hit.easing.forEach((a,i)=>field(box,["X1","Y1","X2","Y2"][i],a,x=>change(()=>hit.easing[i]=x)));
       }
     }
   }
 }
 function parameter(parent,f,k){
   const ch=channel(f,k),[initial,min,max]=ranges[k],r=el(parent,"div","","fxParam");
   const name=btn(r,k,()=>{choose(ch);refresh()},prop===ch);
   name.title=k+" · "+min+" … "+max+" · " +tr("Double-click to reset","Bấm đúp để đặt lại");
   const reset=()=>change(()=>{delete l.tracks[ch];f.values[k]=effect(f.type,l).values[k]});
   const value=val(l,now(),ch);
   const slider=el(r,"input"),number=el(r,"input");
   slider.type="range";number.type="number";
   for(const x of [slider,number]){
     x.min=min;x.max=max;x.step="any";x.value=+value.toFixed(3);x.title=name.title;x.ondblclick=reset;
   }
   readouts.set(ch,number);api.sliders.set(ch,slider);
   let original,at;
   name.onpointerdown=e=>{
     if(!e.shiftKey||e.button!==0||l.locked)return;
     e.preventDefault();name.setPointerCapture(e.pointerId);
     const before=api.snapshot(),x=e.clientX,t=now();
     name.onpointermove=ev=>{write(l,f,k,t,value+(ev.clientX-x)*(max-min)/3000);api.redraw()};
     name.onlostpointercapture=()=>{name.onpointermove=null;api.record(before);refresh()};
   };
   slider.oninput=e=>{
     if(!original){original=api.snapshot();at=now()}
     const v=+slider.value;
     write(l,f,k,at,v);number.value=v;choose(ch);api.redraw();
   };
   slider.onchange=()=>{if(original){api.record(original);original=null;refresh()}};
   number.ondblclick=slider.ondblclick=reset;
   number.onchange=()=>{if(number.value!=="")change(()=>{choose(ch);write(l,f,k,now(),+number.value)})};
   const diamond=btn(r,"◇",()=>change(()=>{
     choose(ch);const track=l.tracks[ch];
     if(track?.some(a=>a.time===now()))l.tracks[ch]=track.filter(a=>a.time!==now());
     else key(l,now(),ch,val(l,now(),ch));
   }),!!l.tracks[ch]?.some(a=>a.time===now()));
   diamond.title=tr("Toggle keyframe","Thêm hoặc xóa khóa");
   if(k==="x"||k==="endX")btn(parent,tr("Pick on canvas","Chọn trên canvas"),()=>{
     place={l,f,x:k,y:k==="x"?"y":"endY"};view.style.cursor="crosshair";
   });
 }
}
