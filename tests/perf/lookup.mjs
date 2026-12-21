import {maskFrame} from "../../src/animation.js";
const n={maskKeys:Array.from({length:1000},(_,i)=>({time:i*40}))};
let sum=0;
for(let i=0;i<10000;i++)sum+=maskFrame(n,i).time;
const start=performance.now();
for(let i=0;i<100000;i++)sum+=maskFrame(n,(i*919)%40000).time;
console.log(performance.now()-start,sum);
