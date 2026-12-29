// External QA driver. Nothing in the shipping app enables test access or bypasses the sandbox.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
const exe=path.resolve(process.argv[2]);
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"AnimationApp QA "));
const profile=path.join(temp,"motion-manga"), project=path.join(temp,"Sample"), movie=path.join(temp,"sample.mp4"), webm=path.join(temp,"alpha.webm");
const args=["--inspect=127.0.0.1:0","--user-data-dir="+profile];
if(process.argv[3])args.push("--ozone-platform="+process.argv[3]);
const env={...process.env,PATH:process.platform==="win32"?path.join(process.env.SystemRoot,"System32"):temp};
delete env.NODE_PATH;
delete env.ELECTRON_RUN_AS_NODE;
for(const name of ["node","npm","git","ffmpeg","python","electron"]){
  assert(!fs.existsSync(path.join(env.PATH,name+(process.platform==="win32"?".exe":""))));
}
const proc=spawn(exe,args,{cwd:temp,env,windowsHide:true,stdio:["ignore","ignore","pipe"]});
const exit=once(proc,"exit");
let endpoint,diagnostics="";
proc.stderr.on("data",buf=>{
  diagnostics+=buf.toString();
  endpoint=diagnostics.match(/ws:\/\/127\.0\.0\.1:\d+\/[a-f0-9-]{36}/)?.[0];
});
let ws;
const timer=setTimeout(()=>{console.error("Timed out",diagnostics.slice(-1500));proc.kill();process.exit(1)},90000);
try{
  for(let n=0;n<300&&!endpoint&&proc.exitCode===null&&!proc.signalCode;n++)await sleep(50);
  assert(endpoint,diagnostics.slice(-1500));
  ws=new WebSocket(endpoint);
  await once(ws,"open");
  let id=0;
  const evaluate=expression=>new Promise((resolve,reject)=>{
    ws.onmessage=({data})=>{
      const msg=JSON.parse(data);
      if(msg.id!==id)return;
      if(msg.error||msg.result.exceptionDetails)reject(Error(JSON.stringify(msg.error||msg.result.exceptionDetails)));
      else resolve(msg.result.result.value);
    };
    ws.send(JSON.stringify({id:++id,method:"Runtime.evaluate",params:{expression,awaitPromise:true,returnByValue:true}}));
  });
  // The inspector socket can open while Node is still running its embedding script.
  // Poll from the driver so the app event loop can finish loading main.cjs.
  let ready=false;
  for(let n=0;n<300&&proc.exitCode===null&&proc.signalCode===null;n++){
    if(await evaluate('typeof globalThis.process?.mainModule?.require === "function"')){
      ready=true;
      break;
    }
    await sleep(50);
  }
  assert(ready,"Electron entry module did not load. "+diagnostics.slice(-500));
  await evaluate(`(async()=>{
    const {app,BrowserWindow,dialog,session}=process.mainModule.require("electron");
    await app.whenReady();
    session.defaultSession.webRequest.onBeforeRequest({urls:["http://*/*","https://*/*"]},(d,cb)=>cb({cancel:true}));
    for(let i=0;i<300&&!BrowserWindow.getAllWindows().length;i++)await new Promise(r=>setTimeout(r,30));
    globalThis.qa=BrowserWindow.getAllWindows()[0].webContents;
    const pref=qa.getLastWebPreferences();
    if(!app.isPackaged||!pref.sandbox||!pref.contextIsolation||pref.nodeIntegration||app.commandLine.hasSwitch("no-sandbox"))throw Error("Unsafe or unpackaged");
    dialog.showSaveDialog=async(_,opts)=>({filePath:opts.defaultPath.endsWith(".webm")?${JSON.stringify(webm)}:opts.defaultPath.endsWith(".mp4")?${JSON.stringify(movie)}:${JSON.stringify(project)}});
    return true;
  })()`);
  const page=code=>evaluate("qa.executeJavaScript("+JSON.stringify(code)+")");
  for(let i=0;i<300;i++){
    if(await page('!!document.querySelector(".dropZone")'))break;
    await sleep(40);
  }
  const encoders=await page('window.desktop.action("encoders")');
  assert(encoders.includes("libx264")&&encoders.includes("libx265"));
  await evaluate('process.mainModule.require("electron").BrowserWindow.getAllWindows()[0].setSize(1000,700);true');
  const result=await page("("+exercise.toString()+")()");
  assert(fs.existsSync(webm));
  assert.equal(fs.readFileSync(webm).subarray(0,4).toString("hex"),"1a45dfa3");
  const manifest=JSON.parse(fs.readFileSync(path.join(project,"scene.json")));
  const [part,base]=manifest.layers;
  assert(part.mask&&part.parent===base.id&&part.tracks.rotation.length>=2);
  assert(Math.abs(part.px-80)<1);
  assert.equal(part.effects[0].type,"Eye Glow");
  assert(Object.entries(part.tracks).some(([k,v])=>k.startsWith("fx:")&&v.length));
  assert.equal(fs.readFileSync(movie).subarray(4,8).toString(),"ftyp");
  // Simulate a truncated portable manifest inside this disposable profile only.
  const scene=path.join(project,"scene.json");
  fs.copyFileSync(scene,scene+".bak");
  fs.writeFileSync(scene,"{");
  await evaluate(`process.mainModule.require("electron").dialog.showMessageBox=async(_,opts)=>{
    if(opts.message!=="Open the previous backup?")throw Error(opts.message);
    return {response:1};
  };true`);
  await page(`(async()=>{
    const [item]=await window.desktop.action("project-recent");
    const recovered=await window.desktop.action("project-open",{id:item.id});
    await window.desktop.action("project-save",{...recovered.item,project:recovered.project});
  })()`);
  assert.deepEqual(JSON.parse(fs.readFileSync(scene+".bak")),manifest);
  assert.deepEqual(JSON.parse(fs.readFileSync(scene)),manifest);
  // Reload after recovery so the editor observes the new on-disk revision.
  await page(`(async()=>{
    await document.querySelector('#menus button[data-name="Home"]').onclick({});
    await document.querySelector(".recent button").onclick({});
  })()`);
  // Drive the installed app through its normal local Live transport.
  const cli=(...args)=>execFileSync(process.execPath,["manga","live","--installed",...args],{
    env:{...process.env,APPDATA:temp,XDG_CONFIG_HOME:temp},encoding:"utf8",timeout:20000
  });
  const live=(...args)=>JSON.parse(cli(...args));
  const actor=live("character-create",base.id,"Sample");
  const proposal=path.join(temp,"parts.json");
  fs.writeFileSync(proposal,JSON.stringify([
    {role:"Hand Left",points:[[0,0],[40,0],[40,50],[0,50]],pivot:[20,40]},
    {role:"Forearm Left",points:[[0,50],[40,50],[40,95],[0,95]]}
  ]));
  cli("source","@"+base.id,path.join(temp,"source.png"));
  const draft=live("propose-parts",actor.id,proposal);
  assert.equal(draft.parts.length,2);
  assert.equal(await page('document.querySelectorAll(".proposalRow").length'),2);
  const accepted=live("accept-parts",actor.id);
  const rig=live("propose-rig",actor.id);
  assert.equal(rig.rig[0].parent,accepted.layers[1].id);
  live("apply-rig",actor.id);
  live("seek","0");
  live("test-rig",actor.id,accepted.layers[0].id);
  const applied=live("apply-motion",actor.id);
  assert.equal(applied.layers[0].tracks.rotation.length,3);
  fs.unlinkSync(movie);
  const out=path.join(temp,"character.json");
  cli("save",out);
  assert.equal(JSON.parse(fs.readFileSync(out)).characters[0].id,actor.id);
  await page(`(async()=>{
    const click=async(id,name)=>document.querySelector('#'+id+' button[data-name="'+name+'"]').onclick({clientX:20,clientY:20});
    await click("menus","File");await click("popup","Save   Ctrl+S");
    await click("menus","Export");await click("popup","Render MP4");
  })()`);
  const saved=JSON.parse(fs.readFileSync(scene));
  assert.equal(saved.characters[0].id,actor.id);
  assert.equal(saved.layers.filter(n=>n.characterId===actor.id).length,2);
  assert.equal(fs.readFileSync(movie).subarray(4,8).toString(),"ftyp");
  console.log(result+" → recover backup → Live character → MP4", {platform:process.argv[3]||process.platform,video:movie,bytes:fs.statSync(movie).size});
  await evaluate('setTimeout(()=>process.mainModule.require("electron").app.quit(),30);true');
  ws.close();
  const [code]=await exit;
  assert.equal(code,0);
  fs.rmSync(temp,{recursive:true,force:true});
} catch(err){
  console.error(diagnostics.slice(-1200));
  ws?.close();proc.kill();throw err;
}finally{clearTimeout(timer)}

async function exercise(){
  const el=s=>document.querySelector(s);
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const until=async(fn,name)=>{
    for(let i=0;i<200;i++){if(fn())return;await pause(30)}
    throw Error(name+" "+document.body.innerText.slice(0,200));
  };
  let saved=false,finished=false;
  window.desktop.onExport(status=>{
    if(status.done&&status.total>0&&status.frame===status.total)finished=true;
  });
  window.alert=msg=>{if(String(msg).startsWith("Saved "))saved=true;else throw Error(msg)};
  const click=async(s,label)=>{
    const b=[...document.querySelectorAll(s+" button")].find(b=>b.textContent.trim()===label||b.dataset.name===label);
    if(!b)throw Error("Missing "+label);
    await b.onclick({clientX:30,clientY:25});
  };
  const edit=(s,label,value)=>{
    const field=[...document.querySelectorAll(s+" label")].find(n=>n.firstChild.textContent.trim()===label)?.querySelector("input,select");
    if(!field)throw Error("Missing "+label);
    field.value=label==="Parent"?field.options[1].value:value;field.dispatchEvent(new Event("change",{bubbles:true}));
  };
  await click("#home","New Project");
  for(const [key,value] of [["Project name","Offline"],["Width",320],["Height",180],["Duration (s)",0.3],["FPS",24]])edit("#home",key,value);
  await click("#home","Create");
  await until(()=>el("#home").hidden,"create");
  const input=document.createElement("canvas");
  input.width=320;input.height=180;
  const c=input.getContext("2d");
  c.fillStyle="white";c.fillRect(0,0,320,180);c.fillStyle="#2e4058";c.fillRect(70,30,90,90);
  const blob=await new Promise(r=>input.toBlob(r));
  await el("#files").onchange({target:{files:[new File([blob],"Drawing.png",{type:"image/png"})]}});
  await click("#modes","Masking");await click(":is(#right,#maskToolbar)","Bézier");await pause(350);
  const view=el("#view");
  view.setPointerCapture=()=>{};
  async function point(x,y){
    const w=view.width,h=view.height,s=Math.min((w-40)/320,(h-40)/180);
    const dx=w/2+(x-160)*s,dy=h/2+(y-90)*s,r=view.getBoundingClientRect();
    view.onpointerdown({button:0,pointerId:1,offsetX:dx,offsetY:dy,clientX:r.left+dx,clientY:r.top+dy,preventDefault(){}});
    await view.onlostpointercapture();await pause(35);
  }
  for(const xy of [[60,20],[170,20],[170,130],[60,130]])await point(...xy);
  await click("#right","Split mask");
  await until(()=>document.querySelectorAll("#left .layer").length===2,"split");
  await click("#modes","Rigging");await click("#right","Pivot");await pause(200);await point(80,40);
  edit("#right","Parent");
  await click("#modes","Animation");await click("#right","◇ Set key");await click("#transport","▶|");
  edit("#right","rotation",12);
  await click("#modes","VFX");
  await click(".fxResults","Eye Glow");
  await until(()=>el(".fxItem"),"VFX controls");
  const shortcut=key=>window.dispatchEvent(new KeyboardEvent("keydown",{key,ctrlKey:true,bubbles:true}));
  shortcut("z");await until(()=>!el(".fxItem"),"Undo effect");
  shortcut("y");await until(()=>el(".fxItem"),"Redo effect");
  await click(".fxItem","Pick on canvas");await point(90,60);
  el(".fxParam button:last-child").click();
  await click("#transport","Graph");
  await click("#transport","Velocity");
  await click("#transport","Timeline");
  await click("#modes","Animation");
  await click("#menus","File");await click("#popup","Save   Ctrl+S");
  await click("#menus","Home");await until(()=>el(".recent button"),"Home");
  await el(".recent button").onclick({});
  await until(()=>document.querySelectorAll("#left .layer").length===2,"reopen");
  await click("#modes","VFX");
  await until(()=>el(".fxItem"),"Reopen VFX");
  await click("#modes","Animation");
  await click("#menus","Export");await click("#popup","Render MP4");
  if(!saved||!finished)throw Error("Render did not finish");
  saved=false;finished=false;
  await click("#menus","Export");await click("#popup","Render transparent WebM");
  await until(()=>finished,"transparent WebM export");
  if(!saved)throw Error("WebM export did not finish");
  return "Home → import → mask → rig → timeline → VFX → save → reopen → MP4 → transparent WebM";
}
