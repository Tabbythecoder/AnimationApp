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
let worker,idle,active=false;
function retire(){
  worker?.terminate();
  worker=null;
}
function runWorker(job) {
  if(!worker){
    const source=[
      "const methods={clean:",cleanMask.toString(),",region:",region.toString(),",morph:",morph.toString(),"};",
      "onmessage=e=>{const result=(",processPixels.toString(),")(e.data,methods);postMessage(result,[result.buffer])}"
    ];
    const url=URL.createObjectURL(new Blob(source,{type:"text/javascript"}));
    try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  }
  clearTimeout(idle);
  return new Promise((resolve,reject)=>{
    worker.onmessage=e=>resolve(e.data);
    worker.onmessageerror=worker.onerror=e=>{e.preventDefault();reject(Error("Worker unavailable"))};
    worker.postMessage(job,[job.data.buffer]);
  });
}

export async function filterMask(name,c,args){
  const {width:w,height:h}=c.canvas;
  const pixels=c.getImageData(0,0,w,h);
  const job={name,w,h,args,data:pixels.data};
  if(w*h<250000||typeof Worker==="undefined"||active){
    processPixels(job,methods);
    c.putImageData(pixels,0,0);
    return false;
  }
  active=true;
  try{
    const data=await runWorker(job);
    c.putImageData(new ImageData(data,w,h),0,0);
    worker.onmessage=worker.onerror=worker.onmessageerror=null;
    idle=setTimeout(retire,15000);
    return true;
  }catch{
    retire();
    // The transferred array may be detached. Re-read the original canvas.
    const retry=c.getImageData(0,0,w,h);
    processPixels({...job,data:retry.data},methods);
    c.putImageData(retry,0,0);
    return false;
  }finally{active=false}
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
