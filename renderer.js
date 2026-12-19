import {ffmpeg} from "./media.js";
import {warp} from "./deformation.js";
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { inverse, point, fadeAt } from "./engine.js";
import { drawList, commonPrefix } from "./composite.js";
import { decode, png } from "./pixels.js";
import { alphaBounds } from "./raster-data.js";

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
function outputWidth(p,h){
  return p.fitOutput?Math.max(2,2*Math.round(h*p.w/p.h/2)):h*16/9;
}
export function composite(out,W,H,s,dx,dy,{w,h,data,bounds},{m,alpha,rows,blend,matte,clips}){
  if(!bounds || !alpha)return;
  const [a,b,c,d,e,f]=inverse(m);
  const masks=clips?.map(c=>({...c,inv:inverse(c.m)}));
  const map=matte&&inverse(matte.m);
  const {left,right,top,bottom}=clip(bounds,m,rows,W,H,s,dx,dy);
  for (let y = top; y < bottom; y++) {
    const v = (y + .5 - dy) / s;
    for (let x = left; x < right; x++) {
      const u = (x + .5 - dx) / s;
      if(masks?.some(({inv,w,h})=>{const [x,y]=point(inv,u,v);return x<0||y<0||x>=w||y>=h}))continue;
      let strength=alpha;
      if(matte){
        const [mx,my]=point(map,u,v),im=matte.image;
        const a=mx>=0&&my>=0&&mx<im.w&&my<im.h?im.data[4*(Math.floor(my)*im.w+Math.floor(mx))+3]/255:0;
        strength*=matte.invert?1-a:a;
        if(!strength)continue;
      }
      let X = a * u + c * v + e - .5;
      const Y = b * u + d * v + f - .5;
      if (Y <= -1 || Y >= h) continue;
      if (rows) {
        let j = 1;
        while (j < rows.length - 1 && rows[j][1] < Y) j++;
        const [r, top] = rows[j - 1], [q, bottom] = rows[j];
        X -= r + (q - r) * Math.min(1, Math.max(0, (Y - top) / (bottom - top)));
      }
      if (X <= -1 || X >= w) continue;
      const i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j;
      let red = 0, green = 0, blue = 0, opacity = 0;
      for (let k = 0; k < 4; k++) {
        const xx = i + (k & 1), yy = j + (k >> 1);
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const z = (yy * w + xx) * 4;
        const weight = (k & 1 ? fx : 1 - fx) * (k & 2 ? fy : 1 - fy) * strength * data[z + 3] / 255;
        opacity += weight;
        red += weight * data[z]; green += weight * data[z + 1]; blue += weight * data[z + 2];
      }
      const z = (y * W + x) * 4;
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
}

// Keep at most one composited background, plus decoded images in use by
// the current scene. No per-frame arrays proportional to the film length.
export function* renderFrames(p, time, draft, read = decode, useCache = true) {
  const video = time === null;
  const h = video ? (draft ? 360 : p.height) : p.h;
  const w = video ? outputWidth(p,h) : p.w;
  if(w>16384||w*h>64000000)throw Error("Output too wide. Lower the export height.");
  const paper=p.background?Buffer.from(p.background.slice(1)+"ff","hex"):255;
  const s = Math.min(w/p.w,h/p.h), dx=(w-p.w*s)/2, dy=(h-p.h*s)/2;
  const count = video ? Math.ceil(p.duration*p.fps/1000) : 1;
  const data = Buffer.alloc(w*h*4);
  const images = new Map();
  let saved = [], background;
  let list = drawList(p,time ?? 0);
  function get(op) {
    if (!images.has(op.src)) {
      const im = read(Buffer.from(op.src.split(",")[1], "base64"));
      images.set(op.src, {...im,bounds:alphaBounds(im.data,im.w,im.h)});
    }
    return images.get(op.src);
  }
  function paint(target,op){
    let im=get(op);
    if(op.pin){
      const data=Buffer.from(im.data);warp(data,im.w,im.h,op.pin);
      im={...im,data,bounds:alphaBounds(data,im.w,im.h)};
    }
    if(op.matte)op.matte.image=get(op.matte);
    composite(target,w,h,s,dx,dy,im,op);
  }
  for (let i=0;i<count;i++) {
    const ms = time ?? (i*1000)/p.fps;
    const next = i+1<count ? drawList(p,((i+1)*1000)/p.fps) : [];
    const repeated = useCache ? commonPrefix(list,next) : 0;
    const reusable = saved.length && commonPrefix(saved,list)===saved.length;
    let start=0;
    if (reusable) {
      background.copy(data);
      start=saved.length;
    } else {
      saved=[];
      data.fill(paper);
    }
    for(let j=start;j<list.length;j++){
      paint(data,list[j]);
      if(j+1===repeated){
        background??=Buffer.allocUnsafe(data.length);
        data.copy(background);
        saved=list.slice(0,repeated);
      }
    }
    const fade=fadeAt(p,ms);
    if(fade)for(let j=0;j<data.length;j+=4){
      data[j]*=1-fade;
      data[j+1]*=1-fade;
      data[j+2]*=1-fade;
    }
    // Consumers must finish writing one frame before requesting the next.
    yield {data,w,h};
    const required=new Set(next.flatMap(op=>[op.src,op.matte?.src]));
    for(const src of images.keys())if(!required.has(src))images.delete(src);
    list=next;
  }
}

export async function encode(p, output, time, audio, draft) {
  const frames=renderFrames(p,time,draft);
  if(time!==null)return writeFileSync(output,png(frames.next().value),{flag:"wx"});
  const h=draft?360:p.height, w=outputWidth(p,h);
  const args=["-v","error","-n","-filter_threads","2","-threads","2",
    "-f","rawvideo","-pix_fmt","rgba","-s",w+"x"+h,"-r",String(p.fps),"-i","pipe:0"];
  if(audio)args.push("-i",audio,"-map","0:v","-map","1:a","-af","volume="+(p.audio?.volume??1)+",apad","-shortest","-c:a","aac");
  // Bound x264 frame buffers on many-core machines without changing CRF.
  const hevc=p.codec==="H.265";
  args.push("-c:v",hevc?"libx265":"libx264","-threads","4",...(hevc?["-x265-params","pools=2","-tag:v","hvc1"]:["-x264-params","sync-lookahead=0"]),"-preset","veryfast","-crf",String(p.quality??16),"-pix_fmt","yuv420p","-movflags","+faststart",output);
  const proc=spawn(ffmpeg(),args,{windowsHide:true,stdio:["pipe","ignore","inherit"]});
  let failure;
  const done=new Promise(resolve=>{
    proc.stdin.on("error",err=>failure??=err);
    proc.on("error",err=>failure??=err);
    proc.on("close",resolve);
  });
  try {
    for (const {data} of frames) {
      if(failure)throw failure;
      await new Promise((resolve,reject)=>proc.stdin.write(data,e=>e?reject(e):resolve()));
    }
  } finally {
    proc.stdin.end();
    const code=await done;
    if(failure)throw failure;
    if(code!==0)throw Error("FFmpeg failed ("+code+")");
  }
}
