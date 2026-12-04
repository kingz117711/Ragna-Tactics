// Run credited-progression.mjs at the nine default anchors, then pass its
// JSONL output files here. Equal active/offline time uses their mean XP rate.
import {readFileSync} from 'node:fs';
import {baseNeed,previousTempoBaseNeed,MAX_BASE_LEVEL} from '../../src/data.js';
const seconds=Number(process.env.SECONDS_TOTAL||600);
const bins=process.argv.slice(2).flatMap(file=>readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse));
const mean=a=>a.reduce((sum,n)=>sum+n,0)/a.length;
const anchors=[];
for (const b of bins) {
  const rate=mode=>mean(b.runs.filter(r=>r.mode===mode).flatMap(r=>r.xpPerChar))*3600/seconds;
  anchors.push({level:b.level,map:b.id,active:rate('active'),offline:rate('offline')});
}
anchors.sort((a,b)=>a.level-b.level);
if (anchors.length!==9 || anchors.some(a=>!Number.isFinite(a.active)||!Number.isFinite(a.offline)||a.active<=0||a.offline<=0)) {
  throw new Error('The projection needs all nine anchors, each with active and offline runs.');
}
const avg=a=>(a.active+a.offline)/2;
function rateAt(l) {
  if (l<=anchors[0].level) return avg(anchors[0]);
  const i=anchors.findIndex(a=>a.level>=l);
  if (i<0) return avg(anchors.at(-1));
  const a=anchors[i-1], b=anchors[i];
  return avg(a) * (avg(b)/avg(a))**((l-a.level)/(b.level-a.level));
}
const total=curve=>Array.from({length:MAX_BASE_LEVEL-1},(_,i)=>curve(i+1)/rateAt(i+1)).reduce((a,b)=>a+b,0);
console.log(JSON.stringify({ anchors, oldHours:total(previousTempoBaseNeed), tunedHours:total(baseNeed) },null,2));
