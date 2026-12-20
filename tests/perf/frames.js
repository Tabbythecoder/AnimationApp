const scene=project(640,360);
for(let i=0;i<3;i++){
  const ctx=surface({width:640,height:360});
  ctx.fillStyle=["#2068ee","#a80c52","#46bfff"][i];
  ctx.fillRect(150+i*75,80,60,60);
  const n=layer("Part "+i,200,110);
  n.src=ctx.canvas.toDataURL();
  if(i===0){key(n,0,"x",0,"linear");key(n,1000,"x",80)}
  scene.layers.push(n);
}
await control("open",[],scene);
await loaded();
mode="Animation";
prefs.frameCache=64;
prefs.monitor=true;
stageRenderer.clear();
const snapshots=new Map();
for(const time of [0,220,500,0,500]){
  t=time;draw();
  const pixels=view.toDataURL();
  if(snapshots.has(time))check(pixels===snapshots.get(time),"Incorrect cached frame");
  snapshots.set(time,pixels);
}
result.stats=stageRenderer.stats();
check(result.stats.hits>=2&&result.stats.bytes<=64*1048576,"Cache reuse");
key(p.layers[1],500,"y",60);
draw();
const changed=view.toDataURL();
check(changed!==snapshots.get(500),"Stale background");
prefs.frameCache=0;
draw();
check(view.toDataURL()===changed&&!stageRenderer.stats().bytes,"Cache disable");
playback();await sleep(800);
check($("hud").textContent.includes("p95"),"Overlay missing");
playback();result.overlay=true;
