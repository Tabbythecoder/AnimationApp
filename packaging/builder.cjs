const path = require("node:path");
const fs = require("node:fs");
const pkg = require("../package.json");
const windows = process.platform === "win32";
const media = "build/media-" + process.platform;
const binary = windows ? "ffmpeg.exe" : "ffmpeg";
fs.accessSync(path.join(media,binary), fs.constants.X_OK);
fs.accessSync(path.join(media,"licenses","COPYING.GPLv2"));

// Nothing else from the checkout is copied, including work, tests or the source CLI.
const studio = `
vfx-model.js vfx-svg.js vfx-lut.js vfx.js vfx-ui.js vfx-media.js vfx-assets.js vfx-presets.js
character.js character-data.js character-panel.js part-proposals.js
animation.js archive.js backend.js bridge.js browser.js canvas-stage.js composite.js
contours.js deformation.js desktop-archive.js desktop-projects.js engine.js file-worker.js
home.js icons.js layer-ops.js lessons.js library.js live-store.js live-ui.js
mask-jobs.js masks.js mesh.js outline.js pixels.js preview.js preview-range.js project-files.js
raster-data.js render-worker.js renderer.js rhythm.js rigging.js sound.js studio.js
thumbnails.js ui.js index.html style.css motion-manga.png
export-panel.js export-holds.js media.js video-encoding.js export-queue.js THIRD_PARTY.md
upstream/stretchystudio/LICENSE upstream/stretchystudio/package.json
upstream/stretchystudio/src/renderer/transforms.js
upstream/stretchystudio/src/renderer/animationEngine.js
upstream/stretchystudio/src/io/armatureOrganizer.js
`.trim().split(/\s+/).map(file =>
  file.endsWith(".js") && !file.includes("/") ? "src/" + file : file
);
module.exports = {
  appId: "com.tabbythecoder.animationapp",
  productName: "AnimationApp",
  directories: {output:"dist/production", buildResources:"packaging/icons"},
  electronVersion: pkg.devDependencies.electron,
  electronDist: "node_modules/electron/dist",
  npmRebuild: false,
  asar: true,
  files: ["main.cjs", "preload.cjs", "package.json"],
  extraResources: [
    {from: ".", to: "studio", filter: studio},
    {from: media, to: "media", filter: [binary,"licenses/**/*"]},
    {from: "packaging/studio.json", to: "studio/package.json"}
  ],
  win: {
    target: ["nsis"], icon:"build/icons/app.ico"
  },
  nsis: {
    artifactName:"AnimationApp-Setup-x64.exe",
    oneClick:false, allowToChangeInstallationDirectory:true,
    perMachine:false, createDesktopShortcut:true, createStartMenuShortcut:true,
    shortcutName:"AnimationApp", deleteAppDataOnUninstall:false,
    installerIcon:"build/icons/app.ico", uninstallerIcon:"build/icons/app.ico"
  },
  linux: {
    syncDesktopName:true, executableName:"animationapp", target:["AppImage"], category:"Graphics",
    icon:"build/icons/256x256.png", executableArgs:[],
    extraFiles:[{from:"packaging/AppRun",to:"AppRun"}]
  },
  appImage: {artifactName:"AnimationApp-x86_64.AppImage", executableArgs:[]},
  toolsets: {appimage:"1.0.3"},
  publish: null
};
