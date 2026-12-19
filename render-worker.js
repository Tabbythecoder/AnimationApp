import { parentPort, workerData } from "node:worker_threads";
import { render } from "./backend.js";
await render(workerData.project, workerData.path, null, null, workerData.draft);
parentPort.postMessage("done");
