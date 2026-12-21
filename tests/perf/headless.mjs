// Run a private test copy of the existing browser build with an isolated offline profile.
// Requires a local Zen/Firefox binary with headless support. No remote control or service.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
import {measureCommand} from "./process.mjs";
const [root,input,dest,test="bench",repeat="1"]=process.argv.slice(2);
const bin=process.env.TEST_BROWSER||"zen-browser";
const useScreenshot=test.startsWith("screen");
const work=fs.mkdtempSync(path.join(os.tmpdir(),"studio-test-"));
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const code=read("web-bundle.js");
const marker=code.lastIndexOf("return {};})();");
if(marker<0)throw Error("Build the test copy with node bundle.mjs first");
const job=fs.readFileSync(path.join(import.meta.dirname,test+".js"),"utf8");
const helper=fs.readFileSync(path.join(import.meta.dirname,"driver.js"),"utf8");
const data=fs.readFileSync(input);
const payload=input.endsWith(".json")?data.toString():JSON.stringify(data.toString("base64"));
const contents=code.slice(0,marker)+(test.includes("home")||test.includes("learn")?"\nglobalThis.testHome=true;":"")+"\n;(()=>{const input="+payload+";\n"+helper+"\nasync function runTest(){\n"+job+"\n}\n})();\n"+code.slice(marker);
fs.writeFileSync(work+"/web-bundle.js",contents);
fs.writeFileSync(work+"/style.css",read("style.css")+(!useScreenshot?"\n body {width:1280px;height:800px}":""));
const scene=useScreenshot&&input.endsWith(".json")?JSON.parse(data):null;
const preload=scene?Array.from(new Set([
  ...(scene.layers||[]).flatMap(n=>[n.src,n.mask,n.maskSource,n.original?.src]),
  ...(scene.characters||[]).flatMap(c=>c.parts.map(a=>a.mask))
])).filter(s=>typeof s==="string"&&/^data:image\/png;base64,[a-zA-Z0-9+\/=]+$/.test(s)).map(s=>'<img hidden data-art src="'+s+'">').join(""):"";
fs.writeFileSync(work+"/browser.html",read("browser.html").replace("</body>",preload+"</body>"));
for(const name of ["worker-bundle.js","mask-worker.js","src/contours.js","src/masks.js","motion-manga.png"]){
  if(fs.existsSync(path.join(root,name)))fs.copyFileSync(path.join(root,name),path.join(work,path.basename(name)));
}
const report=work+"/report.json";
const out=[];
for(let i=0;i<+repeat;i++){
  const profile=work+"/profile"+i;
  fs.mkdirSync(profile);
  fs.rmSync(report,{force:true});
  const prefs={
    "browser.download.folderList":2,"browser.download.dir":work,"browser.download.useDownloadDir":true,
    "browser.download.always_ask_before_handling_new_types":false,"browser.download.alwaysOpenPanel":false,
    "browser.helperApps.neverAsk.saveToDisk":"application/json,text/plain,application/octet-stream,image/png",
    "browser.aboutwelcome.enabled":false,"browser.shell.checkDefaultBrowser":false,
    "browser.startup.page":0,"browser.startup.homepage":"about:blank","browser.newtabpage.enabled":false,
    "browser.startup.homepage_override.mstone":"ignore","browser.cache.disk.enable":false,
    "browser.sessionstore.resume_from_crash":false,"toolkit.telemetry.enabled":false,"app.update.auto":false
  };
  fs.writeFileSync(profile+"/user.js",Object.entries(prefs).map(([k,v])=>"user_pref("+JSON.stringify(k)+","+JSON.stringify(v)+");").join("\n"));
  const args=["--headless","--no-remote","--profile",profile,...(useScreenshot?["--screenshot",path.resolve(dest+".png"),"--window-size",process.env.SIZE||"1440,900"]:["--width","1500","--height","920"]),pathToFileURL(work+"/browser.html").href+(process.env.UI?"#"+process.env.UI:"")];
  const log=fs.openSync(dest+".log","a");
  let ready=0;
  const done=()=>{
    if(fs.existsSync(report)&&fs.statSync(report).size>0)ready++;
    return ready>2;
  };
  console.log("Testing",test,i+1,work);
  try{
    const stats=await measureCommand(bin,args,{timeout:60000,log,done:useScreenshot?()=>fs.existsSync(dest+".png")&&fs.statSync(dest+".png").size>0:done});
    if(!useScreenshot){
      const result=JSON.parse(fs.readFileSync(report,"utf8"));
      if(result.error)throw Error(JSON.stringify(result));
      out.push({...result,process:stats});
      fs.writeFileSync(dest+".json",JSON.stringify(out,null,2));
      for(const name of fs.readdirSync(work))if(name.startsWith("result-"))fs.copyFileSync(work+"/"+name,dest+"-"+name.slice(7));
      console.log(out.at(-1));
    }
  }finally{fs.closeSync(log)}
}
fs.rmSync(work,{recursive:true,force:true});
