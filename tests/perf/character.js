// Synthetic 320 × 180 PNG from tests/sample.py.
await importPng("Page");
const sourceId=current().id,original=current().src;
const send=async(cmd,args=[],data)=>{
  const {token}=await control("snapshot",[cmd]);
  return control(cmd,[token,...args],data);
};
const rect=(role,x,y,w,h)=>({role,points:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]});
await click("modes","Character");await click("right","New character");
const [actor]=await send("character-list");
const statusOf=step=>document.querySelector(".setupProgress .step-"+step+" span:last-child")?.textContent;
const panel=document.querySelector(".setupProgress");
panel.querySelector("summary").click();await frame();
check(panel.open&&panel.querySelectorAll("div").length===10,"Ten setup steps");
check(statusOf("select")==="Complete"&&statusOf("analyze")==="Not started","Initial progress");
const analyzing=click("right","Analyze character");
check(statusOf("analyze")==="Processing…","Analysis progress");
await analyzing;
check(statusOf("analyze")==="Complete"&&statusOf("review")==="Needs review","Analysis complete");
check(p.characters[0].parts.length===2&&current().src===original,"Local ink regions");
await click("right","Merge down");
check(p.characters[0].parts.length===1,"Merge");
await click("right","Split");await click("right","Polygon");
for(const pt of [[5,5],[40,5],[40,175],[5,175]])await drag([pt]);
await click("right","Split region");
check(p.characters[0].parts.length===2,"Split");
await click("right","Reset");
await click("right","Separate parts");await click("right","Brush");
await drag([[120,98],[150,98]]);
await at(()=>!maskBusy,"Brush selection");await decoded(current().selection);
await click("right","Add to character");
check(p.characters[0].parts.length===1,"Manual mask");await click("right","Reject");
const draft=await send("propose-parts",[actor.id],[
  {...rect("Hand Left",170,94,28,25),pivot:[171,105]},
  {...rect("Forearm Left",130,92,45,29),pivot:[131,105]},
  {...rect("Upper Arm Left",110,45,35,63),pivot:[123,46]}
]);
check(draft.parts.length===3&&p.layers.length===1&&current().src===original,"Draft mutated pixels");
download("result-review.json",JSON.stringify(p));
await frame();check(document.querySelectorAll(".proposalRow").length===3,"Review list");
prefs.language="Tiếng Việt";refresh();
check(statusOf("review")==="Cần kiểm tra"&&statusOf("analyze")==="Hoàn thành","Localized progress");
check(document.querySelector(".setupProgress").open,"Keep progress expanded");
for(const [width,height] of [[1280,720],[1366,768],[1920,1080],[2560,1440]]){
  document.body.style.width=width+"px";document.body.style.height=height+"px";
  await frame();draw();
  check(view.width>180&&view.height>170&&$("right").scrollWidth<=$("right").clientWidth+1,"Layout "+width);
}
prefs.language="English";refresh();
await click("right","Refine mask");await decoded(current().selection);
await click("right","Update part");
await click("right","Accept all");await loaded();
check(p.layers.length===4,"Accepted parts");
const test=surface({width:p.w,height:p.h});
for(const n of p.layers.slice().reverse())test.drawImage(await decoded(n.src),0,0);
const compare=pixels(await decoded(original)).getImageData(0,0,p.w,p.h).data;
const merged=test.getImageData(0,0,p.w,p.h).data;
check(merged.every((v,i)=>v===compare[i]),"Alpha or ink mismatch");
check(rgba(await decoded(p.layers.at(-1).src),135,95)[3]===0,"Residual source");
const hotkey=async key=>{
  document.body.dispatchEvent(new KeyboardEvent("keydown",{key,ctrlKey:true,bubbles:true}));
  await frame();
};
await hotkey("z");check(p.layers.length===1&&p.characters[0].parts.length===3,"Undo");
await hotkey("y");await loaded();check(p.layers.length===4,"Redo shortcut");
check(statusOf("fill")==="Needs review"&&statusOf("review")==="Complete","Cut review");
await click("right","Mark fill reviewed");check(statusOf("fill")==="Complete","Fill approval");
await hotkey("z");check(statusOf("fill")==="Needs review","Undo fill review");
await hotkey("y");check(statusOf("fill")==="Complete","Redo fill review");
const other=await send("character-create",[sourceId,"B"]);
check(statusOf("fill")==="Not started"&&statusOf("analyze")==="Not started","Isolated setup progress");
check(getField("Character").value===other.id,"New character selected");
await send("propose-parts",[other.id],[rect("Head",10,10,21,60)]);
await send("accept-parts",[other.id]);
const second=p.layers.find(n=>n.characterId===other.id);
const before=JSON.stringify(second);
await send("character-select",[actor.id]);await click("right","Generate rig");
check(statusOf("edit")==="Needs review"&&statusOf("fill")==="Needs review","Rig and shared source change");
check(!p.layers[0].parent,"No premature rig");
await click("right","Apply rig");
check(p.layers[0].parent===p.layers[1].id&&p.layers[1].parent===p.layers[2].id,"Rig links");
check(p.layers[1].px===131&&p.layers[1].py===105,"Elbow");
const joints=await send("inspect-coverage",[actor.id]);
check(joints.length===2,"Joint coverage");
const target=[actor.id,p.layers[0].id];
await send("add-pin",[...target,"175","100","20"]);
let blocked=false;
try{await click("right","Generate mesh")}catch(e){blocked=e.message.includes("pin")}
check(blocked&&statusOf("mesh")==="Error"&&!p.layers[0].mesh,"Blocked mesh reported");
await send("move-pin",[...target,"185","100"]);
check(Math.abs(p.layers[0].tracks.pinX[0].value-6.4)<1e-6,"Pin limit");
await send("remove-pin",target);
check(!p.layers[0].pin&&!p.layers[0].tracks.pinY,"Remove pin");
await send("generate-mesh",target);check(p.layers[0].mesh,"Mesh");
check(statusOf("mesh")==="Needs review","Only one mesh");
await control("undo");
edit("Rotation °",13);
await click("right","Test animation");await sleep(100);
check(statusOf("test")==="Needs review","Transient motion preview");
check(!p.layers[0].tracks.rotation,"Premature motion");
await click("right","Apply animation");
check(p.layers[0].tracks.rotation.length===3&&JSON.stringify(p.layers.find(n=>n.id===second.id))===before,"Isolated motion");
check(p.layers[0].tracks.rotation[1].value===13,"Use edited rotation");
check(statusOf("test")==="Complete"&&statusOf("apply")==="Complete","Applied motion");
const token=(await control("snapshot")).token;
await control("undo");
let stale=false;
try{await control("apply-rig",[token,actor.id])}catch(err){stale=err.message.includes("Scene changed")}
check(stale,"Stale edit");await control("redo");
const saved=await save();await goHome();await openProject(saved.id);await loaded();
check(p.characters.length===2&&p.layers[0].tracks.rotation.length===3,"Reopen");
await click("modes","Character");
await send("character-select",[actor.id]);
check(statusOf("edit")==="Complete"&&statusOf("apply")==="Complete","Restored setup");
const {progress}=await send("character-inspect",[actor.id]);
check(progress.test==="done"&&progress.mesh==="pending","Live progress");
result.progress=true;
download("result-character.json",JSON.stringify(p));
result.workflow=true;
// Compare clean frames from the same stage as the editor with decoded draft output.
const sample=surface({width:640,height:360}),renderStage=createStage();
for(const frame of [0,12,24]){
  const list=drawList(p,frame*1000/p.fps);
  for(const op of list)op.image=await decoded(op.src);
  renderStage.composite(sample,p,[2,0,0,2,0,0],list,true,0);
  download("result-frame"+frame+".png",await new Promise(r=>sample.canvas.toBlob(r)));
}
