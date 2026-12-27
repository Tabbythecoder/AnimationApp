// Desktop and CLI share the same portable manifest. Media stays embedded in memory.
import fs from "node:fs";
import path from "node:path";
import {createHash,randomUUID} from "node:crypto";
import {validate} from "./engine.js";

const digest=data=>createHash("sha256").update(data).digest("hex");
const media=/^data:(image\/png|audio\/(?:mpeg|wav|ogg|mp4)|video\/(?:mp4|webm|quicktime|gif));base64,/;
const asset=/^assets\/([a-f0-9]{64})\.(png|mpeg|wav|ogg|mp4|vmp4|vwebm|vquicktime|vgif)$/;

export function atomic(file,data,backup=false){
  const tmp=file+"."+randomUUID()+".tmp";
  try{
    fs.writeFileSync(tmp,data,{flag:"wx",mode:0o600,flush:true});
    if(backup&&fs.existsSync(file)){
      const prev=tmp+".bak";
      try{
        fs.copyFileSync(file,prev,fs.constants.COPYFILE_EXCL);
        fs.renameSync(prev,file+".bak");
      }finally{fs.rmSync(prev,{force:true})}
    }
    fs.renameSync(tmp,file);
  }finally{fs.rmSync(tmp,{force:true})}
}
function location(file){
  return fs.existsSync(file)&&fs.statSync(file).isDirectory()?path.join(file,"scene.json"):file;
}
function safeDir(dir){
  if(fs.existsSync(dir)&&fs.lstatSync(dir).isSymbolicLink())throw Error("Assets must be inside the project folder");
}
export function readProject(input){
  const file=location(input);
  const cache=new Map();
  const data=JSON.parse(fs.readFileSync(file,"utf8"),(_,v)=>{
    if(!v||typeof v!=="object"||!Object.hasOwn(v,"$media"))return v;
    const match=typeof v.$media==="string"&&asset.exec(v.$media);
    if(!match)throw Error("Invalid asset path");
    const [ref,hash,ext]=match;
    if(cache.has(ref))return cache.get(ref);
    const src=path.join(path.dirname(file),ref);
    safeDir(path.dirname(src));safeDir(src);
    if(!fs.existsSync(src))throw Error("Missing "+ref);
    const bytes=fs.readFileSync(src);
    if(digest(bytes)!==hash)throw Error("Damaged "+ref);
    const type=ext.startsWith("v")?"video/"+ext.slice(1):ext==="png"?"image/png":"audio/"+ext;
    const url="data:"+type+";base64,"+bytes.toString("base64");
    cache.set(ref,url);
    return url;
  });
  return validate(data);
}
export function relink(file,ref,replacement){
  const match=asset.exec(ref),bytes=fs.readFileSync(replacement);
  if(!match||digest(bytes)!==match[1])throw Error("Choose the original asset with identical contents");
  const dest=path.join(path.dirname(file),ref);
  safeDir(path.dirname(dest));
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  atomic(dest,bytes,true);
}
export function writeProject(project,input,portable=false,backup=true){
  const file=location(input);
  validate(project);
  const paths=new Map(),dir=path.join(path.dirname(file),"assets");
  if(portable){safeDir(dir);fs.mkdirSync(dir,{recursive:true})}
  const json=JSON.stringify(project,portable?(_,v)=>{
    if(typeof v!=="string"||!v.startsWith("data:"))return v;
    if(paths.has(v))return paths.get(v);
    const type=media.exec(v);
    if(!type)return v;
    const bytes=Buffer.from(v.slice(type[0].length),"base64");
    const [kind,ext]=type[1].split("/");
    const hash=digest(bytes),ref="assets/"+hash+"."+(kind==="video"?"v":"")+ext;
    const target=path.join(path.dirname(file),ref);
    safeDir(target);
    if(!fs.existsSync(target))atomic(target,bytes);
    else if(digest(fs.readFileSync(target))!==hash)throw Error("Damaged "+ref);
    const value={$media:ref};paths.set(v,value);
    return value;
  }:undefined);
  atomic(file,json,backup);
}
export function isPortable(file){
  return fs.statSync(file,{throwIfNoEntry:false})?.isDirectory()||
    (path.basename(file)==="scene.json"&&fs.existsSync(path.join(path.dirname(file),"assets")));
}
