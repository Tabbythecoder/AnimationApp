// Runs inside the existing bundled editor in a disposable Electron profile.
const base=surface({width:512,height:512});
base.fillRect(28,40,81,124);base.clearRect(32,76,1,1);
const fallback=surface(base.canvas);fallback.drawImage(base.canvas,0,0);
const worker=window.Worker;
try{
  window.Worker=undefined;
  check(!await filterMask("Clean",fallback,[9]),"Fallback not used");
}finally{window.Worker=worker}
check(await filterMask("Clean",base,[9]),"Worker not used");
check(base.canvas.toDataURL()===fallback.canvas.toDataURL(),"Worker pixels differ");
result.mask=true;
const c=surface({width:128,height:72});
c.fillStyle="#885533";c.fillRect(32,20,64,32);
const doc=project(128,72),art={...layer("Test",64,36),...browser.describe(c.canvas)};
doc.layers=[art];enter(doc,null,false);await loaded();
await click("modes","VFX");
await click("left","Eye Glow");await click("left","Sparks");
check(current().effects.length===2,"Stack not applied");
const target=surface(c.canvas);
const list=drawList(p,300);
for(const op of list)op.image=imageFor(op.src);
createStage().composite(target,p,[1,0,0,1,0,0],list,true,0);
result.preview=target.canvas.toDataURL();
result.scene=copyState(p);
const button=readButton("left","Blue Energy Awakening");
button.dispatchEvent(new MouseEvent("mouseenter"));await frame();
button.dispatchEvent(new MouseEvent("mouseleave"));
check(current().effects.length===2,"Audition changed project");
await click("left","Blue Energy Awakening");
check(current().effects.length===4,"Preset missing");
const file=new File([await new Promise(resolve=>c.canvas.toBlob(resolve))],"Glow.png",{type:"image/png"});
const transfer=new DataTransfer();
transfer.items.add(file);transfer.items.add(new File([file],"Glow2.png",{type:"image/png"}));
document.querySelector(".fxLibrary").dispatchEvent(new DragEvent("drop",{dataTransfer:transfer,bubbles:true,cancelable:true}));
await at(()=>$("dialog").open,"Import sequence");
await click("dialog","Apply");
check(current().effects.at(-1)?.asset.frames.length===2,"PNG sequence");
await click("left","+ Adjustment");await click("left","Exposure");
check(current().adjustment,"Adjustment layer");
result.stack=true;
const cube="LUT_3D_SIZE 2\n"+Array.from({length:8},(_,i)=>[i>>2,(i>>1)&1,i&1].join(" ")).join("\n");
const files=new DataTransfer();
files.items.add(new File([cube],"Swap.cube"));
document.querySelector(".fxLibrary").dispatchEvent(new DragEvent("drop",{dataTransfer:files,bubbles:true,cancelable:true}));
await at(()=>current().effects.at(-1)?.type==="3D LUT","Import .cube");
await click("left","Gaussian Blur");
await click("left","Turbulent Displace");
check(current().effects.length===4,"Extra effects");
result.cube=true;
const mixed=copyState(p);
mixed.layers.find(n=>n.src).effects=[];
const gradeList=drawList(mixed,300);
for(const op of gradeList)if(op.src)op.image=imageFor(op.src);
const stage=createStage();
stage.composite(target,mixed,[1,0,0,1,0,0],gradeList,true,0);
result.gradePreview=target.canvas.toDataURL();
result.gradeScene=mixed;
const childDoc=copyState(mixed);
childDoc.layers[0].effects=childDoc.layers[0].effects.slice(0,1);
key(childDoc.layers[0],0,"opacity",50);
const outerDoc=project(128,72);outerDoc.background="#142638";
const wrapper={...layer("Grade group",0,0),comp:childDoc};
key(wrapper,0,"x",6);key(wrapper,0,"opacity",65);
outerDoc.layers=[wrapper];
const nestedList=drawList(outerDoc,300);
for(const item of drawSources(nestedList))if(item.src)item.image=imageFor(item.src);
stage.composite(target,outerDoc,[1,0,0,1,0,0],nestedList,true,0);
check(target.getImageData(18,5,1,1).data[0]===20,"Nested adjustment leaked");
result.nestedPreview=target.canvas.toDataURL();
result.nestedScene=outerDoc;
// Synthetic 8x8 red (400 ms), blue (200 ms) clip generated with libwebp_anim.
const clip=Uint8Array.from(atob("UklGRoQAAABXRUJQVlA4WAoAAAACAAAABwAABwAAQU5JTQYAAAD/////AABBTk1GKAAAAAAAAAAAAAcAAAcAAJABAAJWUDhMDwAAAC8HwAEABxDlj/4HIqL/AQBBTk1GKAAAAAAAAAAAAAcAAAcAAMgAAABWUDhMDwAAAC8HwAEABxDR/v4HIqL/AQA="),v=>v.charCodeAt(0));
const webp=new DataTransfer();
webp.items.add(new File([clip],"Test.webp",{type:"image/webp"}));
document.querySelector(".fxLibrary").dispatchEvent(new DragEvent("drop",{dataTransfer:webp,bubbles:true,cancelable:true}));
await at(()=>$("dialog").open,"Animated WebP");
await click("dialog","Apply");
const timed=current().effects.at(-1)?.asset;
check(timed?.frameEnds?.join(",")==="400,600"&&timed.frames[0]!==timed.frames[1],"Incorrect WebP timing");
result.animatedWebP=true;
for(const key of ["z","y"]){
  document.body.dispatchEvent(new KeyboardEvent("keydown",{key,ctrlKey:true,bubbles:true}));
  await frame();
  check(!!current().effects.at(-1)?.asset?.frameEnds===(key==="y"),"WebP history "+key);
}
result.webpHistory=true;

// Exercise the real file input handler without opening a native file picker.
const vector=new File(['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" viewBox="0 0 128 72"><g fill="#ff8080"><path d="M10 0H118V72H10Z"/></g></svg>'],"map.svg",{type:"image/svg+xml"});
const fileClick=HTMLInputElement.prototype.click;
try{
  HTMLInputElement.prototype.click=function(){
    const dt=new DataTransfer();dt.items.add(vector);
    this.files=dt.files;this.dispatchEvent(new Event("change"));
  };
  await click("left","Displacement Map");
  await at(()=>current().effects.at(-1)?.type==="Displacement Map","SVG map");
}finally{HTMLInputElement.prototype.click=fileClick}
const mapEffect=current().effects.at(-1);
check(mapEffect.asset.frames[0].startsWith("data:image/png;"),"Saved unconverted SVG");
const texture=await decoded(mapEffect.asset.frames[0]);
check(texture.width===128&&texture.height===72&&rgba(texture,1,1)[3]===0&&rgba(texture,11,1)[0]===255,"SVG geometry");
await click("left","Comic Split Screen");
edit("Panel","Left");
check(current().effects.at(-1).side==="Left","Panel choice");
await click("left","Screen Crack");
const panel=copyState(p);
panel.layers[0].effects=panel.layers[0].effects.slice(-3);
panel.layers.find(n=>n.src).effects=[];
const panelList=drawList(panel,300);
for(const op of drawSources(panelList)){
  if(op.src)op.image=imageFor(op.src);
  for(const fx of op.fx||[])if(fx.asset)fx.media=mediaPixels(texture);
}
stage.composite(target,panel,[1,0,0,1,0,0],panelList,true,0);
result.panelPreview=target.canvas.toDataURL();
result.panelScene=panel;
result.manga=true;
const notify=window.alert;
try{
 for(const markup of ['<image href="https://example.invalid/"/>','<path onclick="bad()"/>','<script/>','<path fill="url(external)"/>']){
   let error="";
   window.alert=message=>{error=message};
   const bad=new DataTransfer();
   bad.items.add(new File(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10">'+markup+'</svg>'],"bad.svg"));
   document.querySelector(".fxLibrary").dispatchEvent(new DragEvent("drop",{dataTransfer:bad,bubbles:true,cancelable:true}));
   await at(()=>error,"SVG rejection");
   check(error.includes("Unsupported SVG")&&!$("dialog").open,"Unexpected SVG result "+error);
 }
}finally{window.alert=notify}
result.svg=true;

// Closing a VFX project goes straight to Home without refreshing the inspector.
check(view.ondrop&&view.ondragover&&fxSliders.size,"VFX handlers missing");
const lastDoc=p;
readButton("left","Blue Energy Awakening").dispatchEvent(new MouseEvent("mouseenter"));
check(previewTrial(lastDoc)!==lastDoc,"Expected a preset preview");
savedRevision=revision;
await goHome();
check(atHome&&!view.ondrop&&!view.ondragover&&!fxSliders.size,"VFX controls retained on Home");
check(previewTrial(lastDoc)===lastDoc,"Preview retained closed project");
result.vfxTeardown=true;
