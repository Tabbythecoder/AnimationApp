import { resolveStack, nestStack } from "./vfx.js";
import { meshRows } from "./mesh.js";
import { maskFrame } from "./animation.js";
import { displacement } from "./deformation.js";
import { framePose, mul } from "./engine.js";

// Keep groups atomic for prefix caching, but visit their sources for image loading.
export function drawSources(list){
  if(!list.some(op=>op.children))return list;
  const sources=[];
  function visit(items){
    for(const item of items)if(item.children)visit(item.children);else sources.push(item);
  }
  visit(list);
  return sources;
}
function transformChild(op,m,clip){
  op.m=mul(m,op.m);
  if(op.fx)nestStack(op.fx,m);
  if(op.matte)op.matte.m=mul(m,op.matte.m);
  op.clips=[clip,...(op.clips||[]).map(c=>({...c,m:mul(m,c.m)}))];
  if(op.children)for(const child of op.children)transformChild(child,m,clip);
}

// Layer stack in painter's order. Only merge the two halves when we know
// they still contain complementary, untouched pixels and move as one.
// Drawing two half-covered antialiased pixels source-over would leave 25% paper.
export function drawList(p,t,at=framePose(p,t),editing=null){
  const list=[];
  let shutter,matteSources;
  for(let i=p.layers.length-1;i>=0;i--){
    const layer=p.layers[i];
    if(!layer.src&&!layer.comp&&!layer.adjustment)continue;
    const {m,alpha}=at(layer);
    if(!alpha)continue;
    if(layer.comp){
      const q=layer.comp;
      const raw=(t-(layer.offset||0))*(layer.rate||1);
      const local=q.fps===p.fps?raw:Math.floor(raw*q.fps/1000+1e-8)*1000/q.fps;
      if(local<0||local>=q.duration)continue;
      const clip={m,w:q.w,h:q.h};
      const children=drawList(q,local);
      // Keep the same boundary across a timed adjustment's fades and bypass.
      // Older compositions without adjustment layers retain their flat draws.
      const grouped=q.layers.some(n=>n.adjustment);
      for(const op of children){
        transformChild(op,m,clip);
        if(!grouped){
          op.alpha*=alpha;
          op.owner=layer;list.push(op);
        }
      }
      if(grouped&&children.length)list.push({layer,owner:layer,m,alpha,children,
        blend:layer.blend,clips:[clip],dynamic:true});
      continue;
    }
    const fx=layer.effects&&resolveStack(p,layer,t,at);
    if(layer.adjustment){
      if(fx)list.push({layer,m,alpha,fx,dynamic:true,adjustment:true});
      continue;
    }
    const rows=meshRows(layer,t);
    const below=list.at(-1),frame=maskFrame(layer,t);
    const blend=layer.blend||"normal";
    const plain=!fx&&!layer.matte&&!frame&&!layer.pin&&!layer.blur&&blend==="normal";
    if(!editing&&plain&&below?.plain&&!below.owner&&alpha===1&&below.alpha===1&&
        layer.maskPartner===below.layer.id&&below.layer.maskPartner===layer.id&&
        layer.maskSource&&layer.maskSource===below.layer.maskSource&&
        !rows&&!below.rows&&m.every((v,j)=>v===below.m[j])){
      below.src=layer.maskSource;continue;
    }
    const op={layer,src:frame?.src||layer.src,m,alpha,rows,plain,blend,pin:displacement(layer,t)};
    if(fx){op.fx=fx;op.dynamic=true}
    if(layer.matte&&!matteSources){
      matteSources=new Map();
      for(const n of p.layers)if(n.src)matteSources.set(n.id,n);
    }
    const source=layer.matte&&matteSources.get(layer.matte);
    if(source)op.matte={src:maskFrame(source,t)?.src||source.src,m:at(source).m,invert:!!layer.invertMatte};
    if(layer.blur&&t>0){
      shutter??=[3,2,1].map(i=>framePose(p,Math.max(0,t-i*125/p.fps)));
      const poses=shutter.map(fn=>fn(layer));
      if(poses.some(a=>a.m.some((v,j)=>Math.abs(v-m[j])>.0001))){
        for(const a of poses)list.push({...op,m:a.m,alpha:alpha*.18});
        op.alpha*=.8;
      }
    }
    list.push(op);
  }
  return list;
}
// A parent may move while a child's inverse translation holds it in place.
// Compare every clip in world space, independently of the child's transform.
function sameClips(a,b){
  if(a===b)return true;
  if(!a||!b||a.length!==b.length)return false;
  for(let i=0;i<a.length;i++){
    const x=a[i],y=b[i];
    if(x.w!==y.w||x.h!==y.h||!x.m.every((v,j)=>v===y.m[j]))return false;
  }
  return true;
}
function sameEffects(a,b){
  if(!a.fx&&!b.fx)return !a.dynamic&&!b.dynamic;
  if(!a.fx||!b.fx||a.fx.length!==b.fx.length||a.adjustment!==b.adjustment||
     a.editingPixels||b.editingPixels)return false;
  for(let i=0;i<a.fx.length;i++){
    const x=a.fx[i],y=b.fx[i];
    if(!x.signature||x.signature!==y.signature||!x.m.every((n,j)=>n===y.m[j]))return false;
  }
  return true;
}
export function sameDraw(a, b) {
  return a.blend===b.blend&&!a.pin&&!b.pin&&!a.matte&&!b.matte&&sameEffects(a,b)&&a.image === b.image && a.src === b.src && a.alpha === b.alpha &&
    a.m.every((v, i) => v === b.m[i]) && sameClips(a.clips,b.clips) &&
    (a.rows === b.rows || !!(a.rows && b.rows && a.rows.length === b.rows.length &&
      a.rows.every(([x,y], i) => x === b.rows[i][0] && y === b.rows[i][1])));
}
export function commonPrefix(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && sameDraw(a[i], b[i])) i++;
  return i;
}
