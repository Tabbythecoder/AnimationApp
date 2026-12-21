import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const load=f=>import(pathToFileURL(resolve(process.argv[2]||".","src",f)));
const {layer,project,pose,point,key,reparent,movePivot}=await load("engine.js");
const {meshRows}=await load("mesh.js");
const {solve}=await load("rigging.js");
const p=project(776,376);
const [a,b,c]=p.layers=[layer("Upper",80,44),layer("Forearm",180,44),layer("Wrist",280,44)];
b.parent=a.id;c.parent=b.id;
const pos=()=>point(pose(p,c,0).m,320,110);
function drift(fn){const [x,y]=pos();fn();const [u,v]=pos();return Math.hypot(x-u,y-v)}
solve(p,c,0,[200,44]);
const wrist=point(pose(p,c,0).m,c.px,c.py);
const err=Math.hypot(wrist[0]-200,wrist[1]-44);
key(a,0,"rotation",42);key(b,0,"rotation",-27);key(c,0,"rotation",36);
key(a,0,"scale",123);
const shift=drift(()=>reparent?reparent(p,c,null,0):c.parent=null);
const pivot=drift(()=>movePivot?movePivot(c,308,21,0):Object.assign(c,{px:308,py:21}));
function time(fn){const a=[];for(let i=0;i<7;i++){const t=performance.now();fn();a.push(performance.now()-t)}return a.sort((a,b)=>a-b)[3]}
const n={...layer("Hair",0,0),box:{height:550,y:20},mesh:true};
const write=time(()=>{n.tracks={};for(let i=0;i<1200;i++)key(n,i*10,"bend",i%12)});
const sample=time(()=>{for(let i=0;i<120;i++)meshRows(n,i*37)});
console.log(JSON.stringify({straightIKErrorPx:err,parentDriftPx:shift,pivotDriftPx:pivot,write1200ms:write,mesh120ms:sample}));
