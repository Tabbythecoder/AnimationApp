// Store a cube as immutable RGB bytes, avoiding large arrays in every undo state.
// Standard .cube order has red changing fastest, then green, then blue.
const decoded=new WeakMap();
const limit=12*1024*1024;
export function parseCube(text,name){
  if(typeof text!=="string"||text.length>limit)throw Error("LUT exceeds 12 MiB");
  let size,bytes,index=0;
  for(const row of text.split(/\r?\n/)){
    const line=row.split("#",1)[0].trim();
    if(!line||/^TITLE\s/.test(line))continue;
    const parts=line.split(/\s+/);
    if(parts[0]==="LUT_3D_SIZE"){
      size=Number(parts[1]);
      if(bytes||parts.length!==2||!Number.isInteger(size)||size<2||size>65)
        throw Error("Choose a single 3D LUT of size 2 to 65");
      bytes=new Uint8Array(size**3*3);
      continue;
    }
    if(parts[0]==="DOMAIN_MIN"||parts[0]==="DOMAIN_MAX"){
      const bound=parts[0]==="DOMAIN_MIN"?0:1;
      if(parts.length!==4||parts.slice(1).some(x=>Number(x)!==bound))
        throw Error("Only LUT input domains from 0 to 1 are supported");
      continue;
    }
    if(!bytes||index>=bytes.length||parts.length!==3)throw Error("Invalid .cube data");
    for(const part of parts){
      const v=Number(part);
      if(!Number.isFinite(v))throw Error("Invalid LUT sample");
      bytes[index++]=Math.round(Math.min(1,Math.max(0,v))*255);
    }
  }
  if(!bytes||index!==bytes.length)throw Error("Incomplete .cube data");
  let binary="";
  for(let i=0;i<index;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {name:name.slice(0,200),size,rgb:btoa(binary)};
}
export function checkCube(lut){
  if(!lut||typeof lut.name!=="string"||lut.name.length>200||
     !Number.isInteger(lut.size)||lut.size<2||lut.size>65||
     typeof lut.rgb!=="string"||lut.rgb.length!==lut.size**3*4||
     !/^[A-Za-z0-9+/]+$/.test(lut.rgb))throw Error("Invalid 3D LUT");
}
export function gradeCube(lut,src,out){
  let table=decoded.get(lut);
  if(!table||table.key!==lut.rgb){
    checkCube(lut);
    table={key:lut.rgb,bytes:Uint8Array.from(atob(lut.rgb),c=>c.charCodeAt(0))};
    decoded.set(lut,table);
  }
  const data=table.bytes,n=lut.size,g=3*n,b=g*n,scale=(n-1)/255;
  for(let i=0;i<src.length;i+=4){
    if(!src[i+3])continue;
    const r=src[i]*scale,y=src[i+1]*scale,z=src[i+2]*scale;
    const x0=Math.min(n-2,Math.floor(r)),y0=Math.min(n-2,Math.floor(y)),z0=Math.min(n-2,Math.floor(z));
    const u=r-x0,v=y-y0,w=z-z0,first=3*x0+g*y0+b*z0;
    for(let k=0;k<3;k++){
      const j=first+k;
      const a=(data[j]*(1-u)+data[j+3]*u)*(1-v)+(data[j+g]*(1-u)+data[j+g+3]*u)*v;
      const d=(data[j+b]*(1-u)+data[j+b+3]*u)*(1-v)+(data[j+b+g]*(1-u)+data[j+b+g+3]*u)*v;
      out[i+k]=a*(1-w)+d*w;
    }
    out[i+3]=src[i+3];
  }
}
