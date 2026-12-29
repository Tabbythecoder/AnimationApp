// Run node bundle.mjs, then electron tests/perf/electron.cjs [checkout] [scrub|sparse|sparse-changing|vfx].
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
  const changing=process.argv[3]==="sparse-changing";
  const sparse=changing||process.argv[3]==="sparse";
  const fixture=sparse?"sparse.js":process.argv[3]==="vfx"?"vfx.js":"scrub.js";
  const setup=changing?'window.sparseMode="changing";':"";
  const job=setup+"\n;(()=>{\n"+helper+"\nasync function runTest(){\n"+read(fixture)+"\n}\n})();\n";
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
  // PSS divides shared pages among processes. These are CPU mappings,
  // including those of the GPU process, not a measurement of VRAM.
  const peaks={},pssMiB={};
  function samplePss(phase){
    const sample={total:0};
    for(const {pid,type} of app.getAppMetrics()){
      try{
        const kb=fs.readFileSync("/proc/"+pid+"/smaps_rollup","utf8").match(/^Pss:\s+(\d+)/m);
        if(!kb)return;
        const size=Number(kb[1])/1024;
        sample[type]=(sample[type]||0)+size;
        sample.total+=size;
      }catch{return}
    }
    pssMiB[phase]=sample;
  }
  for(let i=0;i<900;i++){
    await sleep(100);
    if(sparse){
      const phase=await page("window.memoryPhase");
      if(phase&&process.platform==="linux"&&i%5===0)samplePss(phase);
      if(phase)peaks[phase]=Math.max(peaks[phase]||0,memory());
    }
    const report=await page("window.benchResult");
    if(!report)continue;
    if(report.error)throw Error(report.error+" "+report.stack);
    for(const [image,scene,metric] of [["panelPreview","panelScene","panelError"],["preview","scene","meanChannelError"],["gradePreview","gradeScene","gradeError"],["nestedPreview","nestedScene","nestedError"]]){
      if(!report[image])continue;
      const {decodeRaster,renderFrames}=await import("../../src/renderer.js");
      const preview=decodeRaster(Buffer.from(report[image].split(",")[1],"base64")).data;
      const rendered=renderFrames(report[scene],300,false).next().value.data;
      let error=0;
      for(let j=0;j<preview.length;j++)error+=Math.abs(preview[j]-rendered[j]);
      report[metric]=error/preview.length;
      if(!(report[metric]<1))throw Error("VFX preview mismatch "+report[metric]);
      delete report[image];delete report[scene];
    }
    await page("window.initialWidth=innerWidth");
    viewport(1024,720);
    await sleep(350);
    if(!await page("innerWidth===1024&&initialWidth===1280"))throw Error("Window resize failed");
    const {webgl,gpu_compositing,rasterization}=app.getGPUFeatureStatus();
    // Enabled WebGL alone can also mean a software adapter. Report the renderer string.
    const {auxAttributes={}}=await app.getGPUInfo("complete");
    const glRenderer=auxAttributes.glRenderer||await page(`(()=>{
      const gl=document.createElement("canvas").getContext("webgl2");
      const info=gl?.getExtension("WEBGL_debug_renderer_info");
      return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):null;
    })()`);
    const softwareRendering=auxAttributes.softwareRendering??null;
    console.log(JSON.stringify({webgl,gpu_compositing,rasterization,glRenderer,softwareRendering,workingSetMiB:memory(),peakMiB:peaks,pssMiB,...report}));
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
