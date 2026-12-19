import {useMediaBinary} from "./media.js";
import { parentPort, workerData } from "node:worker_threads";
import { render } from "./backend.js";
if(workerData.ffmpeg)useMediaBinary(workerData.ffmpeg);
await render(workerData.project, workerData.path, null, null, workerData.draft);
parentPort.postMessage("done");
