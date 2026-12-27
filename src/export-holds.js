// Mark transitions that must cross the pipe. A held frame still occupies a
// full output tick. FFmpeg repeats it after colour conversion, before encoding.
export function holdPlan(p,from,total){
  if(total<24 || p.scenes || p.layers.some(l=>l.effects?.length||l.adjustment||l.comp||l.blur||l.matte||l.pin||l.maskKeys))return;
  const send=new Uint8Array(total);
  send[0]=send[total-1]=1;
  // Use the same timestamps as renderFrames, including non-frame-aligned trims.
  const firstAt=ms=>{
    let i=Math.max(0,Math.min(total,Math.floor((ms-from)*p.fps/1000)));
    while(i>0 && from+(i-1)*1000/p.fps>=ms)i--;
    while(i<total && from+i*1000/p.fps<ms)i++;
    return i;
  };
  for(const l of [p.camera,...p.layers]){
    for(const cut of [l.inPoint,l.outPoint])if(cut!=null)send[firstAt(cut)]=1;
    for(const track of Object.values(l.tracks)){
      for(let i=1;i<track.length;i++){
        const a=track[i-1],b=track[i];
        if(a.value===b.value)continue;
        const end=firstAt(b.time);
        if(a.easing==="stepped")send[end]=1;
        else send.fill(1,firstAt(a.time),end+1);
      }
    }
  }
  // Bound expression size and keep writes frequent for cancellation/progress.
  let skipped=0;
  const terms=[];
  for(let i=1;i<total;){
    if(send[i]){i++;continue}
    const start=i;
    while(!send[i] && i-start<2*p.fps)i++;
    if(i-start<6)send.fill(1,start,i);
    else {
      send[i]=1;
      terms.push((i-start)+"*gte(N,"+(start-skipped)+")");
      skipped+=i-start;
      if(terms.length>64)return;
    }
  }
  if(skipped<total/5)return;
  return {send,filter:"setpts='N+"+terms.join("+")+"',fps="+p.fps};
}
