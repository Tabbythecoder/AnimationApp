// Smoke-test UI wiring without an X server. No pixel rendering is simulated.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
export function runEditor(desktop) {
  const ids = new Map();
  const calls = [];
  class Element {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.style = {};
      this.clientWidth = 900;
      this.clientHeight = 500;
    }
    set id(value) {
      ids.set(value, this);
    }
    append(n) {
      this.children.push(n);
    }
    replaceChildren() {
      this.children = [];
    }
    setPointerCapture() { }
    toDataURL() { return "data:image/png;base64," + Buffer.from(crypto.randomUUID()).toString("base64") }
    getContext(kind) {
      if (kind !== "2d") return null;
      return this.ctx ??= new Proxy({
        canvas: this,
        getImageData: () => ({ data: new Uint8Array([0, 0, 0, 255]) })
      }, { get: (obj, k) => obj[k] ?? ((...args) => calls.push([this, k, ...args])) });
    }
  }
  for (const [, id] of fs
    .readFileSync("index.html", "utf8")
    .matchAll(/id="([^"]+)"/g))
    new Element("div").id = id;
  const window = { desktop };
  const browser = {
    window,
    setTimeout,
    clearTimeout,
    Image: class { naturalWidth = 2; width = 2; height = 2; },
    requestAnimationFrame: fn => setTimeout(fn, 0),
    document: {
      createElement: (t) => new Element(t),
      getElementById: (id) => ids.get(id),
    },
    crypto,
    structuredClone,
    Audio: class {
      paused = true;
    },
    ResizeObserver: class {
      observe() { }
    },
    alert: (msg) => {
      throw Error(msg);
    },
    innerWidth: 1400,
    innerHeight: 900,
  };
  vm.runInNewContext(fs.readFileSync("web-bundle.js", "utf8"), browser);
  const elements = (n) => [n, ...n.children.flatMap(elements)];
  async function click(area, label) {
    const b = [...elements(ids.get(area)),...(area==="right"?elements(ids.get("left")):[])].find(
      (e) => e.textContent === label && e.onclick,
    );
    assert.ok(b, label);
    await b.onclick({ clientX: 3, clientY: 5 });
  }
  return { click, ids, calls };
}
const { click } = runEditor();
await click("modes", "Rigging");
await click("right", "Add bone");
await click("modes", "Animation");
await click("right", "Hair");
await click("transport", "Graph");
await click("modes", "Compositing");
await click("modes", "Masking");
await click("menus", "Edit");
await click("popup", "Undo   Ctrl+Z");
console.log("UI event smoke passed");

import { project, layer } from "../src/engine.js";
const p = project(2, 2);
p.layers.push({ ...layer("Art", 1, 1), src: "data:image/png;base64,AAAA", box: { x: 0, y: 0, width: 2, height: 2 } });
const editor = runEditor({ action: async cmd => cmd === "open" ? p : null });
await editor.click("menus", "File");
await editor.click("popup", "Open project");
await editor.click("modes", "Masking");
await editor.click("right", "3 views");
const view = editor.ids.get("view"), preview = editor.ids.get("preview");
for (const tool of ["Brush", "Eraser", "Lasso"]) {
  await editor.click("right", tool);
  editor.calls.length = 0;
  view.onpointerdown({ button: 0, offsetX: 240, offsetY: 70 });
  view.onpointermove({ offsetX: 400, offsetY: 135 });
  view.onpointermove({ offsetX: 280, offsetY: 200 });
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.ok(editor.calls.some(([canvas, method]) => canvas === preview && method === "drawImage"));
  view.onlostpointercapture();
}
await editor.click("right", "Split mask");
assert.equal(p.layers.length, 2);
assert.equal(p.layers[0].maskSource, "data:image/png;base64,AAAA");
await editor.click("right", "Edit mask");
await editor.click("right", "Invert");
await editor.click("right", "Apply mask");
await editor.click("modes", "Rigging");
await editor.click("right", "Suggest pivot");
assert.ok(p.layers[0].proposal);
await editor.click("right", "Apply pivot");
assert.equal(p.layers[0].proposal, undefined);
console.log("Mask and preview event wiring passed");
await editor.click("right", "Safe Transform");
assert.equal(p.layers[0].safe.scale, 100);
await editor.click("right", "Safe Transform");
assert.equal(p.layers[0].safe, undefined);
await editor.click("modes", "Masking");
await editor.click("right", "Bézier");
function drag(x, y, u, v) {
  view.onpointerdown({ button: 0, offsetX: x, offsetY: y });
  view.onpointermove({ offsetX: u, offsetY: v });
  view.onlostpointercapture();
}
drag(300, 110, 340, 100); drag(550, 110, 550, 120); drag(480, 400, 480, 440);
await editor.click("right", "Finish path");
await editor.click("right", "Split mask");
assert.equal(p.layers[0].curve.points.length, 3);
const first = p.layers[0].curve.points[0][0];
await editor.click("right", "Edit anchors");
drag(300, 110, 312, 115);
await editor.click("right", "Apply mask");
assert.ok(p.layers[0].curve.points[0][0] > first);
await editor.click("right", "Edit mask");
await editor.click("right", "Copy mask");
await editor.click("right", "Clean");
await editor.click("right", "White rim");
await editor.click("right", "Apply mask");
await editor.click("modes", "Animation");
await editor.click("right", "Head");
await editor.click("transport", "Velocity");
await editor.click("transport", "Onion");
await editor.click("transport", "▶|");
assert.ok(editor.ids.get("clock").textContent.startsWith("0.033"));
console.log("Curve editing, safe transform and frame step events passed");
const exportCalls=[];
const ranges=[];
const exportEditor=runEditor({action:async (cmd,data)=>{
  if(cmd==="open")return {...project(),workArea:[300,800]};
  if(cmd==="webm-alpha")ranges.push(data);
  exportCalls.push(cmd);
  return cmd==="webm-alpha-support"?true:null;
}});
await exportEditor.click("menus","Export");
await exportEditor.click("popup","Render transparent WebM");
assert.deepEqual(exportCalls,["live-start","webm-alpha-support","webm-alpha"]);
console.log("Transparent WebM export menu checks encoder support before starting");
await exportEditor.click("menus","File");
await exportEditor.click("popup","Open project");
await exportEditor.click("menus","Export");
await exportEditor.click("popup","Work Area transparent WebM");
assert.equal(ranges[0].exportArea,false);
assert.equal(ranges[1].exportArea,true);
assert.deepEqual(ranges[1].workArea,[300,800]);
assert.equal(ranges[1].exportEncoder,"CPU");
