import fs from "node:fs";
import path from "node:path";
import {Worker} from "node:worker_threads";
import {randomUUID} from "node:crypto";
import {atomic,relink,isPortable} from "./project-files.js";

function run(job){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL("./file-worker.js",import.meta.url),{workerData:job});
    worker.once("message",resolve);
    worker.once("error",reject);
    worker.once("exit",code=>{if(code)reject(Error("Project worker stopped"))});
  });
}
const filter=[{name:"AnimationApp",extensions:["json"]}];
export function catalog(directory,dialog,shell,win){
  fs.mkdirSync(directory,{recursive:true});
  const index=path.join(directory,"projects.json");
  let list=[];
  try{list=JSON.parse(fs.readFileSync(index,"utf8"))}catch(e){if(e.code!=="ENOENT")throw e}
  const persist=()=>atomic(index,JSON.stringify(list),true);
  const modifiedAt=file=>fs.statSync(file,{throwIfNoEntry:false})?.mtimeMs??null;
  // Never rotate a damaged manifest over the last readable backup.
  const recovered=new Map();
  async function write(file,project,portable){
    const backup=recovered.get(file)!==modifiedAt(file);
    await run({op:"write",file,project,portable,backup});
    recovered.delete(file);
  }
  const info=(file,project,thumb)=>{
    const old=list.find(x=>x.file===file);
    const {w,h,fps,duration}=project;
    const modified=modifiedAt(file);
    const item={id:old?.id||randomUUID(),name:project.name||path.parse(file).name,file,w,h,fps,duration,
      thumb:thumb??(old?.modified===modified?old.thumb:undefined),modified,portable:isPortable(file)};
    list=[item,...list.filter(x=>x.file!==file)];persist();return item;
  };
  async function load(file){
    for(;;){
      try{
        const project=await run({op:"read",file});
        recovered.delete(file);
        return project;
      }
      catch(err){
        const missing=/^(?:Missing|Damaged) (assets\/[a-f0-9]{64}\.\w+)$/.exec(err.message);
        if(missing){
          const pick=await dialog.showOpenDialog(win,{title:"Locate original · "+missing[1],properties:["openFile"]});
          if(pick.canceled)return;
          relink(file,missing[1],pick.filePaths[0]);continue;
        }
        if(!fs.existsSync(file+".bak"))throw err;
        const modified=modifiedAt(file);
        const {response}=await dialog.showMessageBox(win,{message:"Open the previous backup?",detail:err.message,buttons:["Cancel","Recover"]});
        if(!response)return;
        const project=await run({op:"read",file:file+".bak"});
        if(modifiedAt(file)!==modified)continue;
        recovered.set(file,modified);
        return project;
      }
    }
  }
  const choose=async (name,dir,portable)=>{
    const safe=path.basename(name||"Untitled").replace(/[\\/:*?"<>|]/g,"-");
    const r=await dialog.showSaveDialog(win,{title:portable?"Create portable project folder":"Save project",
      defaultPath:path.join(dir||"",safe+(portable?"":".json")),filters:portable?[]:filter});
    if(r.canceled)return;
    if(!portable)return r.filePath;
    fs.mkdirSync(r.filePath);
    return path.join(r.filePath,"scene.json");
  };
  let tail=Promise.resolve();
  async function handle(op,data={}){
    const item=list.find(x=>x.id===data.id);
    if(op==="recent")return list;
    if(op==="storage"){
      const {bavail,bsize}=await fs.promises.statfs(data.dir||directory);
      return bavail*bsize;
    }
    if(op==="directory"){
      const r=await dialog.showOpenDialog(win,{properties:["openDirectory","createDirectory"]});
      return r.filePaths[0];
    }
    if(op==="open"||op==="import"||op==="drop"){
      if(data.id&&!item)throw Error("Unknown project");
      let file=item?.file;
      if(op==="drop"){
        file=data.file;
        if(!file||!path.isAbsolute(file)||path.extname(file).toLowerCase()!==".json")
          throw Error("Drop a project JSON file");
      }
      if(!file){
        const r=await dialog.showOpenDialog(win,{defaultPath:data.dir,filters:filter,properties:["openFile"]});
        if(r.canceled)return;
        file=r.filePaths[0];
      }
      const project=await load(file);
      if(!project||op==="import")return project;
      return {project,item:info(file,project)};
    }
    if(op==="save"){
      if(data.id&&!item)throw Error("Unknown project");
      const file=item?.file||await choose(data.project.name,data.dir,data.portable);
      if(!file)return;
      if(item&&modifiedAt(file)!==data.modified)
        throw Error("Project changed on disk. Save As to keep both versions.");
      await write(file,data.project,item?.portable??data.portable);
      return info(file,data.project,data.thumb);
    }
    if(!item)throw Error("Unknown project");
    if(op==="thumbnail"){item.thumb=data.thumb;persist();return}
    if(op==="reveal"){shell.showItemInFolder(item.file);return}
    if(op==="delete"){
      const r=await dialog.showMessageBox(win,{message:"Move this project file to Trash?",detail:item.file+"\nShared assets and backup files will be kept.",buttons:["Cancel","Move to Trash"],cancelId:0,defaultId:0});
      if(r.response!==1)return;
      await shell.trashItem(item.file);
      list=list.filter(x=>x!==item);persist();return true;
    }
    if(op==="rename"||op==="duplicate"){
      const project=await load(item.file);
      if(!project)return;
      const name=data.name?.trim();
      if(!name)throw Error("Enter a name");
      project.name=name;
      const file=op==="rename"?item.file:await choose(name,path.dirname(item.file),item.portable);
      if(!file)return;
      if(op==="duplicate"&&file===item.file)throw Error("Choose another location");
      await write(file,project,item.portable);
      return info(file,project,item.thumb);
    }
    throw Error("Unknown project action");
  }
  return (op,data)=>{
    const result=tail.then(()=>handle(op,data));
    tail=result.catch(()=>{});
    return result;
  };
}
