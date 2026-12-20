import {Worker} from "node:worker_threads";
import {basename} from "node:path";
import {ffmpeg} from "./media.js";

// One worker owns the FFmpeg process. Queued snapshots stay in the main process.
export function exportQueue(notify){
  const jobs=[];
  let active,sequence=0;
  function update(job,state,stats={}){
    notify({id:job.id,name:basename(job.path),state,...stats});
  }
  function pump(){
    if(active||!jobs.length)return;
    const job=active=jobs.shift();
    let result;
    function finish(error){
      if(active!==job)return;
      active=null;
      if(error)job.reject(error);
      else job.resolve(result==="done"?job.path:undefined);
      update(job,error?"failed":result);
      pump();
    }
    try{
      update(job,"rendering");
      const worker=job.worker=new Worker(new URL("./render-worker.js",import.meta.url),{
        workerData:{project:job.project,path:job.path,draft:job.draft,options:job.options,ffmpeg:ffmpeg()}
      });
      job.project=null;
      worker.on("message",data=>{
        if(typeof data==="string")result=data;
        else update(job,"rendering",data);
      });
      worker.once("error",finish);
      worker.once("exit",code=>finish(code||!result?Error("Render worker stopped"):null));
    }catch(err){finish(err)}
  }
  function enqueue(project,path,draft,options){
    return new Promise((resolve,reject)=>{
      if(jobs.length>=3)throw Error("Render queue full");
      const key=process.platform==="win32"?path.toLowerCase():path;
      if(active?.key===key||jobs.some(j=>j.key===key))throw Error("Output already queued");
      const job={id:++sequence,project,path,key,draft,options,resolve,reject};
      jobs.push(job);
      update(job,"queued");
      pump();
    });
  }
  function cancel(id){
    if(active&&active.id===id){active.worker.postMessage("cancel");return}
    const index=jobs.findIndex(j=>j.id===id);
    if(index<0)return;
    const [job]=jobs.splice(index,1);
    job.resolve();
    update(job,"cancelled");
  }
  return {enqueue,cancel,get busy(){return !!active}};
}
