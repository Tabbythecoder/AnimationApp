import {useMediaBinary} from "./media.js";
import {parentPort,workerData} from "node:worker_threads";
import {render} from "./backend.js";
if(workerData.ffmpeg)useMediaBinary(workerData.ffmpeg);
const controller=new AbortController();
parentPort.on("message",message=>{
  if(message==="cancel")controller.abort();
});
try{
  await render(workerData.project,workerData.path,null,null,workerData.draft,{
    ...workerData.options,signal:controller.signal,onProgress:data=>parentPort.postMessage(data)
  });
  parentPort.postMessage("done");
}catch(error){
  if(!controller.signal.aborted)throw error;
  parentPort.postMessage("cancelled");
}finally{
  parentPort.close();
}
