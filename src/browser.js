import { alphaBounds } from "./raster-data.js";
import { validate } from "./engine.js";
import { analyse } from "./rhythm.js";
function choose(accept) {
  return new Promise((resolve) => {
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = accept;
    picker.onchange = () => resolve(picker.files[0]);
    picker.oncancel = () => resolve(null);
    picker.click();
  });
}
export function describe(canvas, requirePixels = false) {
  const { width, height } = canvas;
  const pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;
  const box = alphaBounds(pixels,width,height);
  if (!box && requirePixels) throw Error("Empty image or selection");
  return {src:canvas.toDataURL(), box:box || {x:0,y:0,width,height}};
}
export async function action(cmd, data) {
  if (cmd === "open") {
    const f = await choose(".json");
    if (f) return validate(JSON.parse(await f.text()));
  }
  if (cmd === "save") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(validate(data))], { type: "application/json" }),
    );
    a.download = "Scene.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return a.download;
  }
  if (cmd === "audio") {
    const f = await choose(".wav,.mp3,.ogg,.m4a");
    if (!f) return;
    const ctx = new OfflineAudioContext(1, 1, 8000);
    try {
      const buf = await ctx.decodeAudioData(await f.arrayBuffer());
      const reader = new FileReader();
      const src = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(f);
      });
      return {
        name: f.name,
        src: src.replace(/^data:audio\/(x-wav|wave);/, "data:audio/wav;"),
        ...analyse(buf.getChannelData(0), buf.sampleRate),
      };
    } finally {
      await ctx.close?.();
    }
  }
}
