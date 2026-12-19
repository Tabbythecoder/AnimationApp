import test from "node:test";
import assert from "node:assert/strict";
import {project,layer,framePose,pose,inverse,point,movePivot,reparent,key,val,validate,appendScene} from "../engine.js";
import {solve,signedAngle,checkLocks} from "../rigging.js";
import {meshRows} from "../mesh.js";
import {drawList} from "../composite.js";
import {renderFrames,composite} from "../renderer.js";
import {copyState,alphaBounds} from "../raster-data.js";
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
