import {ffmpeg} from "./media.js";
import { alphaBounds } from "./raster-data.js";
import { spawnSync } from "node:child_process";
import fs from "node:fs";

import os from "node:os";
import path from "node:path";

function convert(input, args, format = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "manga-"));
  try {
    fs.writeFileSync(dir + "/in", input);
    const fd = fs.openSync(dir + "/in", "r");
    let r;
    try { r = spawnSync(ffmpeg(), ["-v", "error", "-threads","1", "-protocol_whitelist", "pipe", ...format, "-i", "pipe:0", "-frames:v", "1","-threads","1", ...args, dir + "/out"], { windowsHide: true, stdio: [fd, "ignore", "inherit"] });
    }finally{fs.closeSync(fd)}
    if (r.error || r.status) throw r.error || Error("Image conversion failed");
    return fs.readFileSync(dir + "/out");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
export function decode(bytes) {
  const buf = convert(bytes, ["-pix_fmt", "rgba", "-c:v", "pam", "-f", "image2pipe"]);
  const end = buf.indexOf("ENDHDR\n") + 7;
  const [, width, height] = buf.toString("ascii", 0, end).match(/WIDTH (\d+)\nHEIGHT (\d+)/);
  return { w: +width, h: +height, data: buf.subarray(end) };
}
export function png({ w, h, data }) {
  return convert(data, ["-c:v", "png", "-f", "image2pipe"], ["-f", "rawvideo", "-pix_fmt", "rgba", "-s", w + "x" + h]);
}
function describe(image) {
  const { w, h, data } = image;
  const box=alphaBounds(data,w,h)||{x:0,y:0,width:w,height:h};
  return {src:"data:image/png;base64,"+png(image).toString("base64"),box};
}
const read = src => decode(Buffer.from(src.split(",")[1], "base64"));
export function raster(task, input) {
  if (task === "import") {
    const im = decode(Buffer.from(input.bytes, "base64"));
    return { w: im.w, h: im.h, ...describe(im) };
  }
  if (task !== "split") throw Error("Unknown operation");
  const { points, clone } = input;
  if (!Array.isArray(points) || points.length < 3 || points.some(pt => pt.length !== 2 || !pt.every(Number.isFinite)))
    throw Error("Invalid polygon");
  const { w, h, data } = read(input.src), base = Buffer.from(data), part = Buffer.alloc(data.length);
  const mask = Buffer.alloc(data.length);
  let found = false;
  for (let y = 0; y < h; y++) {
    const hits = [];
    points.forEach(([x0, y0], i) => {
      const [x1, y1] = points[(i + 1) % points.length];
      if ((y0 > y + .5) !== (y1 > y + .5)) hits.push(x0 + (x1 - x0) * (y + .5 - y0) / (y1 - y0));
    });
    hits.sort((a, b) => a - b);
    for (let j = 0; j < hits.length; j += 2)
      for (let x = Math.max(0, Math.ceil(hits[j] - .5)); x < Math.min(w, hits[j + 1] - .5); x++) {
        const i = 4 * (y * w + x);
        data.copy(part, i, i, i + 4); mask.fill(255, i, i + 4);
        if (clone) {
          const u = x - Math.round(clone[0]), v = y - Math.round(clone[1]);
          if (u < 0 || u >= w || v < 0 || v >= h) continue;
          const k = 4 * (v * w + u);
          data.copy(base, i, k, k + 4);
          found ||= !!data[k + 3];
        } else {
          base.fill(0, i, i + 4);
          found ||= !!data[i + 3];
        }
      }
  }
  if (!found) throw Error("Empty selection or clone source");
  const result = [base, part].map(data => describe({ w, h, data }));
  if (!clone) {
    for (const i of [1, 0]) {
      result[i].maskSource = input.src;
      result[i].mask = describe({ w, h, data: mask }).src;
      if (i) for (let j = 3; j < mask.length; j += 4) {
        mask.fill(255 - mask[j], j - 3, j + 1);
      }
    }
  }
  return result;
}

export function importParts(folder, source) {
  const meta = JSON.parse(fs.readFileSync(path.join(folder, "info.json"), "utf8"));
  const [H, W] = meta.frame_size;
  const original = source ? decode(fs.readFileSync(source)) : null;
  const { w, h } = original || { w: W, h: H };
  if (![H, W, w, h].every(n => Number.isInteger(n) && n > 0) || w * h > 64000000 || W * H > 64000000)
    throw Error("Invalid frame");
  const covered = new Uint8Array(w * h), parts = [];
  const gray = original && original.data.every((v, i, a) => i % 4 !== 0 || v === a[i + 1] && v === a[i + 2]);
  const side = Math.max(w, h);
  for (const [name, info] of Object.entries(meta.parts).sort((a, b) => a[1].depth_median - b[1].depth_median)) {
    const file = fs.realpathSync(path.join(folder, name + ".png"));
    if (path.dirname(file) !== fs.realpathSync(folder)) throw Error("Invalid part name");
    const im = decode(fs.readFileSync(file));
    const [left, top, right, bottom] = info.xyxy;
    if (im.w !== right - left || im.h !== bottom - top) throw Error("Invalid part dimensions");
    const data = Buffer.alloc(w * h * 4);
    let visible = false;
    for (let i = 0; i < w * h; i++) {
      const x = i % w, y = Math.floor(i / w);
      const u = (W === w && H === h ? x : Math.floor((x + Math.floor((side - w) / 2) + .5) * W / side)) - left;
      const v = (W === w && H === h ? y : Math.floor((y + Math.floor((side - h) / 2) + .5) * H / side)) - top;
      if (u < 0 || v < 0 || u >= im.w || v >= im.h) continue;
      const j = (v * im.w + u) * 4, k = i * 4;
      if (im.data[j + 3] < (original ? 128 : 1)) continue;
      if (original && !covered[i]) {
        original.data.copy(data, k, k, k + 4);
        original.data.fill(0, k, k + 4);
      } else {
        im.data.copy(data, k, j, j + 4);
        if (original) data[k + 3] = 255;
        if (gray) data.fill(Math.round(data[k] * .299 + data[k + 1] * .587 + data[k + 2] * .114), k, k + 3);
      }
      covered[i] = 1; visible = true;
    }
    if (visible) parts.push({ name, ...describe({ w, h, data }) });
  }
  if (!parts.length) throw Error("No visible parts");
  if (original && original.data.some((v, i) => i % 4 === 3 && v)) parts.push({ name: "Background", ...describe(original) });
  return { w, h, parts };
}

// Adapter for optional segmenters that export grayscale or alpha PNG masks.
export function externalMask(src, bytes) {
  const im = decode(bytes), ref = read(src);
  if (im.w !== ref.w || im.h !== ref.h) throw Error("Mask dimensions must match source");
  const alpha = im.data.some((v, i) => i % 4 === 3 && v !== 255);
  for (let i = 0; i < im.data.length; i += 4) {
    if (!alpha) im.data[i + 3] = im.data[i];
    im.data.fill(255, i, i + 3);
  }
  return "data:image/png;base64," + png(im).toString("base64");
}
