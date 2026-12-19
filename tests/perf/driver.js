// This file is scoped to the private test build by headless.mjs, never shipped in ui.js.
const sleep = ms=>new Promise(resolve=>setTimeout(resolve,ms));
const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())));
const measure=fn=>{const a=performance.now();fn();return performance.now()-a};
const result={};
const check=(ok,reason)=>{if(!ok)throw Error(reason)};
const at=async (predicate,reason)=>{
  for(let i=0;i<200;i++){if(predicate())return;await sleep(15)}
  throw Error("Timeout "+reason);
};
const readButton=(area,text)=>[...$(area).querySelectorAll("button"),...(area==="right"?$("left").querySelectorAll("#maskToolbar button"):[])].find(b=>b.textContent.trim()===text||b.dataset.name===text);
const click=async(area,text,options={})=>{
  const b=readButton(area,text);
  check(b,"Missing "+text+" in "+area);
  await b.onclick({clientX:20,clientY:20,...options});
};
const getField=(key,area="right")=>[...$(area).querySelectorAll("label")].find(el=>el.firstChild?.textContent.trim()===key)?.querySelector("input,select");
function edit(key,value,area){
  const el=getField(key,area);
  check(el,"Missing field "+key);
  el.value=value;
  el.dispatchEvent(new Event("change",{bubbles:true}));
}
function download(name,data,type="application/json"){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));
  a.download=name;
  document.body.append(a);a.click();a.remove();
}
async function loaded(){
  const layers=p.layers.filter(n=>n.src);
  await at(()=>layers.every(n=>imageFor(n.src)),"loading PNGs");
  await frame();await frame();
}
function cursor(x,y,extra={}){
  const pt=point(matrix,...point(pose(p,current(),t).m,x,y));
  const r=view.getBoundingClientRect();
  return {button:0,pointerId:1,offsetX:pt[0],offsetY:pt[1],clientX:pt[0]*r.width/view.width+r.left,clientY:pt[1]*r.height/view.height+r.top,preventDefault(){},...extra};
}
const press=(x,y,extra)=>view.onpointerdown(cursor(x,y,extra));
const motion=(x,y,extra)=>view.onpointermove?.(cursor(x,y,extra));
const release=()=>view.onlostpointercapture({pointerId:1});
async function drag(points,extra={}){
  press(...points[0],extra);
  for(const pt of points.slice(1))motion(...pt,extra);
  await frame();
  await release();await frame();
}
const summary=raw=>{
  const series=raw.slice().sort((a,b)=>a-b);
  return {n:raw.length,mean:raw.reduce((a,b)=>a+b,0)/raw.length,p50:series[Math.floor(series.length*.5)],p95:series[Math.floor(series.length*.95)],max:series.at(-1)};
};
function finish(error){
  if(result.error)return;
  if(error){result.error=error.message||String(error);result.stack=error.stack}
  download("report.json",JSON.stringify(result));
}
window.alert=msg=>{throw Error(msg)};
window.addEventListener("error",e=>finish(e.error||e.message));
window.addEventListener("unhandledrejection",e=>finish(e.reason));
// Synthetic pointers do not have an OS pointer capture.
view.setPointerCapture=()=>{};
view.releasePointerCapture=()=>{};
window.addEventListener("load",()=>{if(typeof enter==="function"&&!globalThis.testHome)enter(project());runTest().then(()=>finish(),finish)});
async function importPng(name="Guitar"){
  const file=new File([Uint8Array.from(atob(input),c=>c.charCodeAt(0))],name+".png",{type:"image/png"});
  await $("files").onchange({target:{files:[file]}});
  await loaded();
}
async function decoded(src){
  await at(()=>imageFor(src),"PNG");
  return imageFor(src);
}
function pixels(im){
  if(im.getContext?.("2d"))return im.getContext("2d");
  const c=surface(im); c.drawImage(im,0,0);return c;
}
function rgba(im,x,y){
  if(im===preview&&!im.getContext("2d")){
    const gl=im.getContext("webgl2");
    previousPreview=null;draw();
    const bytes=new Uint8Array(4);
    gl.readPixels(Math.floor(x),im.height-1-Math.floor(y),1,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    return Array.from(bytes);
  }
  return Array.from(pixels(im).getImageData(Math.floor(x),Math.floor(y),1,1).data);
}
function previewAt(x,y){
  const s=Math.min(preview.width/p.w,preview.height/p.h)*previewZoom;
  return rgba(preview,(preview.width-p.w*s)/2+x*s+previewPan[0],(preview.height-p.h*s)/2+y*s+previewPan[1]);
}
