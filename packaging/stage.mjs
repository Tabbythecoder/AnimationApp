// Only ship explicit runtime files. Never walk the user's workspace or a submodule.
import fs from "node:fs";
import path from "node:path";
const root=path.resolve(import.meta.dirname,"..");
const target=process.argv[2];
if(!target||fs.existsSync(target)) throw Error("Specify a new staging directory");
const files=`
animation.js archive.js backend.js bridge.js browser.js canvas-stage.js composite.js
contours.js deformation.js desktop-archive.js desktop-projects.js engine.js file-worker.js
home.js icons.js layer-ops.js lessons.js library.js live-client.js live-store.js live-ui.js
mask-jobs.js masks.js mesh.js outline.js pixels.js preview.js project-files.js
raster-data.js render-worker.js renderer.js rhythm.js rigging.js sound.js studio.js
thumbnails.js ui.js main.cjs preload.cjs index.html style.css motion-manga.png
manga package.json THIRD_PARTY.md docs/guide.md BAN-GIAO.md
upstream/stretchystudio/LICENSE upstream/stretchystudio/package.json
upstream/stretchystudio/src/renderer/transforms.js
upstream/stretchystudio/src/renderer/animationEngine.js
upstream/stretchystudio/src/io/armatureOrganizer.js
`.trim().split(/\s+/);
if(process.platform==="win32") files.push("packaging/AnimationApp.cmd");
else files.push("start","infer.sh","motion-manga.desktop");
for(const file of files){
  const dest=path.join(target,file),src=path.join(root,file);
  if(!fs.lstatSync(src).isFile())throw Error("Not a regular file: "+file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.copyFileSync(src,dest);
}
