import { morph } from "./masks.js";
import { gradeCube } from "./vfx-lut.js";
import { framePose, val, mul, point, inverse } from "./engine.js";
import { frameIndex } from "./vfx-assets.js";
import { channel, particles } from "./vfx-model.js";

const clamp=x=>Math.max(0,Math.min(1,x));
// Time-independent effects can participate in background reuse. Snapshot the
// values used by this frame, not the mutable Inspector settings. The world
// matrix is checked after nesting and is never part of this local signature.
const reusableTypes=new Set(["Color Tint","Exposure","Glow","Eye Glow","Inner Glow",
 "Screen Crack","Comic Split Screen","Outline","Black & White Invert","Inner Shadow","Outer Glow","Rim Light","Drop Shadow","Bloom","Gaussian Blur","Directional Blur",
 "Brightness / Contrast","Gradient Map","Vignette","RGB Split","Manga Halftone"]);
export function resolveStack(p,l,t,at){
 if(l.fxBypass||!l.effects?.length)return;
 const list=[];
 for(const f of l.effects){
   if(!f.enabled||l.fxSolo&&l.fxSolo!==f.id||t<f.start||t>=f.end)continue;
   const v={};
   for(const k of Object.keys(f.values))v[k]=val(l,t,channel(f,k));
   const opacity=v.opacity/100*Math.min(1,f.fadeIn?(t-f.start)/f.fadeIn:1,f.fadeOut?(f.end-t)/f.fadeOut:1);
   if(!opacity||f.type==="Impact Frame"&&(t-f.start)*p.fps>=1000*Math.round(v.frames))continue;
   const anchor=p.layers.find(a=>a.id===f.anchor)||l;
   const mask=f.maskId&&p.layers.find(a=>a.id===f.maskId&&a.src);
   const fx={f,v,adjustment:l.adjustment,opacity,time:(t-f.start)/1000,fps:p.fps,m:at(anchor).m,
     history:delay=>framePose(p,Math.max(0,t-delay))(anchor).m};
   if(f.asset){
     fx.index=frameIndex(f.asset,f,fx.time);
     if(fx.index<0)continue;
     fx.asset=f.asset;fx.fps=f.fps??24;fx.width=p.w;fx.height=p.h;
   }
   if(mask){
     const key=mask.maskKeys?.findLast(k=>k.time<=t);
     fx.mask={src:key?.src||mask.src,m:at(mask).m,alpha:at(mask).alpha};
   }
   if(reusableTypes.has(f.type)&&!mask&&!f.asset&&!f.anchor&&f.mask==="none")
     fx.signature=JSON.stringify([f.type,f.blend,!!f.behind,f.side,v,opacity]);
   list.push(fx);
 }
 return list.length?list:undefined;
}
export function nestStack(list,m){
 for(const fx of list||[]){
   fx.m=mul(m,fx.m);
   if(fx.asset)fx.comp=fx.comp?mul(m,fx.comp):m;
   if(fx.mask)fx.mask.m=mul(m,fx.mask.m);
   const history=fx.history;
   fx.history=d=>mul(m,history(d));
 }
}
// Two separable moving averages. Zero outside the canvas, including the blur fringe.
function blur(input,w,h,r,tmp=new Float32Array(input.length),out=new Float32Array(input.length)){
 r=Math.min(Math.max(w,h),Math.round(r));
 if(!r)return input;

 const pass=(a,b,n,lines,step,stride)=>{
   for(let q=0;q<lines;q++){
     let sum=0,i=q*stride;
     for(let j=-r;j<n;j++){
       if(j+r<n)sum+=a[i+(j+r)*step];
       if(j>r)sum-=a[i+(j-r-1)*step];
       if(j>=0)b[i+j*step]=sum/(2*r+1);
     }
   }
 };
 pass(input,tmp,w,h,1,w);pass(tmp,out,h,w,w,1);
 return out;
}
function alphaPlane(data){
 const a=new Float32Array(data.length/4);
 for(let i=0;i<a.length;i++)a[i]=data[i*4+3]/255;
 return a;
}
function coverage(fx,source,w,h,s,read){
 const {f,v}=fx;
 if(f.mask==="none")return;
 const base=alphaPlane(fx.mask?read(fx.mask):source);
 let mask=base;
 if(v.expand||f.mask==="edge"){
   const soft=blur(base,w,h,Math.max(1,(Math.abs(v.expand)||3)*s));
   mask=soft;
   for(let i=0;i<mask.length;i++)mask[i]=f.mask==="edge"?clamp(Math.abs(base[i]-soft[i])*3):
     clamp((soft[i]-(v.expand>0?.03:.87))*10);
 }
 if(v.feather)mask=blur(mask,w,h,v.feather*s);
 if(f.mask==="outside")for(let i=0;i<mask.length;i++)mask[i]=1-mask[i];
 return mask;
}
function mix(mode,a,b){
 if(mode==="screen")return 255-(255-a)*(255-b)/255;
 if(mode==="add")return Math.min(255,a+b);
 if(mode==="multiply")return a*b/255;
 return b;
}
// Work in straight RGBA. Layers are isolated before compositing onto the page.
// An adjustment replaces the colour of its input, even at translucent edges.
// Cross-fade in premultiplied space, returning straight RGBA to both backends.
export function mixAdjustment(input,output,amount){
 if(input===output||amount===1)return output;
 for(let i=0;i<input.length;i+=4){
   const a=input[i+3]*(1-amount),b=output[i+3]*amount,total=a+b;
   if(total)for(let k=0;k<3;k++)output[i+k]=(input[i+k]*a+output[i+k]*b)/total;
   output[i+3]=total;
 }
 return output;
}

export function applyStack(data,w,h,matrix,stack,read){
 const original=data;
 for(const fx of stack){
   const {v,f}=fx,m=mul(matrix,fx.m),s=Math.hypot(m[0],m[1]);
   if(fx.asset&&!fx.media)continue;
   const mask=coverage(fx,original,w,h,s,read);
   const dst=new Uint8ClampedArray(data.length);
   const color=[v.red,v.green,v.blue],gain=v.intensity/100;
   const [cx,cy]=point(m,v.x??0,v.y??0);
   const exposure=2**v.stops;
   if(f.type==="Exposure"||f.type==="Color Tint"){
     for(let i=0;i<data.length;i+=4){
       const y=(data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722)/255;
       for(let k=0;k<3;k++)dst[i+k]=f.type==="Exposure"?data[i+k]*exposure:
         data[i+k]+(y*color[k]-data[i+k])*gain;
       dst[i+3]=data[i+3];
     }
   }
   else renderEffect({fx,m,matrix,data,dst,w,h,color,gain,s,cx,cy});
   // At full coverage the straight-RGBA output is already the final blend.
   if(!mask&&fx.opacity===1&&(f.blend==="normal"||f.type==="Overlay")){
     data=dst;
     continue;
   }
   for(let i=0;i<data.length;i+=4){
     const a=fx.opacity*(mask?mask[i/4]:1),before=data[i+3]/255,after=dst[i+3]/255;
     const alpha=before*(1-a)+after*a;
     if(alpha)for(let k=0;k<3;k++){
       const u=data[i+k],b=dst[i+k],blend=b+(mix(f.type==="Overlay"?"normal":f.blend,u,b)-b)*before;
       dst[i+k]=(u*before*(1-a)+blend*after*a)/alpha;
     }
     dst[i+3]=alpha*255;
   }
   data=dst;
 }
 return data;
}

function hash(n){
 n=Math.imul(n^(n>>>16),0x7feb352d);
 n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(t,seed,smooth=1){
 const i=Math.floor(t),u=t-i,q=u+smooth*(u*u*(3-2*u)-u);
 return (hash(i+seed)*(1-q)+hash(i+1+seed)*q)*2-1;
}
function stroke(plane,w,h,x,y,X,Y,r,alpha=1){
 const dx=X-x,dy=Y-y,dist=dx*dx+dy*dy||1;
 const a=Math.max(0,Math.floor(Math.min(x,X)-r-1)),b=Math.min(w,Math.ceil(Math.max(x,X)+r+1));
 const top=Math.max(0,Math.floor(Math.min(y,Y)-r-1)),bottom=Math.min(h,Math.ceil(Math.max(y,Y)+r+1));
 for(let j=top;j<bottom;j++)for(let i=a;i<b;i++){
   const u=clamp(((i-x)*dx+(j-y)*dy)/dist),ex=i-x-u*dx,ey=j-y-u*dy;
   const v=clamp(r+.55-Math.sqrt(ex*ex+ey*ey))*alpha,k=j*w+i;
   if(v>plane[k])plane[k]=v;
 }
}
function ink(dst,i,color,opacity,behind=false){
 const a=clamp(opacity),b=dst[i+3]/255,cover=behind?a*(1-b):a,total=b+a-b*a;
 if(!cover)return;
 for(let k=0;k<3;k++)dst[i+k]=(dst[i+k]*(total-cover)+color[k]*cover)/total;
 dst[i+3]=total*255;
}
// Generate the complete fracture from a stable seed. Growth clips each
// segment along its length so branches never jump on a backwards seek.
function crack({fx,w,h,dst,data,cx,cy,s,color},angle,seed){
 const v=fx.v,count=Math.round(v.branches),length=v.length*s;
 dst.set(data);
 if(!count||!v.growth)return;
 const plane=new Float32Array(w*h),progress=v.growth/100;
 for(let i=0;i<count;i++){
   const base=seed+i*131;
   const theta=angle+(i+.6*hash(base))*2*Math.PI/count;
   const radius=length*(.58+.42*hash(base+1));
   let x=cx,y=cy;
   for(let j=0;j<12;j++){
     const u=clamp(12*progress-j);
     if(!u)break;
     const k=base+4*j+2,d=theta+(hash(k)-.5)*v.chaos/25;
     const X=x+u*Math.cos(d)*radius/12,Y=y+u*Math.sin(d)*radius/12;
     const r=s*v.thickness*(1-j/14)/2;
     stroke(plane,w,h,x,y,X,Y,r);
     if(j>1&&hash(k+1)>.64){
       const a=d+(hash(k+2)>.5?1:-1)*(.4+hash(k+3));
       const span=clamp((12*progress-j)/2)*radius*.12;
       stroke(plane,w,h,x,y,x+span*Math.cos(a),y+span*Math.sin(a),r*.48,.85);
     }
     x=X;y=Y;
   }
 }
 for(let i=0;i<plane.length;i++)if(plane[i])ink(dst,4*i,color,plane[i]);
}

function renderEffect(ctx){
 const {fx,m,matrix,data,dst,w,h,color,gain,s,cx,cy}=ctx,{f,v,time}=fx;
 const type=f.type,seed=Math.round(v.seed)*919,phase=time*v.speed;
 const angle=v.direction*Math.PI/180+Math.atan2(m[1],m[0]);
 const r=Math.max(.5,s*v.radius);
 if(type==="3D LUT")return gradeCube(f.lut,data,dst);
 if(type==="Black & White Invert"){
   for(let i=0;i<data.length;i+=4){
     dst[i]=dst[i+1]=dst[i+2]=255-(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2]);
     dst[i+3]=data[i+3];
   }
   return;
 }
 if(type==="Outline"){
   dst.set(data);
   morph(dst,w,h,Math.min(Math.max(w,h),Math.max(1,Math.round(s*v.thickness))),true);
   for(let i=0;i<data.length;i+=4){
     const a=dst[i+3],original=data[i+3];
     if(!a)continue;
     for(let k=0;k<3;k++)dst[i+k]=(data[i+k]*original+color[k]*(a-original))/a;
   }
   return;
 }
 if(type==="Gaussian Blur")return soften(data,dst,w,h,r);
 if(type==="Screen Crack")return crack(ctx,angle,seed);
 if(type==="Comic Split Screen"||type==="Displacement Map"||type==="Directional Blur"||type==="Turbulent Displace")return resample(ctx,angle,r);
 if(type==="Overlay"){
   dst.set(data);
   const image=fx.media;
   const space=f.fit?(fx.comp?mul(matrix,fx.comp):matrix):m;
   const center=f.fit?point(space,fx.width/2,fx.height/2):[cx,cy];
   const zoom=(f.fit?Math.min(fx.width/image.w,fx.height/image.h):(fx.proxy||1))*v.zoom/100;
   const [ia,ib,ic,id]=inverse(space);
   const keyColor=[1,3,5].map(i=>parseInt(f.keyColor.slice(i,i+2),16));
   const strongest=keyColor.indexOf(Math.max(...keyColor));
   const rgb=[0,0,0];
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const dx=x+.5-center[0],dy=y+.5-center[1];
     const u=Math.floor((ia*dx+ic*dy)/zoom+image.w/2),v0=Math.floor((ib*dx+id*dy)/zoom+image.h/2);
     if(u<0||u>=image.w||v0<0||v0>=image.h)continue;
     const j=(u+v0*image.w)*4;
     let a=image.data[j+3]/255;
     for(let k=0;k<3;k++)rgb[k]=image.data[j+k];
     if(f.keyMode==="Chroma Key"){
       const d=Math.hypot(rgb[0]-keyColor[0],rgb[1]-keyColor[1],rgb[2]-keyColor[2]);
       a*=clamp((d-v.tolerance)/Math.max(1,v.softness));
       const max=Math.max(rgb[(strongest+1)%3],rgb[(strongest+2)%3]);
       rgb[strongest]-=Math.max(0,rgb[strongest]-max)*v.spill/100;
     }else if(f.keyMode!=="Alpha"){
       const level=f.keyMode==="Remove black"?Math.max(...rgb):rgb[0]*.213+rgb[1]*.715+rgb[2]*.072;
       a*=clamp((level-v.threshold)/Math.max(1,v.softness));
     }
     const i=(x+y*w)*4;
     for(let k=0;k<3;k++)rgb[k]+=(mix(f.blend,dst[i+k],rgb[k])-rgb[k])*dst[i+3]/255;
     ink(dst,i,rgb,a,f.behind);
   }
   return;
 }
 if(type==="Impact Frame"){
   for(let i=0;i<data.length;i+=4){
     const luma=data[i]*.213+data[i+1]*.715+data[i+2]*.072;
     let q=clamp(.5+(luma-v.threshold)*v.contrast/255);
     if(f.style==="Threshold")q=+(q>=.5);
     if(f.style==="Silhouette")q=0;
     if(f.style==="Inverted")q=1-q;
     for(let k=0;k<3;k++)dst[i+k]=q*(f.style==="Color"?color[k]:255);
     dst[i+3]=data[i+3];
   }
   return;
 }
 if(["Camera Shake","Motion Blur","Afterimage"].includes(type)){
   motion(ctx);return;
 }
 dst.set(data);
 if(particles.includes(type)){emit(ctx,angle);return}
 if(["Vignette","Film Grain","Gradient Map","Brightness / Contrast","RGB Split","Manga Halftone","Ink Dissolve","Light Sweep","Zoom Punch"].includes(type)){
   grade(ctx,angle,r);return;
 }
 if(["Inner Glow","Outer Glow","Rim Light","Drop Shadow","Inner Shadow","Bloom"].includes(type)){
   const alpha=alphaPlane(data),bloom=type==="Bloom";
   if(bloom)for(let i=0;i<alpha.length;i++)alpha[i]*=clamp((Math.max(data[4*i],data[4*i+1],data[4*i+2])-v.threshold)/Math.max(1,255-v.threshold));
   const light=blur(blur(alpha,w,h,r*.62),w,h,r*.62);
   const dx=Math.round((v.length||0)*s*Math.cos(angle||0)),dy=Math.round((v.length||0)*s*Math.sin(angle||0));
   for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
     const u=x-dx,b=y-dy;
     const value=u>=0&&u<w&&b>=0&&b<h?light[u+b*w]:0;
     if(type==="Inner Glow"||type==="Rim Light"||type==="Inner Shadow"){
       const q=clamp(gain*(1-value)*alpha[i]);
       for(let k=0;k<3;k++)dst[4*i+k]+=(color[k]-data[4*i+k])*q;
     }else if(bloom){
       for(let k=0;k<3;k++)dst[4*i+k]+=color[k]*gain*value*(1-data[4*i+k]/255);
       dst[i*4+3]+=gain*value*(255-data[i*4+3]);
     }else ink(dst,4*i,color,gain*value,true);
   }
   return;
 }
 const plane=new Float32Array(w*h);
 if(type==="Glow"||type==="Energy Aura"){
   const aura=type==="Energy Aura";
   for(let i=0;i<plane.length;i++){
     const j=i*4;
     plane[i]=data[j+3]/255*(aura?1:clamp((Math.max(data[j],data[j+1],data[j+2])-v.threshold)/Math.max(1,255-v.threshold)));
   }
   const near=blur(plane,w,h,aura?s*v.thickness:r*.38),far=blur(blur(plane,w,h,r*.7),w,h,r*.7);
   const dx=Math.cos(angle)*v.height*s,dy=Math.sin(angle)*v.height*s,secondary=[v.red2,v.green2,v.blue2];
   for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
     if(aura){
       if(plane[i]===1)continue;
       const d=(x*dy-y*dx)/(v.height*s*Math.max(s,.001));
       const wave=.58+.28*noise(d/37+phase,seed)+.14*noise(d/12-2*phase,seed+91);
       let plume=0;
       for(let j=1;j<=5;j++){
         const u=wave*j/5,xx=Math.round(x-u*dx),yy=Math.round(y-u*dy);
         if(xx>=0&&xx<w&&yy>=0&&yy<h)plume+=far[yy*w+xx]*(6-j)/12;
       }
       ink(dst,4*i,secondary,plume*gain*.88,true);
       ink(dst,4*i,color,(near[i]*2+far[i]*wave)*gain,true);
     }else{
       const intensity=(near[i]*.45+far[i]*.95)**v.falloff;
       ink(dst,4*i,color,(1-Math.exp(-intensity*gain))*(1-.85*plane[i]),f.behind);
     }
   }
   return;
 }
 if(type==="Radial Speed Lines"){
   const size=Math.hypot(w,h);
   for(let j=0;j<v.count;j++){
     const a=hash(seed+j)*Math.PI*2,dx=Math.cos(a),dy=Math.sin(a);
     const u=(hash(seed+j+3000)+phase%1+1)%1;
     const start=r+size*(.16+.48*u);
     const len=v.length*s*(.4+hash(seed+j+4000)),alpha=Math.sin(u*Math.PI);
     for(let k=0;k<8;k++){
       const d=start+k*len/8;
       stroke(plane,w,h,cx+d*dx,cy+d*dy,cx+(d+len/8)*dx,cy+(d+len/8)*dy,s*v.thickness*(k+1)/18,alpha);
     }
   }
   for(let i=0;i<plane.length;i++)if(plane[i])ink(dst,i*4,color,plane[i],f.behind);
   return;
 }
 const size=s*v.thickness/2;
 if(type==="Energy Slash"){
   const [X,Y]=point(m,v.endX,v.endY);
   let a=cx,b=cy;
   for(let i=1;i<=48;i++){
     const u=i/48;
     const x=cx+(X-cx)*u,y=cy+(Y-cy)*u+4*u*(1-u)*v.bendY*s;
     stroke(plane,w,h,a,b,x,y,Math.sin(u*Math.PI)*size*2);a=x;b=y;
   }
 }else if(type==="Shockwave"){
   const radius=r*(1+Math.max(0,time*v.speed)*5);
   for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++)
     plane[i]=clamp(1-Math.abs(Math.hypot(x-cx,y-cy)-radius)/size);
 }else if(type==="Eye Glow"){
   stroke(plane,w,h,cx,cy,cx,cy,size*1.6);
 }else if(type==="Electric Lightning"){
   const [ex,ey]=point(m,v.endX,v.endY);
   let x=cx,y=cy;
   for(let i=1;i<=42;i++){
     const u=i/42,d=v.chaos*s*Math.sin(Math.PI*u);
     const X=cx+(ex-cx)*u+d*noise(phase*12,seed+i*3);
     const Y=cy+(ey-cy)*u+d*noise(phase*12,seed+i*3+1);
     stroke(plane,w,h,x,y,X,Y,size);
     if(i>4&&i<37&&Math.floor((i-4)*v.branches/32)>Math.floor((i-5)*v.branches/32)){
       let a=x,b=y;
       for(let j=0;j<6;j++){
         const c=a+(ex-cx)*.02+d*.8*noise(phase*8,seed+137*i+j);
         const e=b+(ey-cy)*.02+d*.8*noise(phase*8,seed+237*i+j);
         stroke(plane,w,h,a,b,c,e,size*(6-j)/10,.76);a=c;b=e;
       }
     }
     x=X;y=Y;
   }
 }else if(type==="Eye Trail"){
   let x=cx,y=cy;
   for(let i=1;i<=24;i++){
     const u=i/24,q=1-u,[a,b]=point(mul(matrix,fx.history(u*v.delay)),v.x,v.y);
     const k=3*u*q,tail=v.length*s*(u*u*(3-2*u));
     const X=a+Math.cos(angle)*tail+k*(m[0]*v.bendX+m[2]*v.bendY);
     const Y=b+Math.sin(angle)*tail+k*(m[1]*v.bendX+m[3]*v.bendY)+s*v.scatter*u*noise(4*u-time*2,seed);
     stroke(plane,w,h,x,y,X,Y,size*2*q**v.tip,q**.55);x=X;y=Y;
   }
 }
 const halo=blur(blur(plane,w,h,r*.46),w,h,r*.46),white=[255,255,255];
 for(let i=0;i<plane.length;i++)if(plane[i]||halo[i]){
   ink(dst,i*4,color,gain*(halo[i]*5+plane[i]),f.behind);
   ink(dst,i*4,white,gain*plane[i]**2*.94,f.behind);
 }
}

function motion({fx,m,matrix,w,h,data,dst,s,gain}){
 const {f,v,time}=fx,shake=f.type==="Camera Shake",ghost=f.type==="Afterimage";
 const samples=shake?1:Math.round(v.samples);
 // Inverse maps sample the current isolated layer at earlier rig poses.
 const maps=[];
 if(shake){
   const n=j=>noise(time*v.frequency,Math.round(v.seed)*313+j*621,v.smoothness)*Math.exp(-v.decay*time);
   const dx=n(1)*v.amplitude*s,dy=n(2)*v.amplitude*s;
   const theta=n(3)*v.rotation*Math.PI/180;
   const scale=fx.adjustment?1+Math.abs(theta)*2+2*Math.max(Math.abs(dx)/w,Math.abs(dy)/h):1;
   const c=Math.cos(theta)*scale,b=Math.sin(theta)*scale;
   maps.push(inverse([c,b,-b,c,w/2*(1-c)+h/2*b+dx,h/2*(1-c)-w/2*b+dy]));
 }else for(let j=0;j<samples;j++){
   const previous=mul(matrix,fx.history(v.delay*j/(samples-1)));
   maps.push(mul(m,inverse(previous)));
 }
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
   let red=0,green=0,blue=0,alpha=0;
   for(let j=0;j<samples;j++){
     const [a,b,c,d,e,f]=maps[j];
     let X=a*x+c*y+e,Y=b*x+d*y+f;
     if(fx.adjustment){X=Math.min(w-1,Math.max(0,X));Y=Math.min(h-1,Math.max(0,Y))}
     if(X<0||X>w-1||Y<0||Y>h-1)continue;
     const pos=4*(Math.round(Y)*w+Math.round(X));
     const weight=shake?1:ghost?(j?gain*(1-j/samples)**v.falloff*(1-alpha):1):1/samples;
     const t=data[pos+3]/255*weight;
     red+=t*data[pos];green+=t*data[pos+1];blue+=t*data[pos+2];alpha+=t;
   }
   if(!shake&&!ghost){
     const mix=clamp(gain),q=(1-mix)*data[i+3]/255;
     red=red*mix+q*data[i];green=green*mix+q*data[i+1];blue=blue*mix+q*data[i+2];alpha=alpha*mix+q;
   }
   if(alpha){dst[i]=red/alpha;dst[i+1]=green/alpha;dst[i+2]=blue/alpha;dst[i+3]=alpha*255}
 }
}

// Reconstruct living particles from emission index. No mutable simulation clock.
function emit({fx,m,cx,cy,s,dst,w,h,color},angle){
 const {f,time,v}=fx,type=f.type;
 const end=[v.red2,v.green2,v.blue2];
 const count=Math.ceil(v.life*v.rate),last=Math.floor(time*v.rate);
 const rgb=[0,0,0],sample=[0,0,0];
 for(let n=last-count;n<=last;n++){
   const age=time-n/v.rate,u=age/v.life;
   if(u<0||u>1)continue;
   const seed=Math.imul(Math.round(v.seed),541)+n*43;
   const dir=angle+(hash(seed)-.5)*v.spread,velocity=v.velocity*(.35+hash(seed+1));
   const theta=hash(seed+2)*Math.PI*2;
   const radius=f.shape==="Point"?0:v.radius*Math.sqrt(hash(seed+3));
   const px=radius*Math.cos(theta);
   const py=f.shape==="Line"?0:radius*Math.sin(theta);
   const x=cx+m[0]*px+m[2]*py+s*((velocity*Math.cos(dir)+v.wind)*age+v.turbulence*noise(age*2,seed+4));
   const y=cy+m[1]*px+m[3]*py+s*(velocity*Math.sin(dir)*age+.5*v.gravity*age*age);
   const size=Math.min(128,s*(v.size+(v.endSize-v.size)*u)*(.35+hash(seed+8)));
   const alpha=Math.min(1,u*15)*(1+u*(v.endOpacity/100-1));
   for(let k=0;k<3;k++)rgb[k]=color[k]+(end[k]-color[k])*u;
   const a=dir+age*v.spin*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
   const long=type==="Sparks"?3:1;
   const extent=Math.ceil(size*long)+1;
   if(x<-extent||x>=w+extent||y<-extent||y>=h+extent||size<.1)continue;
   for(let j=Math.max(0,Math.floor(y)-extent);j<=Math.min(h-1,Math.ceil(y)+extent);j++)
   for(let i=Math.max(0,Math.floor(x)-extent);i<=Math.min(w-1,Math.ceil(x)+extent);i++){
     const dx=((i-x)*co+(j-y)*si)/size,dy=((j-y)*co-(i-x)*si)/size;
     const d=dx*dx+dy*dy;
     let q;
     if(type==="Sprite Particles"){
       if(Math.abs(dx)>=1||Math.abs(dy)>=1)continue;
       const im=fx.media,k=4*(Math.floor((dx+1)*im.w/2)+im.w*Math.floor((dy+1)*im.h/2));
       for(let c=0;c<3;c++)sample[c]=im.data[k+c]*rgb[c]/255;
       ink(dst,4*(j*w+i),sample,alpha*im.data[k+3]/255,f.behind);
       continue;
     }
     if(type==="Sparks")q=clamp((1-Math.abs(dx)/3-Math.abs(dy)*4)*3);
     else if(type==="Glass Fragments")q=dy<.75&&dy>Math.abs(dx*2)-1?(.6+.4*dx):0;
     else if(type==="Energy Fragments")q=clamp((1-Math.abs(dx)-Math.abs(dy)*2)*4);
     else if(type==="Ink Fragments")q=+(d<.68+.22*Math.sin(dx*9)*Math.cos(dy*6));
     else if(type==="Ash")q=+(Math.abs(dx)<.75&&Math.abs(dy)<.45);
     else q=clamp(1-d)*(type==="Dust"?.6:1);
     if(q>0)ink(dst,4*(j*w+i),rgb,q*alpha,f.behind);
   }
 }
}
function grade({fx,w,h,s,data,dst,color,gain,cx,cy},angle,r){
 const {v,f,time}=fx,type=f.type;
 const end=[v.red2,v.green2,v.blue2],seed=Math.round(v.seed)*431;
 const dx=Math.cos(angle),dy=Math.sin(angle);
 const ox=Math.round(v.amount*s*dx),oy=Math.round(v.amount*s*dy);
 const line=((time*v.speed*.33%1+1)%1-.5)*Math.hypot(w,h);
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
   if(!data[i+3]&&type!=="Zoom Punch")continue;
   const lum=(data[i]*.213+data[i+1]*.715+data[i+2]*.072)/255;
   if(type==="Vignette"){
     const q=clamp((Math.hypot(x/w-.5,y/h-.5)*1.414-v.midpoint)/(1.01-v.midpoint));
     for(let k=0;k<3;k++)dst[i+k]=data[i+k]*Math.exp(-gain*3*q*q);
   }else if(type==="Film Grain"){
     const d=(hash(seed+Math.floor(x/s)*83+Math.floor(y/s)*7817+Math.floor(time*fx.fps)*993)-.5)*v.amount;
     for(let k=0;k<3;k++)dst[i+k]+=d;
   }else if(type==="Gradient Map"){
     for(let k=0;k<3;k++)dst[i+k]=color[k]+(end[k]-color[k])*lum;
   }else if(type==="Brightness / Contrast"){
     for(let k=0;k<3;k++)dst[i+k]=(data[i+k]-128)*v.contrast+128+v.brightness*2.55;
   }else if(type==="RGB Split"){
     for(let k of [0,2]){
       const X=x+ox*(k-1),Y=y+oy*(k-1),j=(Y*w+X)*4;
       if(X>=0&&X<w&&Y>=0&&Y<h&&data[j+3])dst[i+k]=data[j+k];
     }
   }else if(type==="Manga Halftone"){
     const d=Math.hypot(x/r%1-.5,y/r%1-.5);
     const tone=clamp(.5+(d-.65*Math.sqrt(1-lum))*v.contrast*r);
     dst[i]=dst[i+1]=dst[i+2]=255*tone;
   }else if(type==="Ink Dissolve"){
     const d=noise(x/r,seed+Math.floor(y/r)*397)*.5+.5;
     dst[i+3]*=clamp((d*.92+.08-v.amount/100)*12.5);
   }else if(type==="Light Sweep"){
     const d=((x-w/2)*dx+(y-h/2)*dy-line)/r;
     const q=Math.exp(-d*d)*gain;
     for(let k=0;k<3;k++)dst[i+k]+=q*color[k]*(1-data[i+k]/255);
   }else if(type==="Zoom Punch"){
     const factor=1+v.amplitude*.01*Math.exp(-time*v.decay)*(.65+.35*Math.cos(time*12));
     const j=4*(Math.round(w/2+(x-w/2)/factor)+w*Math.round(h/2+(y-h/2)/factor));
     for(let k=0;k<4;k++)dst[i+k]=data[j+k];
   }
 }
}

// Three equal box passes approximate a Gaussian. Filter premultiplied channels
// so that hidden RGB in the PNG margin cannot tint soft ink edges.
function soften(data,dst,w,h,radius){
 const r=Math.max(1,Math.round(radius*.5));
 const channel=new Float32Array(w*h);
 const scratch=new Float32Array(w*h),alpha=new Float32Array(w*h);
 for(let k=3;k>=0;k--){
   for(let j=0;j<channel.length;j++){
     const i=4*j;
     channel[j]=k===3?data[i+3]:data[i+k]*data[i+3];
   }
   // The horizontal pass reads the complete channel before the vertical pass.
   for(let j=0;j<3;j++)blur(channel,w,h,r,scratch,channel);
   const plane=channel;
   if(k===3){
     for(let j=0;j<plane.length;j++)dst[4*j+3]=plane[j];
     // Keep the floating coverage for unpremultiplication at soft edges.
     alpha.set(plane);
   }else for(let j=0;j<plane.length;j++)if(dst[4*j+3])dst[4*j+k]=plane[j]/alpha[j];
 }
}

function resample({fx,data,dst,w,h,s,m,cx,cy,color},angle,r){
 const {v,time,f}=fx,warp=f.type==="Turbulent Displace";
 const split=f.type==="Comic Split Screen",map=f.type==="Displacement Map"?fx.media:null;
 const inv=map&&inverse(m),nx=Math.cos(angle),ny=Math.sin(angle);
 const count=warp||split||map?1:Math.max(2,Math.round(v.samples));
 const dx=warp?0:r*Math.cos(angle),dy=warp?0:r*Math.sin(angle);
 const phase=time*v.speed,seed=Math.round(v.seed)*919;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let a=0,red=0,green=0,blue=0;
   for(let j=0;j<count;j++){
     let u,vv;
     if(split){
       const distance=(x+.5-cx)*nx+(y+.5-cy)*ny;
       if(f.side==="Left"&&distance>0||f.side==="Right"&&distance<=0)continue;
       const offset=(distance>0?1:-1)*s*v.offset;
       u=x+ny*offset;vv=y-nx*offset;
     }else if(map){
       const dx=x+.5-cx,dy=y+.5-cy;
       const col=Math.floor((inv[0]*dx+inv[2]*dy)*100/v.zoom+map.w/2);
       const row=Math.floor((inv[1]*dx+inv[3]*dy)*100/v.zoom+map.h/2);
       u=x;vv=y;
       if(col>=0&&row>=0&&col<map.w&&row<map.h){
         const index=4*(row*map.w+col),weight=map.data[index+3]/(255*128);
         const a=(map.data[index]-128)*weight*v.shiftX,b=(map.data[index+1]-128)*weight*v.shiftY;
         u+=m[0]*a+m[2]*b;vv+=m[1]*a+m[3]*b;
       }
     }else if(warp){
       u=x+s*v.amount*noise(y/r+phase+.45*Math.sin(x/r-phase),seed);
       vv=y+s*v.amount*noise(x/r-phase+.45*Math.cos(y/r+phase),seed+233);
     }else{
       const offset=j/(count-1)-.5;
       u=x+dx*offset;vv=y+dy*offset;
     }
     const left=Math.floor(u),top=Math.floor(vv),tx=u-left,ty=vv-top;
     for(let k=0;k<4;k++){
       const xx=left+(k&1),yy=top+(k>>1);
       if(xx<0||xx>=w||yy<0||yy>=h)continue;
       const i=4*(yy*w+xx),weight=(k&1?tx:1-tx)*(k&2?ty:1-ty)*data[i+3];
       a+=weight;red+=weight*data[i];green+=weight*data[i+1];blue+=weight*data[i+2];
     }
   }
   const i=(y*w+x)*4;
   dst[i+3]=a/count;
   if(dst[i+3]){dst[i]=red/a;dst[i+1]=green/a;dst[i+2]=blue/a}
   if(split){
     const d=(x+.5-cx)*nx+(y+.5-cy)*ny;
     if(f.side==="Left"&&d>0||f.side==="Right"&&d<=0)continue;
     ink(dst,i,color,clamp(s*v.thickness/2+.5-Math.abs(d)));
   }
 }
}
