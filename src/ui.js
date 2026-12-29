import { previewSource, clearVideoPreview } from "./vfx-assets.js";
import { workspace, dropTarget, previewTrial, clearTrial, placePoint } from "./vfx-ui.js";
import { parameter } from "./vfx-model.js";
import { cacheRange } from "./preview-range.js";
import { watchExports } from "./export-panel.js";
import { characterPanel } from "./character-panel.js";
import { displacement, warp } from "./deformation.js";
import { precompose, splitTime, stretch, copyKeys, pasteKeys, maskFrame, captureMask } from "./animation.js";
import { createHome, tr } from "./home.js";
import { library, prefs, applyPrefs } from "./library.js";
import { icon } from "./icons.js";
import { lessons, practiceCanvas, lessonHint } from "./lessons.js";
import { removeLayers, duplicateLayers, arrange, makeGroup } from "./layer-ops.js";
import { filterMask, wand, maskWorkers } from "./mask-jobs.js";
import { drawList, drawSources } from "./composite.js";
import { createStage } from "./canvas-stage.js";
import { thumbnailCache } from "./thumbnails.js";
import { copyState, alphaBounds } from "./raster-data.js";
import { edgeMap, snap, trace, handleHit, editHandle, highlightWhite } from "./contours.js";
import { rigTemplate, applyRig, reorder, retime, follow, velocity, jointCheck } from "./studio.js";
import { archive } from "./archive.js";
import { surface, combine, adjust, path, stroke, applyMask, repair } from "./masks.js";
import { previewRenderer } from "./preview.js";
import { suggestion, warning, solve, signedAngle, checkLocks } from "./rigging.js";
import {
  framePose,
  parentMatrix,
  reparent,
  movePivot,
  appendScene,
  sceneAt,
  fadeAt,
  project,
  layer,
  key,
  rig,
  pose,
  point,
  inverse,
  validate,
  val,
  preset,
  easings,
  defaults,
  ancestors,
} from "./engine.js";
import { syncBeats } from "./rhythm.js";
import { meshRows, drawMesh } from "./mesh.js";
import { connectControl } from "./live-ui.js";
import * as browser from "./browser.js";
const desktop = window.desktop || browser;
if(desktop.onExport)watchExports(desktop,tr);
const audio = new Audio();
let audioSrc,

  loopId = 0;
async function importAudio() {
  const track = await desktop.action("audio");
  if (track)
    change(() => {
      p.audio = track;
      play = false;
    });
  if(track)progress("audio");
}
const $ = (id) => document.getElementById(id),
  view = $("view"),
  stage = $("stage"),
  pop = $("popup");
let p = project(),
  id,
  t = 0,
  mode = "Animation",
  prop = "rotation",
  graph = false,
  zoom = 1,
  pan = [0, 0],
  matrix,
  points = [],
  play = false,
  bpm = 120,
  tool = "Move",
  ease = easings[0];
const cache = new Map(),
  undo = [],
  redo = [];
const thumbnails=thumbnailCache(cache);
const current = () =>
  p.layers.find((n) => n.id === id) ?? (id === p.camera.id ? p.camera : null);
function element(parent, tag, text, cls = "") {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = tag==="h3"||tag==="summary"?tr(text):text || "";
  parent.append(n);
  return n;
}
const row = (n) => element(n, "div", "", "row");
function button(n, text, fn, active = false) {
  const b = element(n, "button", n.className?.includes("layer")?text:tr(text), active ? "active" : "");
  if(b.dataset)b.dataset.name=text;
  b.title = ({ "Bézier":"Drag for tangent · Shift-click inserts · Alt-click removes","Clone":"Alt-click to sample, then drag", "3 views": "Original, isolated layer and composite", "FK": "Rotate around this pivot", "IK": "Drag the endpoint to rotate its parents", "Magnetic": "Drag near dark lines to trace them", "Split mask": "Cut selection into an editable layer", "Onion": "Show adjacent poses", "Velocity": "Click a segment to change easing", "◀": "Previous frame", "▶|": "Next frame" })[text] || text;
  b.onclick = async (e) => {
    if(finishStroke)return;
    if(maskBusy)await maskWrite?.ready;
    pop.hidden = true;
    try {
      await fn(e);
    } catch (err) {
      alert(err.message);
    }
  };
  return b;
}
function field(n, title, v, fn, opts) {
  const label = element(n, "label", tr(title)),
    input = element(label, opts ? "select" : "input");
  if (opts)
    for (const item of opts) {
      const [value, text] = Array.isArray(item) ? item : [item, item];
      element(input, "option", text).value = value;
    }
  else input.type = typeof v === "number" ? "number" : "text";
  input.value = v;
  input.onchange = () => {
    if(maskBusy||finishStroke){input.value=v;return}
    try {
      if(typeof v==="number"&&(input.value===""||!Number.isFinite(Number(input.value))))throw Error("Enter a valid number");
      fn(typeof v === "number" ? Number(input.value) : input.value);
    } catch (e) {
      alert(e.message);
      refresh();
    }
  };
  return input;
}
const editVersion=()=>JSON.stringify([session,compPath,revision]);
function focusCharacter(target,next="Character"){
  play=false;mode=next;pinned=true;tool="Move";isolation="All";triple=false;
  if(next==="Masking"){maskTool="Polygon";settings.subtract=false}
  select(p.layers.find(n=>n.id===target));
}
const characters=characterPanel({
  element,row,button,field,change,refresh,tr,selection,imageFor,focus:focusCharacter,
  state:()=>({p,t,l:current(),version:editVersion(),drawing:!!points.length}),
  ready:v=>v===editVersion()&&!maskBusy&&!finishStroke&&!points.length&&!view.onpointermove&&!window.onpointermove,
  clear:()=>{points=[]},
  paint:l=>{focusCharacter(l.id,"Masking");maskTool="Paint";refresh()},
  play:start=>{t=start;play=false;playback()},
  stop:start=>{t=start;play=false}
});
function snapshot() {
  return { p: copyState(documentProject()), compPath:[...compPath], revision, id, t, selected:[...multi], points: copyState(points), pathTool:maskTool,subtract:settings.subtract };
}
function restore(s) {
  multi.clear(); picked.clear();
  for(const key of s.selected||[])multi.add(key);
  root=s.p;compPath=s.compPath||[];resolveComp();revision=s.revision??++sequence;
  id = s.id;
  t = s.t;
  points = s.points;
  if(points.length){maskTool=s.pathTool;settings.subtract=s.subtract;}
  play = false;
  refresh();
}
function record(before){
  revision=++sequence;undo.push(before);
  if(undo.length>35)undo.shift();
  if(undo.length>1){
    const seen=new Set();
    let bytes=0;
    function count(value){
      if(typeof value==="string"&&value.length>512&&!seen.has(value)){bytes+=value.length;seen.add(value)}
      else if(value&&typeof value==="object")for(const k in value)count(value[k]);
    }
    for(let i=undo.length-1;i>=0;i--){
      count(undo[i].p);
      if(bytes>prefs.memory*1048576){undo.splice(0,Math.min(i+1,undo.length-1));break}
    }
  }
  redo.length=0;
}
function change(fn, opening = false) {
  const s = snapshot();
  play = false;
  try {
    fn();
    validate(p);
    if (!opening) checkLocks(compPath.reduce((q,k)=>q.layers.find(n=>n.id===k).comp,s.p), p);
  } catch (e) {
    restore(s);
    throw e;
  }
  if (opening) { multi.clear(); picked.clear() }
  record(s);
  refresh();
}
function history(a, b) {
  if (a.length) {
    lastEdit = null;
    b.push(snapshot());
    restore(a.pop());
  }
}
function select(n) {
  if(mode==="Character")characters.selectMember(n);
  multi.clear();
  id = n?.id;
  points = [];
  refresh();
}
function fit() {
  zoom = 1;
  pan = [0, 0];
  draw();
}
function remove() {
  const del=layerActions()[0].Delete;
  if(del)del();
}
function setKey() {
  const l = current();
  if(!l)return;
  change(()=>{
    const targets=!prop.startsWith("fx:")&&multi.size&&l!==p.camera?group():[l];
    for(const n of targets)key(n,t,prop,val(n,t,prop),ease);
  });
  if(l===p.camera)progress("camera");
  else if(l.tracks[prop].length>=2)progress("key");
}
function deleteKey() {
  const l = current();
  if (l)
    change(
      () =>
        (l.tracks[prop] = (l.tracks[prop] || []).filter((k) => k.time !== t)),
    );
}
async function load(files,fromHome=false) {
  let token=session;
  for (const f of files) {
    const im = new Image();
    im.src = URL.createObjectURL(f);
    try {
      await im.decode();
    } finally {
      URL.revokeObjectURL(im.src);
    }
    const w = im.naturalWidth,h=im.naturalHeight;
    if(!w||!h||w*h>64000000)throw Error("Image exceeds 64 million pixels");
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(im, 0, 0);
    if(token!==session)return;
    const art=canvas.toBlob?{src:await pngUrl(canvas),box:alphaBounds(ctx.getImageData(0,0,w,h).data,w,h)}:browser.describe(canvas,true);
    if(token!==session)return;
    if(!art.box)throw Error("Empty image");
    const {x,y,width,height}=art.box;
    const n={
      ...layer(f.name.replace(/\.[^.]+$/, ""),x+width/2,y+height/2),
      ...art,
    };
    if(fromHome){
      enter(Object.assign(project(w,h),{name:n.name||"Untitled",fps:prefs.fps,height:prefs.height,fitOutput:true}));
      token=session;fromHome=false;
    }
    cache.set(n.src,canvas);
    change(() => {
      if (!p.layers.length&&!p.name&&!compPath.length) p = { ...project(w, h), audio: p.audio };
      n.parent = sceneAt(p, t)?.id ?? null;
      if(p.name&&(w!==p.w||h!==p.h)){
        const fit=Math.min(1,p.w/w,p.h/h);
        n.bind=[fit,0,0,fit,(p.w-w*fit)/2,(p.h-h*fit)/2];
      }
      p.layers.unshift(n);chooseNodes([n]);
    });
    progress("load");
  }
}
$("files").onchange = async (e) => {
  try {
    await load(e.target.files);
  } catch (err) {
    alert(err.message);
  }
  e.target.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  if(atHome)return;
  load(e.dataTransfer.files).catch((err) => alert(err.message));
};
let preview=$("preview");
const dock = $("dock"), composite = $("composite");
let renderer, pinned = true, triple = false, isolation = "All", display = "Image", bg = "Transparent";
let previewZoom = 1, previewPan = [0, 0], maskTool = "Polygon", rigTool = "Pivot";
let strokeCanvas, painting = false, finishStroke, cancelGesture, sample, pendingFrame;
const settings = { size: 18, color: "#202020", tolerance: 24, offset: [0, 0], subtract: false, radius: 2 };
const mediaCache=new WeakMap();
function mediaPixels(img){
  if(!mediaCache.has(img)){
    const c=surface(img);
    c.drawImage(img,0,0);
    mediaCache.set(img,{w:img.width,h:img.height,data:c.getImageData(0,0,img.width,img.height).data});
  }
  return mediaCache.get(img);
}
function imageFor(src) {
  if (!src) return;
  if (!cache.has(src)) {
    const im = new Image();
    cache.set(src, im);
    im.onload = queueDraw;
    im.src = src;
  }
  const im = cache.get(src);
  return (im.naturalWidth || im.getContext) ? im : null;
}
function source(l) {
  return imageFor(l.editMask?l.maskSource:maskFrame(l,t)?.src||l.src);
}
let snapSensitivity=50, maskOptionsOpen = false, snapEdges = false, magnetRadius = 7, overlayColor = "#38a7ff", overlayAlpha = .42, cleanLimit = 12;
let clipboardMask, inspectWhite = false;
let maps = new WeakMap();
// A 41px halo covers the maximum snap radius and one contrast sample.
// Limit retained tiles even when a drag crosses an entire high-resolution page.
function localEdges(im){
  const w=im.width,h=im.height,tiles=new Map(),size=256,halo=41;
  const c=surface({width:size+2*halo,height:size+2*halo});
  return {w,h,tile(x,y){
    if(x< -40||y< -40||x>w+40||y>h+40)return;
    const u=Math.floor(Math.min(w-1,Math.max(0,x))/size)*size;
    const v=Math.floor(Math.min(h-1,Math.max(0,y))/size)*size;
    const key=v*w+u;
    if(!tiles.has(key)){
      const left=Math.max(0,u-halo),top=Math.max(0,v-halo);
      const width=Math.min(w,u+size+halo)-left,height=Math.min(h,v+size+halo)-top;
      c.clearRect(0,0,width,height);
      c.drawImage(im,left,top,width,height,0,0,width,height);
      const map=edgeMap(c.getImageData(0,0,width,height).data,width,height);
      if(tiles.size>=12)tiles.delete(tiles.keys().next().value);
      tiles.set(key,{map,x:left,y:top});
    }
    return tiles.get(key);
  }};
}
function edges(im) {
  if(!maps.has(im)&&im.width*im.height>750000)maps.set(im,localEdges(im));
  if (!maps.has(im)) {
    const c = surface(im);
    c.drawImage(im, 0, 0);
    maps.set(im, edgeMap(c.getImageData(0, 0, im.width, im.height).data, im.width, im.height));
  }
  return maps.get(im);
}
function pathRecord(l) {
  if (points.length < 2 || maskTool !== "Bézier") return;
  return { base: l.selection, points: structuredClone(points), subtract: settings.subtract };
}
function advancedMask(right, l) {
  const controls = row(right);
  button(controls, "Snap", () => { snapEdges = !snapEdges; refresh() }, snapEdges).title = "Snap anchors and lasso to nearby edges";
  button(controls, "White rim", () => { inspectWhite = !inspectWhite; draw(); refresh() }, inspectWhite).title = "Mark white pixels beside transparency in pink";
  if (snapEdges || maskTool === "Magnetic"){
    const sensitivity=field(right,"Sensitivity",snapSensitivity,v=>snapSensitivity=Math.min(100,Math.max(0,v)));
    sensitivity.type="range";
    field(right, "Snap radius", magnetRadius, v => magnetRadius = Math.min(40, Math.max(1, Math.round(v))));
  }
  const color = element(element(right, "label", "Overlay"), "input");
  color.type = "color"; color.value = overlayColor;
  color.oninput = () => { overlayColor = color.value; queueDraw() };
  const alpha = element(element(right, "label", "Opacity"), "input");
  alpha.type = "range"; alpha.value = overlayAlpha * 100;
  alpha.oninput = () => { overlayAlpha = +alpha.value / 100; queueDraw() };
  const r = row(right);
  button(r, "Copy mask", () => {
    clipboardMask = points.length ? selection(l).canvas.toDataURL() : l.selection || l.mask;
    if (!clipboardMask) throw Error("Select a region first");
    refresh();
  });
  if (clipboardMask) button(r, "Paste", async () => {
    const im = new Image(); im.src = clipboardMask; await im.decode();
    if (l !== current()) return;
    const c = surface(source(l)); c.drawImage(im, 0, 0, c.canvas.width, c.canvas.height); saveSelection(c);
  });
  button(r, "Clean", () => {
    if (!points.length && !l.selection) throw Error("Select a region or choose Edit mask");
    return filterSelection("Clean",[cleanLimit]);
  }).title = "Remove small islands and fill enclosed holes";
  field(right, "Clean area (px²)", cleanLimit, v => cleanLimit = Math.max(1, Math.round(v)));
  const record = l.draftCurve || l.curve;
  if (record) button(row(right.parentElement || right), "Edit anchors", () => change(() => {
    maskTool = "Bézier"; tool = "Move";
    points = structuredClone(record.points); settings.subtract = record.subtract;
    l.selection = record.base; l.editMask = !!l.curve && !l.draftCurve;
  }));
}
let draftContext;
function selection(l,reuse=false) {
  const im = source(l);
  if (!im) return;
  let mask;
  if(reuse){
    if(!draftContext||draftContext.canvas.width!==im.width||draftContext.canvas.height!==im.height)
      draftContext=surface(im);
    mask=draftContext;
    mask.clearRect(0,0,im.width,im.height);
  }else mask=surface(im);
  if (l.selection) {
    const saved = imageFor(l.selection);
    if (!saved) return;
    mask.drawImage(saved, 0, 0);
  }
  path(mask, points, settings.subtract);
  return mask;
}
function freezeMask(c,curve,url,previous){
  const l=current();
  if(!l?.src||l.locked||l.shapeLock)throw Error("Unlock this layer to edit its mask");
  if(!url.startsWith("data:image/png;"))throw Error("Mask exceeds canvas size");
  const structural=!!(curve||l.draftCurve);
  const before=previous||snapshot();
  l.selection=url;l.draftCurve=curve;points=[];
  cache.set(url,c.canvas);
  record(before);
  if(structural)refresh();
  else {persist();queueDraw()}
}
function saveSelection(c, curve, previous) {
  if (!c) throw Error("Wait for the source and mask to load");
  freezeMask(c,curve,c.canvas.toDataURL(),previous);
}

let maskBusy=false,maskWrite;
async function pngUrl(canvas){
  const blob=await new Promise(resolve=>canvas.toBlob(resolve));
  if(!blob)throw Error("Cannot encode mask");
  const reader=new FileReader();
  return new Promise((resolve,reject)=>{
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
// A quick second dab can start from the last complete canvas before its
// async PNG has been written. Serialize commits to keep undo order stable.
function processSelection(c,operation) {
  const l=current(),original=l.src,previous=maskWrite;
  const large=c.canvas.width*c.canvas.height>=750000&&c.canvas.toBlob;
  if(!large&&!operation&&!previous)return saveSelection(c);
  const write={layer:l,canvas:operation?null:c.canvas,brush:!operation};
  maskWrite=write;
  maskBusy=true;
  if(operation)view.style.cursor="progress";
  view.setAttribute?.("aria-busy","true");
  queueDraw();
  write.ready=(async()=>{
    try{
      if(previous)await previous.ready;
      if(operation){await operation();write.canvas=c.canvas;queueDraw()}
      const url=large?await pngUrl(c.canvas):c.canvas.toDataURL();
      if(l===current()&&l.src===original)freezeMask(c,null,url);
    }finally{
      if(maskWrite===write){
        maskWrite=null;maskBusy=false;view.style.cursor="";
        view.removeAttribute?.("aria-busy");
        queueDraw();
      }
    }
  })();
  return write.ready;
}

function filterSelection(name,args){
  const c=selection(current());
  if(!c)throw Error("Wait for the mask to load");
  return processSelection(c,()=>filterMask(name,c,args));
}
function finishPath() {
  if (points.length < (maskTool==="Bézier"?2:3)) throw Error("Mark the outline first");
  saveSelection(selection(current()), pathRecord(current()));
}
function split(update = false) {
  const l=current();
  if(!l?.src||l.locked||l.shapeLock)throw Error("Select an unlocked layer");
  if(!l.selection&&points.length<2)throw Error("Draw or select a region first");
  const penCut=!!(pathRecord(l)||l.draftCurve);
  const im=source(l),mask=selection(l)?.canvas;
  const sourceUrl=l.editMask?l.maskSource:maskFrame(l,t)?.src||l.src;
  function commit(part,invert){
    const canvas=applyMask(part,im,mask,invert,sourceUrl);
    cache.set(part.src,canvas);
  }
  if (!im || !mask) throw Error("Wait for the artwork to load");
  change(() => {
    const curve = pathRecord(l) || l.draftCurve;
    delete l.draftCurve;
    if (update) {
      l.curve = curve;
      const sibling = l.editMask && p.layers.find(n => n.id === l.maskPartner && n.maskPartner === l.id && n.maskSource === l.maskSource);
      if (sibling && !sibling.selection) {delete sibling.curve;commit(sibling,true)}else delete l.maskPartner;
      commit(l,false);
      if(l.maskKeys?.length)captureMask(l,t);
      delete l.editMask;
    } else {
      const n = { ...copyState(l), id: crypto.randomUUID(), name: l.name + " cut" };
      if(l.maskKeys?.length)throw Error("Clear mask keys before splitting");
      n.curve = curve; delete l.curve;
      commit(n,false);
      commit(l,true);
      delete n.editMask; delete l.editMask;
      l.maskPartner = n.id; n.maskPartner = l.id;
      if (!n.tracks.scale?.length && !n.tracks.rotation?.length) {
        n.px = n.box.x + n.box.width / 2; n.py = n.box.y + n.box.height / 2;
      }
      p.layers.splice(p.layers.indexOf(l), 0, n);
      id = n.id;
    }
    points = [];
  });
  if(!update)progress(penCut?"pen":"arm");
}
function queueDraw() {
  pendingFrame ??= requestAnimationFrame(() => { pendingFrame = null; draw() });
}
function beginMask(l, e) {
  const im = source(l);
  if (!im){alert("Loading layer. Try again in a moment.");return}
  if(l.locked||l.shapeLock)return;
  if (l.maskSource && ["Paint","Clone"].includes(maskTool) && (!imageFor(l.maskSource)||l.mask&&!imageFor(l.mask))) {
    alert("Loading the source pixels. Try the stroke again."); return;
  }
  if (l.editMask && ["Paint", "Clone"].includes(maskTool)) {
    alert("Apply or clear the edited mask before retouching pixels."); return;
  }
  const world=pose(p,l,t).m,inv = inverse(world);
  const screen=inverse(matrix);
  const local=ev=>point(inv,...point(screen,...eventPoint(ev)));
  let start = local(e), last = start;
  const pen = maskTool === "Bézier", magnetic = maskTool === "Magnetic", free = maskTool === "Lasso" || magnetic;
  if (maskTool === "Polygon" || pen || free) {
    const before = snapshot();
    cancelGesture=()=>{points=before.points};
    const hit = (pen||maskTool==="Polygon") && handleHit(points, start, 8 / (matrix[0] * Math.hypot(...world.slice(0, 2))));
    const map = (snapEdges || magnetic) ? edges(im) : null;
    if(hit&&e.altKey){
      change(()=>points.splice(hit.i,1));return;
    }
    if (map) start = snap(map, start, magnetRadius, magnetic, snapSensitivity);
    if(!hit&&e.shiftKey&&!free&&points.length>1){
      let best=Infinity,at=0;
      points.forEach(([x,y],i)=>{
        const [u,v]=points[(i+1)%points.length],dx=u-x,dy=v-y;
        const f=Math.max(0,Math.min(1,((start[0]-x)*dx+(start[1]-y)*dy)/(dx*dx+dy*dy||1)));
        const dist=Math.hypot(start[0]-x-f*dx,start[1]-y-f*dy);
        if(dist<best){best=dist;at=i+1}
      });
      change(()=>points.splice(at,0,start));return;
    }
    if (!hit) points.push(start);
    function move(ev){
      const pt = local(ev);
      if (free) {
        if(map){
          for(const next of trace(map,last,pt,magnetRadius,magnetic,snapSensitivity)){
            const prev=points.at(-1);
            if(!prev||prev[0]!==next[0]||prev[1]!==next[1])points.push(next);
          }
        }
        else if(Math.hypot(pt[0]-last[0],pt[1]-last[1])>.02)points.push(pt);
        last = pt;
      }
      if (hit) editHandle(points, hit, map && !hit.side ? snap(map, pt, magnetRadius,false,snapSensitivity) : pt);
      else if (pen) points[points.length - 1] = [...start, pt[0] - start[0], pt[1] - start[1]];
      queueDraw();
    }
    view.onpointermove=ev=>{
      const events=free&&ev.getCoalescedEvents?.();
      if(events?.length)for(const sample of events)move(sample);
      else move(ev);
    };
    finishStroke = () => {
      if (free && points.length >= 3) {
        const c = selection(l);
        points = before.points;
        saveSelection(c,null,before);
      } else if(free){
        points=before.points;queueDraw();
      } else {
        record(before);persist();queueDraw();
      }
    };
    draw(); return;
  }
  if (maskTool === "Clone") {
    if (e.altKey) { sample = start; draw(); return }
    if (!sample) { alert("Alt + click a clone source"); return }
    settings.offset = start.map((v, i) => v - sample[i]);
  }
  painting = ["Clone","Paint"].includes(maskTool);
  const c=painting||maskWrite?.canvas?surface(im):selection(l);
  if(!c){painting=false;return}
  if(maskWrite?.canvas)c.drawImage(maskWrite.canvas,0,0);
  if(maskTool==="Wand"){
    processSelection(c,()=>wand(c,im,start,settings)).catch(err=>alert(err.message));
    return;
  }
  const raw=painting&&imageFor(l.maskSource),saved=painting&&imageFor(l.mask);
  const patch=raw&&saved?surface(im):null;
  if(painting)c.drawImage(im,0,0);
  strokeCanvas=c.canvas;
  const style={...settings,subtract:!painting&&settings.subtract};
  function move(ev){
    const pt=local(ev);
    stroke(c,im,maskTool,last,pt,style);
    if(patch)stroke(patch,im,maskTool,last,pt,style);
    last=pt;queueDraw();
  }
  move(e);
  view.onpointermove=ev=>{
    const events=ev.getCoalescedEvents?.();
    if(events?.length)for(const sample of events)move(sample);
    else move(ev);
  };
  finishStroke=()=>{
    strokeCanvas=null;
    if(!painting)return processSelection(c);
    painting=false;
    change(()=>{
      repair(l,c.canvas,patch?.canvas,raw,saved);
      for(const actor of p.characters??[]){
        if(actor.setup&&(actor.sourceId===l.id||actor.id===l.characterId))delete actor.setup.fillReviewed;
      }
      cache.set(l.src,c.canvas);
    });
    progress("repair");
  };
}
const maskTools = ["Polygon", "Lasso", "Magnetic", "Bézier", "Wand", "Brush", "Eraser", "Clone", "Paint"];
function maskPanel(right, l) {
  const tools = $("maskToolbar");
  for (const name of maskTools)
    button(tools, name, () => {
      if (points.length >= (maskTool === "Bézier" ? 2 : 3)) finishPath();
      points = []; tool = "Move"; maskTool = name; refresh();
    }, name === maskTool && tool !== "Pan").setAttribute?.("data-icon",["⬡","◯","∿","✒","✧","✎","▱","▣","●"][maskTools.indexOf(name)]);
  if (!l?.src) return;
  if(l.draftCurve?.codex&&!points.length){
    element(right,"p","Codex · "+l.draftCurve.points.length+" anchors. Review the blue overlay.");
    const actions=row(right);
    button(actions,"Edit proposal",()=>change(()=>{
      points=copyState(l.draftCurve.points);maskTool="Bézier";settings.subtract=false;
      delete l.selection;delete l.draftCurve;
    }));
    button(actions,"Accept",()=>split(),true);
    button(actions,"Reject",()=>change(()=>{delete l.selection;delete l.draftCurve}));
  }
  characters.maskActions(right);
  const commit=row(right);commit.className+=" maskCommit";
  if(!l.editMask)button(commit,"Split mask",()=>split(),true);
  button(commit,"Apply mask",()=>split(true),!!l.editMask);
  const fold = element(right, "details");
  element(fold, "summary", "Edge, overlay & cleanup");
  fold.open = maskOptionsOpen;
  fold.ontoggle = () => { if (fold.isConnected) maskOptionsOpen = fold.open };
  advancedMask(fold, l);
  if (l.editMask) element(right, "p", "Editing saved mask · Apply mask to update the layer.");


  if (maskTool === "Paint") {
    const input = element(element(right, "label", "Color"), "input");
    input.type = "color"; input.value = settings.color;
    input.oninput = () => settings.color = input.value;
  }
  if (["Paint", "Clone", "Brush", "Eraser"].includes(maskTool))
    field(right, "Size (px)", settings.size, v => settings.size = Math.max(1, v));
  if (maskTool === "Wand") field(right, "Tolerance", settings.tolerance, v => settings.tolerance = Math.max(0, v));
  if (!["Clone", "Paint", "Eraser"].includes(maskTool))
    field(right, "Selection", settings.subtract ? "Subtract" : "Add", v => settings.subtract = v === "Subtract", ["Add", "Subtract"]);
  const r = row(right);
  button(r, "Finish path", finishPath);
  button(r, "Clear", () => change(() => { delete l.selection; delete l.draftCurve; delete l.editMask; points = [] }));
  field(right, "Edge (px)", settings.radius, v => settings.radius = Math.min(256, Math.max(1, Math.round(v))));
  const ops = row(right);
  for (const name of ["Expand", "Contract", "Feather", "Invert"])
    button(ops,name,()=>{
      if(name==="Expand"||name==="Contract")return filterSelection(name,[settings.radius]);
      const c=selection(l);
      if(!c)throw Error("Wait for the mask to load");
      return saveSelection(adjust(c.canvas,name,settings.radius).getContext("2d"));
    });
  const actions = row(right);
  button(actions, "Panel", panelFromSelection).title = "Create a scene from the selection bounds";
  if(l.mask)button(actions,"Edit mask",()=>editMask(l));
  if (l.original) button(row(right), "Restore original", () => change(() => {
    Object.assign(l, l.original);
    for (const k of ["original", "draftCurve", "curve", "selection", "mask", "maskSource", "editMask", "maskPartner","maskKeys"]) delete l[k];
    points = [];
  }));
}
function viewPanel(right) {
  const r = row(right);
  button(r, "Layer Preview", () => { pinned = !pinned; refresh() }, pinned);
  button(r, "3 views", () => { triple = !triple; pinned = true; refresh() }, triple && pinned);
  field(right, "Canvas", isolation, v => { isolation = v; if (v !== "All") triple = false; refresh() }, ["All", "Solo", "Ghost"]);
  field(right, "Inspect", compare, v => { compare = v; if (v !== "Normal") { triple = false; isolation = "All" } refresh() }, ["Normal", "Original", "Difference", "Exposed"]);
  if (!pinned) return;
  field(right, "Preview", display, v => { display = v; draw();if(v==="Mask"&&(current()?.selection||current()?.mask||points.length>=2))progress("mask") }, ["Image", "Removed", "Mask", "Animation"]);
  field(right, "Background", bg, v => { bg = v; draw() }, ["Transparent", "Black", "White", "Green"]);
}
function rigPanel(right, l) {
  if (!l || l === p.camera) return;
  const r = row(right);
  pinControls(right,l);
  for (const k of ["Pivot", "FK", "IK"]) button(r, k, () => { rigTool = k; tool = "Move"; refresh() }, rigTool === k);

  const actions = row(right);
  button(actions, "Reset pose", () => change(() => {
    for (const n of activeLayers()) if (!n.locked)
      for (const k of ["rotation", "x", "y", "scale", "bend"])
        if (n.tracks[k]?.length && !(n.shapeLock && ["scale", "bend"].includes(k))) key(n, t, k, defaults[k]);
  }));
  if (!l.safe) button(actions, "Lock shape", () => change(() => l.shapeLock = !l.shapeLock), l.shapeLock);
  const hints = row(right);
  button(hints, "Suggest pivot", () => change(() => l.proposal = suggestion(l)));
  if (l.proposal) {
    for (const i of [0, 1]) field(right, "Proposed " + "XY"[i], l.proposal[i], v => change(() => l.proposal[i] = v));
    button(row(right), "Apply pivot", () => change(() => movePivot(l,...l.proposal,t)));
    button(hints, "Dismiss", () => change(() => delete l.proposal));
  }
  element(right, "p", warning(p, l, t), "warning").id = "jointWarning";
}
$("dockGrip").onpointerdown = e => {
  const grip = $("dockGrip");
  grip.setPointerCapture(e.pointerId);
  const start = dock.clientWidth;
  grip.onpointermove = ev => {
    dock.style.width = Math.max(100, Math.min(stage.clientWidth - 100, start + e.clientX - ev.clientX)) + "px";
    queueDraw();
  };
  grip.onlostpointercapture = () => grip.onpointermove = null;
};
function bindPreview(){
preview.onwheel = e => {
  e.preventDefault();
  const old=previewZoom;
  const [x,y]=eventPoint(e,preview);
  previewZoom = Math.min(80, Math.max(.1, previewZoom * Math.exp(-e.deltaY * .001)));
  previewPan=previewPan.map((v,i)=>v+(1-previewZoom/old)*((i?y-preview.height/2:x-preview.width/2)-v));
  queueDraw();
};
preview.onpointerdown = e => {
  preview.setPointerCapture(e.pointerId);
  const [x, y] = previewPan;
  preview.onpointermove = ev => { previewPan = [x + ev.clientX - e.clientX, y + ev.clientY - e.clientY]; queueDraw() };
};
preview.onlostpointercapture = () => preview.onpointermove = null;
preview.ondblclick = () => { previewZoom = 1; previewPan = [0, 0]; draw() };
}
bindPreview();
let activeGPU=prefs.gpu;
let previousPreview,animationPreview;
const isolatedRenderer=createStage();
let effectPreview;
function previewLayer(l, im, mask, atTime,rendered=false) {
  if(!pinned){
    if(renderer){renderer.dispose?.();renderer=null;preview.width=preview.height=1;}
    previousPreview=animationPreview=null;return;
  }
  const title="Layer Preview  ·  "+(l?.name||"—");
  const signature=[im,mask,l?.box,display==="Removed"&&l?imageFor((maskFrame(l,t)||l).maskSource):null,display==="Removed"&&l?imageFor((maskFrame(l,t)||l).mask):null,title,display,bg,inspectWhite,mode,previewZoom,...previewPan,preview.clientWidth,preview.clientHeight,display==="Animation"?t:null];
  if(!rendered&&!strokeCanvas&&!points.length&&display!=="Animation"&&previousPreview?.every((v,i)=>v===signature[i]))return;
  previousPreview=strokeCanvas||points.length?null:signature;
  textIfChanged($("previewTitle"),title);
  preview.style.background = ({ White: "#fff", Black: "#000", Green: "#00ff00" })[bg] || "";
  if (preview.width !== preview.clientWidth) preview.width = preview.clientWidth;
  if (preview.height !== preview.clientHeight) preview.height = preview.clientHeight;
  if (!im && !renderer) return;
  renderer ??= previewRenderer(preview,()=>{previousPreview=null;queueDraw()},prefs.gpu);
  if (!im) return renderer(null);
  if(rendered==="original"){
    const k=Math.min(preview.width/im.width,preview.height/im.height)*previewZoom;
    const w=im.width*k,h=im.height*k;
    return renderer(im,(preview.width-w)/2+previewPan[0],(preview.height-h)/2+previewPan[1],w,h,null,false,!prefs.texture,false);
  }
  if(rendered)return renderer(im,0,0,im.width,im.height,null,false,true,false);
  let pic = im;
  if(display==="Removed"){
    const saved=maskFrame(l,t)||l;
    if(!mask&&saved.maskSource&&saved.mask){
      pic=imageFor(saved.maskSource);mask=imageFor(saved.mask);
    }
    if(!mask||!pic)return renderer(null);
    // Apply the inverse alpha in the viewport without allocating a full-page bitmap.
  }
  if (display === "Animation") {
    const rows=meshRows(l,t);
    if(mask&&rows){pic=combine(im,mask);mask=null}
    if(!animationPreview||animationPreview.canvas.width!==preview.width||animationPreview.canvas.height!==preview.height)
      animationPreview=surface(preview);
    const c=animationPreview;
    const s=Math.min(preview.width/p.w,preview.height/p.h)*previewZoom;
    c.clearRect(0,0,preview.width,preview.height);
    c.save();c.setTransform(s,0,0,s,(preview.width-p.w*s)/2+previewPan[0],(preview.height-p.h*s)/2+previewPan[1]);
    c.beginPath();c.rect(0,0,p.w,p.h);c.clip();
    c.imageSmoothingEnabled=s<5;
    const { m, alpha } = atTime(l);
    c.transform(...m); c.globalAlpha = alpha;
    if (rows) drawMesh(c, pic, rows); else c.drawImage(pic, 0, 0);
    if(mask){
      c.globalCompositeOperation="destination-in";c.globalAlpha=1;
      c.drawImage(mask,0,0);mask=null;
    }
    c.restore();pic = c.canvas;
  }else animationPreview=null;
  if (inspectWhite && mode === "Masking" && display !== "Mask" && !strokeCanvas && !view.onpointermove) {
    const c = surface(pic);
    c.drawImage(mask ? combine(pic, mask,display==="Removed"?"destination-out":"destination-in") : pic, 0, 0);
    const pixels = c.getImageData(0, 0, pic.width, pic.height);
    const count = highlightWhite(pixels.data, pic.width, pic.height);
    c.putImageData(pixels, 0, 0); pic = c.canvas; mask = null;
    $("previewTitle").textContent += " · " + count + " rim px";
  }
  if(display==="Animation")return renderer(pic,0,0,pic.width,pic.height,null,false,true,false);
  const box=!l.editMask&&display==="Image"&&l.box?.width&&!l.draftCurve?.codex?(maskFrame(l,t)?.box||l.box):null;
  const scale = Math.min(preview.width / (box?.width||pic.width), preview.height / (box?.height||pic.height)) * previewZoom*(box?.width<pic.width ? .92:1);
  const w = pic.width * scale, h = pic.height * scale;
  const cx=box?box.x+box.width/2:pic.width/2,cy=box?box.y+box.height/2:pic.height/2;
  renderer(pic, preview.width/2-cx*scale + previewPan[0], preview.height/2-cy*scale + previewPan[1], w, h, mask, display === "Mask",!!painting||!prefs.texture,!!(strokeCanvas||points.length)||!prefs.texture,display==="Removed");
}
function toggle(k, v) {
  const s = document.body.style;
  s.setProperty(
    "--" + k,
    s.getPropertyValue("--" + k) === "0px" ? v + "px" : "0px",
  );
}
// Auto uses draw cost, excluding idle time between scheduled frames.
const previewScales=[1,.75,.5,1/3,.25,.125];
let scrubbing=false,previewLevel=0,monitorLayers=0,monitorText="";
function playbackStats(){
  let start,frames=0,samples=[];
  return (now,cost)=>{
    start??=now;
    frames++;samples.push(cost);
    if(now-start<500)return;
    samples.sort((a,b)=>a-b);
    const {hits,misses,bytes}=stageRenderer.stats();
    const rate=hits+misses?Math.round(100*hits/(hits+misses))+"%":"—";
    const gpu=pinned&&renderer?.stats?.();
    monitorText=" · Canvas 2D · "+Math.round((frames-1)*1000/(now-start))+" fps · p95 "+
      samples[Math.ceil(.95*samples.length)-1].toFixed(1)+" ms · "+monitorLayers+
      " draws · RAM "+(bytes/1048576).toFixed(1)+" MiB · hit "+rate+(gpu?" · WebGL "+gpu.uploads+" ↑ / "+gpu.draws:"");
    start=now;frames=1;samples=[];
  };
}
function previewController(){
  let slow=0,fast=0,until=0;
  return (cost,now)=>{
    if(now<until)return;
    const budget=1000/prefs.limit;
    slow=cost>budget*1.05?slow+1:0;
    fast=cost<budget*.4?fast+1:0;
    if(slow>=5 && previewLevel<previewScales.length-1)previewLevel++;
    else if(fast>=90 && previewLevel>0)previewLevel--;
    else return;
    slow=fast=0;
    until=now+1000;
  };
}
function playback() {
  rangeJob++;
  play = !play;
  previewLevel=0;
  monitorText="";
  const adapt=previewController(),sample=playbackStats();
  refresh();
  if (!play) return;
  const [from,to]=p.workArea||[0,p.duration];
  if(t<from||t>=to)t=from;
  let deadline;
  const start = performance.now() - t,
    token = ++loopId;
  if (p.audio) {
    audio.currentTime = t / 1000;
    audio.play().catch((err) => {
      play = false;
      refresh();
      alert(err.message);
    });
  }
  function tick(now) {
    if (!play || token !== loopId) return;
    // Keep fractional frame time when display refresh is not a multiple of the cap.
    const interval=1000/prefs.limit;
    deadline??=now;
    if(now<deadline-1){requestAnimationFrame(tick);return}
    deadline=now-deadline>=interval?now+interval:deadline+interval;
    const prev = t;
    t=from+Math.max(0,Math.round(now-start)-from)%(to-from);
    if (
      p.audio &&
      (t < prev ||
        (!audio.ended && Math.abs(audio.currentTime - t / 1000) > 0.12))
    ) {
      audio.currentTime = t / 1000;
      if (audio.paused)
        audio.play().catch(() => {
          play = false;
          refresh();
        });
    }
    const before=performance.now();
    draw();
    const cost=performance.now()-before;
    if(prefs.resolution===0 && mode!=="Masking")adapt(cost,now);
    if(prefs.monitor)sample(now,cost);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
let entry=null,revision=0,savedRevision=0,sequence=0,saving=false,session=0,autosavePending=false;
let atHome=!!document.body,showHome,compPath=[],root;
function documentProject(){return compPath.length?root:p}
function resolveComp(){
  p=compPath.reduce((q,k)=>q.layers.find(n=>n.id===k).comp,root);
}
function dirty(){return revision!==savedRevision||!!points.length||!!finishStroke||maskBusy}
function status(){
  const node=$("saveState");
  if(node)node.textContent=(documentProject().name||entry?.name||"Untitled")+" · "+tr(saving?"Saving…":dirty()?"Unsaved":"Saved");
}
function releaseResources(){
  rangeJob++;cachedRange=null;
  for(const im of cache.values())im.onload=null;
  pinSurfaces.length=0;
  clearVideoPreview();cache.clear();thumbnails.prune([]);stageRenderer.clear();isolatedRenderer.clear();effectPreview=null;
  renderer?.dispose?.();renderer=null;
  previousPreview=animationPreview=draftContext=strokeCanvas=null;
  maps=new WeakMap();
  for(const canvas of [preview,view,composite,timeline,cursorLayer])canvas.width=canvas.height=1;
  if(audioSrc){audio.pause();audio.removeAttribute("src");audio.load?.();audioSrc=null}
}
function teardown(){
  characters.reset();
  clearFxControls();
  easingField=null;
  $("left").onscroll=null;session++;clearTimeout(revisionTimer);autosavePending=false;
  play=false;loopId++;pendingEdit=null;
  multi.clear();picked.clear();undo.length=redo.length=0;
  id=lastEdit=sample=clipboardLayers=clipboardTracks=clipboardMask=entry=root=null;
  compPath=[];points=[];t=0;lesson=-1;keyClipboard=null;placingPin=false;rigTool="Pivot";goals.clear();
  pop.hidden=true;pop.replaceChildren();dialog.replaceChildren();
  for(const key of ["left","right","transport","modes"])$(key).replaceChildren();
  readouts.clear();$("peek").removeAttribute?.("src");$("peek").hidden=true;
  releaseResources();p=project();revision=savedRevision=0;
}
maskWorkers(prefs.maskWorkers);
function applySettings(){
  maskWorkers(prefs.maskWorkers);
  for(const b of $("menus").querySelectorAll?.("button[data-name]")||[]){
    if(b.dataset.name)b.textContent=tr(b.dataset.name);
  }
  if(activeGPU!==prefs.gpu){
    renderer?.dispose?.();renderer=null;
    const next=preview.cloneNode(false);preview.replaceWith(next);preview=next;
    activeGPU=prefs.gpu;bindPreview();
  }
  maskTool=prefs.tool;ease=prefs.ease;snapEdges=prefs.snap;
  magnetRadius=prefs.radius;snapSensitivity=prefs.sensitivity;
}
function remember(item){
  if(!item||prefs.lastId===item.id)return;
  prefs.lastId=item.id;
  try{applyPrefs(true)}catch{}
}
function enter(projectData,item=null,changed=false){
  const entering=atHome;
  validate(projectData);teardown();applySettings();
  p=projectData;entry=item;atHome=false;$("home").hidden=true;$("home").replaceChildren();
  remember(item);
  revision=++sequence;savedRevision=changed?-1:revision;
  const draft=p.layers.find(n=>n.draftCurve?.codex);
  id=draft?.id||p.layers[0]?.id;
  mode=draft?"Masking":"Animation";
  maskOptionsOpen=onion=triple=graph=speedGraph=inspectWhite=false;
  tool="Move";display="Image";isolation="All";compare="Normal";prop="rotation";
  pinned=true;previewZoom=zoom=1;previewPan=[0,0];pan=[0,0];settings.subtract=false;
  refresh();
  if(entering&&!prefs.reduceMotion&&!matchMedia("(prefers-reduced-motion: reduce)").matches)
    $("workspace").animate([{opacity:.5},{opacity:1}],{duration:150,easing:"ease-out"});
}
async function canLeave(){
  if(saving||maskBusy||finishStroke)throw Error("Finish editing or saving first");
  if(atHome||!dirty())return true;
  return confirm("Discard unsaved changes? Cancel to return and save.");
}
async function goHome(tab="Home"){
  if(!await canLeave())return;
  teardown();atHome=true;await showHome(tab);
}
async function openProject(key,file){
  if(!await canLeave())return;
  if(!document.body){
    const data=await desktop.action("open");
    if(data)enter(data);
    return;
  }
  const result=file?(window.desktop?.storage?await window.desktop.openDrop(file)
    :{project:validate(JSON.parse(await file.text()))}):await library("open",{id:key,dir:prefs.dir});
  if(result){
    enter(result.project,result.item,!result.item);
    if(result.item&&!result.item.thumb&&window.desktop?.storage){
      const thumb=await poster(result.project);
      if(thumb&&thumb!==result.item.thumb)await library("thumbnail",{id:result.item.id,thumb});
    }
  }
}
async function poster(doc){
  const s=Math.min(320/doc.w,200/doc.h);
  const canvas=surface({width:Math.ceil(doc.w*s),height:Math.ceil(doc.h*s)});
  const time=compPath.length?0:t,list=drawList(doc,time),seen=new Map();
  async function decode(src){
    let im=cache.get(src)||seen.get(src);
    if(!im){im=new Image();im.src=src;seen.set(src,im)}
    try{if(!im.getContext&&!im.naturalWidth)await im.decode()}catch{return}
    return im;
  }
  for(const op of drawSources(list)){
    for(const fx of op.fx||[]){
      if(fx.mask)fx.mask.image=await decode(fx.mask.src);
      if(fx.asset?.frames){
        const image=await decode(fx.asset.frames[fx.index]);
        if(image)fx.media=mediaPixels(image);
      }
    }
    if(op.adjustment)continue;
    op.image=pinnedImage(await decode(op.src),op.pin);
    if(op.matte)op.matte.image=await decode(op.matte.src);
  }
  createStage().composite(canvas,doc,[s,0,0,s,0,0],list,true,fadeAt(doc,time));
  return canvas.canvas.toDataURL("image/png");
}
async function saveProject(as=false,portable=false){
  if(saving||atHome)return;
  if(points.length)finishPath();
  const doc=copyState(documentProject()),mark=revision;
  if(!doc.name)doc.name=entry?.name||"Untitled";
  saving=true;status();
  try{
    const item=await library("save",{project:doc,thumb:await poster(doc),dir:prefs.dir,
      id:as?null:entry?.id,modified:entry?.modified,portable});
    if(!item)return;
    documentProject().name=item.name;entry=item;savedRevision=mark;
    remember(item);
    if(document.body&&!prefs.reduceMotion&&!matchMedia("(prefers-reduced-motion: reduce)").matches)
      $("saveState").animate([{color:"#9be1bc"},{color:"inherit"}],850);
    return item;
  }finally{saving=false;status()}
}
const save=()=>saveProject();
async function exportProject(cmd,exportArea=false){
  if(exportArea&&!p.workArea)throw Error("Set a work area first");
  const snapshot={...p,exportDir:prefs.output,codec:prefs.codec,quality:prefs.quality,
    exportArea,exportEncoder:cmd==="webm-alpha"?"CPU":prefs.exportEncoder,exportPreset:prefs.exportPreset};
  if(cmd==="webm-alpha"){
    // Capture the selected range and project before the asynchronous probe.
    const fixed=copyState(snapshot);
    if(!await desktop.action("webm-alpha-support"))throw Error("This FFmpeg build cannot encode transparent VP9 WebM.");
    const path=await desktop.action(cmd,fixed);
    if(path)alert("Saved "+path+" · video only");
    return path;
  }
  if(snapshot.exportEncoder==="CPU")return desktop.action(cmd,snapshot);
  const fixed=copyState(snapshot);
  return desktop.action(cmd,fixed).catch(error=>{
    if(!confirm(error.message+"\nRetry using CPU?"))return;
    return desktop.action(cmd,{...fixed,exportEncoder:"CPU"});
  });
}
function scheduleRecovery(){
  status();
  if(atHome||!prefs.autosave||autosavePending||!dirty()||(!window.desktop?.storage&&typeof indexedDB==="undefined"))return;
  const token=session;
  autosavePending=true;
  revisionTimer=setTimeout(async()=>{
    autosavePending=false;
    if(token!==session||!dirty())return;
    if(maskBusy||finishStroke){scheduleRecovery();return}
    try{
      await archive("history","add",{time:Date.now(),...snapshot(),mode,maskTool,subtract:settings.subtract});
      $("recovery").title="Autosaved · "+new Date().toLocaleTimeString();
    }catch(err){$("recovery").textContent="Autosave failed";$("recovery").title=err.message}
  },prefs.autosave*1000);
}
const multi = new Set(), picked = new Map(), dialog = $("dialog");
let revisionTimer, lastEdit, shiftMs = 100, delay = 90, strength = .45;
let compare = "Normal", onion = false, speedGraph = false;
function group() {
  return p.layers.filter(n => n.id === id || multi.has(n.id));
}
function panel(title) {
  dialog.replaceChildren();
  element(dialog, "h3", title);
  if (!dialog.open) dialog.showModal();
  const body = element(dialog, "section");
  button(dialog, "Close", () => dialog.close());
  return body;
}
function persist(){scheduleRecovery()}
async function browse(store) {
  const history = store === "history";
  const body = panel(history ? "Recover · last 20 revisions" : "Library");
  const keys = await archive(store, "keys");
  if (!keys.length) element(body, "p", "No saved items");
  for (const k of keys.reverse()) {
    const item = history?null:await archive(store, "get", k);
    const r = row(body);
    const label = history ? typeof k==="number"?"Revision "+k:new Date(Number(k.slice(0,13))).toLocaleString() : item.type + " · " + item.name;
    button(r, label, async () => {
      const item = await archive(store,"get",k);
      if(history){
        if(!await canLeave())return;
        dialog.close();enter(item.p,null,true);restore(item);savedRevision=-1;
        mode=item.mode||"Animation";maskTool=item.maskTool||"Polygon";settings.subtract=!!item.subtract;
        refresh();return;
      }
      const value = item.value;
      change(() => {
        if (item.type === "Rig") applyRig(p, value, targetsForRig(),t);
        else if (item.type === "Audio") p.audio = value;
        else if (item.type === "Layer") {
          value.id = crypto.randomUUID(); value.parent = sceneAt(p, t)?.id || null;
          delete value.maskPartner;
          p.layers.unshift(value); id = value.id;
        } else {
          if (!current()) throw Error("Select a target");
          const start = Math.min(...Object.values(value).flat().map(k => k.time));
          for (const [channel, track] of Object.entries(value)) for (const k of track) {
            if (t + k.time - start > p.duration) throw Error("Extend the timeline first");
            key(current(), t + k.time - start, channel, k.value, k.easing);
          }
        }
      }, history);
      dialog.close();
    });
    button(r, "×", async () => { await archive(store, "delete", k); r.remove() }).title = "Delete this local entry";
  }
}
function activeLayers() {
  const scene = sceneAt(p, t);
  return p.layers.filter(n => !scene || n.id !== scene.id && ancestors(p, n)[0].id === scene.id);
}
function targetsForRig() {
  const parts = multi.size ? group() : activeLayers();
  if (!parts.length) throw Error("Choose target layers");
  return parts;
}
function storeAsset(type) {
  const l = current();
  const value = type === "Rig" ? rigTemplate(p, targetsForRig()) : type === "Audio" ? p.audio : type === "Layer" && l?.src ? l : type === "Motion" && Object.values(l?.tracks || {}).flat().length ? l.tracks : null;
  if (!value) throw Error("No " + type + " to save");
  const body = panel("Save " + type);
  const input = element(body, "input"); input.value = value.name || l?.name || type;
  button(body, "Save to library", async () => {
    await archive("library", "add", { type, name: input.value, value });
    dialog.close();
  });
}
function addPage(image, name, rect) {
  const { x, y, width, height } = rect || { x: 0, y: 0, width: image.width, height: image.height };
  const page = project(p.layers.length||p.name?p.w:width,p.layers.length||p.name?p.h:height);
  page.fps=p.fps;page.duration=p.scenes?5000:p.duration;
  const c = surface({ width: page.w, height: page.h });
  const scale = Math.min(page.w / width, page.h / height);
  c.drawImage(image, x, y, width, height, (page.w - width * scale) / 2, (page.h - height * scale) / 2, width * scale, height * scale);
  const art = { ...layer(name, page.w / 2, page.h / 2), ...browser.describe(c.canvas) };
  page.layers.push(art);
  change(() => {
    if (!p.layers.length) { Object.assign(p,{w:page.w,h:page.h,layers:page.layers});t=0 }
    else {
      t = appendScene(p, page);
      const scene = sceneAt(p, t);
      p.layers.find(n => n.id === scene.id).name = name;
    }
    id = activeLayers().find(n => n.src).id;
    points = []; multi.clear(); picked.clear();
  });
  fit();
}
async function importPages() {
  const input = document.createElement("input");
  input.type = "file"; input.accept = "image/png,image/jpeg,image/webp"; input.multiple = true;
  input.onchange = async () => {
    try {
      for (const file of input.files) {
        const im = await createImageBitmap(file);
        try { addPage(im, file.name) } finally { im.close() }
      }
    } catch (err) { alert(err.message) }
  };
  input.click();
}
function panelFromSelection() {
  const l = current();
  if (!l?.src || (!l.selection && points.length < 3)) throw Error("Outline the panel first");
  const mask = selection(l).canvas;
  const data = mask.getContext("2d").getImageData(0, 0, mask.width, mask.height).data;
  if (!data.some((v, i) => i % 4 === 3 && v)) throw Error("Empty panel");
  addPage(source(l), l.name + " panel", browser.describe(mask).box);
}
function storyboard(left) {
  const scene = sceneAt(p, t);
  for (const [index, item] of (p.scenes || []).entries()) {
    const camera = p.layers.find(n => n.id === item.id);
    const b = button(left, (index + 1) + "  " + camera.name, () => {
      play = false; t = item.start; select(activeLayers().find(n => n.src) || camera);
    }, item === scene);
    b.className += " scene"; b.title = item.note || "Drag to reorder scenes";
    b.draggable = true;
    b.ondragstart = e => e.dataTransfer.setData("application/x-manga-scene", item.id);
    b.ondrop = e => {
      const from = p.scenes.findIndex(s => s.id === e.dataTransfer.getData("application/x-manga-scene"));
      if (from >= 0) change(() => {
        const local = t - scene.start;
        reorder(p, from, index); t = scene.start + local;
      });
    };
  }
  field(left, "Notes", scene?.note || (!scene ? p.note : "") || "", v => change(() => { if (scene) scene.note = v; else p.note = v }));
}
const shortcutDefaults = { Palette: "ctrl+p", Play: " ", Fit: "f", Key: "k", Previous: ",", Next: ".", Undo: "ctrl+z", Redo: "ctrl+y", Save: "ctrl+s", Import: "ctrl+i", Delete: "delete" };
let shortcuts = { ...shortcutDefaults };
try { Object.assign(shortcuts, JSON.parse(localStorage.getItem("motion.keys") || "{}")) } catch { }
function chord(e) { return (e.ctrlKey || e.metaKey ? "ctrl+" : "") + (e.shiftKey ? "shift+" : "") + (e.altKey ? "alt+" : "") + e.key.toLowerCase() }
function shortcutPanel() {
  const body = panel("Click a shortcut and press its replacement");
  for (const [name, value] of Object.entries(shortcuts)) {
    const input = element(element(body, "label", name), "input");
    input.value = value === " " ? "Space" : value; input.readOnly = true;
    input.onkeydown = e => {
      if (["Control", "Meta", "Alt", "Shift", "Escape", "Tab"].includes(e.key)) return;
      e.preventDefault(); e.stopPropagation();
      const next = chord(e);
      if (Object.values(shortcuts).includes(next)) { input.value = "Already used"; return }
      shortcuts[name] = next; localStorage.setItem("motion.keys", JSON.stringify(shortcuts)); input.value = next;
    };
  }
  button(body, "Reset shortcuts", () => { shortcuts = { ...shortcutDefaults }; localStorage.removeItem("motion.keys"); shortcutPanel() });
}
function step(delta) {
  play = false;
  t = Math.max(0, Math.min(p.duration, Math.round((Math.round(t * p.fps / 1000) + delta) * 1000 / p.fps)));
  refresh();
}
const commands = {
  Palette: palette, Play: playback, Fit: fit, Key: setKey, Previous: () => step(-1), Next: () => step(1),
  Undo: () => history(undo, redo), Redo: () => history(redo, undo), Save: save, Import: () => $("files").click(), Delete: deleteKey
};
function palette() {
  const body = panel("Commands"), input = element(body, "input"), list = element(body, "div");
  const actions = new Map();
  for(const entries of layerActions())for(const [label,fn] of Object.entries(entries))actions.set("Layer · "+label,fn);
  for (const items of Object.values(menus)) for (const [label, fn] of Object.entries(items)) actions.set(label, fn);
  for (const b of document.querySelectorAll("#modes button,#right button,#transport button,#maskToolbar button"))
    actions.set(b.textContent, () => b.click());
  for (const name of maskTools) actions.set("Masking · " + name, () => {
    mode = "Masking"; maskTool = name; tool = "Move"; points = []; refresh();
  });
  input.placeholder="Search commands or layers…";
  p.layers.forEach((n,i)=>actions.set("Select · "+n.name+" ["+i+"]",()=>select(n)));
  function filter() {
    list.replaceChildren();
    for (const [label, fn] of actions) if (label.toLowerCase().includes(input.value.toLowerCase()))
      button(list, label, () => { dialog.close(); return fn() });
  }
  input.oninput = filter; input.onkeydown = e => { if (e.key === "Enter") list.querySelector("button")?.click() };
  filter(); input.focus();
}
function rigExtras(right, l) {
  const controls = row(right);
  button(controls, "Safe Transform", () => change(() => {
    if (l.safe) {
      l.shapeLock = l.safe.shapeLock; l.mesh = l.safe.mesh; l.limits = l.safe.limits; delete l.safe;
    } else {
      l.safe = { scale: val(l, t, "scale"), shapeLock: l.shapeLock, mesh: l.mesh, limits: l.limits };
      l.mesh = false; l.shapeLock = true; l.limits ??= [-45, 45];
    }
  }), !!l.safe).title = "Keep scale and rigid shape, constrain rotation";
  button(controls, "Check gap", () => alert(jointCheck(p, l, t, imageFor)));
  const rotation = row(right);
  if (!l.limits) button(rotation, "Limit rotation", () => change(() => l.limits = [-90, 90]));
  else {
    for (const i of [0, 1]) field(right, i ? "Max angle" : "Min angle", l.limits[i], v => change(() => l.limits[i] = v));
    if (!l.safe) button(rotation, "Clear limits", () => change(() => delete l.limits));
  }
  const test = element(element(right, "label", "Test rotation"), "input");
  test.type = "range"; test.min = l.limits?.[0] ?? -180; test.max = l.limits?.[1] ?? 180; test.step = 1;
  test.value = val(l, t, "rotation");
  test.oninput = () => {
    const tracks = l.tracks;
    try {
      l.tracks = structuredClone(tracks);
      key(l, t, "rotation", +test.value); draw();
    } finally { l.tracks = tracks }
  };
  test.onchange = test.onblur = () => { test.value = val(l, t, "rotation"); draw() };
  const tree = element(right, "details", "", "tree");
  element(tree, "summary", "Parent → Child");
  function branch(parent, depth) {
    for (const n of p.layers.filter(a => (a.parent || null) === parent)) {
      const b = button(tree, (depth ? "└ " : "") + n.name, () => select(n), n === l);
      b.style.paddingLeft = 12 + depth * 13 + "px";
      branch(n.id, depth + 1);
    }
  }
  branch(null, 0);
  const rigs = row(right);
  button(rigs, "Save rig", () => storeAsset("Rig"));
  button(rigs, "Load rig", () => browse("library"));
}
function selectionTools(right) {
  if (multi.size) {
    element(right, "h3", group().length + " layers · shared transform");
    button(row(right), "Clear group", () => { multi.clear(); refresh() });
  }
  if (picked.size) {
    element(right, "h3", "Selected keyframes");
    field(right, "Shift (ms)", shiftMs, v => shiftMs = Math.round(v));
    const r = row(right);
    for (const action of ["Shift", "Delete keys", "Clear keys"]) button(r, action, () => {
      if (action !== "Clear keys") change(() => retime(p, picked, shiftMs, action === "Delete keys"));
      picked.clear(); refresh();
    });
  }
}
function animationExtras(right, l) {
  field(right, "Delay (ms)", delay, v => delay = Math.max(0, Math.round(v)));
  field(right, "Strength", strength, v => strength = v);
  button(row(right), "Secondary motion", () => {change(() => follow(p, group(), t, delay, strength));progress("follow")}).title = "Follow the parent's rotation keys with a delay";
  const track = l.tracks[prop] || [];
  const index = track.findIndex(k => k.time === t);
  if (index >= 0 && index < track.length - 1) {
    const k = track[index];
    const controls = Array.isArray(k.easing) ? k.easing : [.33, .33, .67, .67];
    for (const i of [1, 3]) field(right, i === 1 ? "Exit speed ×" : "Arrival speed ×", +(i === 1 ? controls[1] / .33 : (1 - controls[3]) / .33).toFixed(2), v => change(() => {
      const a = Math.min(1, Math.max(0, v * .33));
      const curve = [...controls]; curve[i] = i === 1 ? a : 1 - a;
      k.easing = curve; speedGraph = graph = true;
    }));
  }
}
function quality(c, l, w, h) {
  const items = activeLayers().filter(n => n.src);
  if (onion) {
    for (const delta of [-1, 1]) {
      const time = Math.round(t + delta * 1000 / p.fps);
      if (time < 0 || time > p.duration) continue;
      const at = framePose(p, time);
      for (const n of items) {
        const im = imageFor(n.src);
        if (!im) continue;
        const { m, alpha } = at(n);
        c.save(); c.setTransform(...matrix); c.transform(...m); c.globalAlpha = alpha * .23;
        const rows = meshRows(n, time);
        if (rows) drawMesh(c, im, rows); else c.drawImage(im, 0, 0);
        c.restore();
      }
    }
  }
  if (compare === "Normal") return;
  const ref = items.at(-1)?.original?.src || items.at(-1)?.src;
  const pic = imageFor(ref);
  if (!pic) return;
  c.save(); c.setTransform(...matrix);
  if (compare === "Exposed") {
    const holes = surface(view);
    holes.setTransform(...matrix); holes.drawImage(pic, 0, 0);
    holes.globalCompositeOperation = "destination-out";
    const at = framePose(p, t);
    for (const n of items) {
      const im = imageFor(n.src);
      if (!im) continue;
      const { m, alpha } = at(n);
      holes.save(); holes.transform(...m); holes.globalAlpha = alpha;
      const rows = meshRows(n, t);
      if (rows) drawMesh(holes, im, rows); else holes.drawImage(im, 0, 0);
      holes.restore();
    }
    holes.resetTransform(); holes.globalCompositeOperation = "source-in";
    holes.fillStyle = "#ff405d"; holes.fillRect(0, 0, w, h);
    c.resetTransform(); c.drawImage(holes.canvas, 0, 0);
  } else {
    if (compare === "Difference") c.globalCompositeOperation = "difference";
    else c.globalAlpha = .45;
    c.drawImage(pic, 0, 0);
  }
  c.restore();
}
let keyClipboard,placingPin=false;
function compose(selected){
  const body=panel(selected.length?"Pre-compose":"New composition");
  const name=element(body,"input");name.value="Composition "+(1+p.layers.filter(n=>n.comp).length);
  button(body,"Create",()=>{
    change(()=>chooseNodes([precompose(p,selected,t,name.value)]));name.blur();dialog.close();
    progress("composition");
  });name.select();
}
function navigateComposition(next){
  if(points.length)finishPath();
  if(!compPath.length)root=p;
  compPath=next;resolveComp();
  play=false;chooseNodes(p.layers.slice(0,1));picked.clear();mode="Animation";t=0;
  zoom=1;pan=[0,0];graph=false;refresh();
}
function compSettings(){
  const body=panel("Composition settings");
  const values={w:p.w,h:p.h,fps:p.fps,duration:p.duration,background:p.background||"#ffffff"};
  for(const [k,label] of [["w","Width"],["h","Height"],["duration","Duration (ms)"],["fps","FPS"],["background","Background"]]){
    const input=field(body,label,values[k],v=>values[k]=v,k==="fps"?[24,25,30,48,50,60]:null);
    if(k==="background")input.type="color";
  }
  button(body,"Apply",()=>{
    change(()=>{
      Object.assign(p,values,{fitOutput:true});t=Math.min(t,p.duration);
      if(p.workArea?.[1]>p.duration)delete p.workArea;
    });
    dialog.close();fit();
  });
}
function timelineTools(){
  const actions={
    "Copy keys":()=>keyClipboard=copyKeys(p,picked,current(),t),
    "Duplicate keys":()=>{
      const sets=copyKeys(p,picked,current(),t);
      const dest=Math.max(...sets.flatMap(s=>s.keys.map(k=>k.time)))+Math.round(1000/p.fps);
      change(()=>pasteKeys(p,sets,current(),dest));
    },
    "Delete keys":()=>{
      const selection=picked.size?picked:new Map([[id,new Set([t])]]);
      change(()=>retime(p,selection,0,true));picked.clear();refresh();
    },
    "Easy Ease":()=>change(()=>{
      const keys=copyKeys(p,picked,current(),t);
      for(const set of keys){
        const n=[p.camera,...p.layers].find(n=>n.id===set.id);
        for(const k of set.keys)if(k.channel!=="mask")n.tracks[k.channel].find(a=>a.time===k.time).easing=[.42,0,.58,1];
      }
    }),
    "Work area start":()=>change(()=>p.workArea=[t,p.workArea?.[1]??p.duration]),
    "Work area end":()=>change(()=>p.workArea=[p.workArea?.[0]??0,t]),
    "Full duration":()=>change(()=>delete p.workArea),
    "Add marker":()=>{
      const body=panel("Marker"),input=element(body,"input");input.placeholder="Beat or event";input.focus();
      button(body,"Add",()=>{change(()=>{(p.markers??=[]).push({time:t,name:input.value||"Beat"});p.markers.sort((a,b)=>a.time-b.time)});dialog.close()});
    }
  };
  if(keyClipboard)actions["Paste keys"]=()=>change(()=>pasteKeys(p,keyClipboard,current(),t));
  if(p.markers?.length)actions.Markers=()=>{
    const body=panel("Markers");
    for(const m of p.markers){
      const r=row(body);
      button(r,m.time+" ms · "+m.name,()=>{play=false;t=m.time;dialog.close();refresh()});
      button(r,"×",()=>{change(()=>p.markers.splice(p.markers.indexOf(m),1));dialog.close()});
    }
  };
  return actions;
}
function timing(right,l){
  const controls=element(right,"details");
  controls.open=timingOpen;controls.ontoggle=()=>{if(controls.isConnected)timingOpen=controls.open};
  element(controls,"summary","Timing & compositing");
  field(controls,"In (ms)",l.inPoint||0,v=>change(()=>l.inPoint=v));
  field(controls,"Out (ms)",l.outPoint??p.duration,v=>change(()=>l.outPoint=v));
  field(controls,"Stretch %",100,v=>change(()=>stretch(l,v,p.duration)));
  const r=row(controls);
  if(l.src||l.comp)button(r,"Split at playhead",()=>change(()=>chooseNodes([splitTime(p,l,t)])));
  if(!l.src)return;
  field(controls,"Blend",l.blend||"normal",v=>change(()=>l.blend=v),["normal","multiply","screen","overlay","darken","lighten"]);
  field(controls,"Matte",l.matte||"",v=>change(()=>l.matte=v),[["","None"],...p.layers.filter(n=>n.src&&n!==l).map(n=>[n.id,n.name])]);
  if(l.matte)field(controls,"Alpha",l.invertMatte?"Inverted":"Normal",v=>change(()=>l.invertMatte=v==="Inverted"),["Normal","Inverted"]);
  field(controls,"Pan depth",l.depth||0,v=>change(()=>l.depth=v)).title="Extra camera pan factor · −3 to 3";
  button(row(controls),"Motion blur",()=>change(()=>l.blur=!l.blur),l.blur);
  if(l.mask){
    const keys=row(controls);
    button(keys,"Key mask",()=>change(()=>captureMask(l,t))).title="Hold this mask until the next mask key";
    if(l.maskKeys?.length)button(keys,"Clear mask keys",()=>change(()=>delete l.maskKeys));
  }
}
let timingOpen=false;
// Only reuse immutable Image sources on the main stage. Keep one surface per
// draw slot, since two instances of a layer can have different poses.
const pinSurfaces=[];
const pinBudget=64*1024*1024;
function pinnedImage(im,pin,pool){
  if(!im||!pin)return im;
  const x=Math.max(0,Math.floor(pin.x-2*pin.radius)),y=Math.max(0,Math.floor(pin.y-2*pin.radius));
  const w=Math.min(im.width-x,Math.ceil(4*pin.radius)+2),h=Math.min(im.height-y,Math.ceil(4*pin.radius)+2);
  if(w<=0||h<=0)return im;
  const bytes=4*(im.width*im.height+2*w*h);
  const reuse=pool && im instanceof Image && pool.bytes+bytes<=pinBudget;
  let entry=reuse && pinSurfaces[pool.count];
  if(!entry||entry.im!==im||entry.x!==x||entry.y!==y||entry.w!==w||entry.h!==h){
    const ctx=surface(im);
    ctx.drawImage(im,0,0);
    const patch=ctx.getImageData(x,y,w,h);
    entry={ctx,im,x,y,w,h,patch,clean:reuse?patch.data.slice():null};
  }else entry.patch.data.set(entry.clean);
  if(reuse){
    pinSurfaces[pool.count++]=entry;
    pool.bytes+=bytes;
  }
  const {ctx,patch}=entry;
  warp(patch.data,w,h,pin,x,y);ctx.putImageData(patch,x,y);
  return ctx.canvas;
}
function pinControls(right,l){
  if(!l.src||l.shapeLock||l.locked)return;
  const tools=row(right);
  button(tools,"Puppet Pin",()=>{placingPin=true;tool="Move";rigTool="Pin";refresh()},rigTool==="Pin")
    .title="Click to place a pin, then drag the pin to animate";
  if(l.pin){
    button(tools,"Remove pin",()=>change(()=>{delete l.pin;delete l.tracks.pinX;delete l.tracks.pinY;rigTool="Pivot"}));
    field(right,"Radius",l.pin.radius,v=>change(()=>l.pin.radius=v));
  }
}
function pinDrag(l,at){
  const inv=inverse(pose(p,l,t).m);
  const [x,y]=point(inv,...at);
  if(!l.src||l.shapeLock||x<0||y<0||x>=(imageFor(l.src)?.width||p.w)||y>=(imageFor(l.src)?.height||p.h))return;
  if(placingPin||!l.pin){
    change(()=>{l.pin={x,y,radius:Math.max(12,Math.min(p.w,p.h)*.2)};key(l,t,"pinX",0);key(l,t,"pinY",0)});
    placingPin=false;progress("pin");return;
  }
  const before=snapshot();
  cancelGesture=()=>restore(before);
  view.onpointermove=e=>{
    const [u,v]=point(inv,...point(inverse(matrix),...eventPoint(e)));
    const dx=u-l.pin.x,dy=v-l.pin.y,f=Math.min(1,l.pin.radius*.32/(Math.hypot(dx,dy)||1));
    key(l,t,"pinX",dx*f);key(l,t,"pinY",dy*f);timelineDirty=true;queueDraw();
  };
  finishStroke=()=>{record(before);progress("pin")};
}
let lesson=-1,guideVisible=true,goals=new Set(),lessonDone=false;
function progress(action){
  if(lesson<0||lessonDone)return;
  const required=[["fit"],["load"],["pen"],["repair"],["pivot"],["parent"],["key","graph"],["pin","follow"],["composition","camera","audio"],["export"],[]][lesson];
  if(!required.includes(action))return;
  goals.add(action);lessonDone=required.every(k=>goals.has(k));renderLesson();
}
function practice(i){
  const canvas=practiceCanvas(),art=browser.describe(canvas,true);
  const q=Object.assign(project(800,600),{name:"Practice "+(i+1),fitOutput:true});
  const base={...layer("Body",400,350),...art};
  q.layers=[base];
  if(i>=3){
    const mask=surface(canvas);
    path(mask,[[252,255],[227,32],[516,21],[518,251],[449,165],[390,164],[306,203]],false);
    const hair={...layer("Hair",384,120),...art};
    applyMask(hair,canvas,mask.canvas,false,art.src);applyMask(base,canvas,mask.canvas,true,art.src);
    q.layers.unshift(hair);
    if(i>=6)hair.parent=base.id;
    if(i>=7){key(base,0,"rotation",0);key(base,900,"rotation",6);key(base,1700,"rotation",0)}
  }
  enter(q,null,false);
  lesson=i;guideVisible=true;goals.clear();lessonDone=false;
  mode=i===2||i===3?"Masking":[4,5,7].includes(i)?"Rigging":"Animation";
  if(i===10){mode="VFX";id=q.layers[0].id;pinned=false;triple=false;isolation="All";tool="Move"}
  if(i===3)id=base.id;
  maskTool=i===2?"Bézier":i===3?"Clone":prefs.tool;
  rigTool="Pivot";refresh();
}
function renderLesson(){
  const card=$("lesson");
  if(!card)return;
  card.hidden=lesson<0;
  document.querySelectorAll?.(".guide").forEach(el=>el.classList.remove("guide"));
  if(lesson<0)return;
  card.replaceChildren();
  if(!guideVisible){button(card,"Hướng dẫn",()=>{guideVisible=true;renderLesson()});return}
  const [tool,title]=lessons[lesson];
  const hint=lessonHint(lesson,prefs.language);
  if(lesson===10){
    const hair=p.layers.find(n=>n.name==="Hair");
    const aura=hair?.effects?.find(f=>f.type==="Energy Aura");
    const track=aura&&hair.tracks["fx:"+aura.id+":intensity"];
    lessonDone=!!track?.some(k=>k.value!==track[0].value);
    if(aura)goals.add("aura");else goals.delete("aura");
  }
  element(card,"strong",(lesson+1)+" / "+lessons.length+" · "+title);
  element(card,"p",lessonDone?"✓ Hoàn thành":hint);
  const focus=lesson===10&&goals.has("aura")?"intensity":lesson===6&&goals.has("key")?"Graph":lesson===7&&goals.has("pin")?"Animation":
    lesson===8&&goals.has("composition")?(goals.has("camera")?"File":"Compositing"):tool;
  const target=[...document.querySelectorAll("#right button,#right label,#left button,#transport button,#modes button,#menus button")].find(el=>el.dataset.name===focus||el.textContent.trim()===tr(focus)||el.firstChild?.textContent.trim()===tr(focus));
  if(!lessonDone&&target){target.classList.add("guide");if(target.closest("#right"))target.scrollIntoView({block:"nearest"})}
  if(lesson===1)button(card,"Dùng ảnh mẫu",async()=>{
    const blob=await new Promise(resolve=>practiceCanvas().toBlob(resolve));
    await load([new File([blob],"Practice.png",{type:"image/png"})]);
  });
  button(card,"Ẩn",()=>{guideVisible=false;renderLesson()});
  button(card,"Learn",()=>goHome("Learn"));
  if(lesson<lessons.length-1)button(card,lessonDone?"Tiếp":"Bỏ qua",async()=>{if(await canLeave())practice(lesson+1)},lessonDone);
}
const menus = {
  Composition:{
    "New composition":()=>compose([]),
    "Pre-compose selection":()=>compose(group()),
    "Composition settings":compSettings,
    "Null object":()=>change(()=>{
      const n=layer("Null",p.w/2,p.h/2);n.parent=sceneAt(p,t)?.id||null;
      p.layers.unshift(n);chooseNodes([n]);
    }),
  },
  Project: {
    "Back to Home":()=>goHome(),
    "Import pages": importPages,
    "Panel from selection": panelFromSelection,
    "Local revisions": () => browse("history"),
    "Library": () => browse("library"),
    "Store layer": () => storeAsset("Layer"),
    "Store rig": () => storeAsset("Rig"),
    "Store motion": () => storeAsset("Motion"),
    "Store audio": () => storeAsset("Audio"),
    "Shortcuts": shortcutPanel,
  },
  File: {
    "Import audio": importAudio,
    "Import artwork   Ctrl+I": () => $("files").click(),
    "Append scene": async () => {
      const other = await desktop.action("open");
      if (other)
        change(() => {
          t = appendScene(p, other);
          id = sceneAt(p, t).id;
          points = [];
          play = false;
        });
    },
    "Open project":()=>openProject(),
    "Save   Ctrl+S":save,
    "Save As…  Ctrl+Shift+S":()=>saveProject(true),
    ...(window.desktop?.storage?{"Save as folder…":()=>saveProject(true,true)}:{"Download JSON":()=>browser.action("save",documentProject())}),
  },
  Edit: {
    "Undo   Ctrl+Z": () => history(undo, redo),
    "Redo   Ctrl+Y": () => history(redo, undo),
    "Delete layer": remove,
  },
  View: {
    "Fit   F": fit,
    "Reset layout":()=>{for(const key of ["left","right","bottom"])document.body.style.removeProperty("--"+key);dock.style.width="";pinned=true;refresh()},
    Layers: () => toggle("left", 218),
    Inspector: () => toggle("right", 250),
    Timeline: () => toggle("bottom", 235),
  },
  Animation: {
    "Play / Pause": playback,
    "Cache Work Area":()=>prepareRange(),
    "Cache selected keys":()=>prepareRange(true),
    "Clear RAM preview":()=>{rangeJob++;cachedRange=null;clearVideoPreview();stageRenderer.clear();cacheBar.hidden=true},
    "Set key   K": setKey,
    "Remove key": deleteKey,
    "Auto rig": () => change(() => rig(p, t)),
  },
  Export: {
    "Draft MP4 · 360p": () => exportProject("draft"),
    "Work Area MP4": async()=>{
      const path=await exportProject("render",true);
      if(path)alert("Saved "+path);
    },
    "Render MP4": async () => {
      const path = await exportProject("render");
      if (path){progress("export");alert("Saved " + path)}
    },
    "Render transparent WebM":()=>exportProject("webm-alpha"),
    "Work Area transparent WebM":()=>exportProject("webm-alpha",true),
  },
};
if (window.desktop) {
  for (const [label, cmd] of [

    ["Import optimized layers…", "parts"],
  ]) {
    menus.File[label] = async () => {
      const title = $("menus").querySelector("small");
      title.textContent = "See-through…";
      try {
        const data = await desktop.action(cmd);
        if (data) {
          change(() => {
            p = data;entry=null;compPath=[];root=null;
            play = false;
            t = 0;
            id = p.layers.find((n) => n.src)?.id;
            points = [];
            mode = "Rigging";
          }, true);
          fit();
        }
      } finally {
        title.textContent = "Motion Manga";
      }
    };
  }
}
if (!window.desktop) menus.Export = { "Save JSON for FFmpeg": async()=>{if(await browser.action("save",{...documentProject(),codec:prefs.codec,quality:prefs.quality}))progress("export")} };
let clipboardLayers,clipboardTracks;
const layerKeys={"Cut":"Ctrl+X","Copy":"Ctrl+C","Paste":"Ctrl+V","Duplicate":"Ctrl+D","Rename":"F2","Delete":"Del","Group":"Ctrl+G","Ungroup":"Ctrl+Shift+G","Add Keyframe":"K"};

function chooseNodes(nodes){
  multi.clear();
  if(nodes.length>1)for(const n of nodes)multi.add(n.id);
  id=nodes[0]?.id;points=[];
}
function editMask(l){
  mode="Masking";tool="Move";settings.subtract=false;
  if(!l.selection&&l.mask)change(()=>{Object.assign(l,maskFrame(l,t)&&{mask:maskFrame(l,t).mask,maskSource:maskFrame(l,t).maskSource,curve:maskFrame(l,t).curve});l.selection=l.mask;l.editMask=true;points=[]});
  else refresh();
}
function layerActions(){
  const nodes=group(),l=current();
  const sections=Array.from({length:6},()=>({}));
  const [edit,viewOps,order,mask,rigging,anim]=sections;
  const writable=nodes.length&&!nodes.some(n=>n.locked||p.scenes?.some(s=>s.id===n.id));
  const one=nodes.length===1;
  const groups=new Set(nodes.filter(n=>n.group));
  const contents=groups.size?p.layers.filter(n=>nodes.includes(n)||ancestors(p,n).some(a=>groups.has(a))):nodes;
  const canRemove=writable&&!contents.some(n=>n.locked);
  const all=fn=>()=>change(()=>nodes.forEach(fn));
  const raster=one&&l?.src;
  const selectCopies=(items,local,cut=false)=>change(()=>{
    const copies=duplicateLayers(p,items,l,t,local);
    if(cut)copies.forEach((n,i)=>n.name=items[i].name);
    chooseNodes(copies.filter(n=>!ancestors(p,n).slice(0,-1).some(a=>a.group&&copies.includes(a))));
  });
  const compatible=clipboardLayers&&clipboardLayers.w===p.w&&clipboardLayers.h===p.h;
  const copy=()=>{clipboardLayers={w:p.w,h:p.h,nodes:copyState(contents),camera:p.camera.id}};
  const del=()=>change(()=>{
    const i=p.layers.indexOf(l);
    removeLayers(p,contents,t);
    chooseNodes(p.layers.length?[p.layers[Math.min(i,p.layers.length-1)]]:[]);
  });
  if(canRemove)edit.Cut=()=>{const items=copyState(contents);del();clipboardLayers={nodes:items,cut:true,w:p.w,h:p.h,camera:p.camera.id}};
  if(nodes.length&&!nodes.some(n=>p.scenes?.some(s=>s.id===n.id)))edit.Copy=copy;
  if(compatible)edit.Paste=()=>selectCopies(clipboardLayers.nodes,clipboardLayers.camera===p.camera.id,clipboardLayers.cut);
  if(edit.Copy)edit.Duplicate=()=>selectCopies(contents,true);
  if(writable&&one)edit.Rename=()=>{
    const body=panel("Rename layer"),input=element(body,"input");
    input.value=l.name;
    const apply=()=>{
      if(!input.value.trim())throw Error("Enter a layer name");
      change(()=>l.name=input.value.trim());input.blur();dialog.close();
    };
    button(body,"Rename",apply);
    input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();body.querySelector("button").click()}};
    input.focus();input.select();
  };
  if(canRemove)edit.Delete=del;
  if(!nodes.length)return sections;
  const hide=nodes.some(n=>!n.hidden),lock=nodes.some(n=>!n.locked);
  viewOps[hide?"Hide Layer":"Show Layer"]=all(n=>n.hidden=hide);
  viewOps[lock?"Lock Layer":"Unlock Layer"]=all(n=>n.locked=lock);
  if(raster){
    viewOps[isolation==="Solo"?"Exit Solo":"Solo Layer"]=()=>{
      isolation=isolation==="Solo"?"All":"Solo";compare="Normal";triple=false;refresh();
    };
    viewOps["Preview Layer"]=()=>{pinned=true;display="Image";previewZoom=1;previewPan=[0,0];refresh()};
    if(l.selection||l.mask||points.length)mask["Copy Mask"]=()=>{
      clipboardMask=points.length?selection(l).canvas.toDataURL():l.selection||l.mask;
    };
  }
  if(writable){
    for(const name of ["Bring to Front","Send to Back","Move Up","Move Down"]){
      const front=name==="Bring to Front"||name==="Move Up";
      if(canRemove&&contents.some((n,i)=>p.layers.indexOf(n)!==(front?i:p.layers.length-contents.length+i)))
        order[name]=()=>change(()=>arrange(p,contents,name));
    }
    const samePage=!p.scenes||nodes.every(n=>ancestors(p,n)[0]===ancestors(p,l)[0]);
    if(!one&&samePage)order.Group=()=>change(()=>chooseNodes([makeGroup(p,nodes,t)]));
    if(canRemove&&nodes.every(n=>n.group))order.Ungroup=()=>change(()=>{
      const kids=p.layers.filter(n=>nodes.some(g=>n.parent===g.id)&&!nodes.includes(n));
      removeLayers(p,nodes,t);chooseNodes(kids);
    });
    if(nodes.every(n=>n.src&&!n.shapeLock)){
      if(one)mask["Edit Mask"]=()=>editMask(l);
      const setMasks=fn=>()=>change(()=>{
        for(const n of nodes){
          n.selection=fn(n);
          delete n.draftCurve;
          if(n.maskSource)n.editMask=true;
        }
        mode="Masking";points=[];tool="Move";
      });
      if(clipboardMask)mask["Paste Mask"]=async()=>{
        const im=new Image();im.src=clipboardMask;await im.decode();
        if(current()!==l)return;
        for(const n of nodes){
          const target=imageFor(n.src)||cache.get(n.src);
          if(!target?.getContext)await target?.decode();
          if(im.width!==target.width||im.height!==target.height)throw Error("Mask size differs from the layer");
        }
        cache.set(clipboardMask,im);setMasks(()=>clipboardMask)();
      };
      if(nodes.every(n=>n.selection||n.mask)){
        mask["Invert Mask"]=async()=>{
          const urls=nodes.map(n=>n.selection||n.mask);
          const images=await Promise.all(urls.map(async src=>{const im=new Image();im.src=src;await im.decode();return im}));
          if(current()!==l||nodes.some((n,i)=>(n.selection||n.mask)!==urls[i]))return;
          setMasks(n=>adjust(images[nodes.indexOf(n)],"Invert").toDataURL())();
        };
      }
      if(nodes.some(n=>n.mask||n.selection)||points.length)mask["Reset Mask"]=async()=>{
        const boxes=new Map();
        for(const n of nodes)if(n.maskSource&&n.original?.src!==n.maskSource){
          const im=new Image();im.src=n.maskSource;await im.decode();
          const c=surface(im);c.drawImage(im,0,0);
          boxes.set(n,alphaBounds(c.getImageData(0,0,im.width,im.height).data,im.width,im.height));
        }
        if(current()!==l)return;
        change(()=>{
        for(const n of nodes){
          if(n.maskSource){n.src=n.maskSource;n.box=n.original?.src===n.src?n.original.box:boxes.get(n)||{x:0,y:0,width:p.w,height:p.h}}
          for(const k of ["draftCurve","curve","mask","maskSource","selection","editMask","maskPartner","maskKeys"])delete n[k];
        }
        points=[];
        });
      };
      mask["Select Layer Pixels"]=setMasks(n=>n.src);
    }
    if(one&&l.comp)order["Open composition"]=()=>navigateComposition([...compPath,l.id]);
    order["Pre-compose"]=()=>compose(nodes);
    if(one)rigging["Set Pivot"]=()=>{mode="Rigging";rigTool="Pivot";tool="Move";points=[];refresh()};
    rigging["Reset Pivot"]=all(n=>{
      const b=n.box||{x:0,y:0,width:p.w,height:p.h};
      movePivot(n,b.x+b.width/2,b.y+b.height/2,t);
    });
    const parents=p.layers.filter(n=>!ancestors(p,n).some(a=>nodes.includes(a))&&(!p.scenes||ancestors(p,n)[0]===ancestors(p,l)[0]));
    if(samePage&&parents.length)rigging["Set Parent"]=()=>{
      const body=panel("Set parent");
      for(const parent of parents)button(body,parent.name,()=>{
        all(n=>reparent(p,n,parent.id,t))();dialog.close();progress("parent");
      });
    };
    if(nodes.some(n=>n.parent&&!p.scenes?.some(s=>s.id===n.parent)))
      rigging["Clear Parent"]=all(n=>reparent(p,n,null,t));
    rigging["Reset Transform"]=all(n=>{
      for(const k of ["x","y","rotation","scale"])if(k!=="scale"||!n.shapeLock)key(n,t,k,defaults[k],ease);
    });
    if(!nodes.some(n=>n.shapeLock&&["scale","bend"].includes(prop)))
      anim["Add Keyframe"]=all(n=>key(n,t,prop,val(n,t,prop),ease));
  }
  const animated=nodes.some(n=>Object.values(n.tracks).some(track=>track.length));
  if(one&&animated)anim["Copy Animation"]=()=>{clipboardTracks=copyState(l.tracks)};
  if(writable&&!nodes.some(n=>n.shapeLock)){
    if(clipboardTracks)anim["Paste Animation"]=all(n=>n.tracks=copyState(clipboardTracks));
    if(animated)anim["Clear Animation"]=all(n=>n.tracks={});
  }
  return sections;
}
function layerMenu(e,n){
  e.preventDefault?.();e.stopPropagation?.();
  if(maskBusy||finishStroke)return;
  if(n&&n!==current()){
    if(!multi.has(n.id))multi.clear();
    id=n.id;points=[];refresh();
  }
  pop.replaceChildren();
  element(pop,"strong",group().length>1?group().length+" layers":n?.name||"Layers");
  const sections=layerActions();
  const order=mode==="Masking"?[0,1,3,2,4,5]:mode==="Rigging"?[0,1,4,2,3,5]:[0,1,2,3,4,5];
  for(const i of order){
    if(!Object.keys(sections[i]).length)continue;
    const section=element(pop,"section");
    for(const [name,fn] of Object.entries(sections[i])){
      const b=button(section,name,fn);
      icon(b,name);
      if(layerKeys[name]){b.setAttribute("data-key",layerKeys[name]);b.title+=" · "+layerKeys[name]}
    }
  }
  positionPopup(e);
}
function positionPopup(e){
  pop.hidden=false;pop.scrollTop=0;
  pop.style.left=Math.max(0,Math.min(innerWidth-pop.offsetWidth-4,e.clientX))+"px";
  pop.style.top=Math.max(0,Math.min(innerHeight-pop.offsetHeight-4,e.clientY))+"px";
}

function popup(e, items) {
  pop.replaceChildren();
  for (const [name, fn] of Object.entries(items)) button(pop, name, fn);
  positionPopup(e);
}
let layerFocus=false;
window.onpointerdown = (e) => {
  if (!pop.contains(e.target)){
    pop.hidden=true;layerFocus=!!e.target.closest?.(".layer");
  }
};
window.oncontextmenu = (e) => {
  if(atHome)return;
  if (e.target.tagName === "INPUT") return;
  e.preventDefault();
  popup(e, {
    "Set key": setKey,
    "Remove key": deleteKey,
    "Fit view": fit,
    "Delete layer": remove,
  });
};
button($("menus"),"Home",()=>goHome());
for (const [name, items] of Object.entries(menus))
  button($("menus"), name, (e) => popup(e, items));
button($("menus"), "Search", palette).title = "Command Palette · Ctrl+P";

button($("menus"), "Recovery", () => browse("history")).id = "recovery";
element($("menus"), "small", "Untitled","status").id="saveState";
const fxSliders=new Map();
function clearFxControls(){
  clearTrial();
  fxSliders.clear();
  view.ondrop=view.ondragover=null;
}
function refresh() {
  if(atHome)return;
  clearGuide();
  clearFxControls();
  if(prop.startsWith("fx:")&&(mode!=="VFX"||!current()||!parameter(current(),prop)))prop="rotation";
  timelineDirty=true;readouts.clear();easingField=null;
  persist(); $("peek").hidden = true;$("peek").removeAttribute?.("src");
  const left = $("left"),
    right = $("right"),
    l = current();
  for (const n of [left, right, $("modes"), $("transport")])
    n.replaceChildren();
  for (const m of ["Masking", "Character", "Rigging", "Animation", "VFX", "Compositing"])
    button(
      $("modes"),
      m,
      () => {
        if(m==="Character"&&points.length)finishPath();
        if(m==="VFX"){pinned=false;triple=false;isolation="All";tool="Move";multi.clear()}
        mode = m;
        if(m==="Character"){pinned=true;triple=false;isolation="All"}
        if (mode === "Compositing") multi.clear();
        points = [];
        if (m === "Compositing") id = p.camera.id;
        else if (current() === p.camera) id = activeLayers().find(n => n.src)?.id ?? p.layers[0]?.id;
        refresh();
      },
      mode === m,
    );
  element(left,"section").id="lesson";
  element(
    left,
    "h3",
    (p.scenes ? "Scenes" : "Scene 01") + "  ·  " + p.w + " × " + p.h,
  );
  let addFx;
  if(mode==="VFX"){
    addFx=workspace({p,l,left,right,panel,dialog,current,valid:(target=l)=>!atHome&&current()===target&&mode==="VFX",element,button,row,field,change,refresh,draw,now:()=>t,
      choose:k=>{prop=k;timelineDirty=true},prop,readouts,sliders:fxSliders,prefs,popup,view,
      activate:n=>{id=n.id;multi.clear()},snapshot,record,redraw:queueDraw});
    selectionTools(right);
  }else storyboard(left);
  const tools = row(left);
  if(compPath.length)button(tools,"‹ Parent comp",()=>navigateComposition(compPath.slice(0,-1)));
  button(tools,"Fit",()=>{fit();progress("fit")});
  button(tools, "Import", () => $("files").click());
  for (const k of ["Move", "Pan"])
    button(
      tools,
      k,
      () => {
        tool = k;
        refresh();
      },
      tool === k,
    );
  tools.className+=" quickTools";
  if(mode==="Masking"){
    const bar=row(left);bar.id="maskToolbar";bar.className+=" maskTools";
  }
  const heading=element(left, "h3", "Layers");
  heading.oncontextmenu=e=>layerMenu(e,current());
  button(heading,"⋯",e=>layerMenu(e,current())).title="Layer actions";
  function layerRow(n,parent) {
    const r = element(parent, "div", "", "layer"+(l===n||multi.has(n.id)?" selected":"")+(n.hidden?" muted":"")+(n.locked?" locked":""));
    if(addFx)dropTarget(r,n,addFx);
    r.oncontextmenu=e=>layerMenu(e,n);
    const visible=button(r,"",()=>change(()=>n.hidden=!n.hidden));
    visible.title=n.hidden?"Show Layer":"Hide Layer";
    icon(visible,n.hidden?"Hide":"Show");
    const lock=button(r,"",()=>change(()=>n.locked=!n.locked),n.locked);
    lock.title=n.locked?"Unlock Layer":"Lock Layer";
    icon(lock,n.locked?"Lock":"Unlock");
    if (n.src) {
      const thumb = thumbnails.get(n); r.append(thumb);
      thumb.onmouseenter = () => { $("peek").src = n.src; $("peek").hidden = false };
      thumb.onmouseleave = () => { $("peek").hidden = true;$("peek").removeAttribute?.("src") };
    }
    const b = button(
      r,
      (n.src ? "" : "◇  ") + n.name,
      e => {
        if (e.ctrlKey || e.metaKey) {
          if (!multi.size && l && l !== p.camera) multi.add(l.id);
          if (multi.has(n.id)) multi.delete(n.id); else multi.add(n.id);
          id = multi.has(n.id) ? n.id : [...multi].at(-1) || n.id; points = []; refresh();
        } else if(l!==n||multi.size)select(n);
      },
      l === n || multi.has(n.id),
    );
    b.title = n.name+" · Ctrl + click to select multiple layers · F2 to rename";
    b.style.paddingLeft = 8 + 10 * (ancestors(p, n).length - 1) + "px";
    b.className+=" layerName";
    if(n.src)thumbnails.get(n).onclick=e=>b.onclick(e);
    button(r,"⋯",e=>layerMenu(e,n)).title="Layer actions · Right click";
    b.ondblclick = () => n.comp?navigateComposition([...compPath,n.id]):layerActions()[0].Rename?.();
    b.draggable = !n.locked;
    b.ondragstart = e=>e.dataTransfer.setData("application/x-manga-layer",n.id);
    r.ondragover=e=>{
      if(!e.dataTransfer.types.includes("application/x-manga-layer"))return;
      e.preventDefault();
      r.style.boxShadow="inset 0 "+(e.clientY<r.getBoundingClientRect().top+r.offsetHeight/2?2:-2)+"px #86b9ef";
    };
    r.ondragleave=()=>r.style.boxShadow="";
    r.ondrop=e=>{
      r.style.boxShadow="";
      const src=p.layers.find(a=>a.id===e.dataTransfer.getData("application/x-manga-layer"));
      if(!src)return;
      e.preventDefault();e.stopPropagation();
      const selected=group().includes(src)?group():[src];
      const nodes=selected.some(n=>n.group)?p.layers.filter(n=>selected.includes(n)||ancestors(p,n).some(a=>a.group&&selected.includes(a))):selected;
      if(nodes.includes(n)||nodes.some(a=>a.locked))return;
      const after=e.clientY>=r.getBoundingClientRect().top+r.offsetHeight/2;
      change(()=>arrange(p,nodes,"drop",n,after));
    };
  }
  left.onscroll=null;
  if(p.layers.length>80){
    const list=element(left,"div","","layerWindow");
    list.style.height=p.layers.length*46+"px";
    let prev=-1;
    const renderRows=()=>{
      const start=Math.max(0,Math.floor((list.getBoundingClientRect().top-left.getBoundingClientRect().top)/-46)-4);
      if(start===prev)return;
      prev=start;list.replaceChildren();
      const end=Math.min(p.layers.length,start+Math.ceil(left.clientHeight/46)+12);
      for(let i=start;i<end;i++){
        layerRow(p.layers[i],list);
        list.lastChild.style.top=i*46+"px";
      }
      thumbnails.prune(p.layers.slice(start,end));
    };
    renderRows();left.onscroll=renderRows;
  }else for(const n of p.layers)layerRow(n,left);
  thumbnails.prune(p.layers);
  if(mode==="Character")characters.panel(right);
  else if(mode!=="VFX")inspector(right,l);
  transport();
}
function inspector(right,l){
  element(right, "h3", "Inspector");
  if (mode === "Compositing") {
    element(right, "h3", "Soundtrack");
    const r = row(right);
    button(r, p.audio ? "Replace audio" : "Import audio", importAudio);
    if (p.audio) {
      element(right, "label", p.audio.name);
      field(right,"Volume %",Math.round((p.audio.volume??1)*100),v=>change(()=>p.audio.volume=Math.min(1,Math.max(0,v/100))));
      button(r, "Remove", () =>
        change(() => {
          delete p.audio;
          play = false;
        }),
      );
      button(row(right), "Sync Y · " + p.audio.beats.length + " onsets", () =>
        change(() => syncBeats(p, l)),
      );
    }
  }
  if (mode === "Rigging") {
    const r = row(right);
    button(r, "Add bone", () =>
      change(() => {
        const n = layer("Bone", p.w / 2, p.h / 2); n.parent = sceneAt(p, t)?.id || null;
        p.layers.unshift(n);
        id = n.id;
      }),
    );
    button(r, "Auto rig", () => change(() => rig(p, t)));
  }
  if(l?.comp)button(row(right),"Open composition",()=>navigateComposition([...compPath,l.id]),true);
  viewPanel(right);
  if(l&&l!==p.camera&&!p.scenes?.some(s=>s.id===l.id)&&mode!=="Masking")timing(right,l);
  if (mode === "Masking") maskPanel(right, l);
  if (mode === "Rigging") { rigPanel(right, l); if (l && l !== p.camera) rigExtras(right, l) }
  selectionTools(right);
  if (l) {
    const cut = p.scenes?.find((s) => s.id === id);
    if (cut?.start)
      field(right, "Fade (ms)", cut.fade, (v) => change(() => (cut.fade = v)));
    field(right, "Name", l.name, (v) => change(() => (l.name = v)));
    if (l !== p.camera && !cut)
      field(
        right,
        "Parent",
        l.parent || "",
        (v) => {change(() => reparent(p,l,v,t));if(v)progress("parent")},
        [
          ["", "None"],
          ...p.layers
            .filter((n) => (!p.scenes || ancestors(p, n)[0] === ancestors(p, l)[0]) && !ancestors(p, n).includes(l))
            .map((n) => [n.id, n.name]),
        ],
      );
    element(right, "h3", "Transform");
    if (l.src && !l.safe)
      field(
        right,
        "Deform",
        l.mesh ? "Mesh" : "Rigid",
        (v) =>
          change(() => {
            l.mesh = v === "Mesh";
            if (!l.mesh && prop === "bend") prop = "rotation";
          }),
        ["Rigid", "Mesh"],
      );
    const props = Object.keys(defaults).filter(k=>(k!=="bend"||l.mesh)&&(!k.startsWith("pin")||l.pin));
    if(!props.includes(prop))prop="rotation";
    for (const k of props)
      readouts.set(k,field(right, k, Number(val(l, t, k).toFixed(3)), (v) =>
        change(() => {
          prop = k;
          for (const target of multi.size && l !== p.camera ? group() : [l]) key(target, t, k, v, ease);
        }),
      ));
    for (const k of ["px", "py"])
      field(right, "Pivot " + k[1].toUpperCase(), l[k], (v) =>
        change(() => movePivot(l,k==="px"?v:l.px,k==="py"?v:l.py,t)),
      );
    element(right, "h3", "Keyframe");
    field(
      right,
      "Channel",
      prop,
      (v) => {
        prop = v;
        refresh();
      },
      props,
    );
    const k = l.tracks[prop]?.find((a) => a.time === t);
    easingField=field(
      right,
      "Easing",
      Array.isArray(k?.easing) ? "Custom" : k?.easing || ease,
      (v) => {
        if (v === "Custom") return; ease = v;
        const active=l.tracks[prop]?.find(a=>a.time===t);if(active)change(()=>active.easing=v);
      },
      [...easings,"Custom"],
    );
    const r = row(right);
    button(r, "◇ Set key", setKey);
    button(r, "Remove", deleteKey);
    if (mode === "Animation") {
      element(right, "h3", "Motion presets");
      field(right, "BPM", bpm, (v) => (bpm = v));
      const r = row(right);
      for (const name of ["Hair", "Blink", "Breath", "Beat", "Cloth", "Head", "Hand", "Sweat", "Tear", "Pan", "Zoom", "Parallax", "Anticipation", "Follow-through"])
        button(r, name, () => { change(() => {
          const targets = ["Pan", "Zoom", "Parallax"].includes(name) || !multi.size ? [l] : group();
          targets.forEach((n, i) => preset(p, n, Math.min(p.duration, t + i * delay), name, bpm));
        });progress(name)});
      animationExtras(right, l);
    }
  }
  element(right, "h3", "Output");
  field(right, "Seconds", p.duration / 1000, (v) =>
    change(() => {
      p.duration = Math.round(v * 1000);
      t = Math.min(p.duration, t);
    }),
  );
  for (const [k, choices] of [
    ["height", [720,1080, 1440, 2160]],
    ["fps", [24,25,30,48,50,60]],
  ])
    field(right, k, p[k], (v) => change(() => (p[k] = v)), choices);
}
function transport(){
  const tr = $("transport");
  button(tr,"Keys & range",e=>popup(e,timelineTools()));
  button(
    tr,
    "Timeline",
    () => {
      speedGraph = false; graph = false;
      refresh();
    },
    !graph,
  );
  button(
    tr,
    "Graph",
    () => {
      speedGraph = false; graph = true;
      refresh();
    },
    graph && !speedGraph,
  );
  button(tr, "Velocity", () => { speedGraph = graph = true; refresh() }, speedGraph);
  button(tr, "Onion", () => { onion = !onion; refresh() }, onion);
  button(tr, "◀", () => step(-1));
  button(tr, "▶|", () => step(1));
  button(tr, "|◀", () => {
    play = false;
    t = 0;
    refresh();
  });
  button(tr, play ? "Ⅱ" : "▶", playback);
  button(tr, "◇ Key", setKey);
  element(tr, "small").id = "clock";
  renderLesson();
  draw();
}
const timeline = element($("tracks"), "canvas");
const playhead=element($("tracks"),"div","","playhead");
const stageRenderer=createStage();
const cacheBar=element($("tracks"),"canvas","","cacheBar");
cacheBar.hidden=true;
let rangeJob=0,cachedRange=null,cacheRevision=null,lastBar=-Infinity;
function drawCacheBar(force=false){
  if(!prefs.frameCache||mode!=="Animation"||graph){
    cacheBar.hidden=true;
    return;
  }
  const now=performance.now();
  if(!force&&now-lastBar<200&&play)return;
  lastBar=now;
  const w=Math.max(1,$("tracks").clientWidth-155);
  cacheBar.hidden=false;
  if(cacheBar.width!==w)cacheBar.width=w;
  if(cacheBar.height!==3)cacheBar.height=3;
  const ctx=cacheBar.getContext("2d");
  ctx.fillStyle="#494e54";ctx.fillRect(0,0,w,3);
  ctx.fillStyle="#63ba85";
  for(const ms of stageRenderer.times())ctx.fillRect(w*ms/p.duration,0,Math.max(1,w*1000/p.fps/p.duration),3);
}
async function prepareRange(selected=false){
  if(play||mode!=="Animation"||isolation!=="All")throw Error("Pause playback and use Animation with all layers visible.");
  if(!prefs.frameCache)throw Error("Enable RAM preview in Settings → Performance.");
  let range=p.workArea||[0,p.duration];
  if(selected){
    const times=[...picked.values()].flatMap(set=>[...set]).sort((a,b)=>a-b);
    if(times.length<2||times[0]===times.at(-1))throw Error("Select at least two distinct key times.");
    range=[times[0],Math.min(p.duration,times.at(-1)+1000/p.fps)];
  }
  draw();
  const job=++rangeJob,version=editVersion(),start=t,mat=[...matrix],width=view.width,height=view.height;
  stageRenderer.clear();cachedRange=null;
  const valid=()=>rangeJob===job&&!atHome&&!play&&mode==="Animation"&&t===start&&
    isolation==="All"&&version===editVersion()&&width===view.width&&height===view.height&&matrix.every((v,i)=>v===mat[i]);
  const result=await cacheRange({project:p,view,matrix:mat,stage:stageRenderer,
    budget:prefs.frameCache,range,lookup:src=>cache.get(src)?.naturalWidth?cache.get(src):null,valid,
    progress:(i,total)=>{drawCacheBar();textIfChanged($("hud"),"Cache "+i+"/"+total)}});
  if(!valid())return;
  if(result.stored)cachedRange=range;
  drawCacheBar(true);
  textIfChanged($("hud"),"RAM · "+result.stored+" frames");
  if(!result.stored)throw Error("No eligible frames. Check the RAM limit and loaded layers. Pins and mattes are skipped.");
}
let rowOffset=0,fullHeight=0;
$("tracks").onscroll=()=>{if(fullHeight>timeline.height){timelineDirty=true;queueDraw()}};
let timelineDirty=true;
const readouts=new Map();
let easingField;
function textIfChanged(node,text){
  if(node.textContent!==text)node.textContent=text;
}
function draw() {
  // Quantize only the painted pose. Audio sync and the playhead use wall time.
  let frameTime=t;
  if(play&&prefs.frameCache&&mode==="Animation"&&cachedRange){
    const [a,b]=cachedRange;
    if(t>=a&&t<b){
      const sample=a+Math.round(Math.floor((t-a)*p.fps/1000)*1000/p.fps);
      if(sample>=(p.workArea?.[0]??0)&&stageRenderer.has(sample))frameTime=sample;
    }
  }
  drawFrame(frameTime);
}
function drawFrame(frameTime) {
  if(atHome)return;
  audio.volume=p.audio?.volume??1;
  if (!play && !audio.paused) audio.pause();
  if (audioSrc !== p.audio?.src) {
    audioSrc = p.audio?.src;
    if (audioSrc) audio.src = audioSrc;
    else audio.removeAttribute("src");
  }
  dock.hidden = $("dockGrip").hidden = !pinned;
  composite.hidden = $("result").hidden = !triple;
  const l = current();
  if (l?.maskSource && mode === "Masking" && ["Paint","Clone"].includes(maskTool)){imageFor(l.maskSource);imageFor(l.mask)}
  const keyed=l&&maskFrame(l,frameTime);
  const im = l?.src ? (mode === "Masking" ? (painting && strokeCanvas ? strokeCanvas : source(l)) : imageFor(keyed?.src||l.src)) : null;
  let mask = null;
  if (im && mode === "Masking") {
    if (!painting && strokeCanvas) mask = strokeCanvas;
    else if(maskWrite?.layer===l&&maskWrite.canvas)mask=maskWrite.canvas;
    else if (points.length >= 2) mask = selection(l,true)?.canvas;
    else if (l.selection) mask = imageFor(l.selection);
  }
  if(!points.length)draftContext=null;
  const auto=prefs.resolution===0;
  const ratio=mode==="Masking"?1:auto?(play||scrubbing?previewScales[previewLevel]:1):prefs.resolution/100;
  const unit=auto||prefs.resolution===12.5||prefs.resolution===33?ratio:1;
  const w=Math.round($("primary").clientWidth*ratio),h=Math.round($("primary").clientHeight*ratio);
  if (view.width !== w) view.width = w;
  if (view.height !== h) view.height = h;

  const c = view.getContext("2d"),
    s = Math.max(.0001, Math.min((w - 40*unit) / p.w, (h - 40*unit) / p.h)) * zoom;
  matrix = [s, 0, 0, s, (w - p.w * s) / 2 + pan[0]*unit, (h - p.h * s) / 2 + pan[1]*unit];
  const atTime = framePose(p, frameTime);
  if (mode === "Rigging" && l && $("jointWarning")) textIfChanged($("jointWarning"),warning(p,l,frameTime,atTime));
  const showAll = pinned && triple;
  const sourceOnly = mode === "Masking" && isolation==="All" && compare==="Normal" && !showAll;
  const live = new Set([keyed?.mask,keyed?.maskSource,keyed?.src,l?.src,l?.selection,l?.maskSource,l?.mask,l?.original?.src]);
  const single = image=>[{image,src:l.src,m:atTime(l).m,alpha:1,dynamic:!!painting}];
  let list=[];
  const pool={count:0,bytes:0};
  if(sourceOnly){
    if(im)list=single(im);
  }else{
    const solo=!showAll && isolation==="Solo";
    const ghost=!showAll && isolation==="Ghost";
    const previewDoc=mode==="Character"?characters.scene(p):mode==="VFX"?previewTrial(p):p;
    list=drawList(previewDoc,frameTime,previewDoc===p?atTime:framePose(previewDoc,frameTime),solo||ghost||painting)
      .filter(op=>!solo||(op.owner||op.layer)===l);
    if(ghost)for(const op of list)if((op.owner||op.layer)!==l)op.alpha*=.2;
    for(const op of drawSources(list)){
      live.add(op.src);
      if(op.fx)for(const fx of op.fx)if(fx.mask){
        live.add(fx.mask.src);fx.mask.image=imageFor(fx.mask.src);
      }
      if(op.fx)for(const fx of op.fx)if(fx.asset){
        const url=previewSource(fx,queueDraw,ratio);
        if(url){
          live.add(url);
          const img=imageFor(url);
          if(img)fx.media=mediaPixels(img);
        }
      }
      if(op.adjustment)continue;
      op.dynamic=!!(op.layer===l&&painting&&strokeCanvas);
      op.image=op.dynamic?strokeCanvas:pinnedImage(imageFor(op.src),op.pin,pinned&&op.layer===l?null:pool);
      if(op.fx){op.editingPixels=op.dynamic;op.dynamic=true}
      if(op.matte){live.add(op.matte.src);op.matte.image=imageFor(op.matte.src)}
    }
  }
  pinSurfaces.length=pool.count;
  const reference=mode==="Character"&&characters.reference(p);
  if(reference)live.add(reference);
  if(mode==="Character")for(const a of p.characters||[])for(const part of a.parts)live.add(part.mask);
  for(const [src,img] of cache)if(!live.has(src)){
    img.onload=null;
    cache.delete(src);
  }
  if(prefs.frameCache&&cacheRevision!==editVersion()){
    stageRenderer.clear();cacheRevision=editVersion();cachedRange=null;
  }
  stageRenderer.composite(c,p,matrix,list,!sourceOnly,fadeAt(p,frameTime),mode==="Animation"&&isolation==="All"?prefs.frameCache:0,frameTime);
  drawCacheBar();
  if(prefs.monitor)monitorLayers=list.length;
  const isolated=list.findLast(op=>op.layer===l);
  if(pinned&&reference){
    const original=imageFor(reference);
    previewLayer(l,original,null,atTime,"original");
    textIfChanged($("previewTitle"),tr("Original"));
  }else if(pinned&&l&&(l.comp||display==="Animation"&&mode!=="Masking"&&(l.matte||l.blur))){
    const w=preview.clientWidth,h=preview.clientHeight;
    if(!effectPreview||effectPreview.canvas.width!==w||effectPreview.canvas.height!==h)effectPreview=surface({width:w,height:h});
    const k=Math.min(w/p.w,h/p.h)*previewZoom;
    const ops=list.filter(op=>(op.owner||op.layer)===l);
    isolatedRenderer.composite(effectPreview,p,[k,0,0,k,(w-p.w*k)/2+previewPan[0],(h-p.h*k)/2+previewPan[1]],ops,false,0);
    previewLayer(l,effectPreview.canvas,null,atTime,true);
  }else previewLayer(l,isolated?.pin?isolated.image:im,mask,atTime);
  if (showAll && w && h) {
    const cw=composite.clientWidth,ch=composite.clientHeight;
    if(composite.width!==cw)composite.width=cw;
    if(composite.height!==ch)composite.height=ch;
    const k = Math.min(cw/w,ch/h);
    const out=composite.getContext("2d");
    out.clearRect(0,0,cw,ch);
    out.drawImage(view,(cw-w*k)/2,(ch-h*k)/2,w*k,h*k);
    if(im){
      c.save();c.clearRect(0,0,w,h);
      c.setTransform(...matrix);c.transform(...atTime(l).m);
      c.imageSmoothingEnabled=s<5;
      c.drawImage(imageFor(l.original?.src)||im,0,0);
      c.restore();
    }
  }
  if(mode==="Character")characters.overlay(c,p,matrix,atTime,stageRenderer,imageFor,live);
  if(mask&&overlayAlpha>0)
    stageRenderer.overlay(c,matrix,atTime(l).m,mask,overlayColor,overlayAlpha);
  if(mode==="Masking"&&l?.draftCurve?.codex&&!points.length){
    c.save();c.setTransform(...matrix);c.transform(...atTime(l).m);
    c.strokeStyle="#48bfff";c.lineWidth=1.5/s;
    const pts=l.draftCurve.points;
    c.beginPath();c.moveTo(...pts[0].slice(0,2));
    for(let i=0;i<pts.length;i++){
      const [x,y,a=0,b=0]=pts[i],[u,v,d=0,e=0]=pts[(i+1)%pts.length];
      c.bezierCurveTo(x+a,y+b,u-d,v-e,u,v);
    }
    c.stroke();c.restore();
  }
  if (compare !== "Normal" || onion) quality(c, l, w, h);
  const pos = (n, x = n.px, y = n.py) =>
    point(matrix, ...point(atTime(n).m, x, y));
  c.strokeStyle = "#81acd3";
  c.fillStyle = "#81acd3";
  c.lineWidth = 2;
  if(mode==="Rigging"&&l?.pin){
    const shift=displacement(l,frameTime);
    const [x,y]=pos(l,l.pin.x+(shift?.dx||0),l.pin.y+(shift?.dy||0));
    c.save();c.beginPath();c.arc(x,y,l.pin.radius*s,0,Math.PI*2);c.strokeStyle="#ecae55";c.stroke();
    c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.fillStyle="#ecae55";c.fill();c.restore();
  }
  if (mode === "Rigging")
    for (const n of activeLayers()) {
      if (n.proposal) {
        c.save(); c.strokeStyle = "#ffba56"; c.lineWidth = 3;
        c.beginPath(); c.arc(...pos(n, ...n.proposal), 10, 0, 2 * Math.PI); c.stroke(); c.restore();
      }
      const a = pos(n),
        parent = p.layers.find((a) => a.id === n.parent);
      if (parent) {
        c.beginPath();
        c.moveTo(...pos(parent));
        c.lineTo(...a);
        c.stroke();
      }
      c.beginPath();
      c.arc(...a, n === l ? 7 : 4, 0, Math.PI * 2);
      c.fill();
    }
  if (mode === "Masking" && l && points.length) {
    c.beginPath();
    c.moveTo(...pos(l, ...points[0]));
    for (let i = 1; i <= points.length; i++) {
      const [x, y, a = 0, b = 0] = points[i - 1], [u, v, d = 0, e = 0] = points[i % points.length];
      if(a||b||d||e)c.bezierCurveTo(...pos(l, x + a, y + b), ...pos(l, u - d, v - e), ...pos(l, u, v));
      else c.lineTo(...pos(l,u,v));
    }
    c.closePath();
    c.stroke();
  }
  if (mode === "Masking" && l && (maskTool === "Bézier"||maskTool==="Polygon")) {
    for (const [x, y, a = 0, b = 0] of points) {
      c.beginPath(); c.moveTo(...pos(l, x - a, y - b)); c.lineTo(...pos(l, x + a, y + b)); c.stroke();
      for (const pt of a||b?[[x,y],[x+a,y+b],[x-a,y-b]]:[[x,y]]) {
        c.beginPath(); c.arc(...pos(l, ...pt), 3, 0, Math.PI * 2); c.fill();
      }
    }
  }
  textIfChanged($("hud"),
    Math.round(s * 100) +
    "%  ·  " +
    (mode === "Masking"
      ? maskBusy?"Saving mask…":maskTool + (points.length?" · " + points.length + " points":"")
      : mode === "Rigging"
        ? rigTool
        : tool)+(play&&prefs.monitor?monitorText:""));
  textIfChanged($("clock"),
    (t / 1000).toFixed(3) + " s   /   " + p.duration / 1000 + " s");
  if(l&&easingField&&easingField!==document.activeElement){
    const k=l.tracks[prop]?.find(k=>k.time===t);
    const value=Array.isArray(k?.easing)?"Custom":k?.easing||ease;
    if(easingField.value!==value)easingField.value=value;
  }
  if(l)for(const [channel,input] of readouts){
    if(input===document.activeElement)continue;
    const v=+val(l,t,channel).toFixed(3);
    if(+input.value!==v)input.value=v;
    const slider=fxSliders.get(channel);
    if(slider&&slider!==document.activeElement)slider.value=v;
  }
  if (finishStroke && mode === "Masking") return;
  const W=$("tracks").clientWidth;
  fullHeight=Math.max($("tracks").clientHeight,graph?150:26*(2+p.layers.length+(p.audio?1:0)));
  const H=p.layers.length>80&&!graph?$("tracks").clientHeight:fullHeight;
  rowOffset=H<fullHeight?$("tracks").scrollTop:0;
  timeline.style.position=H<fullHeight?"sticky":"relative";
  timeline.style.top="0";timeline.style.marginBottom=fullHeight-H+"px";
  playhead.style.transform="translateX("+Math.round(145+(W-155)*t/p.duration)+"px)";
  if(!timelineDirty&&W===timeline.width&&H===timeline.height)return;
  timelineDirty=false;
  drawTimeline(l,W,H);
}
function drawTimeline(l,W,H){
  playhead.style.height=fullHeight+"px";
  const rowCount=p.layers.length+1;
  if(timeline.width!==W)timeline.width=W;
  if(timeline.height!==H)timeline.height=H;
  const g = timeline.getContext("2d"),
    X = (time) => 145 + ((W - 155) * time) / p.duration;
  g.resetTransform();g.clearRect(0,0,W,H);g.translate(0,-rowOffset);
  if(!graph&&p.workArea){
    g.fillStyle="#3d5265";g.fillRect(X(p.workArea[0]),0,X(p.workArea[1])-X(p.workArea[0]),24);
  }
  g.font = "12px sans-serif";
  g.fillStyle = "#b1b5ba";
  for (let i = 0; i < 10; i++)
    g.fillText(
      +((p.duration * i) / 10000).toFixed(2) + "s",
      X((i * p.duration) / 10),
      17,
    );
  if(!graph)for(const m of p.markers||[]){
    g.fillStyle="#efbc68";g.fillRect(X(m.time),0,2,26);g.fillText(m.name,X(m.time)+4,24,85);
  }
  if (graph && l) {
    const keys = l.tracks[prop] || [],
      values = speedGraph ? Array.from({ length: Math.max(1, W - 155) }, (_, i) => velocity(l, i * p.duration / (W - 155), prop)) : keys.map(k => k.value),
      min = Math.min(...values, 0),
      max = Math.max(...values, 1);
    const Y = (v) => H - 17 - ((H - 55) * (v - min)) / (max - min);
    g.fillText(prop.split(":").at(-1) + (speedGraph ? " / s" : ""), 12, 20);
    g.fillText(max, 98, 42);
    g.fillText(min, 98, H - 12);
    g.beginPath();
    g.strokeStyle = "#88b3d8";
    for (let x = 145; x < W - 9; x++)
      g.lineTo(x, Y(speedGraph ? values[x - 145] : val(l, ((x - 145) * p.duration) / (W - 155), prop)));
    g.stroke();
    if (!speedGraph) for (const k of keys) g.fillRect(X(k.time) - 3, Y(k.value) - 3, 6, 6);
  } else {
    const first=Math.max(0,Math.ceil(rowOffset/26)-2);
    const end=Math.min(rowCount,Math.floor((rowOffset+H)/26));
    for(let i=first;i<end;i++){
      const n=i?p.layers[i-1]:p.camera;
      const y=26*(i+1);
      g.fillStyle = n === l ? "#393e45" : i % 2 ? "#25272a" : "#2b2d30";
      g.fillRect(0, y, W, 25);
      g.fillStyle = "#d3d5d9";
      g.fillText(n.name,12,y+17,125);
      if(n.inPoint!=null||n.outPoint!=null){
        g.fillStyle="#608db3";g.fillRect(X(n.inPoint||0),y+21,X(n.outPoint??p.duration)-X(n.inPoint||0),3);
        g.fillStyle="#d3d5d9";
      }
      for(const k of n.maskKeys||[]){g.fillStyle="#96d6bd";g.fillRect(X(k.time)-3,y+2,6,5)}

      for (const time of new Set(
        Object.values(n.tracks)
          .flat()
          .map((k) => k.time),
      )) {
        g.save();
        if (picked.get(n.id)?.has(time)) g.fillStyle = "#ffbe65";
        g.translate(X(time), y + 13);
        g.rotate(Math.PI / 4);
        g.fillRect(-5, -5, 10, 10);
        g.restore();
      }
    }
  }
  if (!graph && p.audio && 26*(rowCount+1)<=rowOffset+H) {
    const y = 26 * (rowCount + 1);
    g.fillText(p.audio.name, 12, y + 17, 125);
    g.fillStyle = "#8299aa";
    const pixel = Math.max(1, X(20) - 145);
    for (let i = 0; i < p.audio.wave.length && i * 20 < p.duration; i++) {
      const a = p.audio.wave[i] / 23;
      g.fillRect(X(i * 20), y + 13 - a, pixel, 2 * a);
    }
    g.fillStyle = "#c5ccd3";
    for (const time of p.audio.beats) g.fillRect(X(time), y, 1, 5);
  }
  for (const scene of p.scenes || []) {
    g.fillStyle = "#c3ad89";
    g.fillRect(X(scene.start), 0, 1, H);
    g.fillStyle = "rgba(190,180,160,.12)";
    g.fillRect(X(scene.start - scene.fade / 2), 0, X(scene.fade) - 145, H);
  }

}
timeline.onpointerdown = (e) => {
  play = false;
  if(e.button===2)return;
  const row = [p.camera, ...p.layers][Math.floor((e.offsetY+rowOffset) / 26) - 1];
  if (!graph && row) {
    if(!e.ctrlKey&&!e.metaKey&&!row.locked&&e.offsetX>=145){
      const hit=Object.values(row.tracks).flat().concat(row.maskKeys||[]).find(k=>Math.abs(145+(timeline.width-155)*k.time/p.duration-e.offsetX)<7);
      if(hit){
        const times=picked.get(row.id)?.has(hit.time)?new Map(picked):new Map([[row.id,new Set([hit.time])]]);
        const start=e.clientX;
        id=row.id;multi.clear();points=[];t=hit.time;refresh();
        window.onpointermove=ev=>{
          t=Math.max(0,Math.min(p.duration,hit.time+Math.round((ev.clientX-start)*p.duration/(timeline.width-155))));
          if(prefs.timelineSnap&&!ev.altKey){
            const candidates=[...(p.markers||[]).map(m=>m.time),...(p.audio?.beats||[]),...Object.values(row.tracks).flat().concat(row.maskKeys||[]).filter(k=>!times.get(row.id)?.has(k.time)).map(k=>k.time)];
            const snap=candidates.find(ms=>ms<=p.duration&&Math.abs(ms-t)* (timeline.width-155)/p.duration<5);
            if(snap!=null)t=snap;
          }
          queueDraw();
        };
        window.onpointercancel=()=>{window.onpointermove=window.onpointerup=window.onpointercancel=null;t=hit.time;refresh()};
        window.onpointerup=()=>{
          window.onpointermove=window.onpointerup=window.onpointercancel=null;
          const dest=t;t=hit.time;
          if(dest!==t)try{change(()=>{retime(p,times,dest-t,false);t=dest;picked.clear()})}catch(err){alert(err.message)}
        };
        return;
      }
    }
    if ((e.ctrlKey || e.metaKey) && e.offsetX >= 145) {
      const k = Object.values(row.tracks).flat().concat(row.maskKeys||[]).find(k => Math.abs(145 + (timeline.width - 155) * k.time / p.duration - e.offsetX) < 8);
      if (k) {
        const times = picked.get(row.id) || new Set();
        if (times.has(k.time)) times.delete(k.time); else times.add(k.time);
        if (times.size) picked.set(row.id, times); else picked.delete(row.id);
        refresh(); return;
      }
    }
    multi.clear(); id = row.id;
    points = [];
  }
  if (e.offsetX < 145) {
    refresh();
    return;
  }
  if (graph && speedGraph && current()) {
    const n = current(), track = n.tracks[prop] || [];
    const at = (e.offsetX - 145) * p.duration / (timeline.width - 155);
    const i = track.findIndex((a, i) => a.time <= at && at < track[i + 1]?.time);
    if (i >= 0) {
      const f = (at - track[i].time) / (track[i + 1].time - track[i].time);
      const y = Math.min(1, Math.max(0, 1 - e.offsetY / timeline.height));
      change(() => {
        const k = track[i], curve = Array.isArray(k.easing) ? [...k.easing] : [.33, .33, .67, .67];
        curve[f < .5 ? 1 : 3] = f < .5 ? y : 1 - y;
        k.easing = curve; t = k.time;
      });
      return;
    }
  }
  if (graph && !speedGraph && current()) {
    const keys = current().tracks[prop] || [],
      values = keys.map((k) => k.value);
    const low = Math.min(0, ...values),
      high = Math.max(1, ...values);
    const H = timeline.height,
      W = timeline.width;
    const hit = keys.find(
      (k) =>
        Math.abs(145 + ((W - 155) * k.time) / p.duration - e.offsetX) < 8 &&
        Math.abs(
          H - 17 - ((H - 55) * (k.value - low)) / (high - low) - e.offsetY,
        ) < 8,
    );
    if (hit && !current().locked && !(current().shapeLock && ["scale", "bend"].includes(prop))) {
      const before = snapshot(),
        start = e.clientY,
        base = hit.value;
      t = hit.time;
      window.onpointermove = (ev) => {
        const value = base + ((start - ev.clientY) * (high - low)) / (H - 55);
        hit.value =
          prop === "scale"
            ? Math.max(0.01, value)
            : prop === "opacity"
              ? Math.max(0, Math.min(100, value))
              : value;
        timelineDirty=true;
        if(prop.startsWith("fx:"))hit.value=val(current(),t,prop);
        if (prop === "rotation" && current().limits) hit.value = val(current(), t, prop);
        draw();
      };
      window.onpointercancel = () => {
        window.onpointermove=window.onpointerup=window.onpointercancel=null;
        restore(before);
      };
      window.onpointerup = () => {
        window.onpointermove=window.onpointerup=window.onpointercancel=null;
        record(before);
        refresh();if(hit.value!==base)progress("graph");
      };
      return;
    }
  }
  // Snapshot snap targets once per drag and paint only the latest pointer sample.
  const snaps=prefs.timelineSnap?Object.values(current()?.tracks||{}).flat():null;
  const adapt=previewController();
  const seek = x => {
    const width=Math.max(1,timeline.width-155);
    const raw=Math.max(0,Math.min(p.duration,
      (x-timeline.getBoundingClientRect().left-145)*p.duration/width));
    const close=k=>Math.abs(k.time-raw)<6*p.duration/width;
    const snap=snaps&&(p.markers?.find(close)??snaps.find(close));
    t=snap?.time??Math.round(raw);
  };
  let request=null,latest=e.clientX;
  rangeJob++;
  previewLevel=0;
  seek(latest);
  draw();
  window.onpointermove = ev => {
    latest=ev.clientX;
    request??=requestAnimationFrame(now=>{
      request=null;
      seek(latest);
      scrubbing=true;
      const start=performance.now();
      draw();
      if(prefs.resolution===0&&mode!=="Masking")adapt(performance.now()-start,now);
    });
  };
  const finish = ev => {
    if(request!==null)cancelAnimationFrame(request);
    window.removeEventListener("blur",finish);
    window.onpointermove=window.onpointerup=window.onpointercancel=null;
    scrubbing=false;
    previewLevel=0;
    seek(ev?.type==="pointerup"?ev.clientX:latest);
    refresh();
  };
  window.onpointerup=window.onpointercancel=finish;
  window.addEventListener("blur",finish);
};
function eventPoint(e,canvas=view){
  if(e.clientX==null||!canvas.getBoundingClientRect)return [e.offsetX,e.offsetY];
  const r=canvas.getBoundingClientRect();
  return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];
}
view.onwheel = (e) => {
  if(finishStroke)return;
  e.preventDefault();
  const old = zoom,[x,y]=eventPoint(e);
  zoom = Math.max(.1, Math.min(150, zoom * Math.exp(-e.deltaY * .001)));
  pan = pan.map((v, i) => v + (1 - zoom / old) * ((i ? y - view.height / 2 : x - view.width / 2) - v));
  queueDraw();
};
// Keep hover feedback independent of the full-resolution selection and timeline.
const cursorLayer=element($("primary"),"canvas","","cursorGuide");
cursorLayer.hidden=true;
let hoverFrame,hoverPoint;
function clearGuide(){
  hoverPoint=null;cursorLayer.hidden=true;
}
view.onpointerleave=clearGuide;
view.addEventListener?.("pointermove",e=>{
  if(mode!=="Masking"||view.onpointermove||tool==="Pan"||play||!current()?.src)return clearGuide();
  hoverPoint=eventPoint(e);
  hoverFrame??=requestAnimationFrame(()=>{
    hoverFrame=null;
    if(!hoverPoint||mode!=="Masking"||view.onpointermove)return;
    const brush=["Brush","Eraser","Clone","Paint"].includes(maskTool);
    const pen=["Polygon","Bézier"].includes(maskTool);
    if(!brush&&!pen)return clearGuide();
    const l=current(),im=l?.src&&source(l);
    if(!im)return clearGuide();
    const m=pose(p,l,t).m;
    const screen=(x,y)=>point(matrix,...point(m,x,y));
    let cursor=hoverPoint;
    if(pen&&snapEdges){
      const local=point(inverse(m),...point(inverse(matrix),...cursor));
      cursor=screen(...snap(edges(im),local,magnetRadius,false,snapSensitivity));
    }
    if(cursorLayer.width!==view.width)cursorLayer.width=view.width;
    if(cursorLayer.height!==view.height)cursorLayer.height=view.height;
    cursorLayer.hidden=false;
    const ctx=cursorLayer.getContext("2d");
    ctx.clearRect(0,0,view.width,view.height);
    const radius=brush?Math.max(1,settings.size*matrix[0]*Math.hypot(m[0],m[1])/2):4;
    ctx.beginPath();ctx.arc(...cursor,radius,0,2*Math.PI);
    if(pen&&points.length){
      const [x,y,a=0,b=0]=points.at(-1);
      ctx.moveTo(...screen(x,y));
      ctx.bezierCurveTo(...screen(x+a,y+b),...cursor,...cursor);
    }
    ctx.strokeStyle="#121923";ctx.lineWidth=3;ctx.stroke();
    ctx.strokeStyle="#c4e7ff";ctx.lineWidth=1;ctx.stroke();
  });
});

view.onpointerdown = (e) => {
  clearGuide();
  if(e.button===2||finishStroke||view.onpointermove)return;
  if(maskBusy&&!(maskWrite?.brush&&maskWrite.layer===current()&&["Brush","Eraser"].includes(maskTool)))return;
  if(pendingFrame!=null)draw();
  play=false;
  const l = current(),
    [x,y]=eventPoint(e),
    at = point(inverse(matrix), x, y);
  view.setPointerCapture(e.pointerId);
  if (tool === "Pan" || e.button === 1) {
    const [a, b] = pan;
    cancelGesture=()=>{pan=[a,b]};
    view.onpointermove = (e) => {
      const [u,v]=eventPoint(e);pan=[a+u-x,b+v-y];
      queueDraw();
    };
    return;
  }
  if (!l || l.locked) return;
  if (mode === "Masking") {
    if (l.src) beginMask(l, e);
    return;
  }
  if(mode==="VFX"){
    if(placePoint(p,l,t,at,change))view.style.cursor="";
    return;
  }
  if(mode==="Character")return;
  const currentPose=framePose(p,t);
  if (mode === "Rigging") {
    if(rigTool==="Pin")return pinDrag(l,at);
    if (rigTool !== "Pivot") {
      const before = snapshot(), center = point(currentPose(l).m, l.px, l.py);
      cancelGesture=()=>restore(before);
      const angle = pt => Math.atan2(pt[1] - center[1], pt[0] - center[0]);
      let previous=angle(at),moved=false;
      view.onpointermove = ev => {
        const target = point(inverse(matrix),...eventPoint(ev));
        try {
          if (rigTool === "IK") solve(p, l, t, target);
          else {
            const next=angle(target);
            key(l,t,"rotation",val(l,t,"rotation")+signedAngle(next-previous)*180/Math.PI);
            previous=next;
          }
          moved=true;
          timelineDirty=true;queueDraw();
        } catch (err) { view.onpointermove = null; finishStroke = null; restore(before); alert(err.message) }
      };
      finishStroke = () => { if(moved)record(before) };
      return;
    }
    const [u,v]=point(inverse(currentPose(l).m),...at);
    change(()=>movePivot(l,Math.round(u),Math.round(v),t));progress("pivot");
    return;
  }
  const selected = multi.size && l !== p.camera ? group() : [l];
  if (selected.some(n => n.locked)) { alert("Unlock the group before moving"); return }
  const moving = selected.filter(n => !ancestors(p, n).slice(0, -1).some(a => selected.includes(a))).map(n => {
    return { n, x: val(n, t, "x"), y: val(n, t, "y"), m: inverse(parentMatrix(p,n,currentPose)) };
  });
  const s = snapshot();
  let moved = false;
  cancelGesture=()=>{if(moved)restore(s)};
  finishStroke=()=>{if(moved)record(s)};
  view.onpointermove = (e) => {
    if (!moved) {
      timelineDirty=true;moved = true;
    }
    const [dx,dy]=eventPoint(e);
    for (const part of moving) {
      const { m, n } = part;
      const [u, v] = point(m, (dx-x)/matrix[0], (dy-y)/matrix[0]);
      key(n, t, "x", part.x + u - m[4], ease);
      key(n, t, "y", part.y + v - m[5], ease);
    }
    if(graph)timelineDirty=true;
    queueDraw();
  };
};
view.onpointercancel=()=>{
  const rollback=cancelGesture;
  cancelGesture=finishStroke=strokeCanvas=view.onpointermove=null;
  painting=false;
  rollback?.();
  queueDraw();
};
view.onlostpointercapture = () => {
  const done = finishStroke; finishStroke=cancelGesture=null;
  view.onpointermove=null;
  try{
    const task=done?.();
    if(mode!=="Masking")refresh();
    return task?.catch(err=>alert(err.message));
  }catch(err){alert(err.message);refresh()}
};
for (const [side, k] of [
  ["west", "left"],
  ["east", "right"],
  ["south", "bottom"],
])
  $(side).onpointerdown = () => {
    window.onpointermove = (e) =>
      document.body.style.setProperty(
        "--" + k,
        Math.max(
          0,
          Math.min(
            k === "bottom" ? innerHeight * 0.65 : innerWidth * 0.36,
            k === "bottom"
              ? innerHeight - e.clientY
              : k === "left"
                ? e.clientX
                : innerWidth - e.clientX,
          ),
        ) + "px",
      );
    window.onpointerup = () => {
      window.onpointermove = null;
      window.onpointerup = null;
    };
  };
window.onkeydown = (e) => {
  if(atHome)return;
  if (maskBusy||finishStroke || ["INPUT", "SELECT"].includes(e.target.tagName)) return;
  if (dialog.open) return;
  if(e.key==="Escape"&&!pop.hidden){pop.hidden=true;return}
  if(saving&&chord(e)==="ctrl+s"){e.preventDefault();return}
  const hot=chord(e);
  if(hot==="ctrl+shift+s"){e.preventDefault();saveProject(true).catch(err=>alert(err.message));return}
  const label=Object.keys(layerKeys).find(k=>k!=="Add Keyframe"&&layerKeys[k].toLowerCase()===hot);
  if(label||hot==="delete"&&layerFocus){
    const fn=Object.assign({},...layerActions())[label||"Delete"];
    if(fn){e.preventDefault();Promise.resolve().then(fn).catch(err=>alert(err.message));return}
    if(hot==="delete")return;
  }
  const action = Object.keys(shortcuts).find(name => shortcuts[name] === chord(e));
  const fn = commands[action] || (e.key === "Enter" && mode === "Masking" && points.length>=2 && e.target.tagName!=="BUTTON" ? finishPath : e.key === "Escape" ? () => { points = []; pop.hidden = true; multi.clear(); picked.clear(); refresh() } : null);
  if (fn) {
    e.preventDefault();
    Promise.resolve().then(fn).catch(err => alert(err.message));
  }
};
applyPrefs();
if(atHome){
  showHome=createHome({enter,open:openProject,images:files=>load(files,true),poster,tools:maskTools,clear:releaseResources,settings:applySettings,
    shortcuts:shortcutPanel,panel,recover:()=>browse("history"),practice});
  showHome();
  window.addEventListener("beforeunload",e=>{
    if(!atHome&&(dirty()||saving)){e.preventDefault();e.returnValue=""}
  });
}else refresh();
const resizeObserver=new ResizeObserver(queueDraw);
resizeObserver.observe(stage);resizeObserver.observe($("tracks"));

// Commands operate on the same in-memory scene and history as pointer edits.
let pendingEdit;
function liveStatus() {
  return {
    mode,
    time: t,
    playing: play,
    duration: p.duration,
    width: p.w,
    height: p.h,
    fps: p.fps,
    layers: p.layers.length,
    selected:
      id === p.camera.id ? "camera" : p.layers.findIndex((l) => l.id === id),
    name: current()?.name,
    scenes: p.scenes,
    undo: undo.length,
    redo: redo.length,
  };
}
async function control(cmd, args = [], payload) {
  if(cmd==="status")return {...liveStatus(),home:atHome,dirty:dirty(),project:documentProject().name,compPath};
  if(atHome&&cmd!=="open")throw Error("Open a project first");
  if(cmd==="open"&&document.body){
    if(!atHome&&dirty())throw Error("Save changes before opening another project");
    enter(payload,null,true);return liveStatus();
  }
  if(cmd==="composition"){
    if(maskBusy||finishStroke||points.length||window.onpointermove)throw Error("Finish the current edit first");
    if(args[0]==="parent")navigateComposition(compPath.slice(0,-1));
    else{
      const n=p.layers[+args[0]];
      if(!n?.comp)throw Error("Choose a composition layer");
      navigateComposition([...compPath,n.id]);
    }
    return liveStatus();
  }
  if (cmd === "list")
    return p.layers.map(({ id, name, parent, bind, tracks, src, px, py, box, mask, selection, proposal, locked, limits, safe }, index) => ({
      px, py, bind, box, limits, safe: !!safe, masked: !!mask, selection: !!selection, proposal, locked,
      index,
      id,
      name,
      parent,
      kind: src ? "image" : p.layers[index].comp?"composition":"bone",
      tracks,
    }));
  if (cmd === "canvas") {
    await Promise.all([...cache.values()].map((im) => im.decode?.()));
    draw();
    return view.toDataURL("image/png");
  }
  if(cmd==="snapshot"&&(maskBusy||finishStroke))throw Error("Finish the mask before requesting a snapshot");
  if(cmd==="snapshot"&&args[0]==="save"&&compPath.length&&!points.length)return {project:documentProject(),time:t};
  if (cmd === "snapshot") {
    if(points.length&&args[0]==="save")throw Error("Finish the open path before saving");
    const token = crypto.randomUUID();
    pendingEdit = { token, version:editVersion(), before: JSON.stringify(p) };
    return { token, project: characters.handles(args[0])?undefined:p, time: t };
  }
  if (
    maskBusy||finishStroke || view.onpointermove ||
    window.onpointermove ||
    ["INPUT", "SELECT"].includes(document.activeElement?.tagName)
  )
    throw Error("Editor busy. Finish editing first.");
  if(characters.handles(cmd)){
    if(points.length||!pendingEdit||args[0]!==pendingEdit.token||pendingEdit.version!==editVersion()||
        JSON.stringify(p)!==pendingEdit.before)throw Error("Scene changed. Read status and retry.");
    pendingEdit=null;
    return characters.run(cmd,args.slice(1),payload);
  }
  const [arg] = args;
  switch (cmd) {
    case "commit":
    case "open": {
      if (
        cmd === "commit" &&
        (!pendingEdit ||
          arg !== pendingEdit.token || pendingEdit.version!==editVersion() ||
          points.length || JSON.stringify(p) !== pendingEdit.before)
      )
        throw Error("Scene changed. Read status and retry.");
      pendingEdit = null;
      validate(payload);
      const fresh = cmd === "open" || args[1] === true || !p.layers.length;
      change(() => {
        if(compPath.length&&!fresh){
          const parent=compPath.slice(0,-1).reduce((q,k)=>q.layers.find(n=>n.id===k).comp,root);
          parent.layers.find(n=>n.id===compPath.at(-1)).comp=payload;
        }else if(fresh){compPath=[];root=null}
        p = payload;
        points = [];
        if (fresh || !current())
          id = p.layers.find((l) => l.src)?.id ?? p.layers[0]?.id;
        t = fresh ? 0 : Math.min(t, p.duration);
        const target=String(args[3]).startsWith("@")?p.layers.find(n=>n.id===args[3].slice(1)):p.layers[+args[3]];
        const proposed=fresh?p.layers.find(n=>n.draftCurve?.codex):["trace","propose","suggest"].includes(args[2])?target:null;
        if(proposed){
          chooseNodes([proposed]);mode=args[2]==="suggest"?"Rigging":"Masking";
          pinned=true;display="Image";tool="Move";isolation="All";
        }
      }, cmd === "open" || args[1] === true);
      if (fresh) fit();
      break;
    }
    case "play":
    case "pause":
      if (play !== (cmd === "play")) playback();
      break;
    case "seek":
      if (!Number.isInteger(+arg) || +arg < 0 || +arg > p.duration)
        throw Error("Invalid playhead time");
      play = false;
      t = +arg;
      refresh();
      break;
    case "fit":
      fit();
      break;
    case "select": {
      const l = arg === "camera" ? p.camera : String(arg).startsWith("@") ? p.layers.find(n=>n.id===arg.slice(1)) : p.layers[+arg];
      if (!l) throw Error("Unknown layer");
      select(l);
      break;
    }
    case "mode":
      if (!["Masking", "Character", "Rigging", "Animation", "VFX", "Compositing"].includes(arg))
        throw Error("Invalid mode");
      mode = arg;
      points = [];
      if (mode === "Compositing") id = p.camera.id;
      else if (current() === p.camera) id = p.layers[0]?.id;
      refresh();
      break;
    case "undo":
      history(undo, redo);
      break;
    case "redo":
      history(redo, undo);
      break;
    default:
      throw Error("Unsupported control command");
  }
  return liveStatus();
}
if (window.desktop || window.showDirectoryPicker)
  connectControl(element($("menus"), "button", "Connect Codex"), control);
