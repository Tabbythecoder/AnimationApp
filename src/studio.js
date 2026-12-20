import { layer, ancestors, sceneAt, val, key, framePose, point, reparent, movePivot } from "./engine.js";

export function rigTemplate(p, parts) {
  return parts.map(n => ({
    name: n.name, bone: !n.src, parent: parts.findIndex(a => a.id === n.parent),
    limits: n.limits?.slice(),
    x: (n.px - (n.box?.x || 0)) / (n.box?.width || p.w),
    y: (n.py - (n.box?.y || 0)) / (n.box?.height || p.h)
  }));
}
export function applyRig(p, template, parts, t=0) {
  const unused = new Set(parts);
  const root=sceneAt(p,t)?.id??null;
  if(root&&parts.some(n=>n.id===root||ancestors(p,n)[0].id!==root))throw Error("Select parts from the same scene");
  const mapped = template.map(item => {
    const options = [...unused].filter(n => !n.src === item.bone);
    let n = options.find(a => a.name === item.name);
    if (!n && item.bone) { n = layer(item.name, 0, 0); n.parent=root;p.layers.push(n) }
    n ??= options[0];
    if (!n) throw Error("Select one target for each artwork layer in the template");
    unused.delete(n);
    return n;
  });
  // Detach before remapping: a valid template can reverse an existing link.
  for(const n of mapped)reparent(p,n,root,t);
  template.forEach((item, i) => {
    const n = mapped[i];
    movePivot(n,Math.round((n.box?.x || 0) + item.x * (n.box?.width || p.w)),
      Math.round((n.box?.y || 0) + item.y * (n.box?.height || p.h)),t);
    n.limits = item.limits?.slice() ?? (n.safe ? n.limits : undefined);
  });
  template.forEach((item,i)=>reparent(p,mapped[i],mapped[item.parent]?.id??root,t));
}
export function reorder(p, from, to) {
  const order = p.scenes.slice(), starts = new Map(order.map((s, i) => [s.id, { at: s.start, duration: (order[i + 1]?.start ?? p.duration) - s.start }]));
  order.splice(to, 0, ...order.splice(from, 1));
  let at = 0;
  for (const [i, s] of order.entries()) {
    const old = starts.get(s.id);
    for (const n of p.layers) if (ancestors(p,n)[0].id===s.id){
      const shift=at-old.at;
      for(const track of [...Object.values(n.tracks),n.maskKeys||[]])for(const k of track)k.time+=shift;
      if(n.inPoint!=null)n.inPoint+=shift;
      if(n.outPoint!=null)n.outPoint+=shift;
      if(n.comp)n.offset=(n.offset||0)+shift;
    }
    s.start = at;
    s.fade = i ? Math.min(s.fade, 2 * old.duration, 2 * starts.get(order[i - 1].id).duration) : 0;
    at += old.duration;
  }
  p.scenes = order;
}
export function retime(p, selection, shift, remove) {
  for (const n of [p.camera, ...p.layers]) {
    const times = selection.get(n.id);
    if (!times) continue;
    if(n.maskKeys){
      if(remove)n.maskKeys=n.maskKeys.filter(k=>!times.has(k.time));
      else{
        for(const k of n.maskKeys)if(times.has(k.time))k.time+=shift;
        n.maskKeys.sort((a,b)=>a.time-b.time);
        if(n.maskKeys.some((k,i)=>k.time<0||k.time>p.duration||i&&k.time===n.maskKeys[i-1].time))throw Error("Invalid mask key time");
      }
    }
    for (const [channel, track] of Object.entries(n.tracks)) {
      if (remove) n.tracks[channel] = track.filter(k => !times.has(k.time));
      else {
        for (const k of track) if (times.has(k.time)) {
          k.time += shift;
          if (k.time < 0 || k.time > p.duration) throw Error("Key outside timeline");
        }
        track.sort((a, b) => a.time - b.time);
        if (track.some((k, i) => i && track[i - 1].time === k.time)) throw Error("Key collision");
      }
    }
  }
}
export function velocity(n, t, channel) {
  const a = Math.max(0, t - 1);
  return 1000 * (val(n, t + 1, channel) - val(n, a, channel)) / (t + 1 - a);
}
export function follow(p, targets, t, delay, strength) {
  targets.forEach((n, i) => {
    const leader = p.layers.find(a => a.id === n.parent) || targets[0];
    if (leader === n) return;
    const track = leader.tracks.rotation?.filter(k => k.time >= t);
    if (!track?.length) throw Error("Key the parent's rotation first");
    const base = val(n, t, "rotation");
    const lag = delay * (i + 1);
    if (track.at(-1).time + lag > p.duration) throw Error("Extend the timeline for delayed keys");
    key(n, t, "rotation", base);
    for (const k of track) key(n, k.time + lag, "rotation", base + (k.value - track[0].value) * strength, k.easing);
  });
}
// Compare coverage near the moving joint in a small world-space crop.
export function gap(a, b, w, h) {
  let countA = 0, countB = 0;
  for (let i = 0; i < w * h; i++) {
    if (b[4 * i + 3] > 32) countB++;
    if (a[4 * i + 3] <= 32) continue;
    countA++;
    for (const j of [i, i - w, i + w, i % w ? i - 1 : i, i % w < w - 1 ? i + 1 : i])
      if (b[4 * j + 3] > 32) return false;
  }
  return countA || countB ? true : null;
}
export function jointCheck(p, n, t, getImage) {
  const parent = p.layers.find(a => a.id === n.parent);
  if (!n.src || !parent?.src) return "Select a child and parent with artwork";
  const at=framePose(p,t);
  const [x, y] = point(at(n).m, n.px, n.py);
  const data = [n, parent].map(part => {
    const im = getImage(part.src);
    if (!im) throw Error("Wait for the images to load");
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 48;
    const c = canvas.getContext("2d"); c.translate(24 - x, 24 - y); c.transform(...at(part).m);
    c.drawImage(im, 0, 0);
    return c.getImageData(0, 0, 48, 48).data;
  });
  const result = gap(...data, 48, 48);
  return result === null ? "No pixels near pivot" : result ? "Gap near pivot" : "Masks touch near pivot";
}
