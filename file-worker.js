import {parentPort,workerData as job} from "node:worker_threads";
import {readProject,writeProject} from "./project-files.js";
if(job.op==="read")parentPort.postMessage(readProject(job.file));
else{
  writeProject(job.project,job.file,job.portable,job.backup);
  parentPort.postMessage(true);
}
