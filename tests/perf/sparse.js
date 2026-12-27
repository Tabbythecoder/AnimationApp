// Reopen 32 distinct 4K sources three times. Working set includes Chromium's
// own caches, shared mappings and the fixture URLs retained between opens.
const w=3840,h=2160,count=32,assets=[];
window.memoryPhase="fixture";
const stamp=surface({width:w,height:h});
for(let i=0;i<count;i++){
  stamp.clearRect(0,0,w,h);
  const x=100+i%8*460,y=130+Math.floor(i/8)*480;
  stamp.fillStyle="rgba("+i+",30,80,.8)";
  stamp.fillRect(x,y,40,24);
  assets.push({src:stamp.canvas.toDataURL(),box:{x,y,width:40,height:24}});
}
stamp.canvas.width=0;
check(new Set(assets.map(a=>a.src)).size===count,"Duplicate fixture");
result.cycles=[];
window.memoryPhase="idle";
await sleep(650);
for(let cycle=1;cycle<=3;cycle++){
  window.memoryPhase="open"+cycle;
  const scene=project(w,h);
  for(const a of assets){
    const n={...layer("Part",a.box.x+20,a.box.y+12),...a};
    scene.layers.push(n);
  }
  const start=performance.now();
  enter(scene);
  await Promise.all(assets.map(async a=>{
    imageFor(a.src);
    await cache.get(a.src).decode();
  }));
  draw();await frame();await frame();
  const openMs=performance.now()-start;
  check(cache.size===count,"Missing image");
  await sleep(700);
  window.memoryPhase="close"+cycle;
  enter(project());
  await frame();
  check(cache.size===0,"Editor retained old image entries");
  await sleep(1000);
  window.memoryPhase="idle"+cycle;
  await sleep(10000);
  result.cycles.push({openMs,remaining:cache.size});
}
