// Offline, source-pixel analysis for manga and manga live.
import {decode,png} from "./pixels.js";
import {region} from "./masks.js";
import {edgeMap,snap} from "./contours.js";
import {alphaBounds} from "./raster-data.js";
import {suggestion} from "./rigging.js";
const read=src=>decode(Buffer.from(src.split(",")[1],"base64"));

export function inspect(l,verbose){
  const {w,h,data}=read(l.src);
  const box=alphaBounds(data,w,h);
  const spans=[];
  let transparent=0,partial=0;
  for(let y=0;y<h;y++){
    let start=-1;
    for(let x=0;x<=w;x++){
      const a=x<w?data[(y*w+x)*4+3]:0;
      if(!a){
        if(x<w)transparent++;
        if(start>=0&&verbose)spans.push([y,start,x]);
        start=-1;
      }else{
        if(a<255)partial++;
        if(start<0)start=x;
      }
    }
  }
  // Find a narrow attachment near the appropriate end of the silhouette.
  let pivot=suggestion(l);
  if(box&&/arm|leg|hand|hair|head|face|tay|chân|tóc|đầu|mặt/i.test(l.name)){
    const vertical=box.height>=box.width||!/arm|leg|tay|chân/i.test(l.name);
    const end=/head|face|đầu|mặt/i.test(l.name);
    const length=vertical?box.height:box.width;
    let best=Infinity;
    for(let j=Math.floor(.08*length);j<.26*length;j++){
      const v=(vertical?box.y:box.x)+(end?length-1-j:j);
      const row=[];
      for(let u=vertical?box.x:box.y;u<(vertical?box.x+box.width:box.y+box.height);u++)
        if(data[4*(vertical?v*w+u:u*w+v)+3])row.push(u);
      if(row.length&&row.length<best){
        best=row.length;
        const mid=row[Math.floor(best/2)];
        pivot=vertical?[mid,v]:[v,mid];
      }
    }
  }
  return {name:l.name,w,h,box,transparent,partial,opaque:w*h-transparent-partial,
    spans:verbose?spans:undefined,pivot:[l.px,l.py],suggestedPivot:pivot,
    mask:!!l.mask,selection:!!l.selection,points:(l.draftCurve||l.curve)?.points};
}

// Follow the outer grid boundary clockwise with the selected region on the right.
// A right turn at a diagonal contact keeps four-connected components separate.
export function contour(bits,w,h){
  const start=bits.indexOf(255);
  if(start<0)throw Error("No connected pixels");
  const x0=start%w,y0=Math.floor(start/w);
  let x=x0,y=y0,d=0;
  const dx=[1,0,-1,0],dy=[0,1,0,-1];
  const inside=(u,v)=>u>=0&&v>=0&&u<w&&v<h&&bits[v*w+u]===255;
  const out=[[x,y]];
  do{
    x+=dx[d];y+=dy[d];
    const right=[inside(x,y),inside(x-1,y),inside(x-1,y-1),inside(x,y-1)];
    const next=!right[d]?(d+1)%4:right[(d+3)%4]?(d+3)%4:d;
    if(next!==d&&(x!==x0||y!==y0))out.push([x,y]);
    if(out.length>50000)throw Error("Contour too detailed. Reduce tolerance or choose a smaller region.");
    d=next;
  }while(x!==x0||y!==y0);
  return out;
}
export function traceRegion(l,x,y,tolerance){
  const {w,h,data}=read(l.src);
  if(![x,y,tolerance].every(Number.isFinite)||x<0||y<0||x>=w||y>=h||tolerance<0||tolerance>255)
    throw Error("Check seed and tolerance");
  if(!data[4*(Math.floor(y)*w+Math.floor(x))+3])throw Error("Seed is transparent");
  return contour(region(data,w,h,Math.floor(x),Math.floor(y),tolerance),w,h);
}
export function align(l,points,radius,sensitivity){
  if(!Number.isFinite(radius)||radius<1||radius>40||!(sensitivity>=0&&sensitivity<=100))throw Error("Invalid snap options");
  const {data,w,h}=read(l.src),map=edgeMap(data,w,h);
  return points.map(([x,y,...handles])=>[...snap(map,[x,y],radius,false,sensitivity),...handles]);
}
export function checkPath(points){
  if(!Array.isArray(points)||points.length<3||points.length>50000||
    points.some(a=>!Array.isArray(a)||![2,4].includes(a.length)||!a.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6)))
    throw Error("Expected at least three [x,y] or [x,y,dx,dy] anchors");
  return points;
}
export function flatten(points){
  const out=[];
  for(let i=0;i<points.length;i++){
    const [x,y,a=0,b=0]=points[i], [u,v,c=0,d=0]=points[(i+1)%points.length];
    out.push([x,y]);
    if(!(a||b||c||d))continue;
    const count=Math.min(1024,Math.ceil(Math.sqrt(6*(Math.hypot(x-u,y-v)+Math.hypot(a,b)+Math.hypot(c,d)))));
    if(out.length+count>100000)throw Error("Curve too detailed");
    for(let j=1;j<count;j++){
      const t=j/count,s=1-t;
      out.push([x*s**3+3*(x+a)*t*s*s+3*(u-c)*s*t*t+u*t**3,
        y*s**3+3*(y+b)*t*s*s+3*(v-d)*s*t*t+v*t**3]);
    }
  }
  return out;
}
export function propose(l,points){
  const {w,h}=read(l.src),data=Buffer.alloc(w*h*4);
  const path=flatten(checkPath(points));
  const rows=new Map();
  for(let i=0;i<path.length;i++){
    const [x,y]=path[i],[u,v]=path[(i+1)%path.length];
    for(let k=Math.max(0,Math.ceil(Math.min(y,v)-.5));k<Math.min(h,Math.max(y,v)-.5);k++){
      if(!rows.has(k))rows.set(k,[]);
      rows.get(k).push(x+(u-x)*(k+.5-y)/(v-y));
    }
  }
  for(const [y,hits] of rows){
    hits.sort((a,b)=>a-b);
    for(let i=0;i<hits.length;i+=2){
      const a=Math.max(0,Math.ceil(hits[i]-.5)),b=Math.min(w,Math.ceil(hits[i+1]-.5));
      if(b>a)data.fill(255,4*(y*w+a),4*(y*w+b));
    }
  }
  if(!alphaBounds(data,w,h))throw Error("Empty proposal");
  if(l.selection&&!l.draftCurve?.codex)throw Error("Finish or clear the current selection first");
  l.selection="data:image/png;base64,"+png({data,w,h}).toString("base64");
  l.draftCurve={points,subtract:false,codex:true};
  delete l.editMask;
}
