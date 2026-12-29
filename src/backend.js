import { encode } from "./renderer.js";
import fs from "node:fs";
import path from "node:path";
import {
  validate,
  sceneAt,
  layer,
  project,
} from "./engine.js";

import { raster } from "./pixels.js";
export { raster };
export async function add(p, file) {
  const { w, h, src, box } = await raster("import", {
    bytes: fs.readFileSync(file).toString("base64"),
  });
  if (!p) p = project(w, h);
  p.layers.unshift({
    ...layer(
      path.parse(file).name,
      box.x + box.width / 2,
      box.y + box.height / 2,
    ),
    src,
    parent: sceneAt(p, 0)?.id ?? null,
    box,
  });
  return p;
}
export function save(p, file) {
  const tmp = file + "." + crypto.randomUUID() + ".tmp";
  try {
    fs.writeFileSync(tmp,JSON.stringify(validate(p)),{flag:"wx"});
    fs.renameSync(tmp,file);
  } finally {fs.rmSync(tmp,{force:true})}
}
export async function render(p, output, time = null, audio = null, draft = false, options={}) {
  validate(p);
  const video = time === null;
  if(!p.layers.some(l=>l.src||l.comp))throw Error("Import artwork first");
  const ext=video&&options.format==="webm"?".webm":video?".mp4":".png";
  const tmp = output + "." + crypto.randomUUID() + ext;
  const embedded = video && options.format!=="webm" && !audio && p.audio ? tmp + ".audio" : null;
  try {
    if (embedded)
      fs.writeFileSync(
        embedded,
        Buffer.from(p.audio.src.split(",")[1], "base64"),
        { flag: "wx" },
      );
    audio = options.format==="webm"?null:audio || embedded;
    await encode(p,tmp,time,audio,draft,options);
    options.signal?.throwIfAborted();
    if(!fs.statSync(tmp).size)throw Error("Empty export");
    fs.renameSync(tmp, output);
  } finally {
    if (embedded) fs.rmSync(embedded, { force: true });
    fs.rmSync(tmp, { force: true });
  }
}
