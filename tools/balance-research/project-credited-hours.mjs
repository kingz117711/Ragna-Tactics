// Run credited-progression.mjs at the nine default anchors, then pass its
// JSONL output files here. Equal active/offline time uses their mean XP rate.
import {readFileSync} from 'node:fs';
import {baseNeed,previousTempoBaseNeed,MAX_BASE_LEVEL} from '../../src/data.js';
const seconds=Number(process.env.SECONDS_TOTAL||600);
const bins=process.argv.slice(2).flatMap(file=>readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse));
const mean=a=>a.reduce((sum,n)=>sum+n,0)/a.length;
if(bins.some(b=>b.runs.some(r=>r.guided))) {
  if(bins.some(b=>b.runs.some(r=>r.oneWeaponTierBehind)))
    throw Error('Compare the matched lower weapon tier sensitivity separately.');
  const anchors=bins.toSorted((a,b)=>a.level-b.level);
  if(anchors.length<9||new Set(anchors.map(a=>a.level)).size!==anchors.length)
    throw Error('Supply-aware projection requires at least nine unique level anchors; compare alternate routes separately first.');
  if(anchors.some(a=>!a.runs.length||a.runs.some(r=>!r.guided||!Number.isFinite(r.seconds)||r.seconds<=0||
     !['active','offline'].includes(r.mode)||!Number.isSafeInteger(r.seed)||
     !Array.isArray(r.xpPerChar)||r.xpPerChar.length!==2||r.xpPerChar.some(x=>!Number.isFinite(x)||x<0))))
    throw Error('Expected guided runs with actual durations and two valid character XP totals.');
  const seeds=[...new Set(anchors[0].runs.map(r=>r.seed))];
  if(anchors.some(a=>a.runs.length!==2*seeds.length||a.runs.some(r=>!seeds.includes(r.seed))))
    throw Error('All level anchors must include the same seed and mode matrix.');
  const refillModes=[...new Set(anchors.flatMap(a=>a.runs.filter(r=>r.mode==='active').map(r=>r.modeledRefill===true)))];
  if(refillModes.length!==1)throw Error('Do not mix active refill policies in one projection.');
  const modeledRefill=refillModes[0];
  const refillCaps=anchors.flatMap(a=>a.runs.filter(r=>r.mode==='active').map(r=>r.maxRefills??1));
  if(refillCaps.some(n=>!Number.isSafeInteger(n)||n<1)||new Set(refillCaps).size!==1)
    throw Error('Do not mix active refill caps in one projection.');
  const maxRefills=refillCaps[0];
  const delays=anchors.flatMap(a=>a.runs.filter(r=>r.mode==='active').map(r=>
    [r.refillDelaySeconds?.react??0,r.refillDelaySeconds?.shop??0]));
  if(delays.some((d)=>d.some(x=>!Number.isFinite(x)||x<0)))
    throw Error('Invalid active refill delay');
  if(new Set(delays.map(d=>d.join(','))).size!==1)
    throw Error('Do not mix active refill delays in one projection.');
  const [react,shop]=delays[0];
  const shares=(process.env.ACTIVE_SHARES??'0,0.5,1').split(',').map(Number);
  if(shares.some(x=>!Number.isFinite(x)||x<0||x>1))throw Error('Invalid ACTIVE_SHARES');
  const hours=(curve,points)=>Array.from({length:MAX_BASE_LEVEL-1},(_,i)=>{
    const l=i+1,j=points.findIndex(p=>p.level>=l);
    let rate;
    if(j===0)rate=points[0].rate;
    else if(j<0)rate=points.at(-1).rate;
    else {
      const a=points[j-1],b=points[j];
      rate=a.rate*(b.rate/a.rate)**((l-a.level)/(b.level-a.level));
    }
    return curve(l)/rate;
  }).reduce((a,b)=>a+b,0);
  const estimates=[];
  for(const seed of seeds)for(const activeShare of shares){
    const perCharacter=[0,1].map((slot)=>{
      const points=anchors.map(a=>{
        const get=mode=>{
          const runs=a.runs.filter(r=>r.mode===mode&&r.seed===seed);
          if(runs.length!==1)throw Error(a.id+' needs exactly one '+mode+' run for every tested seed');
          return runs[0].xpPerChar[slot]*3600/runs[0].seconds;
        };
        return {level:a.level,map:a.id,rate:get('active')*activeShare+get('offline')*(1-activeShare)};
      });
      if(points.some(p=>p.rate<=0))return {slot,points,tunedHours:null,reason:'No XP in at least one required anchor'};
      return {slot,points,tunedHours:hours(baseNeed,points)};
    });
    estimates.push({seed,activeShare,perCharacter,hoursForBoth:perCharacter.some(p=>p.tunedHours===null)?null:Math.max(...perCharacter.map(p=>p.tunedHours))});
  }
  console.log(JSON.stringify({modeledRefill,maxRefills,refillDelaySeconds:{react,shop},estimates,note:'Interpolated diagnostic, not a timed campaign. Does not include UI, loading, buying decisions, route switches, or gear acquisition.'},null,2));
} else {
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
}
