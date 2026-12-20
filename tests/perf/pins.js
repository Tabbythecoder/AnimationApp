// A full draw of distinct transparent sheets with animated puppet pins.
const scene=project(1280,720);
scene.duration=2000;
for(let i=0;i<12;i++){
  const x=90+i%4*310,y=110+Math.floor(i/4)*225;
  const ctx=surface({width:1280,height:720});
  ctx.fillStyle="rgba(15,55,120,.8)";
  ctx.fillRect(x-36,y-40,72,80);
  const n=layer("Pin "+i,x,y);
  n.src=ctx.canvas.toDataURL();n.pin={x,y,radius:48};
  key(n,0,"pinX",-10,"linear");key(n,2000,"pinX",12);
  scene.layers.push(n);
}
await control("open",[],scene);
await loaded();
const samples=[];
for(let i=0;i<50;i++){
  await frame();
  t=i*30;
  const ms=measure(draw);
  if(i>=5)samples.push(ms);
}
result.draw=summary(samples);
result.frame=view.toDataURL().slice(-128);
// Scrub non-sequentially and compare the pooled surfaces with a fresh draw.
if(typeof pinSurfaces!=="undefined"){
  for(const ms of [0,1323,410,1323]){
    t=ms;draw();
    const before=view.toDataURL();
    check(pinSurfaces.length>0,"Pin pool was not exercised");
    pinSurfaces.length=0;draw();
    check(view.toDataURL()===before,"Pin pool changed pixels at "+ms);
  }
  result.scrub=true;
}
// Drive the controller with known frame costs, then exercise real canvas sizing.
prefs.resolution=0;
prefs.limit=60;
mode="Rigging";
draw();
const fullWidth=view.width,outputHeight=p.height;
playback();
const adjust=previewController();
for(let i=0;i<4;i++)adjust(30,i*30);
check(previewLevel===0,"Dropped quality on a short spike");
adjust(30,120);
for(let i=0;i<20;i++)adjust(30,150+i*30);
draw();
check(view.width===Math.round(fullWidth*.75),"Auto preview cooldown");
for(let i=0;i<90;i++)adjust(3,1200+17*i);
check(previewLevel===0,"Did not restore quality");
previewLevel=3;
draw();
check(view.width===Math.round(fullWidth/3),"Third preview");
playback();
check(view.width===fullWidth&&p.height===outputHeight,"Full resolution on pause");
result.adaptive=true;
