const scene=project(1280,720);
const stamp=surface({width:48,height:48});
stamp.fillStyle="#253d57";stamp.fillRect(3,3,42,42);
const art=browser.describe(stamp.canvas,true);
for(let i=0;i<180;i++){
  const n={...layer("Panel "+i,24,24),...art};
  key(n,0,"x",i%20*62);key(n,0,"y",Math.floor(i/20)*70);
  if(i<16){key(n,0,"rotation",0);key(n,3000,"rotation",120)}
  scene.layers.push(n);
}
const start=performance.now();
await control("open",[],scene);await loaded();
result.layers=p.layers.length;
result.open=performance.now()-start;
await sleep(600);
const times=[],draws=[],paint=draw;
draw=function(...args){const now=performance.now();paint(...args);times.push(now);draws.push(performance.now()-now)};
playback();await sleep(3200);playback();
result.draw=summary(draws);result.fps=(times.length-1)*1000/(times.at(-1)-times[0]);
check(p.layers.length===180&&draws.length>10,"Playback stopped");
