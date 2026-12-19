import fs from "node:fs";
import {spawn} from "node:child_process";
import {once} from "node:events";

function sample(root) {
  // Track this test's processes only. PSS apportions shared browser pages.
  const descendants = new Map();
  for (const entry of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      const status=fs.readFileSync("/proc/"+entry+"/status","utf8");
      const ppid=Number(status.match(/^PPid:\s*(\d+)/m)[1]);
      if(!descendants.has(ppid))descendants.set(ppid,[]);
      descendants.get(ppid).push(Number(entry));
    } catch {}
  }
  let pss=0, rss=0, maxRss=0;
  function measure(pid) {
    try {
      const raw=fs.readFileSync("/proc/"+pid+"/smaps_rollup","utf8");
      pss+=Number(raw.match(/^Pss:\s*(\d+)/m)[1]);
      const size=Number(raw.match(/^Rss:\s*(\d+)/m)[1]);
      rss+=size;
      maxRss=Math.max(maxRss,size);
    } catch {}
    for(const child of descendants.get(pid)||[])measure(child);
  }
  measure(root);
  return {pss:pss/1024,rss:rss/1024,maxRss:maxRss/1024};
}

export async function measureCommand(cmd,args,{done,timeout=120000,log,env={}}={}){
  const start=performance.now();
  const child=spawn(cmd,args,{stdio:log?["ignore",log,log]:"inherit",env:{...process.env,...env}});
  let peakPss=0,peakRss=0,largestRss=0,samples=0,killed=false;
  let stoppedAt;
  const stop=()=>{
    if(stoppedAt)return;
    stoppedAt=performance.now();
    child.kill("SIGTERM");
  };
  const ticker=setInterval(()=>{
    const {pss,rss,maxRss}=sample(child.pid);
    samples++;
    peakPss=Math.max(peakPss,pss);
    peakRss=Math.max(peakRss,rss);
    largestRss=Math.max(largestRss,maxRss);
    if(done?.())stop();
    if(performance.now()-start>timeout){killed=true;stop()}
    if(stoppedAt && performance.now()-stoppedAt>4000)child.kill("SIGKILL");
  },150);
  try{
    const [code]=await once(child,"exit");
    if(killed)throw Error(cmd+" timed out");
    if(code!==0&&!stoppedAt)throw Error(cmd+" exited "+code);
    return {ms:(stoppedAt||performance.now())-start,peakPss,peakRss,largestRss,samples};
  }finally{clearInterval(ticker)}
}
