const im=new Image();
im.src="data:image/png;base64,"+input;
await im.decode();
const c=surface({width:2400,height:1300});
c.drawImage(im,0,0,2400,1300);
const blob=await new Promise(resolve=>c.canvas.toBlob(resolve));
const file=new File([blob],"large.png",{type:"image/png"});
await load([file]);await loaded();
await click("modes","Masking");await click("right","Brush");edit("Size (px)",32);
await sleep(850);
result.resolution=[p.w,p.h];
const times=[],draws=[];
const baseDraw=draw;
draw=function(){const start=performance.now();baseDraw();draws.push(performance.now()-start)};
for(let i=0;i<10;i++){
  press(400+i*26,280);
  for(let j=0;j<15;j++){motion(460+i*26+j*9,300+j*25);await frame()}
  const start=performance.now();
  await release();times.push(performance.now()-start);
  await frame();await frame();
}
result.commit=summary(times);result.draw=summary(draws);
const mask=await decoded(current().selection);
result.alpha=Array.from({length:10},(_,i)=>rgba(mask,400+i*26,280)[3]);
check(result.alpha.every(a=>a>200),"Lost strokes");
if(typeof maskWrite!=="undefined"||typeof maskBusy==="boolean"){
  const inFlight=[];
  const count=undo.length;
  for(let i=0;i<4;i++){
    press(350+44*i,100);inFlight.push(release());
  }
  await Promise.all(inFlight);await frame();
  const last=await decoded(current().selection);
  result.burst=Array.from({length:4},(_,i)=>rgba(last,350+44*i,100)[3]);
  check(result.burst.every(a=>a===255)&&undo.length===count+4,"Rapid strokes or history lost");
  await control("undo");const undoMask=await decoded(current().selection);
  check(rgba(undoMask,482,100)[3]===0&&rgba(undoMask,438,100)[3]===255,"Order of undo");
  const prior=current().selection;
  press(515,300);motion(525,302);view.onpointercancel();await release();await frame();
  check(prior===current().selection&&!painting&&!strokeCanvas,"Cancellation");
}
const original=source(current());
const tiled=edges(original);
const full=edgeMap(c.getImageData(0,0,2400,1300).data,2400,1300);
for(const pt of [[256,256],[254,254],[257,511],[0,30],[2399,1299],[768,768],[1536,1024]]){
  for(const magnetic of [false,true]){
    const a=snap(tiled,pt,40,magnetic,70),b=snap(full,pt,40,magnetic,70);
    check(Math.hypot(a[0]-b[0],a[1]-b[1])<.001,"Tile seam "+pt);
  }
}
result.tiles=!!tiled.tile;
