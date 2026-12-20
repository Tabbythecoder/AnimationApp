import {val} from "./engine.js";
export function displacement(n,t){
  if(!n.pin)return;
  const x=val(n,t,"pinX"),y=val(n,t,"pinY");
  const length=Math.hypot(x,y);
  if(!length)return;
  const scale=Math.min(1,n.pin.radius*.32/length);
  return {...n.pin,dx:x*scale,dy:y*scale};
}
// One soft pin. Smooth radial falloff has slope <= 1.5 / radius.
// Bounded displacement avoids foldovers. Work only inside the affected square.
export function warp(data,w,h,pin,ox=0,oy=0){
  const {radius:r,dx,dy}=pin,cx=pin.x+dx-ox,cy=pin.y+dy-oy;
  const left=Math.max(0,Math.floor(cx-r)),top=Math.max(0,Math.floor(cy-r));
  const right=Math.min(w,Math.ceil(cx+r)),bottom=Math.min(h,Math.ceil(cy+r));
  const src=new Uint8Array(data);
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
    const d=Math.hypot(x-cx,y-cy)/r;
    if(d>=1)continue;
    // Preserve the full image's fractional sample even on a cropped patch.
    const f=(1-d)**2*(1+2*d),u=x+ox-dx*f,v=y+oy-dy*f;
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
    let red=0,green=0,blue=0,alpha=0;
    for(let k=0;k<4;k++){
      const xx=i-ox+(k&1),yy=j-oy+(k>>1);
      if(xx<0||yy<0||xx>=w||yy>=h)continue;
      const z=(yy*w+xx)*4,weight=(k&1?a:1-a)*(k&2?b:1-b)*src[z+3];
      red+=weight*src[z];green+=weight*src[z+1];blue+=weight*src[z+2];alpha+=weight;
    }
    const z=(y*w+x)*4;
    data[z]=Math.round(red/(alpha||1));data[z+1]=Math.round(green/(alpha||1));
    data[z+2]=Math.round(blue/(alpha||1));data[z+3]=Math.round(alpha);
  }
}
