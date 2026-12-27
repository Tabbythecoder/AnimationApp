import test from "node:test";
import assert from "node:assert/strict";
import {project,layer,framePose,pose,inverse,point,movePivot,reparent,key,val,validate,appendScene} from "../src/engine.js";
import {solve,signedAngle,checkLocks} from "../src/rigging.js";
import {meshRows} from "../src/mesh.js";
import {drawList} from "../src/composite.js";
import {renderFrames,composite} from "../src/renderer.js";
import {copyState,alphaBounds} from "../src/raster-data.js";
import {interpolateMeshVerts} from "../upstream/stretchystudio/src/renderer/animationEngine.js";
function close(a,b,tolerance=.001){
  const gap=Math.hypot(...a.map((x,i)=>x-b[i]));
  assert.ok(gap<=tolerance,"distance "+gap+" exceeds "+tolerance+" at "+a+" / "+b);
}
function random(seed){
  return n=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32)*n;
}
test("Reparenting and pivot edits preserve world coordinates at the playhead, including grandchildren",()=>{
  const rand=random(7789);
  for(let trial=0;trial<200;trial++){
    const p=project(1600,1000);
    const [a,b,c,d,e]=p.layers=["a","b","c","d","e"].map(k=>layer(k,rand(1600),rand(1000)));
    b.parent=a.id;d.parent=b.id;e.parent=d.id;
    const t=Math.floor(rand(2800));
    for(const n of [p.camera,...p.layers])for(const time of [0,2800]){
      key(n,time,"x",rand(150)-75);key(n,time,"y",rand(140)-70);
      key(n,time,"rotation",rand(210)-105);key(n,time,"scale",65+rand(70));
    }
    const before=framePose(p,t);
    const keys=JSON.stringify(d.tracks);
    reparent(p,d,c.id,t);
    movePivot(d,Math.round(rand(1600)),Math.round(rand(1000)),t);
    for(const now of [p,validate(JSON.parse(JSON.stringify(p)))]){
      const after=framePose(now,t);
      for(const part of [d,e])for(const pt of [[0,0],[1600,1000],[d.px,d.py]]){
        close(point(before(part).m,...pt),point(after(part).m,...pt),.002);
      }
    }
    reparent(p,d,null,t);
    assert.equal(JSON.stringify(d.tracks),keys);
    close(point(before(e).m,47,99),point(pose(p,e,t).m,47,99),.002);
  }
});
test("Reject cycles, invalid rigid binds and cross-page parents",()=>{
  const p=project(),q=project();
  const [a,b]=p.layers=[layer("a",50,50),layer("b",12,12)];b.parent=a.id;
  assert.throws(()=>reparent(p,a,b.id),/cycle/);
  assert.throws(()=>inverse([0,0,0,0,0,0]));
  for(const bind of [[0,0,0,0,0,0],[1,0,1,1,0,0],[1,0,0,2,0,0],[1,0,0,1,Infinity,0]]){
    a.bind=bind;assert.throws(()=>validate(p),/layer/);
  }
  delete a.bind;
  q.layers.push(layer("c",0,0));
  appendScene(p,q);
  assert.throws(()=>reparent(p,b,p.layers.find(n=>n.name==="c").id),/another scene/);
  reparent(p,b,null);assert.equal(b.parent,p.scenes[0].id);
  assert.throws(()=>solve(p,b,0,[10,10]),/parent joint/);
  b.locked=true;assert.throws(()=>movePivot(b,0,0),/Unlock/);
});
test("IK reaches radial and bent targets without scale changes, respects limits and extends to unreachable points",()=>{
  const p=project(900,900);
  const [root,mid,tip]=p.layers=[layer("shoulder",0,0),layer("elbow",100,0),layer("hand",200,0)];
  mid.parent=root.id;tip.parent=mid.id;
  const at=l=>point(pose(p,l,0).m,l.px,l.py);
  for(const target of [[120,0],[0,0],[0,200],[-120,0],[6,-7],[-27,7],[12,180],[290,0]]){
    solve(p,tip,0,target);
    close(at(tip),target[0]===290?[200,0]:target,.002);
    close([Math.hypot(...at(mid))],[100]);
    assert.equal(mid.tracks.scale,undefined);
  }
  root.limits=[-15,15];mid.limits=[-25,25];
  solve(p,tip,0,[0,340]);
  close([val(root,0,"rotation"),val(mid,0,"rotation")],[15,25]);
  const angle=signedAngle((-179-179)*Math.PI/180);
  close([angle*180/Math.PI],[2]);
  const before=copyState(p);
  before.layers[0].locked=true;root.locked=true;
  assert.doesNotThrow(()=>checkLocks(before,p));
  root.px++;
  assert.throws(()=>checkLocks(before,p),/Unlock/);
});
test("Track insertion preserves existing easing and optimized mesh matches Stretchy's per-vertex interpolation",()=>{
  const n={...layer("shirt",0,0),mesh:true,box:{y:2,height:227}};
  for(let i=89;i>=0;i--)key(n,i*10,"bend",Math.sin(i/14)*60,["stepped","ease-in","linear",[.28,.22,.4,.8]][i%4]);
  key(n,20,"bend",32);assert.equal(n.tracks.bend[2].easing,"linear");
  assert.equal(n.tracks.bend.length,90);
  const track=n.tracks.bend.map(k=>({...k,value:Array.from({length:13},(_,i)=>({x:k.value*(i/12)**2,y:2+Math.round(i*227/12)}))}));
  for(let t=0;t<900;t+=3){
    const rows=meshRows(n,t),ref=interpolateMeshVerts(track,t);
    for(let i=0;i<ref.length;i++)close(rows?.[i]||[0,ref[i].y],[ref[i].x,ref[i].y],1e-10);
  }
});

test("Cached frames match full redraws across motion, scene cuts and fades",()=>{
  const scene=(bg)=>{
    const p=project(16,9);
    p.duration=400;
    const [sprite,base]=p.layers=[layer("Sprite",8,4),layer("Paper",8,4)];
    sprite.src="data:image/png;base64,AA==";
    base.src="data:image/png;base64,"+bg;
    key(sprite,0,"rotation",0,"linear");
    key(sprite,300,"rotation",50);
    return p;
  };
  const p=scene("AQ==");
  appendScene(p,scene("Ag=="),200);
  appendScene(p,scene("AQ=="),0);
  // Substitute solid test images for PNG decoding. The sprite is translucent.
  const read=([id])=>({
    w:16,h:9,data:Buffer.alloc(16*9*4,Buffer.from([[40,70,200,128],[255,240,240,255],[20,50,80,255]][id]))
  });
  const reference=renderFrames(p,null,true,read,false);
  let count=0;
  for(const {data} of renderFrames(p,null,true,read,true)){
    assert.ok(data.equals(reference.next().value.data),"Mismatch at frame "+count);
    count++;
  }
  assert.equal(count,36);
  assert.ok(reference.next().done);
});

test("Nested clip rejection matches per-pixel sampling, including half-open edges",()=>{
  const W=43,H=31,w=21,h=17,rand=random(1501);
  const image={w,h,data:Buffer.alloc(w*h*4,Buffer.from([110,31,28,195])),
    bounds:{x:0,y:0,width:w,height:h}};
  const transform=()=>{
    const a=rand(6.28),c=Math.cos(a),s=Math.sin(a);
    return [c,s,-s,c,rand(30),rand(20)];
  };
  for(let i=0;i<90;i++){
    const s=i%2?1:.625,dx=i%2?0:1.25,dy=i%2?0:-2;
    const op={m:i<6?[1,0,0,1,0,0]:transform(),alpha:.8,blend:"multiply"};
    if(i%3===0)op.rows=[[0,0],[-3,h]];
    const clips=[
      {m:[1,0,0,1,-25,-25],w:120,h:120},
      {m:i<6?[1,0,0,1,[80,.5,-10,-14.5,0,9.5][i],.5]:transform(),w:14,h:13}
    ];
    if(i>5)clips.push({m:transform(),w:26,h:23});
    const actual=Buffer.alloc(W*H*4,212),expected=Buffer.from(actual);
    composite(actual,W,H,s,dx,dy,image,{...op,clips});
    composite(expected,W,H,s,dx,dy,image,op);
    for(const clip of clips){
      const inv=inverse(clip.m);
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const [u,v]=point(inv,(x+.5-dx)/s,(y+.5-dy)/s);
        if(u<0||v<0||u>=clip.w||v>=clip.h){
          const offset=4*(y*W+x);
          expected.fill(212,offset,offset+4);
        }
      }
    }
    assert.ok(actual.equals(expected),"clip case "+i);
  }
});

test("Sparse export matches full buffers for shared rasters, cropped mattes, mesh and pins",async()=>{
  const {warp}=await import("../src/deformation.js");
  const p=project(80,60);
  const [part,mask]=p.layers=[layer("Part",33,26),layer("Matte",35,25)];
  part.src=mask.src="data:image/png;base64,AA==";
  part.pin={x:34.3,y:26.4,radius:30};
  part.box={x:27,y:20,width:13,height:11};part.mesh=true;
  part.matte=mask.id;
  for(const [k,v] of Object.entries({pinX:7.32,pinY:-4.81,bend:3.9,rotation:11.5}))
    key(part,0,k,v);
  const src=Buffer.alloc(p.w*p.h*4);
  for(let y=20;y<31;y++)for(let x=27;x<40;x++)
    src.writeUInt32BE(0x9231ab00+(x*y)%256,4*(y*p.w+x));
  const read=()=>({data:src,w:p.w,h:p.h});
  for(const invert of [false,true]){
    part.invertMatte=invert;
    const expected=Buffer.alloc(src.length,255);
    for(const op of drawList(p,0)){
      const im={...read(),data:Buffer.from(src)};
      if(op.pin)warp(im.data,p.w,p.h,op.pin);
      if(op.matte)op.matte.image=read();
      im.bounds=alphaBounds(im.data,p.w,p.h);
      composite(expected,p.w,p.h,1,0,0,im,op);
    }
    let calls=0;
    const actual=renderFrames(p,0,false,()=>{calls++;return read()}).next().value;
    assert.equal(calls,1);
    assert.ok(expected.equals(actual.data));
  }
});

async function plainPng(w,h,rows){
  const {deflateSync,crc32}=await import("node:zlib");
  if(!crc32)return null;
  function chunk(name,data){
    const out=Buffer.alloc(12+data.length);
    out.writeUInt32BE(data.length);out.write(name,4);data.copy(out,8);
    out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4);
    return out;
  }
  const header=Buffer.alloc(13);
  header.writeUInt32BE(w);header.writeUInt32BE(h,4);
  header[8]=8;header[9]=6;
  const packed=deflateSync(rows);
  return Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),
    chunk("IHDR",header),chunk("IDAT",packed.subarray(0,5)),
    chunk("IDAT",packed.subarray(5)),chunk("IEND",Buffer.alloc(0))]);
}

test("Plain RGBA PNG scanlines decode all five row filters and multiple IDATs",async()=>{
  const {decodeRaster}=await import("../src/renderer.js");
  const bytes=await plainPng(2,5,Buffer.from([
    0,10,20,30,40,50,60,70,80,
    1,10,20,30,40,40,40,40,40,
    2,0,0,0,0,0,0,0,0,
    3,5,10,15,20,20,20,20,20,
    4,0,0,0,0,0,0,0,0
  ]));
  if(!bytes)return;
  const {data,w,h}=decodeRaster(bytes);
  assert.equal(w,2);assert.equal(h,5);
  assert.deepEqual(data,Buffer.alloc(40,Buffer.from([10,20,30,40,50,60,70,80])));
});

test("Releasing large PNG scratch space preserves cropped, full and borrowed images",async()=>{
  const {decodeRaster}=await import("../src/renderer.js");
  const w=768,h=512,stride=4*w+1,p=project(w,h),n=layer("Photo",0,0);
  p.layers.push(n);
  for(const kind of ["empty","sparse","full"]){
    const raw=Buffer.alloc(stride*h);
    if(kind==="sparse")raw.writeUInt32BE(0x80302080,stride*h-4);
    if(kind==="full")for(let y=0;y<h;y++)raw.fill(177,y*stride+1,(y+1)*stride);
    const bytes=await plainPng(w,h,raw);
    if(!bytes)return;
    n.src="data:image/png;base64,"+bytes.toString("base64");
    const original=decodeRaster(bytes);
    const actual=renderFrames(p,0,false).next().value.data;
    const expected=renderFrames(p,0,false,()=>original).next().value.data;
    assert.equal(original.data.length,4*w*h);
    assert.ok(actual.equals(expected),kind);
  }
});

test("Wide transparent rows preserve soft alpha, offsets and hidden colour",async()=>{
  const {decodeRaster}=await import("../src/renderer.js");
  const {png}=await import("../src/pixels.js");
  for(const w of [511,512,3840,16384,16385]){
    const h=8,data=Buffer.alloc(4*w*h+9).subarray(9);
    assert.equal(alphaBounds(data,w,h),null);
    data[4*w]=233;
    assert.equal(alphaBounds(data,w,h),null);
    data[4*(2*w-1)+3]=1;
    data[4*w*6+3]=255;
    const expected={x:0,y:1,width:w,height:6};
    assert.deepEqual(alphaBounds(data,w,h),expected);
    assert.deepEqual(alphaBounds(new Uint8ClampedArray(data),w,h),expected);
    if(w===3840){
      const bytes=png({w,h,data});
      assert.deepEqual(decodeRaster(bytes).data,data);
      assert.throws(()=>decodeRaster(bytes.subarray(0,32)));
    }
  }
});

test("Returning masks share decoded pixels within one export and evict old entries",()=>{
  const p=project(16,9),eye=layer("Eye",8,4);
  p.layers.push(eye);
  p.fps=10;p.height=9;
  const run=(ids,cache)=>{
    p.duration=ids.length*100;
    eye.maskKeys=ids.map((id,i)=>({
      time:i*100,src:"data:image/png;base64,"+Buffer.from([id]).toString("base64")
    }));
    eye.src=eye.maskKeys[0].src;
    let reads=0;
    const read=([id])=>{
      reads++;
      return {w:16,h:9,data:Buffer.alloc(16*9*4,Buffer.from([id,0,0,255]))};
    };
    const pixels=Array.from(renderFrames(p,null,false,read,cache),({data})=>data[0]);
    assert.deepEqual(pixels,ids);
    return reads;
  };
  assert.equal(run([1,2,1,2,2,1],true),2);
  assert.equal(run([1,2,1],false),3);
  assert.equal(run([...Array.from({length:130},(_,i)=>i),0],true),131);
});

test("Work area uses original times and stops at the exclusive end",()=>{
  const p=project(16,9),sprite=layer("Moving",8,4);
  sprite.src="data:image/png;base64,AA==";p.layers.push(sprite);
  p.fps=10;p.height=9;p.duration=1000;
  key(sprite,0,"x",0,"linear");key(sprite,1000,"x",15);
  const read=()=>({data:Buffer.alloc(16*9*4,100),w:16,h:9});
  const all=Array.from(renderFrames(p,null,false,read,false),f=>Buffer.from(f.data));
  const range=Array.from(renderFrames(p,null,false,read,true,[300,700]),f=>Buffer.from(f.data));
  assert.deepEqual(range,all.slice(3,7));
});

test("A static nested prefix remains valid only while every clip is unchanged",async()=>{
  const {commonPrefix}=await import("../src/composite.js");
  const p=project(64,36),outer=layer("Outer",0,0),inner=layer("Inner",0,0);
  const still=layer("Drawing",0,0),title=layer("Title",0,0);
  p.height=36;p.duration=1000;p.fps=10;
  p.layers.push(title,outer);
  outer.comp=project(48,34);outer.comp.layers.push(inner);
  inner.comp=project(32,30);inner.comp.layers.push(still);
  title.src="data:image/png;base64,AQ==";
  still.src="data:image/png;base64,AA==";
  key(title,0,"y",0,"linear");key(title,1000,"y",20);
  const start=drawList(p,0);
  assert.equal(commonPrefix(start,drawList(p,100)),1);
  inner.comp.w--;
  assert.equal(commonPrefix(start,drawList(p,0)),0);
  inner.comp.w++;
  for(const [n,d] of [[outer,10],[still,-10]]){
    key(n,0,"x",0,"linear");key(n,400,"x",0,"linear");key(n,800,"x",d);
  }
  const moved=drawList(p,800);
  assert.deepEqual(start[0].m,moved[0].m);
  assert.equal(commonPrefix(start,moved),0);
  const read=([id])=>({w:64,h:36,data:Buffer.alloc(64*36*4,id?64:185)});
  const run=cache=>Array.from(renderFrames(p,null,false,read,cache),f=>Buffer.from(f.data));
  const frames=run(true);
  assert.deepEqual(frames,run(false));
  assert.notDeepEqual(frames[0],frames[8]);
});

test("Native-scale pans match the general bilinear path at both cropped edges",()=>{
  const rand=random(42),W=91,H=56,w=46,h=37,ox=5,oy=7;
  const data=Buffer.from(Array.from({length:w*h*4},()=>Math.floor(rand(256))));
  const image={w,h,data,bounds:{x:ox,y:oy,width:w,height:h},ox,oy};
  for(const alpha of [.375,1])for(const x of [-32.25,-1,0,.5,10.01,71.125]){
    const a=Buffer.alloc(W*H*4,117),b=Buffer.from(a);
    const op={m:[1,0,0,1,x,-3],alpha};
    composite(a,W,H,1,.125,3,image,op);
    composite(b,W,H,1,.125,3,image,{...op,rows:[[0,0],[0,H]]});
    assert.ok(a.equals(b),"pan "+x+" alpha "+alpha);
  }
});

test("Strided PNG alpha scan respects hidden RGB, sparse edges and mixed filters",async()=>{
  const {decodeRaster}=await import("../src/renderer.js");
  const w=1024,h=300,stride=4*w+1,p=project(w,h),n=layer("Sparse",0,0);
  p.layers.push(n);
  for(const mixed of [false,true]){
    const raw=Buffer.alloc(h*stride);
    raw[2*stride+1]=199;
    raw.writeUInt32BE(0xff842501,79*stride+1+4*81);
    raw.writeUInt32BE(0x234567ff,90*stride+1+4*117);
    if(mixed)raw[91*stride]=2;
    const bytes=await plainPng(w,h,raw);
    if(!bytes)return;
    const original=decodeRaster(bytes);
    n.src="data:image/png;base64,"+bytes.toString("base64");
    const draw=read=>renderFrames(p,0,false,read).next().value.data;
    assert.ok(draw().equals(draw(()=>original)));
  }
});
