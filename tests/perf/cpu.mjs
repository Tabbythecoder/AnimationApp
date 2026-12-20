import fs from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {measureCommand} from "./process.mjs";
const [root,src,output,repeat="3"]=process.argv.slice(2);
const load=f=>import(pathToFileURL(resolve(root,"src",f)));
const {validate,framePose,val}=await load("engine.js");
const {solve}=await load("rigging.js");
const data=fs.readFileSync(src);
const p=validate(JSON.parse(data));
const result={input:createHash("sha256").update(data).digest("hex"),node:process.version,render:[]};
function time(n,fn){
  for(let i=0;i<Math.min(n,20);i++)fn(i);
  const series=[];
  for(let j=0;j<5;j++){
    const start=performance.now();
    for(let i=0;i<n;i++)fn(i);
    series.push((performance.now()-start)/n);
  }
  return series.sort((a,b)=>a-b)[2];
}
result.validateMs=time(35,()=>validate(p));
result.sceneMs=time(5000,i=>{
  const at=framePose(p,i%1000);
  for(const l of p.layers)at(l);
});
result.graphMs=time(500,i=>{for(let x=0;x<1200;x++)val(p.layers[3],(x+i)%1000,"rotation")});
const q=structuredClone(p);
const end=q.layers[0];
end.px+=170;end.py+=108;
result.ikMs=time(500,i=>solve(q,end,0,[325+Math.sin(i)*5,135+Math.cos(i)*5]));
result.heapMiB=process.memoryUsage().heapUsed/2**20;
for(let i=0;i<Number(repeat);i++){
  const stats=await measureCommand(process.execPath,[resolve(root,"manga"),"render",resolve(src),resolve(output+".mp4")]);
  result.render.push(stats);
  fs.writeFileSync(output+".json",JSON.stringify(result,null,2));
  console.log("render",i+1,stats);
}
console.log(result);
