// This runs in an isolated browser bundle and uses no project files.
// Physical input in the test window must not overwrite a synthetic drag.
for(const type of ["pointermove","pointerdown","pointerup","pointercancel","keydown"])
  window.addEventListener(type,e=>{if(e.isTrusted)e.stopImmediatePropagation()},true);
const marks=[],costs=[],original=draw;
draw=function(){
  const start=performance.now();
  original();
  marks.push(start);
  costs.push(performance.now()-start);
};
const dot=surface({width:48,height:48});
dot.fillStyle="#13649a";dot.fillRect(2,2,44,44);
const art=browser.describe(dot.canvas,true);
result.scenes=[];
for(const count of [50,100,200,500,1000]){
  const scene=project(1920,1080);
  scene.duration=4000;
  for(let i=0;i<count;i++){
    const n={...layer("Part "+i,24,24),...art};
    key(n,0,"x",i%40*47);key(n,0,"y",Math.floor(i/40)*41);
    if(i%5===0){key(n,0,"rotation",0);key(n,3000,"rotation",120)}
    scene.layers.push(n);
  }
  enter(scene);await loaded();
  prefs.resolution=0;prefs.limit=60;prefs.timelineSnap=false;
  mode="Animation";refresh();await frame();

  playback();await sleep(250);
  marks.length=costs.length=0;
  await sleep(1500);
  const intervals=marks.slice(1).map((v,i)=>v-marks[i]);
  check(intervals.length>1,"Playback stopped "+[count,marks.length,play,document.visibilityState]);
  const playbackMs=summary(costs);
  playbackMs.p99=costs.slice().sort((a,b)=>a-b)[Math.ceil(.99*costs.length)-1];
  const fps=1000*intervals.length/(marks.at(-1)-marks[0]);
  const missed=Math.max(0,Math.round((marks.at(-1)-marks[0])*prefs.limit/1000)-intervals.length);
  playback();await frame();
  const left=timeline.getBoundingClientRect().left;
  const event=u=>({button:0,clientX:left+145+u*(timeline.width-155),offsetX:145,offsetY:2});
  timeline.onpointerdown(event(0));
  marks.length=costs.length=0;
  const start=performance.now();
  for(let i=0;i<24;i++){
    for(let j=1;j<=4;j++)window.onpointermove(event((4*i+j)/120));
    await frame();
  }
  const scrubMs=performance.now()-start,draws=marks.length;
  window.onpointerup(event(.8));await frame();await frame();
  check(draws<=26,"Redundant pointer draws");
  const full=$("primary").clientWidth;
  check(t===3200&&view.width===full,"Scrub lost time or full resolution "+[count,t,view.width,full,timeline.width,p.duration,prefs.timelineSnap]);
  window.dispatchEvent(new KeyboardEvent("keydown",{key:"."}));
  await frame();check(t>3200,"Keyboard frame step failed");
  prefs.timelineSnap=true;
  p.markers=[{time:2001}];
  timeline.onpointerdown(event(0));
  window.onpointermove(event(.5));
  window.onpointercancel({type:"pointercancel"});
  await frame();
  check(t===2001&&!window.onpointermove,"Cancelled pointer left stale work");
  result.scenes.push({count,fps,missed,playbackMs,scrubMs,draws,gpu:renderer?.stats?.()});
}
