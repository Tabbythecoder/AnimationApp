import { frameReader } from "./vfx-media.js";
import { applyStack, mixAdjustment } from "./vfx.js";
import {holdPlan} from "./export-holds.js";
import {videoOptions,webmAlphaOptions,supportsHolds} from "./video-encoding.js"
import {ffmpeg} from "./media.js";
import {warp} from "./deformation.js";
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { inverse, point, fadeAt } from "./engine.js";
import { drawList, drawSources, commonPrefix } from "./composite.js";
import { decode, png } from "./pixels.js";
import { alphaBounds } from "./raster-data.js";
import * as zlib from "node:zlib";

// Narrow export fast path for plain 8-bit RGBA PNGs. Leave other formats,
// metadata, interlacing and nonstandard streams to the existing media backend.
export function decodeRaster(bytes) {
  return readPng(bytes,false);
}

function readPng(bytes,crop) {
  if (zlib.crc32 && bytes.length >= 57 && bytes.readBigUInt64BE() === 0x89504e470d0a1a0an &&
      bytes.readUInt32BE(8) === 13 && bytes.toString("latin1",12,16) === "IHDR" &&
      bytes.readUInt16BE(24) === 0x0806 && bytes.readUIntBE(26,3) === 0) {
    const w=bytes.readUInt32BE(16), h=bytes.readUInt32BE(20);
    if(w && h && w*h<=16777216){
      const parts=[];
      for(let i=8;i+12<=bytes.length && parts.length<1024;){
        const end=i+8+bytes.readUInt32BE(i);
        if(end+4>bytes.length || zlib.crc32(bytes.subarray(i+4,end))!==bytes.readUInt32BE(end))break;
        const type=bytes.toString("latin1",i+4,i+8);
        if(type==="IDAT")parts.push(bytes.subarray(i+8,end));
        else if(type==="IEND" && end===i+8 && end+4===bytes.length && parts.length){
          const size=(4*w+1)*h;
          let raw;
          // Leave one spare byte so zlib can finish without allocating another
          // chunk and joining the entire image. Keep the exact output limit.
          const chunkSize=Math.max(16384,size+1);
          try { raw=zlib.inflateSync(parts.length===1?parts[0]:Buffer.concat(parts),{
            maxOutputLength:size,chunkSize
          }); }
          catch { break; }
          if(raw.length!==size)break;
          // For plain rows, scan alpha directly in the inflated PNG. Moving
          // every row to strip a one-byte header is costly on sparse 4K pages.
          const strided=crop && size>=1024*1024 && plainRows(raw,w);
          const data=strided?raw.subarray(1):unfilter(raw,w,h);
          if(data){
            const image={w,h,data};
            if(!crop)return image;
            const region=rasterRegion(image,strided?4*w+1:4*w);
            // Only this private zlib output is disposable. Release it before
            // inflating the next layer, never detach a retained or caller buffer.
            if(region.data.buffer!==raw.buffer && size>=1024*1024 && raw.byteOffset===0)
              raw.buffer.transfer?.(0);
            return region;
          }
          break;
        }else if(i!==8)break;
        i=end+4;
      }
    }
  }
  const image=decode(bytes);
  return crop?rasterRegion(image):image;
}

function plainRows(raw,w){
  for(let i=0;i<raw.length;i+=4*w+1)if(raw[i]!==0)return false;
  return true;
}

// PNG scanline filters, reconstructed in place with the filter bytes removed.
function unfilter(raw,w,h){
  const stride=4*w;
  for(let y=0;y<h;y++){
    const start=y*stride, filter=raw[start+y];
    if(filter>4)return null;
    if(!filter){
      raw.copy(raw,start,start+y+1,start+y+1+stride);
      continue;
    }
    for(let i=start;i<start+stride;i++){
      const a=i>=start+4?raw[i-4]:0, b=y?raw[i-stride]:0;
      let prediction;
      if(filter===1)prediction=a;
      else if(filter===2)prediction=b;
      else if(filter===3)prediction=(a+b)>>1;
      else {
        const c=y && i>=start+4?raw[i-stride-4]:0;
        const da=Math.abs(b-c),db=Math.abs(a-c),dc=Math.abs(a+b-2*c);
        prediction=da<=db && da<=dc?a:db<=dc?b:c;
      }
      raw[i]=raw[i+y+1]+prediction;
    }
  }
  return raw.subarray(0,stride*h);
}

// Compute a conservative clip in output space. Include one source pixel on
// each side so subpixel translations and bilinear edge taps survive rotation.
function clip(bounds, m, rows, W, H, s, dx, dy) {
  const {x,y,width,height} = bounds;
  let pad = 1;
  if (rows) pad += Math.max(...rows.map(([shift])=>Math.abs(shift)));
  const pts = [x-pad,x+width+pad].flatMap(u=>[y-1,y+height+1].map(v=>point(m,u,v)));
  const xs=pts.map(p=>p[0]*s+dx), ys=pts.map(p=>p[1]*s+dy);
  return {
    left:Math.max(0,Math.floor(Math.min(...xs))),
    right:Math.min(W,Math.ceil(Math.max(...xs))),
    top:Math.max(0,Math.floor(Math.min(...ys))),
    bottom:Math.min(H,Math.ceil(Math.max(...ys)))
  };
}

// Inverse-map each output sample and interpolate premultiplied RGBA.
function blendChannel(mode,base,fg,alpha){
  const a=base/255,b=fg/(255*alpha);
  const value=mode==="multiply"?a*b:mode==="screen"?a+b-a*b:mode==="overlay"?(a<.5?2*a*b:1-2*(1-a)*(1-b)):mode==="darken"?Math.min(a,b):Math.max(a,b);
  return Math.round(value*255*alpha+base*(1-alpha));
}
function blendColor(mode,back,front){
  const a=back/255,b=front/255;
  return 255*(!mode||mode==="normal"?b:mode==="multiply"?a*b:mode==="screen"?a+b-a*b:
    mode==="overlay"?(a<.5?2*a*b:1-2*(1-a)*(1-b)):mode==="darken"?Math.min(a,b):Math.max(a,b));
}
// Alpha is coverage. Apply blend modes only where the two layers overlap.
function overChannel(mode,back,front,opacity,base,total){
  const mixed=blendColor(mode,back,front);
  const premult=opacity*(1-base)*front+opacity*base*mixed+(1-opacity)*base*back;
  return Math.round(premult/total);
}
function outputWidth(p,h){
  return p.fitOutput?Math.max(2,2*Math.round(h*p.w/p.h/2)):h*16/9;
}

// An affine coordinate reaches its extrema at the corners. Use the same
// pixel centres and half-open edges as the sampler, even for a rotated clip.
function classifyClips(clips,{left,right,top,bottom},s,dx,dy){
  const u0=(left+.5-dx)/s, u1=(right-.5-dx)/s;
  const v0=(top+.5-dy)/s, v1=(bottom-.5-dy)/s;
  const partial=[];
  for(const {m,w,h} of clips){
    const inv=inverse(m);
    const [a,b,c,d,e,f]=inv;
    const minX=a*(a<0?u1:u0)+c*(c<0?v1:v0)+e;
    const maxX=a*(a<0?u0:u1)+c*(c<0?v0:v1)+e;
    const minY=b*(b<0?u1:u0)+d*(d<0?v1:v0)+f;
    const maxY=b*(b<0?u0:u1)+d*(d<0?v0:v1)+f;
    if(maxX<0||maxY<0||minX>=w||minY>=h)return null;
    if(minX<0||minY<0||maxX>=w||maxY>=h)partial.push({inv,w,h});
  }
  return partial;
}

function outsideClip(masks,u,v){
  for(const {inv,w,h} of masks){
    const x=inv[0]*u+inv[2]*v+inv[4], y=inv[1]*u+inv[3]*v+inv[5];
    if(x<0||y<0||x>=w||y>=h)return true;
  }
  return false;
}

// At native scale a horizontal pan has exactly two taps on one source
// row. Keep the same floating-point operation order, including at the edges.
function panRows(out,W,rect,data,w,h,ox,oy,dx,dy,e,f,alpha,alphaOut){
  const {left,right,top,bottom}=rect;
  for(let y=top;y<bottom;y++){
    const row=y-dy+f-oy;
    if(row<0||row>=h)continue;
    const start=row*w;
    for(let x=left;x<right;x++){
      const u=x+.5-dx+e-.5;
      const i=Math.floor(u),col=i-ox;
      if(col < -1 || col>=w)continue;
      const a=4*(start+col),b=a+4,t=u-i;
      const l=col<0?0:(1-t)*alpha*data[a+3]/255;
      const r=col+1>=w?0:t*alpha*data[b+3]/255;
      if(!l&&!r)continue;
      const z=(y*W+x)*4,base=1-(l+r);
      if(alphaOut){
        // Match the general straight-alpha compositor, including its rounding.
        const opacity=l+r,back=out[z+3]/255,total=opacity+back*base;
        for(let c=0;c<3;c++){
          const front=((l?l*data[a+c]:0)+(r?r*data[b+c]:0))/opacity;
          out[z+c]=overChannel("normal",out[z+c],front,opacity,back,total);
        }
        out[z+3]=Math.round(total*255);
        continue;
      }
      for(let c=0;c<3;c++){
        const value=(l?l*data[a+c]:0)+(r?r*data[b+c]:0);
        out[z+c]=Math.round(value+out[z+c]*base);
      }
    }
  }
  return rect;
}

export function composite(out,W,H,s,dx,dy,{w,h,data,bounds,ox=0,oy=0},{m,alpha,rows,blend,matte,clips,isolate,alphaOut}){
  if(!bounds || !alpha)return;
  const [a,b,c,d,e,f]=inverse(m);
  const map=matte&&inverse(matte.m);
  const rect=clip(bounds,m,rows,W,H,s,dx,dy);
  const {left,right,top,bottom}=rect;
  if(left>=right||top>=bottom)return;
  const masks=clips&&classifyClips(clips,rect,s,dx,dy);
  if(masks===null)return;
  if(!isolate&&!masks?.length&&!matte&&!rows&&(!blend||blend==="normal")&&
     s===1&&a===1&&!b&&!c&&d===1&&Number.isInteger(f)&&Number.isInteger(dy))
    return panRows(out,W,rect,data,w,h,ox,oy,dx,dy,e,f,alpha,alphaOut);
  for (let y = top; y < bottom; y++) {
    const v = (y + .5 - dy) / s;
    for (let x = left; x < right; x++) {
      const u = (x + .5 - dx) / s;
      if(masks?.length&&outsideClip(masks,u,v))continue;
      let strength=alpha;
      if(matte){
        const [px,py]=point(map,u,v),im=matte.image;
        const mx=px-(im.ox??0),my=py-(im.oy??0);
        const a=mx>=0&&my>=0&&mx<im.w&&my<im.h?im.data[4*(Math.floor(my)*im.w+Math.floor(mx))+3]/255:0;
        strength*=matte.invert?1-a:a;
        if(!strength)continue;
      }
      let X = a * u + c * v + e - .5;
      const Y = b * u + d * v + f - .5;
      if (Y <= oy-1 || Y >= oy+h) continue;
      if (rows) {
        let j = 1;
        while (j < rows.length - 1 && rows[j][1] < Y) j++;
        const [r, top] = rows[j - 1], [q, bottom] = rows[j];
        X -= r + (q - r) * Math.min(1, Math.max(0, (Y - top) / (bottom - top)));
      }
      if (X <= ox-1 || X >= ox+w) continue;
      const i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j;
      let red = 0, green = 0, blue = 0, opacity = 0;
      for (let k = 0; k < 4; k++) {
        const xx = i - ox + (k & 1), yy = j - oy + (k >> 1);
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const z = (yy * w + xx) * 4;
        const weight = (k & 1 ? fx : 1 - fx) * (k & 2 ? fy : 1 - fy) * strength * data[z + 3] / 255;
        opacity += weight;
        red += weight * data[z]; green += weight * data[z + 1]; blue += weight * data[z + 2];
      }
      const z = (y * W + x) * 4;
      if(!opacity)continue;
      if(isolate){
        if(opacity){
          out[z]=Math.round(red/opacity);out[z+1]=Math.round(green/opacity);
          out[z+2]=Math.round(blue/opacity);out[z+3]=Math.round(255*opacity);
        }
        continue;
      }
      if(alphaOut){
        const base=out[z+3]/255,total=opacity+base*(1-opacity);
        if(total){
          for(let c=0;c<3;c++){
            const back=out[z+c],front=(c===0?red:c===1?green:blue)/opacity;
            out[z+c]=overChannel(blend,back,front,opacity,base,total);
          }
          out[z+3]=Math.round(total*255);
        }
        continue;
      }
      if(blend&&blend!=="normal"&&opacity){
        out[z]=blendChannel(blend,out[z],red,opacity);
        out[z+1]=blendChannel(blend,out[z+1],green,opacity);
        out[z+2]=blendChannel(blend,out[z+2],blue,opacity);
        continue;
      }
      out[z] = Math.round(red + out[z] * (1 - opacity));
      out[z + 1] = Math.round(green + out[z + 1] * (1 - opacity));
      out[z + 2] = Math.round(blue + out[z + 2] * (1 - opacity));
    }
  }
  return rect;
}

// Keep all geometry in source coordinates. Only the pixel buffer is local.
function rasterRegion(im,stride=4*im.w){
  const {w,h,data}=im,bounds=alphaBounds(data,w,h,stride);
  if(!bounds)return {w:0,h:0,data:Buffer.alloc(0),bounds};
  const {x:ox,y:oy,width,height}=bounds;
  if(width*height>=w*h*.8){
    if(stride!==4*w){
      for(let y=1;y<h;y++)data.copy(data,y*4*w,y*stride,y*stride+4*w);
      return {data:data.subarray(0,4*w*h),w,h,bounds,ox:0,oy:0,sourceW:w,sourceH:h};
    }
    return {data,w,h,bounds,ox:0,oy:0,sourceW:w,sourceH:h};
  }
  const pixels=Buffer.allocUnsafe(width*height*4);
  for(let y=0;y<height;y++){
    const start=(oy+y)*stride+ox*4;
    pixels.set(data.subarray(start,start+width*4),y*width*4);
  }
  return {data:pixels,w:width,h:height,bounds,ox,oy,sourceW:w,sourceH:h};
}

function deformed(im,pin){
  // A displaced sample can reach at most |delta| plus one bilinear tap.
  const px=Math.ceil(Math.abs(pin.dx))+1, py=Math.ceil(Math.abs(pin.dy))+1;
  const ox=Math.max(0,im.ox-px),oy=Math.max(0,im.oy-py);
  const w=Math.min(im.sourceW,im.ox+im.w+px)-ox;
  const h=Math.min(im.sourceH,im.oy+im.h+py)-oy;
  const data=Buffer.alloc(w*h*4);
  for(let y=0;y<im.h;y++)
    data.set(im.data.subarray(y*im.w*4,(y+1)*im.w*4),((y+im.oy-oy)*w+im.ox-ox)*4);
  warp(data,w,h,pin,ox,oy);
  return {data,w,h,ox,oy,bounds:{x:ox,y:oy,width:w,height:h}};
}

// Keep at most one composited background, plus decoded images in use by
// the current scene and a bounded reserve for returning masks and sprites.
export function* renderFrames(p, time, draft, read = decodeRaster, useCache = true, area = null, transparent = false) {
  const video = time === null;
  const h = video ? (draft ? 360 : p.height) : p.h;
  const w = video ? outputWidth(p,h) : p.w;
  if(w>16384||w*h>64000000)throw Error("Output too wide. Lower the export height.");
  const paper=transparent?0:p.background?Buffer.from(p.background.slice(1)+"ff","hex"):255;
  const s = Math.min(w/p.w,h/p.h), dx=(w-p.w*s)/2, dy=(h-p.h*s)/2;
  const [from,to]=area||[0,p.duration];
  const count = video ? Math.ceil((to-from)*p.fps/1000) : 1;
  const stamp=i=>from+(i*1000)/p.fps;
  const data = Buffer.alloc(w*h*4);
  let held=false;
  const images = new Map();
  // Keys reference existing project data. Only keep inactive RGBA within budget.
  const inactive=new Map(), budget=useCache?16*1024*1024:0;
  let bytes=0;
  function retainVisible(ops){
    const active=new Set();
    for(const op of drawSources(ops)){
      active.add(op.src);
      if(op.matte)active.add(op.matte.src);
      if(op.fx)for(const fx of op.fx)if(fx.mask)active.add(fx.mask.src);
    }
    for(const [src,im] of images){
      if(active.has(src)){
        if(inactive.delete(src))bytes-=im.data.byteLength;
      }else if(!inactive.has(src)){
        if(!budget||im.data.byteLength>budget){images.delete(src);continue}
        inactive.set(src,im.data.byteLength);
        bytes+=im.data.byteLength;
      }
    }
    while(bytes>budget||inactive.size>128){
      const oldest=inactive.keys().next().value;
      bytes-=inactive.get(oldest);
      inactive.delete(oldest);
      images.delete(oldest);
    }
  }
  let saved = [], background;
  let list = drawList(p,time ?? from);
  function get(op) {
    if (!images.has(op.src)) {
      const bytes=Buffer.from(op.src.split(",")[1], "base64");
      images.set(op.src,read===decodeRaster?readPng(bytes,true):rasterRegion(read(bytes)));
    }
    return images.get(op.src);
  }
  // Output still contains the preceding frame. Restore only pixels painted
  // above the saved prefix, then redraw the current foreground in full.
  let damage=null;
  function restore(){
    if(!damage)return;
    const {left,right,top,bottom}=damage;
    if((right-left)*(bottom-top)>w*h/2)background.copy(data);
    else for(let y=top;y<bottom;y++){
      const start=4*(y*w+left);
      background.copy(data,start,start,4*(y*w+right));
    }
  }
  // Retain full-size overlay pixels, including transparent margins used
  // for centering. URL keys reference project frames, never video batches.
  const textures=new Map();
  let textureBytes=0,mediaReader,lastSource,lastMedia;
  function texture(fx){
    mediaReader??=frameReader();
    const src=mediaReader(fx.asset,fx.index,fx.fps);
    if(src===lastSource)return lastMedia;
    const cached=textures.get(src);
    const image=cached||read(Buffer.from(src.split(",")[1],"base64"));
    if(useCache&&fx.asset.frames&&image.data.buffer.byteLength<=budget){
      if(cached)textures.delete(src);
      else textureBytes+=image.data.buffer.byteLength;
      textures.set(src,image);
      while(textureBytes>budget||textures.size>64){
        const first=textures.keys().next().value;
        textureBytes-=textures.get(first).data.buffer.byteLength;
        textures.delete(first);
      }
    }
    lastSource=src;lastMedia=image;
    return image;
  }
  function paint(target,op,grouped=false){
    if(op.fx||op.children||grouped){
      const raster=item=>{
        const pixels=Buffer.alloc(w*h*4);
        let im=get(item);
        if(item.pin&&im.bounds)im=deformed(im,item.pin);
        if(item.matte)item.matte.image=get(item.matte);
        composite(pixels,w,h,s,dx,dy,im,{...item,isolate:true});
        return pixels;
      };
      for(const fx of op.fx||[])if(fx.asset)fx.media=texture(fx);
      let pixels;
      if(op.children){
        pixels=Buffer.alloc(w*h*4);
        for(const child of op.children)paint(pixels,child,true);
      }else{
        const input=op.adjustment?target:raster({...op,alpha:1});
        pixels=op.fx?applyStack(input,w,h,[s,0,0,s,dx,dy],op.fx,raster):input;
        if((grouped||transparent)&&op.adjustment){
          target.set(mixAdjustment(input,pixels,op.alpha));
          if(!grouped)damage={left:0,right:w,top:0,bottom:h};
          return;
        }
      }
      const masks=op.clips?.map(c=>({...c,inv:inverse(c.m)}));
      for(let i=0;i<pixels.length;i+=4){
        const a=op.alpha*pixels[i+3]/255;
        if(!a||masks&&outsideClip(masks,(i/4%w+.5-dx)/s,(Math.floor(i/4/w)+.5-dy)/s))continue;
        if(grouped&&target[i+3]!==255){
          const base=target[i+3]/255,total=a+base*(1-a);
          for(let k=0;k<3;k++){
            const back=target[i+k],front=pixels[i+k];
            const over=op.blend&&op.blend!=="normal"?blendChannel(op.blend,back,front,1):front;
            target[i+k]=Math.round((back*base*(1-a)+a*(front*(1-base)+over*base))/total);
          }
          target[i+3]=Math.round(total*255);
          continue;
        }
        if(transparent){
          const base=target[i+3]/255,total=a+base*(1-a);
          for(let k=0;k<3;k++){
            target[i+k]=overChannel(op.blend,target[i+k],pixels[i+k],a,base,total);
          }
          target[i+3]=Math.round(total*255);
          continue;
        }
        for(let k=0;k<3;k++)target[i+k]=op.blend&&op.blend!=="normal"?
          blendChannel(op.blend,target[i+k],pixels[i+k]*a,a):
          Math.round(target[i+k]*(1-a)+pixels[i+k]*a);
      }
      damage={left:0,right:w,top:0,bottom:h};
      return;
    }
    let im=get(op);
    if(op.pin && im.bounds)im=deformed(im,op.pin);
    if(op.matte)op.matte.image=get(op.matte);
    const rect=composite(target,w,h,s,dx,dy,im,transparent?{...op,alphaOut:true}:op);
    if(!rect||rect.left>=rect.right||rect.top>=rect.bottom)return;
    if(!damage)damage=rect;
    else{
      damage.left=Math.min(damage.left,rect.left);
      damage.right=Math.max(damage.right,rect.right);
      damage.top=Math.min(damage.top,rect.top);
      damage.bottom=Math.max(damage.bottom,rect.bottom);
    }
  }
  for (let i=0;i<count;i++) {
    const ms = time ?? stamp(i);
    const next = i+1<count ? drawList(p,stamp(i+1)) : [];
    const repeated = useCache ? commonPrefix(list,next) : 0;
    const fade=fadeAt(p,ms);
    const reuseNext=useCache && i+1<count && repeated===list.length &&
      repeated===next.length && fade===fadeAt(p,stamp(i+1));
    if(held){
      // The previous output already includes the fade. Share it read-only.
      yield {data,w,h,repeated:true};
      list=next;
      held=reuseNext;
      continue;
    }
    held=reuseNext;
    if(i)retainVisible(list);
    const reusable = saved.length && commonPrefix(saved,list)===saved.length;
    let start=0;
    if (reusable) {
      restore();
      start=saved.length;
    } else {
      saved=[];
      data.fill(paper);
    }
    damage=null;
    for(let j=start;j<list.length;j++){
      paint(data,list[j]);
      if(j+1===repeated){
        background??=Buffer.allocUnsafe(data.length);
        data.copy(background);
        damage=null;
        saved=list.slice(0,repeated);
      }
    }
    if(fade)damage={left:0,right:w,top:0,bottom:h};
    if(fade)for(let j=0;j<data.length;j+=4){
      data[j]*=1-fade;
      data[j+1]*=1-fade;
      data[j+2]*=1-fade;
    }
    // Consume this read-only buffer before requesting the next frame.
    yield {data,w,h};
    list=next;
  }
}

export async function encode(p, output, time, audio, draft, options={}) {
  const {signal,onProgress}=options;
  signal?.throwIfAborted();
  const area=options.workArea?p.workArea:null;
  if(options.workArea&&!area)throw Error("Set a work area first");
  const webm=options.format==="webm";
  const frames=renderFrames(p,time,draft,decodeRaster,true,area,webm);
  if(time!==null)return writeFileSync(output,png(frames.next().value),{flag:"wx"});
  const h=draft?360:p.height, w=outputWidth(p,h);
  const args=["-v","error","-n","-filter_threads","2","-threads","2",
    "-f","rawvideo","-pix_fmt","rgba","-s",w+"x"+h,"-r",String(p.fps),"-i","pipe:0"];
  if(audio&&area)args.push("-ss",String(area[0]/1000));
  if(audio)args.push("-i",audio,"-map","0:v","-map","1:a","-af","volume="+(p.audio?.volume??1)+",apad","-shortest","-c:a","aac");
  const encoder=webm?"libvpx-vp9":options.encoder||(p.codec==="H.265"?"libx265":"libx264");
  const settings=webm?webmAlphaOptions(p.quality??16):videoOptions(encoder,p.quality??16,options.preset);
  if(webm&&audio)throw Error("Transparent WebM export currently supports video only. Export MP4 to include audio.");
  if(encoder.endsWith("_vaapi"))args.unshift(...settings.splice(0,2));
  args.push(...settings,...(webm?["-f","webm"]:["-movflags","+faststart"]),output);
  const total=Math.ceil((area?area[1]-area[0]:p.duration)*p.fps/1000);
  const start=performance.now();
  let plan=!webm&&(encoder==="libx264"||encoder==="libx265")?holdPlan(p,area?.[0]??0,total):null;
  if(plan && !await supportsHolds())plan=null;
  signal?.throwIfAborted();
  if(plan){
    const pixelFormat=settings[settings.indexOf("-pix_fmt")+1];
    args.splice(-1,0,"-vf","format="+pixelFormat+","+plan.filter);
  }
  let transferred=0;
  if(audio)args.splice(-1,0,"-t",String(total/p.fps));
  let frame=0,renderMs=0,pipeMs=0,last=-Infinity,diagnostics="";
  const proc=spawn(ffmpeg(),args,{windowsHide:true,stdio:["pipe","ignore","pipe"]});
  proc.stderr.on("data",chunk=>diagnostics=(diagnostics+chunk).slice(-1024));
  const cancel=()=>proc.kill();
  signal?.addEventListener("abort",cancel,{once:true});
  let failure;
  const done=new Promise(resolve=>{
    proc.stdin.on("error",err=>failure??=err);
    proc.on("error",err=>failure??=err);
    proc.on("close",resolve);
  });
  function report(done){
    const elapsed=performance.now()-start;
    if(onProgress&&(done||elapsed-last>=200)){
      last=elapsed;
      onProgress({frame,total,transferred,elapsed,renderMs,pipeMs,encoder,w,h,done});
    }
  }
  try {
    while(frame<total){
      signal?.throwIfAborted();
      if(failure)throw failure;
      const before=performance.now();
      const {data,repeated}=frames.next().value;
      const ready=performance.now();
      renderMs+=ready-before;
      if(plan&&!plan.send[frame]){
        // Never silently drop a changed draw list if new channels are added.
        if(!repeated)throw Error("Unexpected change during a frame hold");
        frame++;
        continue;
      }
      transferred++;
      await new Promise((resolve,reject)=>proc.stdin.write(data,e=>e?reject(e):resolve()));
      pipeMs+=performance.now()-ready;
      frame++;
      report(false);
    }
  } finally {
    proc.stdin.end();
    const code=await done;
    signal?.removeEventListener("abort",cancel);
    signal?.throwIfAborted();
    if(code!==0&&diagnostics)throw Error(encoder+" · "+diagnostics.trim());
    if(failure)throw failure;
    if(code!==0)throw Error("FFmpeg failed ("+code+")");
  }
  report(true);
}
