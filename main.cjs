const { Worker } = require("node:worker_threads");
const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("node:path"),
  fs = require("node:fs");
// Preserve the existing desktop profile across the product name change.
const packaged = app.isPackaged && path.basename(__dirname)==="app.asar";
const appDir = packaged ? path.join(process.resourcesPath, "studio") : __dirname;
const moduleAt = name => import(require("node:url").pathToFileURL(path.join(appDir,name)).href);
if(packaged && !app.commandLine.hasSwitch("user-data-dir")){
  const profile=path.join(app.getPath("appData"),"motion-manga");
  fs.mkdirSync(profile,{recursive:true});
  app.setPath("userData",profile);
}
app.enableSandbox();
let win;
app.whenReady().then(async () => {
  const {ffmpeg,useMediaBinary}=await moduleAt("media.js");
  if(packaged){
    const binary=path.join(process.resourcesPath,"media",process.platform==="win32"?"ffmpeg.exe":"ffmpeg");
    fs.accessSync(binary,fs.constants.X_OK);
    useMediaBinary(binary);
  }
  const { localStore } = await moduleAt("live-store.js");
  const { diskArchive } = await moduleAt("desktop-archive.js");
  const archive = diskArchive(path.join(app.getPath("userData"), "studio"));
  let store;
  const close = async () => {
    const old = store;
    store = null;
    await old?.close();
  };
  const { save } = await moduleAt("backend.js");
  const { validate } = await moduleAt("engine.js");
  win = new BrowserWindow({
    width: 1430,
    height: 920,
    minWidth: 920,
    minHeight: 620,
    icon: require("electron").nativeImage.createFromPath(path.join(appDir,"motion-manga.png")).resize({width:256}),
    backgroundColor: "#191a1c",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  const {catalog}=await moduleAt("desktop-projects.js");
  const projects=catalog(path.join(app.getPath("userData"),"studio"),dialog,shell,win);
  win.webContents.on("will-prevent-unload",async event=>{
    const answer=dialog.showMessageBoxSync(win,{message:"Unsaved edits",detail:"Close without saving?",buttons:["Keep editing","Discard"],cancelId:0,defaultId:0});
    if(answer===1)event.preventDefault();
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (ev) => ev.preventDefault());
  ipcMain.handle("action", async (_, cmd, data) => {
    if (
      _.sender !== win.webContents ||
      _.senderFrame !== win.webContents.mainFrame
    )
      throw Error("Invalid sender");
    if(cmd.startsWith("project-"))return projects(cmd.slice(8),data);
    if (cmd === "archive") return archive(data);
    if (cmd === "live-start") {
      await close();
      store = await localStore(packaged ? path.join(app.getPath("userData"),"live") : undefined);
      return store.id;
    }
    if (cmd === "live-next") return store?.next();
    if (cmd === "live-write") return store?.write(data.name, data.data);
    if (cmd === "live-close") return close();
    if (cmd === "ai" && packaged) throw Error("Use Import optimized layers instead.");
    if (cmd === "ai" || cmd === "parts") {
      const { decompose, fromParts } = await moduleAt("bridge.js");
      const r = await dialog.showOpenDialog(
        win,
        cmd === "ai"
          ? {
            title: "See-through · New project",
            filters: [
              { name: "Artwork", extensions: ["png", "jpg", "jpeg", "webp"] },
            ],
          }
          : { title: "Select optimized folder", properties: ["openDirectory"] },
      );
      if (r.canceled) return;
      return cmd === "ai"
        ? decompose(r.filePaths[0])
        : fromParts(r.filePaths[0]);
    }
    if (cmd === "audio") {
      const { soundtrack } = await moduleAt("sound.js");
      const r = await dialog.showOpenDialog(win, {
        filters: [
          { name: "Audio", extensions: ["mp3", "wav", "m4a", "ogg", "flac"] },
        ],
      });
      if (!r.canceled) return soundtrack(r.filePaths[0]);
      return;
    }
    if (cmd === "open") {
      return projects("import");
    } else if (["save", "render", "draft"].includes(cmd)) {
      const ext = cmd === "save" ? "json" : "mp4";
      const r = await dialog.showSaveDialog(win, {
        defaultPath: path.join(data.exportDir||"",cmd === "draft" ? "Draft.mp4" : "Scene." + ext),
        filters: [{ name: ext, extensions: [ext] }],
      });
      if (!r.canceled) {
        if (cmd === "save") save(data, r.filePath);
        else await new Promise((resolve, reject) => {
          const worker = new Worker(path.join(appDir, "render-worker.js"), { workerData: { ffmpeg: ffmpeg(), project: data, path: r.filePath, draft: cmd === "draft" } });
          worker.once("error", reject);
          worker.once("message", resolve);
          worker.once("exit", code => { if (code) reject(Error("Render worker stopped")) });
        });
        return r.filePath;
      }
    }
  });
  win.on("closed", () => close().catch(console.error));
  await win.loadFile(path.join(appDir, "index.html"));
}).catch(error=>{dialog.showErrorBox("AnimationApp",error.message);app.quit()});
app.on("window-all-closed", () => app.quit());
