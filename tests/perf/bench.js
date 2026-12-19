await control("open",[],input);
await loaded();
const bg=p.layers.find(n=>n.name==="Guitar");
const hand=p.layers.find(n=>n.name==="Hand");
check(bg&&hand,"Use the guitar benchmark project");
select(hand);
await sleep(1200);
result.env=[document.body.clientWidth,document.body.clientHeight,view.width,view.height,preview.width,preview.height,devicePixelRatio];
result.preview=!!preview.getContext("2d")?"Canvas2D":"WebGL2";
const originalDraw=draw;
let work=[],intervals=[],ended=[];
draw=function(...args){
  const start=performance.now();
  const value=originalDraw(...args);
  const now=performance.now();
  work.push(now-start);ended.push(now);
  return value;
};
function start(){work=[];intervals=[];ended=[]}
playback();
await sleep(500);
start();
await sleep(3200);
for(let i=1;i<ended.length;i++)intervals.push(ended[i]-ended[i-1]);
result.play={fps:1000*(ended.length-1)/(ended.at(-1)-ended[0]),draw:summary(work),interval:summary(intervals)};
playback();
await control("seek",["0"]);
await control("mode",["Masking"]);
select(bg);
await click("right","Brush");
await sleep(150);
press(60,50);
await frame();await frame();
start();
const waits=[];
for(let i=0;i<90;i++){
  const startAt=performance.now();
  motion(60+i*6,115+45*Math.sin(i*.12));
  await frame();
  waits.push(performance.now()-startAt);
}
result.brush={draw:summary(work),nextFrame:summary(waits)};
const commits=[];
for(let i=0;i<12;i++){
  if(i){press(51+i*14,70);motion(93+i*14,80+i*4);await frame()}
  const before=performance.now();
  await release();
  commits.push(performance.now()-before);
  await frame();await frame();
}
result.commit=summary(commits);
await click("right","Lasso");
press(155,106);
start();
for(let i=0;i<75;i++){
  motion(155+100*Math.cos(i*.08),120+100*Math.sin(i*.08));
  await frame();
}
result.lasso=summary(work);
await release();await frame();await frame();
const ztimes=[];
start();
for(let i=0;i<60;i++){
  const e={offsetX:230,offsetY:210,deltaY:i<30?-60:60,preventDefault(){}};
  const before=performance.now();
  view.onwheel(e);await frame();
  ztimes.push(performance.now()-before);
}
result.zoom={draw:summary(work),nextFrame:summary(ztimes)};
await sleep(800);
result.undo=undo.length;
check(p.layers.some(n=>n.selection),"Missing selection");
