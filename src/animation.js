import {layer,project,key,sceneAt,ancestors} from "./engine.js";
import {copyState} from "./raster-data.js";
export function precompose(p,selected,t,name){
  if(!name.trim())throw Error("Enter a composition name");
  const comp=Object.assign(project(p.w,p.h),{name,duration:p.duration,fps:p.fps,height:p.height,fitOutput:p.fitOutput});
  const wrapper=Object.assign(layer(name,p.w/2,p.h/2),{comp,parent:sceneAt(p,t)?.id||null});
  const nodes=p.layers.filter(n=>ancestors(p,n).some(a=>selected.includes(a)));
  if(nodes.some(n=>n.locked||p.scenes?.some(s=>s.id===n.id)))throw Error("Choose unlocked layers, excluding scene cameras");
  if(nodes.some(n=>p.scenes&&ancestors(p,n)[0].id!==wrapper.parent))throw Error("Use layers from the active scene");
  const ids=new Set(nodes.map(n=>n.id));
  if(p.layers.some(n=>n.matte&&ids.has(n.id)!==ids.has(n.matte)))throw Error("Include the matte and its target together");
  const roots=nodes.filter(n=>!ids.has(n.parent));
  if(roots.length){
    wrapper.parent=roots[0].parent;
    if(roots.some(n=>n.parent!==wrapper.parent))throw Error("Select the common parent or layers with matching parents");
    for(const n of roots)n.parent=null;
  }
  if(p.scenes){
    const scene=sceneAt(p,t);
    wrapper.offset=scene.start;
    comp.duration=(p.scenes[p.scenes.indexOf(scene)+1]?.start??p.duration)-scene.start;
    for(const n of nodes){
      for(const track of [...Object.values(n.tracks),n.maskKeys||[]])for(const k of track)k.time-=scene.start;
      if(n.inPoint!=null)n.inPoint-=scene.start;
      if(n.outPoint!=null)n.outPoint-=scene.start;
      if(n.comp)n.offset=(n.offset||0)-scene.start;
    }
  }
  comp.layers=nodes;
  const index=nodes.length?p.layers.indexOf(nodes[0]):0;
  p.layers=p.layers.filter(n=>!ids.has(n.id));
  p.layers.splice(index,0,wrapper);
  return wrapper;
}
export function splitTime(p,n,t){
  if(t<=(n.inPoint||0)||t>=(n.outPoint??p.duration))throw Error("Move inside the layer range");
  const next={...copyState(n),id:crypto.randomUUID(),name:n.name+" · 2",inPoint:t};
  n.outPoint=t;
  delete next.maskPartner;
  p.layers.splice(p.layers.indexOf(n),0,next);
  return next;
}
export function stretch(n,percent,duration){
  if(!(percent>0))throw Error("Stretch must be positive");
  const start=n.inPoint||0;
  const scale=time=>Math.round(start+(time-start)*percent/100);
  const end=scale(n.outPoint??duration);
  if(end<=start||end>duration)throw Error("Extend the composition or shorten the layer first");
  for(const track of [...Object.values(n.tracks),n.maskKeys||[]]){
    for(const k of track)k.time=scale(k.time);
    if(track.some((k,i)=>k.time<0||k.time>duration||i&&track[i-1].time>=k.time))throw Error("Stretch would move keys out of range or overlap them");
  }
  if(n.comp)n.rate=(n.rate||1)*100/percent;
  n.outPoint=end;
}
export function copyKeys(p,picked,n,t){
  const sets=[];
  for(const item of [p.camera,...p.layers]){
    const times=picked.size?picked.get(item.id):item===n?new Set([t]):null;
    if(!times)continue;
    const keys=[];
    for(const [channel,track] of Object.entries(item.tracks))
      for(const k of track)if(times.has(k.time))keys.push({channel,...copyState(k)});
    for(const k of item.maskKeys||[])if(times.has(k.time))keys.push({channel:"mask",...copyState(k)});
    if(keys.length)sets.push({id:item.id,keys});
  }
  if(!sets.length)throw Error("Select a key or move to a key first");
  return sets;
}
export function pasteKeys(p,sets,n,t){
  const first=Math.min(...sets.flatMap(s=>s.keys.map(k=>k.time)));
  for(const set of sets){
    const item=sets.length===1?n:[p.camera,...p.layers].find(x=>x.id===set.id);
    if(!item||item.locked)throw Error("Choose an unlocked target");
    for(const k of set.keys){
      const time=t+k.time-first;
      if(time>p.duration)throw Error("Keys exceed composition duration");
      if(k.channel==="mask"){
        if(!item.src||item.shapeLock||item.id!==set.id)throw Error("Paste mask keys onto their source layer");
        const {channel,...frame}=k;
        item.maskKeys=[...(item.maskKeys||[]).filter(a=>a.time!==time),{...copyState(frame),time}].sort((a,b)=>a.time-b.time);
      }else key(item,time,k.channel,k.value,copyState(k.easing));
    }
  }
}
export function maskFrame(l,t){
  const keys=l.maskKeys;
  if(!keys?.length)return;
  let low=0,high=keys.length;
  while(low+1<high){
    const mid=(low+high)>>>1;
    if(keys[mid].time<=t)low=mid;
    else high=mid;
  }
  return keys[low];
}
export function captureMask(l,t){
  if(!l.mask||!l.maskSource||l.selection)throw Error("Apply your mask first");
  l.maskKeys=(l.maskKeys||[]).filter(k=>k.time!==t);
  l.maskKeys.push({time:t,src:l.src,mask:l.mask,maskSource:l.maskSource,box:l.box,curve:l.curve});
  l.maskKeys.sort((a,b)=>a.time-b.time);
  delete l.maskPartner;
}
