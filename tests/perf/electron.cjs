// Run node bundle.mjs, then electron tests/perf/electron.cjs [checkout] [scrub|sparse].
const {app,BrowserWindow}=require("electron");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {setTimeout:sleep}=require("node:timers/promises");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"animation-bench-"));
app.setPath("userData",dir);
app.enableSandbox();
async function run(){
  const root=path.resolve(process.argv[2]||".");
  const read=file=>fs.readFileSync(path.join(__dirname,file),"utf8");
  const bundle=fs.readFileSync(path.join(root,"web-bundle.js"),"utf8");
  const marker=bundle.lastIndexOf("return {};})();");
  if(marker<0)throw Error("Build the browser copy using node bundle.mjs");
  const helper=read("driver.js").replace('download("report.json",JSON.stringify(result))','window.benchResult=result');
  const sparse=process.argv[3]==="sparse";
  const job="\n;(()=>{\n"+helper+"\nasync function runTest(){\n"+read(sparse?"sparse.js":"scrub.js")+"\n}\n})();\n";
  fs.writeFileSync(path.join(dir,"web-bundle.js"),bundle.slice(0,marker)+job+bundle.slice(marker));
  for(const file of ["browser.html","style.css","motion-manga.png"])
    fs.copyFileSync(path.join(root,file),path.join(dir,file));
  const win=new BrowserWindow({width:1280,height:800,useContentSize:true,show:false,
    webPreferences:{sandbox:true,backgroundThrottling:false,contextIsolation:true,nodeIntegration:false}});
  const page=code=>win.webContents.executeJavaScript(code);
  await win.loadFile(path.join(dir,"browser.html"));
  win.showInactive();
  // A tiling window manager can override native size requests.
  const viewport=(width,height)=>win.webContents.enableDeviceEmulation({
    screenPosition:"desktop",screenSize:{width,height},viewSize:{width,height},
    viewPosition:{x:0,y:0},deviceScaleFactor:1,scale:1
  });
  viewport(1280,800);
  const memory=()=>app.getAppMetrics().reduce((v,p)=>v+p.memory.workingSetSize,0)/1024;
  const peaks={};
  for(let i=0;i<900;i++){
    await sleep(100);
    if(sparse){
      const phase=await page("window.memoryPhase");
      if(phase)peaks[phase]=Math.max(peaks[phase]||0,memory());
    }
    const report=await page("window.benchResult");
    if(!report)continue;
    if(report.error)throw Error(report.error+" "+report.stack);
    await page("window.initialWidth=innerWidth");
    viewport(1024,720);
    await sleep(350);
    if(!await page("innerWidth===1024&&initialWidth===1280"))throw Error("Window resize failed");
    const {webgl,gpu_compositing,rasterization}=app.getGPUFeatureStatus();
    console.log(JSON.stringify({webgl,gpu_compositing,rasterization,workingSetMiB:memory(),peakMiB:peaks,...report}));
    return;
  }
  throw Error("No benchmark result");
}
app.whenReady().then(run).then(()=>finish(0),e=>{console.error(e);finish(1)});
function finish(code){
  for(const win of BrowserWindow.getAllWindows())win.destroy();
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
  app.exit(code);
}
