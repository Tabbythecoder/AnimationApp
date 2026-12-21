import { cleanMask } from "./contours.js";
import { region, morph, surface } from "./masks.js";

// These three pure operations need only RGBA bytes. The worker's source is
// bundled locally so the same code runs from file: in Electron and browsers.
function processPixels(job, functions) {
  const {name,data,w,h,args}=job;
  if(name==="Clean")functions.clean(data,w,h,...args);
  else if(name==="Wand"){
    const selected=functions.region(data,w,h,...args);
    for(let i=0;i<selected.length;i++){
      const j=i*4;
      data[j]=data[j+1]=data[j+2]=255;
      data[j+3]=selected[i]===255?255:0;
    }
  }else functions.morph(data,w,h,args[0],name==="Expand");
  return data;
}
const methods={clean:cleanMask,region,morph};
// Independent canvases may run in parallel. Queue work before reading pixels
// so pending requests do not retain additional full-size RGBA arrays.
const slots=[],waiting=[],pending=new WeakMap();
let workerLimit=0;
export function maskWorkers(limit){
  workerLimit=limit===1||limit===2?limit:0;
}
function acquire(){
  const capacity=workerLimit||(navigator.hardwareConcurrency>=4?2:1);
  let slot=slots.find(s=>!s.busy);
  if(slots.filter(s=>s.busy).length>=capacity)return new Promise(resolve=>waiting.push(resolve));
  if(!slot){slot={};slots.push(slot)}
  slot.busy=true;
  clearTimeout(slot.idle);
  return slot;
}
function retire(slot){
  slot.worker?.terminate();
  slot.worker=null;
}
function release(slot){
  if(waiting.length){waiting.shift()(slot);return}
  slot.busy=false;
  slot.idle=setTimeout(()=>retire(slot),15000);
}
function runWorker(slot,job) {
  let worker=slot.worker;
  if(!worker){
    const source=[
      "const methods={clean:",cleanMask.toString(),",region:",region.toString(),",morph:",morph.toString(),"};",
      "onmessage=e=>{const result=(",processPixels.toString(),")(e.data,methods);postMessage(result,[result.buffer])}"
    ];
    const url=URL.createObjectURL(new Blob(source,{type:"text/javascript"}));
    try{worker=slot.worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  }
  return new Promise((resolve,reject)=>{
    worker.onmessage=e=>resolve(e.data);
    worker.onmessageerror=worker.onerror=e=>{e.preventDefault();reject(Error("Worker unavailable"))};
    worker.postMessage(job,[job.data.buffer]);
  });
}

export async function filterMask(name,c,args){
  const prior=pending.get(c.canvas);
  const run=prior?prior.then(()=>filter(name,c,args)):filter(name,c,args);
  pending.set(c.canvas,run);
  try{return await run}
  finally{if(pending.get(c.canvas)===run)pending.delete(c.canvas)}
}
async function filter(name,c,args){
  const {width:w,height:h}=c.canvas;
  function fallback(){
    const pixels=c.getImageData(0,0,w,h);
    processPixels({name,w,h,args,data:pixels.data},methods);
    c.putImageData(pixels,0,0);
    return false;
  }
  if(w*h<250000||typeof Worker==="undefined")return fallback();
  const slot=await acquire();
  try{
    const pixels=c.getImageData(0,0,w,h);
    const data=await runWorker(slot,{name,w,h,args,data:pixels.data});
    c.putImageData(new ImageData(data,w,h),0,0);
    slot.worker.onmessage=slot.worker.onerror=slot.worker.onmessageerror=null;
    return true;
  }catch{
    retire(slot);
    return fallback();
  }finally{release(slot)}
}

export async function wand(c,image,pt,{subtract,tolerance}){
  const src=surface(image);
  src.drawImage(image,0,0);
  await filterMask("Wand",src,[...pt.map(Math.floor),Math.max(0,Math.min(255,tolerance))]);
  c.save();
  c.globalCompositeOperation=subtract?"destination-out":"source-over";
  c.drawImage(src.canvas,0,0);
  c.restore();
}
