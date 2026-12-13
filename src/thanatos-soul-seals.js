export const SEAL_HOLD_SECONDS = 4;
export const SEAL_RADIUS = 1.15;
export const SEAL_COUNT = 5;
export const REQUIRED_SOUL_SEALS = 4;
export function thanatosReadyParty(characters,leaderId) {
  const standing=c=>c.hp>0&&c.status!=='down'&&c.status!=='retreating'&&c.order!=='retreat';
  const leader=characters.find(c=>c.id===leaderId);
  return standing(leader??{})&&leader.partyId
    ?characters.filter(c=>c.partyId===leader.partyId&&standing(c)).length:0;
}
export function thanatosEntryError(characters,leaderId) {
  const count=thanatosReadyParty(characters,leaderId);
  return count>=REQUIRED_SOUL_SEALS?'':
    `Thanatos requires at least ${REQUIRED_SOUL_SEALS} standing adventurers in the same party to hold the Soul Seals (${count} ready).`;
}
export const soulSealDistances = [6.4,8.4,5.2];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function placeSoulSeals(anchor, valid) {
  const rings=soulSealDistances.flatMap(r=>Array.from({length:40},(_,i)=>{
    const a=(i/40)*2*Math.PI;
    return {x:anchor.x+r*Math.cos(a),y:anchor.y+r*Math.sin(a),a};
  })).filter(valid);
  for(let shift=0;shift<40;shift++){
    const positions=[];
    for(let i=0;i<SEAL_COUNT;i++){
      const expected=(shift+8*i)/40*2*Math.PI;
      const angularDiff=a=>Math.abs(Math.atan2(Math.sin(a-expected),Math.cos(a-expected)));
      const p=rings.filter(q=>angularDiff(q.a)<.58&&positions.every(q2=>distance(q,q2)>SEAL_RADIUS*2+.6))
        .sort((a,b)=>angularDiff(a.a)-angularDiff(b.a))[0];
      if(!p)break;positions.push({x:p.x,y:p.y});
    }
    if(positions.length===SEAL_COUNT)return positions;
  }
  return null;
}
export function soulSealDamage(hp, maxHp, requested, completed) {
  if(completed)return requested;
  return Math.min(requested,Math.max(0,hp-Math.ceil(maxHp/2)));
}
export function countSoulSeals(points, fighters) {
  const parties=new Map();
  for(const c of fighters){
    if(!c.partyId||c.hp<=0||c.order==='retreat'||c.status==='down')continue;
    const index=points.findIndex(p=>distance(p,c)<=SEAL_RADIUS);
    if(index<0)continue;
    let occupied=parties.get(c.partyId);
    if(!occupied){occupied=new Set();parties.set(c.partyId,occupied);}
    occupied.add(index);
  }
  return Math.max(0,...Array.from(parties.values(),s=>s.size));
}
