import { uid, movePivot } from "./engine.js";
import { surface, path, applyMask } from "./masks.js";
import { alphaBounds, copyState } from "./raster-data.js";
import { checkOutline, roles, pair, validName } from "./character-data.js";
import { byId, suggestParent } from "./character.js";

export const palette=["#49b9ff","#f7906f","#71d6a3","#ca96ff","#efc454","#ff89bb"];
export async function decodePart(src){
  const im=new Image();
  im.src=src;
  if(im.decode)await im.decode();
  return im;
}
function editable(p,c){
  const source=byId(p,c.sourceId);
  if(!source?.src||source.locked||source.shapeLock||source.editMask||source.maskKeys?.length||
    source.mesh||source.pin||source.matte||source.characterId)
    throw Error("Choose an unlocked source without deformation, matte or mask keys");
  if(c.parts.length&&source.src!==c.src)throw Error("Source changed. Reset and propose again.");
  return source;
}
function bound(mask){
  const {width:w,height:h}=mask.canvas;
  const box=alphaBounds(mask.getImageData(0,0,w,h).data,w,h);
  if(!box)throw Error("Empty region");
  return box;
}
function part(mask,spec){
  const box=bound(mask),role=spec.role??"Custom",name=spec.name??role;
  if(!validName(name)||!roles.includes(role)||spec.pivot!=null&&!pair(spec.pivot))
    throw Error("Check the part name, role and pivot");
  const pivot=spec.pivot??[box.x+box.width/2,box.y+box.height/2];
  return {id:uid(),name,role,box,pivot,enabled:true,mask:mask.canvas.toDataURL()};
}
export async function fromPaths(p,c,specs){
  const source=editable(p,c);
  if(!Array.isArray(specs)||!specs.length||specs.length>64)throw Error("Provide 1–64 parts");
  const im=await decodePart(source.src);
  const parts=specs.map(spec=>{
    checkOutline(spec.points);
    const mask=surface(im);
    path(mask,spec.points,false);
    return {...part(mask,spec),points:spec.points};
  });
  for(const [i,a] of parts.entries()){
    const parent=specs[i].parent;
    if(parent!=null&&(!Number.isInteger(parent)||!parts[parent]||parent===i))
      throw Error("Invalid parent index");
    a.parent=parent==null?suggestParent(a.role,parts):parts[parent].id;
  }
  return parts;
}
export function fromSelection(p,c,mask,role,previous){
  editable(p,c);
  const a=part(mask,{role,name:previous?.name,pivot:previous?.pivot});
  if(previous){a.id=previous.id;a.parent=previous.parent}
  return a;
}
export async function mergeParts(first,second){
  const ctx=surface(await decodePart(first.mask));
  for(const a of [first,second])ctx.drawImage(await decodePart(a.mask),0,0);
  return {...first,points:undefined,box:bound(ctx),mask:ctx.canvas.toDataURL()};
}
// A cut changes only pixels marked in taken. Advance another review only
// when every mask (including hidden parts) is independent of those pixels.
// Inspect the mask itself, since saved proposal boxes can be out of date.
async function independentReviews(p,c,source,taken){
  const pending=(p.characters||[]).filter(other=>other!==c &&
    other.sourceId===source.id && other.src===source.src && other.parts.length);
  if(!pending.length)return [];
  const {width,height,data}=taken;
  const box=alphaBounds(data,width,height);
  if(!box)return [];
  const rows=Math.max(1,Math.floor(262144/box.width));
  const tile=surface({width:box.width,height:Math.min(rows,box.height)});
  const keep=[];
  reviews:for(const other of pending){
    for(const part of other.parts){
      let mask;
      try{mask=await decodePart(part.mask)}
      catch{continue reviews}
      if(mask.width!==width||mask.height!==height)continue reviews;
      for(let y=box.y;y<box.y+box.height;y+=rows){
        const h=Math.min(rows,box.y+box.height-y);
        tile.clearRect(0,0,box.width,h);
        tile.drawImage(mask,box.x,y,box.width,h,0,0,box.width,h);
        const rgba=tile.getImageData(0,0,box.width,h).data;
        for(let j=0;j<h;j++){
          const offset=4*((y+j)*width+box.x);
          for(let i=3;i<box.width*4;i+=4){
            if(data[offset+i]&&rgba[j*box.width*4+i]>=128)continue reviews;
          }
        }
      }
    }
    keep.push(other);
  }
  return keep;
}

export async function prepareCut(p,c,ids,t){
  const source=editable(p,c);
  const chosen=c.parts.filter(a=>ids.includes(a.id));
  if(!chosen.length||chosen.length!==ids.length)throw Error("Choose proposed parts");
  const image=await decodePart(source.src),used=surface(image);
  const w=image.width,h=image.height;
  const original=surface(image);
  original.drawImage(image,0,0);
  const pixels=original.getImageData(0,0,w,h).data;
  const taken=used.createImageData(w,h);
  const layers=[];
  for(const a of chosen){
    const mask=surface(image);
    mask.drawImage(await decodePart(a.mask),0,0);
    const data=mask.getImageData(0,0,w,h);
    // One owner per source pixel, including translucent ink. Frontmost proposal wins.
    for(let i=3;i<data.data.length;i+=4){
      const owned=pixels[i]&&data.data[i]>=128&&!taken.data[i];
      data.data[i]=owned?255:0;
      if(owned)taken.data[i]=255;
    }
    mask.putImageData(data,0,0);
    const n={...copyState(source),id:a.id,name:a.name,characterId:c.id,role:a.role,partParent:a.parent};
    for(const k of ["original","maskPartner","curve","draftCurve","proposal"])delete n[k];
    applyMask(n,image,mask.canvas,false,source.src);
    movePivot(n,...a.pivot,t);
    layers.push(n);
  }
  const keep=await independentReviews(p,c,source,taken);
  used.putImageData(taken,0,0);
  const rest=copyState(source);
  applyMask(rest,image,used.canvas,true,source.src);
  for(const k of ["curve","draftCurve","maskPartner"])delete rest[k];
  return ()=>{
    Object.assign(source,rest);
    for(const other of keep)other.src=source.src;
    for(const k of ["selection","curve","draftCurve","maskPartner"])delete source[k];
    const index=p.layers.indexOf(source);
    p.layers.splice(index,0,...layers);
    c.parts=c.parts.filter(a=>!ids.includes(a.id));
    c.src=c.parts.length?source.src:undefined;
    for(const actor of p.characters){
      if(actor.setup&&actor.sourceId===source.id)delete actor.setup.fillReviewed;
    }
    delete c.rig;
  };
}

// Find connected ink on paper, or separate opaque islands on a transparent sheet.
// Bounded search grid; accepted colours always come from the original image.
export async function analyze(p,c,detail){
  const source=editable(p,c),image=await decodePart(source.src);
  const scale=Math.min(1,768/Math.max(image.width,image.height));
  const w=Math.ceil(image.width*scale),h=Math.ceil(image.height*scale);
  const sample=surface({width:w,height:h});
  sample.drawImage(image,0,0,w,h);
  if(source.selection){
    sample.globalCompositeOperation="destination-in";
    sample.drawImage(await decodePart(source.selection),0,0,w,h);
  }
  const data=sample.getImageData(0,0,w,h),rgba=data.data;
  const labels=new Int32Array(w*h),queue=new Int32Array(w*h);
  const count=[4,8,16][["Basic","Standard","Advanced"].indexOf(detail)];
  const islands=[];
  let transparent=0;
  for(let i=3;i<rgba.length;i+=4)if(rgba[i]<32)transparent++;
  const alpha=transparent>w*h*.25&&!source.original;
  for(let i=0;i<labels.length;i++){
    const k=i*4;
    if(rgba[k+3]<64||!alpha&&rgba[k]+rgba[k+1]+rgba[k+2]>630)labels[i]=-1;
  }
  let label=0;
  for(let start=0;start<labels.length;start++){
    if(labels[start])continue;
    label++;
    let end=0;
    function visit(i){
      if(labels[i]===0){queue[end++]=i;labels[i]=label}
    }
    visit(start);
    for(let q=0;q<end;q++){
      const i=queue[q];
      if(i%w)visit(i-1);
      if(i%w!==w-1)visit(i+1);
      visit(i-w);visit(i+w);
    }
    if(end>=Math.max(4,w*h/(count*200)))islands.push({label,end});
  }
  const top=islands.sort((a,b)=>b.end-a.end).slice(0,count);
  if(!top.length)throw Error("No distinct regions. Use Separate parts to mark the area.");
  const mask=surface(image);
  mask.imageSmoothingEnabled=false;
  return top.map(({label},index)=>{
    for(let i=0;i<labels.length;i++)rgba[4*i+3]=labels[i]===label?255:0;
    sample.putImageData(data,0,0);
    mask.clearRect(0,0,image.width,image.height);
    mask.drawImage(sample.canvas,0,0,image.width,image.height);
    return part(mask,{name:"Region "+(index+1)});
  });
}
export async function splitPart(a,selection){
  const im=await decodePart(a.mask);
  return ["destination-in","destination-out"].map((op,i)=>{
    const ctx=surface(im);
    ctx.drawImage(im,0,0);
    ctx.globalCompositeOperation=op;
    ctx.drawImage(selection,0,0);
    const item=part(ctx,{name:a.name+(i?"":" 2"),role:a.role});
    if(i){item.id=a.id;item.parent=a.parent;item.pivot=a.pivot}
    return item;
  });
}
