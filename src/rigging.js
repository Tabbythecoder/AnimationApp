import { framePose, point, key, val, ancestors, identity } from "./engine.js";

export function suggestion(l) {
  if (!l.box) return [l.px, l.py];
  const { x, y, width: w, height: h } = l.box;
  const ratio = /head|face|đầu|mặt/i.test(l.name) ? .87 : /arm|hand|tay|leg|chân/i.test(l.name) ? .12 : .5;
  return [x + w * .5, y + h * ratio].map(Math.round);
}
export function warning(p, l, t, at=framePose(p,t)) {
  const parent = p.layers.find(n => n.id === l.parent);
  if (!parent || p.scenes?.some(s=>s.id===parent.id)) return "";
  const pos = point(at(l).m, l.px, l.py);
  const local=point(l.bind||identity,l.px,l.py);
  const anchor = point(at(parent).m,...local);
  if (Math.hypot(pos[0] - anchor[0], pos[1] - anchor[1]) > Math.max(3, Math.min(p.w, p.h) * .02))
    return "Joint shifted away from parent";
  if (parent.box) {
    const { x, y, width, height } = parent.box;
    if (local[0] < x - 5 || local[0] > x + width + 5 || local[1] < y - 5 || local[1] > y + height + 5)
      return "Pivot outside parent — check link";
  }
  return "";
}

const rad=Math.PI/180;
export const signedAngle=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
const distance=([x,y],[a,b])=>Math.hypot(a-x,b-y);
const bearing=([x,y],[a,b])=>Math.atan2(b-y,a-x);
function limits(joint,t){
  const value=val(joint,t,"rotation");
  // An angle one full turn away may still satisfy the limit.
  const ends=joint.limits?.map(x=>(x-value)*rad)||[-Math.PI,Math.PI];
  const edges=[Math.max(ends[0],-2*Math.PI),Math.min(ends[1],2*Math.PI)];
  function nearest(delta){
    const angle=signedAngle(delta);
    if(angle<edges[0]&&angle+2*Math.PI<=edges[1])return angle+2*Math.PI;
    if(angle>edges[1]&&angle-2*Math.PI>=edges[0])return angle-2*Math.PI;
    return Math.max(edges[0],Math.min(edges[1],angle));
  }
  return {edges,nearest,apply:delta=>key(joint,t,"rotation",value+delta/rad)};
}

// The selected pivot is the effector. A uniform transform lets us solve in
// world space using the two measured bone lengths, including bind offsets.
// Consider both elbow branches and joint-limit boundaries. This also works
// when a straight chain is pulled back along its own axis (CCD stalls there).
export function solve(p,l,t,target){
  if(!Array.isArray(target)||target.length!==2||!target.every(Number.isFinite))throw Error("Invalid IK target");
  const [elbow,shoulder]=ancestors(p,l).reverse().slice(1,3)
    .filter(n=>!p.scenes?.some(s=>s.id===n.id));
  if(!elbow)throw Error("Select a child with a parent joint");
  if(l.locked||elbow.locked||shoulder?.locked)throw Error("Unlock parent joints first");
  const at=framePose(p,t);
  const pivot=n=>point(at(n).m,n.px,n.py);
  const end=pivot(l),middle=pivot(elbow),start=shoulder&&pivot(shoulder);
  const a=shoulder?distance(start,middle):0,b=distance(middle,end);
  if(a<1e-6||b<1e-6){
    if(a+b<1e-6)throw Error("Separate coincident pivots before using IK");
    const base=a<1e-6?middle:start;
    const joint=limits(a<1e-6?elbow:shoulder,t);
    if(distance(base,target)>1e-6)joint.apply(joint.nearest(bearing(base,target)-bearing(base,end)));
    return;
  }
  const upper=limits(shoulder,t),lower=limits(elbow,t);
  const initial=bearing(start,middle);
  const bend=signedAngle(bearing(middle,end)-initial);
  const d=distance(start,target);
  const direction=d<1e-8?initial:bearing(start,target);
  const angle=Math.acos(Math.max(-1,Math.min(1,(d*d-a*a-b*b)/(2*a*b))));
  let best;
  function candidate(u,v){
    const rot=initial+u,forearm=rot+bend+v;
    const x=start[0]+a*Math.cos(rot)+b*Math.cos(forearm);
    const y=start[1]+a*Math.sin(rot)+b*Math.sin(forearm);
    const error=Math.hypot(x-target[0],y-target[1]);
    const travel=u*u+v*v;
    if(!best||error<best.error-1e-6||Math.abs(error-best.error)<=1e-6&&travel<best.travel)
      best={u,v,error,travel};
  }
  function aim(v){
    const q=bend+v,x=a+b*Math.cos(q),y=b*Math.sin(q);
    const delta=Math.hypot(x,y)<1e-7?0:direction-Math.atan2(y,x)-initial;
    candidate(upper.nearest(delta),v);
  }
  const preferred=bend<0?-angle:angle;
  aim(lower.nearest(preferred-bend));
  // Keep the existing bend direction whenever reachable to avoid flipping
  // the elbow on small drags across the radial axis.
  if(best.error>1e-6){
    aim(lower.nearest(-preferred-bend));
    if(elbow.limits)for(const v of lower.edges)aim(v);
    if(shoulder.limits)for(const u of upper.edges){
      const joint=[start[0]+a*Math.cos(initial+u),start[1]+a*Math.sin(initial+u)];
      candidate(u,lower.nearest(bearing(joint,target)-initial-u-bend));
      if(elbow.limits)for(const v of lower.edges)candidate(u,v);
    }
  }
  upper.apply(best.u);
  lower.apply(best.v);
}

function equal(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
}
export function checkLocks(before, after) {
  let lookup;
  for (const n of before.layers) {
    if (!n.locked && !n.shapeLock) continue;
    lookup??=new Map(after.layers.map(l=>[l.id,l]));
    const next=lookup.get(n.id);
    if (n.locked) {
      const content = ({hidden,locked,...rest})=>rest;
      if (!next || !equal(content(n),content(next))) throw Error("Unlock " + n.name + " first");
    }
    if (n.safe && next?.safe && (!next.shapeLock || !next.limits || next.mesh)) throw Error("Disable Safe Transform first");
    if (n.shapeLock && next && !(n.safe && !next.safe)) {
      const shape = l => [l.mesh,l.tracks.scale,l.tracks.bend,l.src,l.pin,l.tracks.pinX,l.tracks.pinY,l.maskKeys];
      if (!equal(shape(n),shape(next))) throw Error("Shape locked · " + n.name);
    }
  }
}
