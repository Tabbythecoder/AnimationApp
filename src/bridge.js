import { spawn } from "node:child_process";
import path from "node:path";
import { importParts } from "./pixels.js";
import { layer, project, rig, validate } from "./engine.js";

export async function fromParts(folder, source) {
  const { w, h, parts } = importParts(folder,source);
  const p = project(w, h);
  p.layers = parts.map(({ name, src, box }) => ({
    ...layer(name, box.x + box.width / 2, box.y + box.height / 2),
    src,
    box,
  }));
  rig(p);
  return validate(p);
}
export async function decompose(file) {
  const script = path.join(import.meta.dirname, "..", "infer.sh");
  const folder = await new Promise((resolve, reject) => {
    const child = spawn("bash", [script, path.resolve(file)], {windowsHide:true});
    let dst = "",
      log = "";
    child.on("error", reject);
    child.stdout.on("data", (b) => (dst += b));
    child.stderr.on("data", (b) => {
      log = (log + b).slice(-2000);
      process.stderr.write(b);
    });
    child.on("close", (code) =>
      code === 0
        ? resolve(dst.trim())
        : reject(Error(log || "Inference failed")),
    );
  });
  return fromParts(folder, path.resolve(file));
}
