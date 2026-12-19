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
    let r;
    if(op==="recent")r=index.getAll();
    if(op==="get")r=scenes.get(data.id);
    if(op==="delete"){index.delete(data.id);scenes.delete(data.id)}
    if(op==="save"){index.put(data.item,data.item.id);scenes.put(data.project,data.item.id)}
    tx.oncomplete=()=>resolve(r?.result);
    tx.onabort=()=>reject(tx.error);
  });
}
export async function library(op,data={}){
  if(window.desktop?.storage)return window.desktop.action("project-"+op,data);
  if(op==="open"){
    const project=data.id?await webStore("get",data):await action("open");
    if(!project)return;
    const item=data.id?(await webStore("recent")).find(n=>n.id===data.id):null;
    return {item,project:validate(project)};
  }
  if(op==="rename"||op==="duplicate"){
    const {item,project}=await library("open",data);
    project.name=data.name;
    return library("save",{project,thumb:item.thumb,id:op==="rename"?item.id:null});
  }
  if(op==="save"){
    const {w,h,fps,duration,name}=validate(data.project);
    const item={id:data.id||crypto.randomUUID(),w,h,fps,duration,name:name||"Untitled",modified:Date.now(),thumb:data.thumb};
    await webStore("save",{item,project:data.project});
    return item;
  }
  return webStore(op,data);
}
export const prefs={
  reduceMotion:false,collapsed:false,projectView:"Grid",pins:[],lastId:"",
  theme:"Graphite",language:"English",dir:"",autosave:15,resolution:100,limit:60,texture:true,memory:128,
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
