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
prefs.frameCache=64;
p.workArea=[0,200];
t=0;draw();
const expectedFrames=Math.ceil(200*p.fps/1000);
await prepareRange();
check(stageRenderer.times().length===expectedFrames&&!cacheBar.hidden,"Work area cache");
const before=stageRenderer.stats().hits;
t=Math.round(1000/p.fps);draw();
check(stageRenderer.stats().hits>before,"Prepared frame not reused");
const pending=prepareRange();
rangeJob++;
await pending;
check(!stageRenderer.times().length,"Cancelled preview kept rendering");
result.range=expectedFrames;
picked.set(p.layers[0].id,new Set([200,300]));
await prepareRange(true);
check(stageRenderer.has(200)&&stageRenderer.has(300),"Selected keys missing");
check(!stageRenderer.has(0),"Rendered outside selection");
menus.Animation["Clear RAM preview"]();
check(stageRenderer.stats().bytes===0&&cacheBar.hidden,"Clear RAM preview");
result.selected=true;
picked.clear();
for(const n of p.layers.slice(0,2))picked.set(n.id,new Set([100]));
let rejected=false;
try{await prepareRange(true)}catch(e){rejected=e.message.includes("distinct")}
check(rejected,"Equal key times should not form a range");
t=155;
drawFrame(100);
check(t===155&&$("clock").textContent.startsWith("0.155"),"Preview moved the playhead");
