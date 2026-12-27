const watchdog=setTimeout(()=>finish(Error("Timed out after lesson "+(result.completed||0))),8000);
window.confirm=()=>true;
await click("home","Learn");
check($("home").querySelectorAll("article").length===11,"11 lessons");
for(let i=0;i<11;i++){
  await $("home").querySelectorAll("article button")[i].onclick({});
  await loaded();
  check(lesson===i&&!$("lesson").hidden,"Practice "+i);
  await click("lesson","Ẩn");await click("lesson","Hướng dẫn");
  if(i===0)await click("left","Fit");
  if(i===1)await click("lesson","Dùng ảnh mẫu");
  if(i===2){
    for(const pt of [[260,260],[240,32],[500,20],[520,270],[400,152]])await drag([pt]);
    await click("right","Split mask");
  }
  if(i===3){
    const base=current();await decoded(base.maskSource);await decoded(base.mask);
    await drag([[100,300]],{altKey:true});await drag([[280,100],[330,100]]);
  }
  if(i===4)await drag([[310,88]]);
  if(i===5)edit("Parent",p.layers[1].id);
  if(i===6){
    await click("right","◇ Set key");await control("seek",["350"]);await click("right","◇ Set key");
    await click("transport","Graph");timeline.onpointerdown({offsetX:145,offsetY:timeline.height-17,clientY:200});
    window.onpointermove({clientY:166});window.onpointerup();
  }
  if(i===7){
    await click("right","Puppet Pin");await drag([[300,100]]);
    await control("seek",["450"]);await drag([[300,100],[480,140]]);
    check(Math.hypot(...[val(current(),t,"pinX"),val(current(),t,"pinY")])<=current().pin.radius*.32+.001,"Pin limit");
    await control("seek",["0"]);await click("modes","Animation");await click("right","Secondary motion");
  }
  if(i===8){
    await click("menus","Composition");await click("popup","New composition");await click("dialog","Create");
    await click("modes","Compositing");await click("right","◇ Set key");
    const wav=new Uint8Array(844),v=new DataView(wav.buffer);
    for(const [pos,s] of [[0,"RIFF"],[8,"WAVEfmt "],[36,"data"]])wav.set(new TextEncoder().encode(s),pos);
    for(const [k,n] of [[4,836],[16,16],[24,8000],[28,16000],[40,800]])v.setUint32(k,n,true);
    for(const [k,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(k,n,true);
    const clickFile=HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click=function(){const files=new DataTransfer();files.items.add(new File([wav],"practice.wav",{type:"audio/wav"}));this.files=files.files;this.onchange()};
    await click("menus","File");await click("popup","Import audio");HTMLInputElement.prototype.click=clickFile;
  }
  if(i===9){await click("menus","Export");await click("popup","Save JSON for FFmpeg")}
  if(i===10){
    check(mode==="VFX"&&current().name==="Hair","VFX practice starts on Hair");
    await click("left","Energy Aura");
    const controlRow=()=>[...document.querySelectorAll(".fxParam")].find(r=>r.querySelector("button").textContent==="intensity");
    await controlRow().querySelector("button:last-child").onclick({});
    check(!lessonDone,"One key cannot finish the practice");
    await control("seek",["1000"]);
    const slider=controlRow().querySelector("input[type=range]");
    slider.value=120;
    slider.dispatchEvent(new Event("input"));slider.dispatchEvent(new Event("change"));
  }
  check(lessonDone,"Incomplete lesson "+i);
  result.completed=i+1;
  await click("lesson","Learn");
}
clearTimeout(watchdog);
