// Private test input is never added to the application bundle.
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { add, raster, save } from "../../src/backend.js";
import { layer, key } from "../../src/engine.js";
const [source, dest] = process.argv.slice(2);
if (!source || !dest) throw Error("Provide the manga page JPEG and an empty output directory");
fs.mkdirSync(dest, {recursive:true});
const file=dest+"/Guitar.png";
const crop=spawnSync("ffmpeg",["-v","error","-n","-i",source,"-vf","crop=776:376:0:904,format=gray","-frames:v","1",file],{stdio:"inherit"});
if(crop.status!==0) throw Error("Crop failed");
const p=await add(null,file);
const bg=p.layers[0];
async function cut(name,polygon,px,py){
  const [rest,piece] = await raster("split",{src:bg.src,points:polygon});
  bg.original??={src:bg.src,box:bg.box};
  const part={...layer(name,px,py),...piece,original:bg.original};
  Object.assign(bg,rest);
  p.layers.unshift(part);
  return part;
}
await cut("Lettering", [[590,120],[755,120],[755,202],[590,202]],677,165);
const hand=await cut("Hand",[[0,0],[183,0],[229,38],[256,66],[277,103],[297,146],[310,178],[328,206],[362,253],[357,269],[346,272],[329,295],[302,293],[296,304],[269,312],[251,306],[239,316],[214,309],[182,292],[175,325],[143,314],[108,237],[97,178],[96,121],[72,85],[0,48]],156,50);
const wrist=layer("Wrist",156,50);
const arm=layer("Arm",92,8);
p.layers.push(wrist,arm);
hand.parent=wrist.id;
wrist.parent=arm.id;
for (const [t,angle] of [[0,0],[140,-1.2],[260,1.5],[540,-1.4],[800,1],[1000,0]]) {
  key(wrist,t,"rotation",angle);
  key(arm,t,"rotation",angle*.25);
}
p.duration=1000;
p.fps=30;
save(p,dest+"/bench.json");
