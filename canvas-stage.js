import { surface } from "./masks.js";
import { drawMesh } from "./mesh.js";
import { commonPrefix } from "./composite.js";

function paint(c, p, matrix, list, start, end, paper,buffer) {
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
    if(!image||!alpha||matte&&!matte.image)continue;
    c.save();
    for(const clip of clips||[]){
      c.setTransform(...matrix);c.transform(...clip.m);
      c.beginPath();c.rect(0,0,clip.w,clip.h);c.clip();
      c.setTransform(...matrix);
    }
    if(blend&&blend!=="normal")c.globalCompositeOperation=blend;
    c.globalAlpha=alpha;
    if(matte){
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

// Cache only the unchanged layers below the first moving layer. We need just
// one viewport-sized buffer even if the source has dozens of full-page layers.
export function createStage(){
  let base, previous=[], cached=[], frame;
  let tint,matte;
  function composite(c,p,matrix,list,paper,fade){
    const {width:w,height:h}=c.canvas;
    const next=[w,h,p.w,p.h,...matrix,paper,p.background];
    function buffer(){
      if(!matte||matte.canvas.width!==w||matte.canvas.height!==h)matte=surface(c.canvas);
      return matte;
    }
    if(!frame || !frame.every((v,i)=>v===next[i])){
      previous=[];cached=[];
      frame=next;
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
  return {composite,overlay,clear(){base=matte=tint=frame=null;previous=[];cached=[]}};
}
