// Keep the small Home index separate from artwork and undo history.
import {validate} from "./engine.js";
import {action} from "./browser.js";
let db;
async function webStore(op,data){
  db??=new Promise((resolve,reject)=>{
    const r=indexedDB.open("animationapp-projects",1);
    r.onupgradeneeded=()=>{for(const name of ["index","scenes"])r.result.createObjectStore(name)};
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
  const conn=await db;
  const tx=conn.transaction(["index","scenes"],["get","recent"].includes(op)?"readonly":"readwrite");
  const index=tx.objectStore("index"),scenes=tx.objectStore("scenes");
  return new Promise((resolve,reject)=>{
    let r,meta,conflict;
    if(op==="recent")r=index.getAll();
    if(op==="get"){r=scenes.get(data.id);meta=index.get(data.id)}
    if(op==="delete"){index.delete(data.id);scenes.delete(data.id)}
    if(op==="save"){
      // Check and write in the same transaction so two tabs cannot overwrite each other.
      const current=index.get(data.item.id);
      current.onsuccess=()=>{
        if(data.id&&(!current.result||current.result.modified!==data.modified)){
          conflict=Error("Project changed in another tab. Save As to keep both versions.");
          tx.abort();
          return;
        }
        if(current.result)data.item.modified=Math.max(data.item.modified,current.result.modified+1);
        index.put(data.item,data.item.id);
        scenes.put(data.project,data.item.id);
      };
    }
    tx.oncomplete=()=>resolve(meta?{item:meta.result,project:r.result}:r?.result);
    tx.onabort=()=>reject(conflict||tx.error);
  });
}
export async function library(op,data={}){
  if(window.desktop?.storage)return window.desktop.action("project-"+op,data);
  if(op==="open"){
    const {project,item}=data.id?await webStore("get",data):{project:await action("open"),item:null};
    if(!project)return;
    return {item,project:validate(project)};
  }
  if(op==="rename"||op==="duplicate"){
    const {item,project}=await library("open",data);
    project.name=data.name;
    return library("save",{project,thumb:item.thumb,id:op==="rename"?item.id:null,modified:item.modified});
  }
  if(op==="save"){
    const {w,h,fps,duration,name}=validate(data.project);
    const item={id:data.id||crypto.randomUUID(),w,h,fps,duration,name:name||"Untitled",modified:Date.now(),thumb:data.thumb};
    await webStore("save",{item,project:data.project,id:data.id,modified:data.modified});
    return item;
  }
  return webStore(op,data);
}
export const prefs={
  reduceMotion:false,collapsed:false,projectView:"Grid",pins:[],lastId:"",
  theme:"Graphite",language:"English",dir:"",autosave:15,resolution:100,limit:60,texture:true,memory:128,
  maskWorkers:0,monitor:false,frameCache:0,exportPreset:"Balanced",exportEncoder:"CPU",
  gpu:true,snap:false,radius:7,sensitivity:50,tool:"Polygon",ease:"ease-both",fps:30,height:1080,codec:"H.264",quality:16,output:"",timelineSnap:true
};
try{Object.assign(prefs,JSON.parse(localStorage.getItem("studio.settings")||"{}"))}catch{}
export function applyPrefs(save=false){
  if(document.body){
    document.body.className=prefs.theme.toLowerCase();
    document.body.classList.toggle("reduceMotion",prefs.reduceMotion);
    document.documentElement.lang=prefs.language==="English"?"en":"vi";
  }
  if(save)localStorage.setItem("studio.settings",JSON.stringify(prefs));
}
