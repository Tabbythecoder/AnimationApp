// Only ship explicit runtime files. Never walk the user's workspace or a submodule.
import fs from "node:fs";
import path from "node:path";
const root=path.resolve(import.meta.dirname,"..");
const target=process.argv[2];
if(!target||fs.existsSync(target)) throw Error("Specify a new staging directory");
const files=`
character.js character-data.js character-panel.js part-proposals.js
animation.js archive.js backend.js bridge.js browser.js canvas-stage.js composite.js
contours.js deformation.js desktop-archive.js desktop-projects.js engine.js file-worker.js
home.js icons.js layer-ops.js lessons.js library.js live-store.js live-ui.js
mask-jobs.js masks.js mesh.js outline.js pixels.js preview.js preview-range.js project-files.js
raster-data.js render-worker.js renderer.js rhythm.js rigging.js sound.js studio.js
thumbnails.js ui.js index.html style.css motion-manga.png
export-panel.js media.js video-encoding.js export-queue.js THIRD_PARTY.md
live-client.js main.cjs preload.cjs manga package.json docs/guide.md docs/character.md
upstream/stretchystudio/LICENSE upstream/stretchystudio/package.json
upstream/stretchystudio/src/renderer/transforms.js
upstream/stretchystudio/src/renderer/animationEngine.js
upstream/stretchystudio/src/io/armatureOrganizer.js
`.trim().split(/\s+/).map(file =>
  file.endsWith(".js") && !file.includes("/") ? "src/" + file : file
);
if(process.platform==="win32") files.push("packaging/AnimationApp.cmd");
else files.push("start","infer.sh","motion-manga.desktop");
for(const file of files){
  const dest=path.join(target,file),src=path.join(root,file);
  if(!fs.lstatSync(src).isFile())throw Error("Not a regular file: "+file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.copyFileSync(src,dest);
}
