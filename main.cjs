const { Worker } = require("node:worker_threads");
const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("node:path"),
  fs = require("node:fs");
let win;
app.whenReady().then(async () => {
  const { localStore } = await import("./live-store.js");
  const { diskArchive } = await import("./desktop-archive.js");
  const archive = diskArchive(path.join(app.getPath("userData"), "studio"));
  let store;
  const close = async () => {
    const old = store;
    store = null;
    await old?.close();
  };
  const { save } = await import("./backend.js");
  const { validate } = await import("./engine.js");
  win = new BrowserWindow({
    width: 1430,
    height: 920,
    minWidth: 920,
    minHeight: 620,
    icon: require("electron").nativeImage.createFromPath(path.join(__dirname,"motion-manga.png")).resize({width:256}),
    backgroundColor: "#191a1c",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  const {catalog}=await import("./desktop-projects.js");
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
      store = await localStore();
      return store.id;
    }
    if (cmd === "live-next") return store?.next();
    if (cmd === "live-write") return store?.write(data.name, data.data);
    if (cmd === "live-close") return close();
    if (cmd === "ai" || cmd === "parts") {
      const { decompose, fromParts } = await import("./bridge.js");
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
      const { soundtrack } = await import("./sound.js");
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
          const worker = new Worker(path.join(__dirname, "render-worker.js"), { workerData: { project: data, path: r.filePath, draft: cmd === "draft" } });
          worker.once("error", reject);
          worker.once("message", resolve);
          worker.once("exit", code => { if (code) reject(Error("Render worker stopped")) });
        });
        return r.filePath;
      }
    }
  });
  win.on("closed", () => close().catch(console.error));
  await win.loadFile(path.join(__dirname, "index.html"));
});
app.on("window-all-closed", () => app.quit());
