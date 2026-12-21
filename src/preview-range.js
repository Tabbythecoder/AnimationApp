import {previewBytes} from "./canvas-stage.js";
import {drawList} from "./composite.js";
import {fadeAt} from "./engine.js";
import {surface} from "./masks.js";

// Only immutable sources already decoded in the current scene are eligible.
// Yield between frames. A revision, viewport change or playback cancels work.
export async function cacheRange({project,view,matrix,stage,budget,range,lookup,valid,progress}){
  const [from,to]=range;
  const count=Math.ceil((to-from)*project.fps/1000);
  const target=surface(view);
  let stored=0;
  try{
    for(let i=0;i<count;i++){
      await new Promise(requestAnimationFrame);
      if(!valid())return {stored,cancelled:true};
      const time=from+Math.round(1000*i/project.fps);
      if(time>=to)break;
      const list=drawList(project,time);
      for(const op of list)op.image=lookup(op.src);
      if(!list.length||list.some(op=>!op.image||op.matte||op.dynamic||op.pin))continue;
      const size=previewBytes(target.canvas,list);
      if(size>budget*1048576)break;
      if(!stage.has(time)&&stage.stats().bytes+size>budget*1048576)break;
      stage.composite(target,project,matrix,list,true,fadeAt(project,time),budget,time);
      if(stage.has(time))stored++;
      progress(i+1,count);
      if(stored>=256)break;
    }
    return {stored,cancelled:false};
  }finally{
    target.canvas.width=0;
  }
}
