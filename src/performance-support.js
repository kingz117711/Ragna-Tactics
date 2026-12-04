// Separate short-lived support effects; they never enter the legacy ATK buff.
const caps={echo_song:.24,swing_dance:.15};
export const isPerformance=id=>Object.hasOwn(caps,id);
export const performanceLabel=id=>id==='echo_song'?'+DEF':'+ASPD · Move';
export function performancePower(c,id){
  const b=c.performances?.[id];
  return Number.isFinite(b?.remaining)&&b.remaining>0&&Number.isFinite(b?.power)
    ? Math.max(0,Math.min(caps[id]??0,b.power)) : 0;
}
export function applyPerformance(c,id,rank,power){
  if(performancePower(c,id)>power)return;
  c.performances??={};
  c.performances[id]={remaining:Math.min(24,8+3*rank),power};
}
export function decayPerformances(c,dt){
  if(!c.performances)return;
  for(const [id,b] of Object.entries(c.performances))if((b.remaining-=dt)<=1e-6)delete c.performances[id];
  if(!Object.keys(c.performances).length)delete c.performances;
}
export function normalizePerformances(c){
  if(c.performances===undefined)return;
  const normalized={};
  for(const id of Object.keys(caps)){
    const power=performancePower(c,id);
    if(power)normalized[id]={remaining:Math.min(24,c.performances[id].remaining),power};
  }
  if(Object.keys(normalized).length)c.performances=normalized;
  else delete c.performances;
}
