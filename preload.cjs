const { contextBridge, ipcRenderer, webUtils } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  storage: true,
  onExport: callback => {ipcRenderer.on("export-progress",(_,status)=>callback(status))},
  openDrop: file => ipcRenderer.invoke("action","project-drop",{file:webUtils.getPathForFile(file)}),
  action: (cmd, data) => ipcRenderer.invoke("action", cmd, data),
});
