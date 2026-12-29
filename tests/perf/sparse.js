// Generate the same amount of PNG data for each project. Keep only fingerprints
// across cycles so the harness cannot retain old URLs or decoded images.
const w=3840,h=2160,count=32;
const changing=window.sparseMode==="changing";
const seen=new Set();
result.sources=changing?"changing":"same";
result.cycles=[];

async function fixture(cycle){
  const assets=[];
  const stamp=surface({width:w,height:h});
  try{
    for(let i=0;i<count;i++){
      stamp.clearRect(0,0,w,h);
      const x=100+i%8*460,y=130+Math.floor(i/8)*480;
      const green=changing?30+cycle*10:40;
      stamp.fillStyle="rgba("+i+", "+green+", 80, .8)";
      stamp.fillRect(x,y,40,24);
      const src=stamp.canvas.toDataURL();
      check(src.startsWith("data:image/png;"),"PNG encoding failed");
      const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(src));
      seen.add(new Uint8Array(digest).join("."));
      assets.push({src,box:{x,y,width:40,height:24}});
    }
  }finally{
    stamp.canvas.width=0;
  }
  check(new Set(assets.map(a=>a.src)).size===count,"Duplicate fixture");
  check(seen.size===count*(changing?cycle:1),"Unexpected source reuse");
  return assets;
}

async function openAndClose(cycle){
  window.memoryPhase="fixture"+cycle;
  const assets=await fixture(cycle);
  const scene=project(w,h);
  for(const a of assets){
    scene.layers.push({...layer("Part",a.box.x+20,a.box.y+12),...a});
  }
  window.memoryPhase="open"+cycle;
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
  return openMs;
}

window.memoryPhase="idle";
await sleep(1000);
for(let cycle=1;cycle<=3;cycle++){
  const openMs=await openAndClose(cycle);
  await sleep(1000);
  window.memoryPhase="idle"+cycle;
  await sleep(10000);
  check(cache.size===0,"Images returned after close");
  result.cycles.push({openMs,remaining:cache.size,uniqueSources:seen.size});
}
