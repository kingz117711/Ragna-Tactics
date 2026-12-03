// Generate a smooth Base EXP curve from a measured solo farming reference.
// Usage: node tools/balance-research/area-xp-project.mjs <calibration.jsonl> [holdout.jsonl]
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(file,'utf8').trim().split('\n').map(JSON.parse).sort((a,b)=>a.level-b.level);
const raw=read(process.argv[2]),holdout=process.argv[3]?read(process.argv[3]):null;
const levels=Array.from({length:149},(_,i)=>i+1),h=168;
const minutes=[[1,.5],[10,2],[20,6],[40,18],[60,35],[80,60],[100,100],[120,150],[140,220],[149,260]];
function median(values){
 const a=values.slice().sort((a,b)=>a-b);
 if(!a.length)throw Error('Missing measurements');
 return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;
}
function at(samples,level,log=false){
 const j=samples.findIndex(p=>p[0]>=level);
 if(j===0)return samples[0][1];
 if(j<0)return samples.at(-1)[1];
 const [a,b]=samples[j-1],[x,y]=samples[j],t=(level-a)/(x-a);
 return log?Math.exp(Math.log(b)*(1-t)+Math.log(y)*t):b+(y-b)*t;
}
function rates(rows,mode){
 return rows.map(row=>{
  const wave=mode==='duo'?row[mode].map(v=>v.rates.reduce((a,b)=>a+b,0)/v.rates.length):row.solo.map(v=>v.rates[0]);
  const rate=median(wave);
  if(!Number.isFinite(rate)||rate<=0)throw Error('No farming XP at level '+row.level);
  return [row.level,rate];
 });
}
const solo=rates(raw,'solo'),duo=rates(raw,'duo');
const smooth=solo.map(([x,y],i)=>[x,Math.exp(Math.log(y)*.64+
 Math.log(solo[i-1]?.[1]??y)*.18+Math.log(solo[i+1]?.[1]??y)*.18)]);
const baseline=levels.map(l=>Math.round(8*Math.max(10,Math.round(l**1.66))*at(minutes,l)*168*60/levels.reduce((n,j)=>n+at(minutes,j),0)*1.6));
const shape=levels.map(l=>at(smooth,l,true)*at(minutes,l)/60);
function candidate(mult){
 let prev=0;
 return shape.map(v=>prev=Math.max(prev+1,Math.ceil(prev*1.004),Math.round(v*mult)));
}
const hours=(need,grid,end=150)=>need.slice(0,end-1).reduce((n,x,i)=>n+x/at(grid,i+1,true),0);
let lo=0,hi=5;
for(let i=0;i<48;i++){
 const m=(lo+hi)/2;
 if(hours(candidate(m),solo)<h)lo=m;else hi=m;
}
const needs=candidate((lo+hi)/2);
const sampleHours=grid=>Object.fromEntries([10,20,40,60,80,100,120,140,150].map(l=>[l,+hours(needs,grid,l).toFixed(2)]));
const output={targetHours:h,reference:'solo',needs,
 before:{solo:+hours(baseline,solo).toFixed(2),duo:+hours(baseline,duo).toFixed(2)},
 after:{solo:sampleHours(solo),duo:sampleHours(duo)}};
if(holdout)output.holdout={solo:sampleHours(rates(holdout,'solo')),duo:sampleHours(rates(holdout,'duo'))};
console.log(JSON.stringify(output,null,2)+'\n');
