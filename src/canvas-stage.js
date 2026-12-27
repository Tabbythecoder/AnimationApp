import { applyStack, mixAdjustment } from "./vfx.js";
import { surface } from "./masks.js";
import { drawMesh } from "./mesh.js";
import { commonPrefix } from "./composite.js";

function paint(c, p, matrix, list, start, end, paper,buffer,grouped=false) {
  c.save();
  c.setTransform(...matrix);
  c.imageSmoothingEnabled = matrix[0] < 5;
  if (paper) {
    if (!start) {
      c.fillStyle = p.background||"#fff";
      c.fillRect(0,0,p.w,p.h);
    }
    c.beginPath();
    c.rect(0,0,p.w,p.h);
    c.clip();
  }
  for(let i=start;i<end;i++){
    const {image,m,alpha,rows,blend,matte,clips}=list[i];
    const op=list[i];
    if((!image&&!op.adjustment&&!op.children)||!alpha||matte&&!matte.image)continue;
    c.save();
    for(const clip of clips||[]){
      c.setTransform(...matrix);c.transform(...clip.m);
      c.beginPath();c.rect(0,0,clip.w,clip.h);c.clip();
      c.setTransform(...matrix);
    }
    if(blend&&blend!=="normal")c.globalCompositeOperation=blend;
    c.globalAlpha=alpha;
    if(op.children){
      const group=surface(c.canvas);
      try{
        paint(group,p,matrix,op.children,0,op.children.length,false,buffer,true);
        c.resetTransform();c.drawImage(group.canvas,0,0);
      }finally{group.canvas.width=0}
    }else if(op.fx){
      const {width:w,height:h}=c.canvas;
      const ctx=buffer();
      function raster(item){
        ctx.clearRect(0,0,w,h);
        // Use a distinct temporary surface for a layer with a track matte.
        paint(ctx,p,matrix,[{...item,fx:null,blend:"normal"}],0,1,false,()=>surface(c.canvas));
        return ctx.getImageData(0,0,w,h).data;
      }
      const pixels=op.adjustment?c.getImageData(0,0,w,h).data:raster({...op,alpha:1});
      const output=applyStack(pixels,w,h,matrix,op.fx,raster);
      if(grouped&&op.adjustment){
        // The group is clipped when copied to its parent, after this replacement.
        c.putImageData(new ImageData(mixAdjustment(pixels,output,alpha),w,h),0,0);
        c.restore();
        continue;
      }
      ctx.putImageData(new ImageData(output,w,h),0,0);
      c.resetTransform();c.drawImage(ctx.canvas,0,0);
    }else if(matte){
      const ctx=buffer();
      ctx.clearRect(0,0,c.canvas.width,c.canvas.height);
      ctx.save();ctx.setTransform(...matrix);ctx.transform(...m);
      if(rows)drawMesh(ctx,image,rows);else ctx.drawImage(image,0,0);
      ctx.globalCompositeOperation=matte.invert?"destination-out":"destination-in";
      ctx.setTransform(...matrix);ctx.transform(...matte.m);ctx.drawImage(matte.image,0,0);ctx.restore();
      c.resetTransform();c.drawImage(ctx.canvas,0,0);
    }else{
      c.transform(...m);
      if(rows)drawMesh(c,image,rows);else c.drawImage(image,0,0);
    }
    c.restore();
  }
  c.restore();
}

// Include retained geometry in both live and range cache estimates.
export function previewBytes(canvas,list){
  let size=canvas.width*canvas.height*4+list.length*256;
  for(const op of list){
    if(op.clips)size+=op.clips.length*256;
    if(op.rows)size+=op.rows.length*96;
  }
  return size;
}

// Cache only the unchanged layers below the first moving layer. We need just
// one viewport-sized buffer even if the source has dozens of full-page layers.
export function createStage(){
  let base, previous=[], cached=[], frame;
  let tint,matte;
  const frames=new Map(),ids=new WeakMap();
  let serial=0;
  function imageId(image){
    if(!ids.has(image))ids.set(image,++serial);
    return ids.get(image);
  }
  let bytes=0,hits=0,misses=0;
  function evict(limit,reserve=false){
    while(frames.size && (bytes>limit||reserve&&frames.size>=256)){
      const key=frames.keys().next().value;
      const old=frames.get(key);
      bytes-=old.size;
      old.canvas.width=0;
      frames.delete(key);
    }
  }
  function composite(c,p,matrix,list,paper,fade,cacheMiB=0,time=null){
    const {width:w,height:h}=c.canvas;
    const next=[w,h,p.w,p.h,...matrix,paper,p.background];
    function buffer(){
      if(!matte||matte.canvas.width!==w||matte.canvas.height!==h)matte=surface(c.canvas);
      return matte;
    }
    if(!frame || !frame.every((v,i)=>v===next[i])){
      previous=[];cached=[];
      evict(0);
      frame=next;
    }
    // Only reuse fully resolved immutable draws. Never store mutable pin canvases,
    // mask edits, or the editor overlays drawn later on the display canvas.
    const limit=Math.min(1024,Math.max(0,Number(cacheMiB)||0))*1048576;
    const size=limit?previewBytes(c.canvas,list):0;
    evict(limit);
    let key,signature;
    if(size && size<=limit && list.length && list.every(op=>
        op.image instanceof Image && !op.pin && !op.dynamic && !op.matte)){
      // This short key picks a candidate only. Verify every operation on a hit.
      // Store compact image IDs, never layer objects or decoded source images.
      signature=list.map(({image,blend,alpha,m,rows,clips})=>({image:imageId(image),blend,alpha,m,rows,clips}));
      const top=signature.at(-1);
      key=time==null?[list.length,fade,top.alpha,...top.m].join("/"):"t"+time;
      const old=frames.get(key);
      if(old && old.fade===fade && old.list.length===list.length &&
          commonPrefix(old.list,signature)===list.length){
        frames.delete(key);frames.set(key,old);
        hits++;
        c.clearRect(0,0,w,h);
        c.drawImage(old.canvas,0,0);
        return;
      }
      misses++;
    }
    const stable=commonPrefix(list,previous);
    const valid=stable>=cached.length;
    const count=stable || 0;
    if(!valid)cached=[];
    if(count!==cached.length){
      if(!base || base.canvas.width!==w || base.canvas.height!==h)base=surface(c.canvas);
      base.clearRect(0,0,w,h);
      paint(base,p,matrix,list,0,count,paper,buffer);
      cached=list.slice(0,count);
    }
    c.clearRect(0,0,w,h);
    if(count)c.drawImage(base.canvas,0,0);
    paint(c,p,matrix,list,count,list.length,paper,buffer);
    if(fade && paper){
      c.save();c.setTransform(...matrix);c.globalAlpha=fade;
      c.fillStyle="#000";c.fillRect(0,0,p.w,p.h);c.restore();
    }
    if(key){
      const old=frames.get(key);
      if(old){bytes-=old.size;frames.delete(key)}
      evict(limit-size,true);
      const target=old?.target||surface(c.canvas);
      target.clearRect(0,0,w,h);
      target.drawImage(c.canvas,0,0);
      frames.set(key,{target,canvas:target.canvas,size,list:signature,fade,time});
      bytes+=size;
    }
    previous=list;
    if(!count)cached=[];
  }
  function overlay(c, matrix, m, mask, color, alpha) {
    const {width:w,height:h}=c.canvas;
    if(!tint || tint.canvas.width!==w || tint.canvas.height!==h)tint=surface(c.canvas);
    tint.clearRect(0,0,w,h);
    tint.save();
    tint.setTransform(...matrix);tint.transform(...m);
    tint.imageSmoothingEnabled=matrix[0]<5;
    tint.drawImage(mask,0,0);
    tint.resetTransform();tint.globalCompositeOperation="source-in";
    tint.fillStyle=color;tint.fillRect(0,0,w,h);
    tint.restore();
    c.save();c.globalAlpha=alpha;c.drawImage(tint.canvas,0,0);c.restore();
  }
  return {composite,overlay,has:t=>frames.has("t"+t),
    times:()=>Array.from(frames.values(),v=>v.time).filter(Number.isFinite),
    stats:()=>({hits,misses,bytes}),clear(){evict(0);hits=misses=0;base=matte=tint=frame=null;previous=[];cached=[]}};
}
