import fs from "node:fs";
import {execFileSync} from "node:child_process";
fs.mkdirSync("build/icons",{recursive:true});
for(const file of ["app.ico","256x256.png"]){
  execFileSync("ffmpeg",["-v","error","-y","-i","motion-manga.png","-vf","scale=256:256","-frames:v","1","-threads","1","-c:v","png","build/icons/"+file]);
}
