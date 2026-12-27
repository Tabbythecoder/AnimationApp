// Two pending reviews may share a page. No overlapping pixel can move twice.
await importPng("Page");
const source=current().id,original=current().src;
async function send(cmd,args=[],payload){
  const {token}=await control("snapshot",[cmd]);
  return control(cmd,[token,...args],payload);
}
const create=async name=>(await send("character-create",[source,name])).id;
const propose=async(id,points)=>(await send("propose-parts",[id],[{role:"Head",points}])).parts[0].id;
const inspect=id=>send("character-inspect",[id]);
await click("modes","Character");
const a=await create("An"),b=await create("Bình"),c=await create("Chi");
const partA=await propose(a,[[100,40],[200,40],[100,140]]);
// Deliberately intersect the bounding boxes but leave the triangles disjoint.
const partB=await propose(b,[[205,145],[205,50],[110,145]]);
const partC=await propose(c,[[110,46],[143,46],[118,74]]);
await send("character-select",[a]);
await click("right","Accept all");await loaded();
check(!(await inspect(b)).stale,"Independent proposal became stale");
const conflict=await inspect(c);
check(conflict.stale&&conflict.progress.review==="error","Conflict not reported");
check(p.layers[0].id===partA,"Wrong ownership");
await control("undo");
check(p.layers.length===1&&p.layers[0].src===original&&p.characters.every(v=>v.src===original),"Undo shared cut");
await control("redo");await loaded();
check(!(await inspect(b)).stale&&(await inspect(c)).stale,"Redo conflict");
const saved=await save();await goHome();await openProject(saved.id);await loaded();
check((await inspect(b)).parts[0].id===partB&&!(await inspect(b)).stale,"Reopened proposal");
let rejected=false;
try{await send("accept-parts",[c])}catch(e){rejected=e.message.includes("Source changed")}
check(rejected&&p.layers.length===2,"Accepted stale review");
const prev=JSON.stringify(p.layers[0]);
await send("accept-parts",[b,partB]);await loaded();
check(p.layers.length===3&&JSON.stringify(p.layers[0])===prev&&p.layers[1].id===partB,"Cross-character change");
const stale=await inspect(c);
check(stale.stale&&stale.parts[0].id===partC,"A later cut reactivated stale review");
const merged=surface({width:p.w,height:p.h});
for(const n of p.layers.slice().reverse())merged.drawImage(await decoded(n.src),0,0);
const sourcePixels=pixels(await decoded(original)).getImageData(0,0,p.w,p.h).data;
check(merged.getImageData(0,0,p.w,p.h).data.every((v,i)=>v===sourcePixels[i]),"Source reconstruction");
result.shared=true;
