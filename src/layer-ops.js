import {layer,ancestors,reparent,sceneAt} from "./engine.js";
import {copyState} from "./raster-data.js";

export function removeLayers(p,nodes,t){
  const ids=new Set(nodes.map(n=>n.id));
  for(const n of p.layers){
    if(ids.has(n.id))continue;
    if(ids.has(n.parent)){
      const parent=ancestors(p,n).slice(0,-1).reverse().find(a=>!ids.has(a.id));
      reparent(p,n,parent?.id,t);
    }
    for(const f of n.effects||[]){
      if(ids.has(f.anchor))delete f.anchor;
      if(ids.has(f.maskId))delete f.maskId;
    }
    if(ids.has(n.matte)&&!n.locked)delete n.matte;
    if(ids.has(n.maskPartner)&&!n.locked)delete n.maskPartner;
  }
  p.layers=p.layers.filter(n=>!ids.has(n.id));
}

export function duplicateLayers(p,nodes,target,t,local){
  const copies=copyState(nodes);
  const ids=new Map(copies.map(n=>[n.id,crypto.randomUUID()]));
  const root=sceneAt(p,t)?.id??null;
  for(const n of copies){
    n.id=ids.get(n.id);
    for(const f of n.effects||[])for(const k of ["maskId","anchor"]){
      if(ids.has(f[k]))f[k]=ids.get(f[k]);
      else if(!local)delete f[k];
    }
    n.name+=" copy";
    n.parent=ids.get(n.parent)??(local&&p.layers.some(a=>a.id===n.parent)?n.parent:root);
    if(n.matte)n.matte=ids.get(n.matte)||(local?n.matte:null);
    if(ids.has(n.maskPartner))n.maskPartner=ids.get(n.maskPartner);
    else delete n.maskPartner;
  }
  p.layers.splice(Math.max(0,p.layers.indexOf(target)),0,...copies);
  return copies;
}

export function arrange(p,nodes,how,target,after){
  const selected=new Set(nodes);
  if(how==="Move Up"||how==="Move Down"){
    const dir=how==="Move Up"?1:-1, a=p.layers;
    for(let i=dir===1?1:a.length-2;i>=0&&i<a.length;i+=dir)
      if(selected.has(a[i])&&!selected.has(a[i-dir]))[a[i],a[i-dir]]=[a[i-dir],a[i]];
    return;
  }
  if(selected.has(target))return;
  const rest=p.layers.filter(n=>!selected.has(n));
  const index=target?rest.indexOf(target)+Number(after):how==="Bring to Front"?0:rest.length;
  rest.splice(index,0,...nodes);
  p.layers=rest;
}

export function makeGroup(p,nodes,t){
  const roots=nodes.filter(n=>!ancestors(p,n).slice(0,-1).some(a=>nodes.includes(a)));
  const center=k=>roots.reduce((sum,n)=>sum+n[k],0)/roots.length;
  const g=layer("Group",center("px"),center("py"));
  g.group=true;
  g.parent=roots.every(n=>n.parent===roots[0].parent)?roots[0].parent:sceneAt(p,t)?.id??null;
  p.layers.splice(p.layers.indexOf(nodes[0]),0,g);
  for(const n of roots)reparent(p,n,g.id,t);
  return g;
}
