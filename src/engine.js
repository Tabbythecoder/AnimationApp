import { parameter, ranges, checkEffects } from "./vfx-model.js";
import { validateCharacters } from "./character-data.js";
import { interpolateTrack } from "../upstream/stretchystudio/src/renderer/animationEngine.js";
import { copyState } from "./raster-data.js";
import {
  matchTag,
  analyzeGroups,
  estimateSkeletonFromBounds,
  buildArmatureNodes,
} from "../upstream/stretchystudio/src/io/armatureOrganizer.js";

import {
  computeWorldMatrices,
  computeEffectiveProps,
} from "../upstream/stretchystudio/src/renderer/transforms.js";
export const defaults = {
  x: 0,
  y: 0,
  rotation: 0,
  scale: 100,
  opacity: 100,
  bend: 0,
  pinX:0,pinY:0,
};
export const easings = [
  "ease-both",
  "linear",
  "ease-in",
  "ease-out",
  "stepped",
];
export const uid = () => crypto.randomUUID();
export const layer = (name, px, py) => ({
  id: uid(),
  name,
  px,
  py,
  parent: null,
  tracks: {},
  hidden: false,
});
export function project(w = 1920, h = 1080) {
  return {
    version: 1,
    w,
    h,
    duration: 5000,
    fps: 30,
    height: 1080,
    layers: [],
    camera: layer("Camera", w / 2, h / 2),
  };
}
function validEase(e) {
  return easings.includes(e) || Array.isArray(e) && e.length === 4 && e.every(v => Number.isFinite(v) && v >= 0 && v <= 1);
}
function constrained(l, k, v) {
  if(k.startsWith("fx:")){
    const binding=parameter(l,k);
    if(!binding)return 0;
    const [,lo,hi]=ranges[binding.k];
    return Math.max(lo,Math.min(hi,v??binding.f.values[binding.k]));
  }
  if (k === "scale" && l.safe) return l.safe.scale;
  if (k === "rotation" && l.limits) return Math.max(l.limits[0], Math.min(l.limits[1], v));
  return v;
}
// Avoid rescanning megabytes of immutable image data for every key/anchor.
// Weak keys ensure a closed project is collectible; a changed URL is rechecked.
const verifiedImages = new WeakMap();
function validImages(l) {
  const sources = [l.src,l.selection,l.mask,l.maskSource,l.original?.src,l.curve?.base,l.draftCurve?.base];
  const previous = verifiedImages.get(l);
  for(let i=0;i<sources.length;i++){
    const src=sources[i];
    if(src==null||previous?.[i]===src)continue;
    if(typeof src!=="string"||!/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(src))return false;
  }
  verifiedImages.set(l,sources);
  return true;
}
export function validate(p,depth=0) {
  if (
    p.version !== 1 ||
    ![p.w, p.h, p.duration].every(
      (x) => Number.isInteger(x) && x > 0 && x <= 600000,
    ) ||
    p.w * p.h > 64000000 ||
    p.quality!=null&&(!Number.isInteger(p.quality)||p.quality<0||p.quality>40)||
    p.codec!=null&&!["H.264","H.265"].includes(p.codec)||
    depth>12||p.name!=null&&typeof p.name!=="string"||
    p.background!=null&&!/^#[a-f0-9]{6}$/i.test(p.background)||
    p.workArea&&(!Array.isArray(p.workArea)||p.workArea.length!==2||!p.workArea.every(Number.isInteger)||p.workArea[0]<0||p.workArea[1]>p.duration||p.workArea[0]>=p.workArea[1])||
    p.markers&&(!Array.isArray(p.markers)||p.markers.some(m=>typeof m.name!=="string"||!Number.isInteger(m.time)||m.time<0||m.time>p.duration))||
    p.audio?.volume!=null&&!(Number.isFinite(p.audio.volume)&&p.audio.volume>=0&&p.audio.volume<=1)||
    ![24,25,30,48,50,60].includes(p.fps) ||
    ![720,1080, 1440, 2160].includes(p.height)
  )
    throw Error("Invalid scene");
  if (
    p.audio &&
    (!/^data:audio\/(mpeg|wav|ogg|mp4);base64,[a-zA-Z0-9+/=]+$/.test(
      p.audio.src,
    ) ||
      typeof p.audio.name !== "string" ||
      ![p.audio.wave, p.audio.beats].every(
        (a) =>
          Array.isArray(a) && a.every((v) => Number.isInteger(v) && v >= 0),
      ))
  )
    throw Error("Invalid soundtrack");
  if(!Array.isArray(p.layers)||!p.camera||p.camera.parent)throw Error("Invalid camera or layers");
  const ids = new Set();
  for (const l of [...p.layers, p.camera]) {
    if(l.comp)validate(l.comp,depth+1);
    checkEffects(l);
    if (
      l.comp&&l.src||
      l.blend&&!["normal","multiply","screen","overlay","darken","lighten"].includes(l.blend)||
      l.offset!=null&&!Number.isFinite(l.offset)||
      l.rate!=null&&(!Number.isFinite(l.rate)||l.rate<=0)||
      l.depth!=null&&(!Number.isFinite(l.depth)||Math.abs(l.depth)>3)||
      l.pin&&(!Number.isFinite(l.pin.y)||!Number.isFinite(l.pin.x)||!(l.pin.radius>=2&&l.pin.radius<=8192))||
      l.maskKeys&&(!Array.isArray(l.maskKeys)||l.maskKeys.some((k,i)=>!validImages(k)||!k.src||!k.mask||!k.maskSource||!Number.isInteger(k.time)||k.time<0||i&&k.time<=l.maskKeys[i-1].time))||
      !Number.isInteger(l.inPoint??0)||!Number.isInteger(l.outPoint??p.duration)||(l.inPoint??0)<0||(l.outPoint??p.duration)<=(l.inPoint??0)||
      (l.mesh &&
        (!l.src ||
          !Number.isInteger(l.box?.height) ||
          l.box.height < 1 ||
          !Number.isInteger(l.box.y))) ||
      (l.safe && (!Number.isFinite(l.safe.scale) || l.safe.scale <= 0 || !l.shapeLock || l.mesh || !l.limits)) ||
      (l.limits && (!Array.isArray(l.limits) || l.limits.length !== 2 || !l.limits.every(Number.isFinite) || l.limits[0] > l.limits[1])) ||
      [l.curve, l.draftCurve].some(curve => curve && (!Array.isArray(curve.points) || curve.points.some(pt => !Array.isArray(pt) || ![2, 4].includes(pt.length) || !pt.every(Number.isFinite)))) ||
      (l.proposal && (!Array.isArray(l.proposal) || l.proposal.length !== 2 || !l.proposal.every(Number.isFinite))) ||
      !validImages(l) ||
      (l.bind!=null&&!validBind(l.bind)) ||
      typeof l.name !== "string" ||
      typeof l.id !== "string" || !l.id ||
      ids.has(l.id) ||
      ![l.px, l.py].every(Number.isFinite) || !l.tracks || typeof l.tracks!=="object"
    )
      throw Error("Invalid layer");
    ids.add(l.id);
    for (const [k, track] of Object.entries(l.tracks)) {
      if ((!Object.hasOwn(defaults, k) && !parameter(l,k)) || !Array.isArray(track))
        throw Error("Invalid track");
      track.forEach(({ value, time, easing }, i) => {
        if (
          !Number.isFinite(value) ||
          !(time >= 0 && Number.isInteger(time)) ||
          !validEase(easing) ||
          (i && time <= track[i - 1].time) ||
          (k === "scale" && value <= 0)
        )
          throw Error("Invalid key");
      });
    }
  }
  validateCharacters(p,validImages);
  validateHierarchy(p);
  if (p.scenes) {
    if (
      !Array.isArray(p.scenes) ||
      p.scenes[0]?.start !== 0 ||
      new Set(p.scenes.map((s) => s.id)).size !== p.scenes.length
    )
      throw Error("Invalid scene sequence");
    p.scenes.forEach(({ id, start, fade }, i) => {
      if (
        !p.layers.some((l) => l.id === id && !l.parent && !l.src) ||
        !Number.isInteger(start) ||
        start >= p.duration ||
        !Number.isInteger(fade) ||
        fade < 0 ||
        (i && start <= p.scenes[i - 1].start) ||
        fade >
        2 *
        Math.min(
          start - (p.scenes[i - 1]?.start ?? 0),
          (p.scenes[i + 1]?.start ?? p.duration) - start,
        )
      )
        throw Error("Invalid scene boundary or fade length");
    });
  }
  return p;
}
// Each link is visited once, including on unsorted projects.
function validateHierarchy(p) {
  const layers=new Map(p.layers.map(l=>[l.id,l]));
  const done=new Set();
  for(const start of p.layers){
    if(done.has(start))continue;
    let n=start;
    const path=new Set();
    while(n&&!done.has(n)){
      if(path.has(n))throw Error("Invalid parent or cycle");
      path.add(n);
      if(!n.parent)break;
      n=layers.get(n.parent);
      if(!n)throw Error("Invalid parent or cycle");
    }
    for(const item of path)done.add(item);
  }
}
export function ancestors(p, l) {
  const list = [l];
  while (l.parent) {
    l = p.layers.find((n) => n.id === l.parent);
    if (!l || list.includes(l)) throw Error("Invalid parent or cycle");
    list.unshift(l);
  }
  return list;
}
export function key(l, t, k, v, e) {
  if (
    (!Object.hasOwn(defaults, k) && !parameter(l,k)) ||
    !Number.isFinite(v) ||
    !Number.isInteger(t) ||
    t < 0 ||
    (e && !validEase(e))
  )
    throw Error("Invalid key");
  if (k === "scale" && v <= 0) throw Error("Scale must be positive");
  const track = (l.tracks[k] ??= []);
  // Preserve order and easing while dragging a key. Appending a preset is
  // constant time per key instead of sorting the entire growing track.
  const value=constrained(l,k,v);
  if(!track.length||track.at(-1).time<t){
    track.push({time:t,value,easing:e??"ease-both"});
    return;
  }
  let lo=0,hi=track.length-1;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(track[mid].time<t)lo=mid+1;else hi=mid;
  }
  if(track[lo].time===t){
    track[lo].value=value;
    if(e)track[lo].easing=e;
  }else track.splice(lo,0,{time:t,value,easing:e??"ease-both"});
}
export const val = (l, t, k) => constrained(l, k, interpolateTrack(l.tracks[k], t) ?? defaults[k]);
export const identity = [1, 0, 0, 1, 0, 0];
export function mul([a, b, c, d, x, y], [e, f, g, h, u, v]) {
  return [
    a * e + c * f,
    b * e + d * f,
    a * g + c * h,
    b * g + d * h,
    a * u + c * v + x,
    b * u + d * v + y,
  ];
}
export const point = ([a, b, c, d, x, y], u, v) => [
  a * u + c * v + x,
  b * u + d * v + y,
];
export function inverse([a, b, c, d, x, y]) {
  const det = a * d - b * c;
  if (!Number.isFinite(det)||det===0)throw Error("Transform is not invertible");
  return [
    d / det,
    -b / det,
    -c / det,
    a / det,
    (c * y - d * x) / det,
    (b * x - a * y) / det,
  ];
}

// A bind transform maps the layer's keys into its parent's coordinate
// system. It only admits translation, rotation and uniform (rigid) scale.
function validBind(m){
  return Array.isArray(m)&&m.length===6&&m.every(Number.isFinite)&&
    m[0]===m[3]&&m[1]===-m[2]&&Math.hypot(m[0],m[1])>0;
}
function setBind(l,[a,b,,,x,y]){
  const bind=[a,b,-b,a,x,y];
  if(!validBind(bind))throw Error("Invalid bind transform");
  if(bind.every((v,i)=>Math.abs(v-identity[i])<1e-10))delete l.bind;
  else l.bind=bind;
}
export function parentMatrix(p,l,at){
  const world=l===p.camera?identity:at(p.layers.find(n=>n.id===l.parent)||p.camera).m;
  return l.bind?mul(world,l.bind):world;
}
export function reparent(p,l,parentId,t=0){
  if(l.locked)throw Error("Unlock "+l.name+" first");
  if(!Number.isFinite(t)||t<0||t>p.duration)throw Error("Invalid bind time");
  if(!p.layers.includes(l)||p.scenes?.some(s=>s.id===l.id))throw Error("Cannot reparent a camera");
  const root=p.scenes&&ancestors(p,l)[0];
  const next=parentId||root?.id||null;
  if(l.parent===next)return;
  const parent=next?p.layers.find(n=>n.id===next):p.camera;
  if(!parent)throw Error("Unknown parent");
  const chain=ancestors(p,parent);
  if(chain.includes(l))throw Error("Invalid parent or cycle");
  if(root&&chain[0]!==root)throw Error("Parent belongs to another scene");
  const at=framePose(p,t);
  setBind(l,mul(inverse(at(parent).m),parentMatrix(p,l,at)));
  l.parent=next;
}
// Changing the centre changes the translation by (I - RS) deltaPivot.
// Cancel it at the playhead, without inserting keys or shifting descendants.
export function movePivot(l,x,y,t=0){
  if(l.locked)throw Error("Unlock "+l.name+" first");
  if(![x,y,t].every(Number.isFinite)||t<0)throw Error("Invalid pivot or time");
  const angle=val(l,t,"rotation")*Math.PI/180,scale=val(l,t,"scale")/100;
  const a=scale*Math.cos(angle),b=scale*Math.sin(angle);
  const dx=l.px-x,dy=l.py-y;
  setBind(l,mul(l.bind||identity,[1,0,0,1,(1-a)*dx+b*dy,(1-a)*dy-b*dx]));
  l.px=x;l.py=y;
  delete l.proposal;
}
export function framePose(p, t) {
  const active = sceneAt(p, t);
  const sceneIds=p.scenes&&new Set(p.scenes.map(s=>s.id));
  const nodes = [p.camera, ...p.layers].map((l) => {
    const get = (k) => val(l, t, k);
    let s=get("scale")/100,x=get("x"),y=get("y"),rotation=get("rotation");
    // Compose bind * local in Stretchy's native pivot representation.
    if(l.bind){
      const [u,v]=point(l.bind,x+l.px,y+l.py);
      x=u-l.px;y=v-l.py;
      s*=Math.hypot(l.bind[0],l.bind[1]);
      rotation+=Math.atan2(l.bind[1],l.bind[0])*180/Math.PI;
    }
    return {
      id: l.id,
      parent: l === p.camera ? null : (l.parent ?? p.camera.id),
      visible:
        !l.hidden && t>=(l.inPoint??0) && (l.outPoint==null||t<l.outPoint) &&
        (!sceneIds?.has(l.id) || active?.id === l.id),
      opacity: Math.min(1, Math.max(0, get("opacity") / 100)),
      transform: {
        x,y,
        pivotX: l.px,
        pivotY: l.py,
        rotation,
        scaleX: s,
        scaleY: s,
      },
    };
  });
  const world = computeWorldMatrices(nodes),
    { visMap, opMap } = computeEffectiveProps(nodes);
  return (l) => {
    const m = world.get(l.id);
    const depth=l.depth||0;
    return {
      m: [m[0], m[1], m[3], m[4], m[6]+(depth?depth*val(p.camera,t,"x"):0), m[7]+(depth?depth*val(p.camera,t,"y"):0)],
      alpha: visMap.get(l.id) ? opMap.get(l.id) : 0,
    };
  };
}
export function pose(p, l, t) {
  return framePose(p, t)(l);
}
export function rig(p, time = 0) {
  const scene = sceneAt(p, time);
  const parts = p.layers.filter(
    (l) => l.src && (scene ? l.parent === scene.id : !l.parent) && !/^(background|bg)$/i.test(l.name),
  );
  if (!parts.length) throw Error("No unbound layers");
  const boxes = parts.map((l) => ({ ...l.box, name: l.name }));
  const sk = estimateSkeletonFromBounds(boxes, p.w, p.h);
  const groups = analyzeGroups(
    Object.fromEntries(parts.map((l) => [matchTag(l.name), l])),
  );
  const { groupDefs, assignments } = buildArmatureNodes(
    sk,
    groups,
    boxes,
    parts.map((l) => l.id),
    uid,
  );
  parts.forEach((l, i) => (l.parent = assignments.get(i).parentGroupId));
  p.layers.unshift(
    ...groupDefs.map((g) => ({
      ...layer(g.name, g.pivotX, g.pivotY),
      parent: g.parentId ?? scene?.id ?? null,
      id: g.id,
    })),
  );
}
export function preset(p, l, t, type, bpm = 120) {
  if (type === "Parallax") {
    const parts = p.layers.filter(n => n.src && !n.locked && !ancestors(p, n).slice(0, -1).some(a => a.src) && (!p.scenes || ancestors(p, n)[0].id === sceneAt(p, t).id));
    if (parts.length < 2) throw Error("Parallax needs two independent layers");
    parts.forEach((part, i) => {
      const base = val(part, t, "x");
      key(part, t, "x", base);
      key(part, Math.min(t + 1600, p.duration), "x", base - p.w * .09 * (1 - i / parts.length));
    });
    return;
  }
  if (["Pan", "Zoom"].includes(type)) l = p.camera;
  if (["Sweat", "Tear"].includes(type)) {
    const end = Math.min(t + 1100, p.duration);
    const y = val(l, t, "y");
    key(l, t, "y", y, "ease-in"); key(l, end, "y", y + p.h * (type === "Tear" ? .12 : .045));
    key(l, t, "opacity", 100); key(l, Math.round(t + (end - t) * .7), "opacity", 100); key(l, end, "opacity", 0);
    return;
  }
  const [k, delta, ms] = {
    Cloth: ["rotation", 3, 2100], Head: ["rotation", 12, 1400], Hand: ["rotation", -18, 850],
    Pan: ["x", -p.w * .12, 2000], Zoom: ["scale", 15, 1800],
    Anticipation: ["rotation", 15, 800], "Follow-through": ["rotation", 10, 900],
    Hair: ["rotation", 4, 1600],
    Breath: ["y", -p.h * 0.008, 3000],
    Blink: ["opacity", -100, 150],
    Beat: ["y", -p.h * 0.02, 60000 / bpm],
  }[type];
  const base = val(l, t, k);
  if (!(ms >= 60 && ms <= 600000)) throw Error("Invalid tempo");
  for (
    let i = 0;
    i <= (type === "Beat" ? Math.ceil((p.duration - t) / ms) : 0);
    i++
  ) {
    const pattern = {
      Anticipation: [[0, 0], [.25, -delta * .3], [1, delta]],
      "Follow-through": [[0, 0], [.55, delta * 1.25], [.8, delta * .9], [1, delta]],
      Cloth: [[0, 0], [.3, delta], [.72, -delta * .65], [1, 0]],
      Hand: [[0, 0], [.25, delta], [.7, -delta * .45], [1, 0]],
      Pan: [[0, 0], [1, delta]], Zoom: [[0, 0], [1, delta]]
    }[type] || [[0, 0], [.5, delta], [1, 0]];
    for (const [f, v] of pattern) {
      const at = Math.round(t + (i + f) * (type === "Beat" ? ms : Math.min(ms, p.duration - t)));
      if (at <= p.duration) key(l, at, k, base + v);
    }
  }
}

// Scene cameras retain local transforms. The new top-level camera covers the edit.
export function appendScene(p, source, fade = 0) {
  const q = validate(copyState(source));
  if (
    !p.layers.length ||
    !q.layers.length ||
    q.scenes ||
    p.w !== q.w ||
    p.h !== q.h
  )
    throw Error("Append a single scene with matching canvas dimensions");
  const start = p.duration;
  if (!p.scenes) {
    p.scenes = [];
    attachScene(p, p.layers, p.camera, 0, 0);
    p.scenes[0].note = p.note; delete p.note;
    p.camera = layer("Master camera", p.w / 2, p.h / 2);
  }
  const map = new Map([...q.layers, q.camera].map((l) => [l.id, uid()]));
  for (const l of [...q.layers, q.camera]) {
    l.id = map.get(l.id);
    if (l.parent) l.parent = map.get(l.parent);
    if (l.maskPartner) l.maskPartner = map.get(l.maskPartner);
    if(l.matte)l.matte=map.get(l.matte);
    for(const f of l.effects||[]){
      f.start+=start;f.end=Math.min(600000,f.end+start);
      if(f.anchor)f.anchor=map.get(f.anchor);
      if(f.maskId)f.maskId=map.get(f.maskId);
    }
    if(l.inPoint!=null)l.inPoint+=start;
    if(l.outPoint!=null)l.outPoint+=start;
    if(l.comp)l.offset=(l.offset||0)+start;
    for(const k of l.maskKeys||[])k.time+=start;
    for (const tr of Object.values(l.tracks))
      for (const k of tr) k.time += start;
  }
  p.layers.push(...q.layers);
  attachScene(p, q.layers, q.camera, start, fade);
  p.scenes.at(-1).note = q.note;
  p.duration += q.duration;
  validate(p);
  return start;
}
function attachScene(p, layers, camera, start, fade) {
  for (const n of layers) if (!n.parent) n.parent = camera.id;
  camera.name = "Scene " + (p.scenes.length + 1);
  p.layers.push(camera);
  p.scenes.push({ id: camera.id, start, fade });
}
export function sceneAt(p, t) {
  return p.scenes?.findLast((scene) => scene.start <= t);
}
export function fadeAt(p, t) {
  let black = 0;
  for (const scene of p.scenes || [])
    if (scene.fade)
      black = Math.max(black, 1 - (2 * Math.abs(scene.start - t)) / scene.fade);
  return black;
}
