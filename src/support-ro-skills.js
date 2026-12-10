// Effect identity separate from the generic always-ATK buff. Temporary combat
// state follows the existing volatile combat buffs (not skill/save migration).
const support = new WeakMap();
const state = c => {
  if(!support.has(c))support.set(c,{});
  return support.get(c);
};
export const supportTimed = (c,key) => {
  const buff=support.get(c)?.[key];
  return (buff?.remaining??0)>1e-6&&c.mapId===buff.mapId?buff:null;
};
export function activeSupportEffects(c){
  return Object.keys(support.get(c)??{}).flatMap(id=>{
    const buff=supportTimed(c,id);
    if(!buff||buff.charges===0)return [];
    const {mapId,point,...details}=buff;
    if(id==='praefatio')return buff.hits>0&&buff.hp>0?[{id,remaining:buff.remaining,shieldHits:buff.hits,shieldHp:buff.hp}]:[];
    return [{id,...details}];
  });
}
export function setSupportTimed(c,key,fields){
  state(c)[key]={mapId:c.mapId,...fields};
}
export function tickSupportTimed(c,dt){
  const row=support.get(c);if(!row)return;
  for(const [key,buff] of Object.entries(row)){
    buff.remaining-=dt;
    if(buff.mapId!==c.mapId||buff.remaining<=1e-6||c.hp<=0)delete row[key];
  }
}
export function absorbPraefatio(c,hit){
  const barrier=supportTimed(c,'praefatio');
  if(!barrier||barrier.hp<=0||barrier.hits<=0)return hit;
  const blocked=Math.min(hit,barrier.hp);
  barrier.hp-=blocked;barrier.hits--;
  if(!barrier.hp||!barrier.hits)barrier.remaining=0;
  return hit-blocked;
}
export const TARGET_AOE_SUPPORT = new Set(['adoramus','reverberation','great_echo']);
export const DIRECT_MAGIC_SUPPORT = new Set(['adoramus','reverberation','metallic_sound']);

export const BATTLE_PRIEST_BUILDS=new Set(['priest-mace-battle','ab-duple']);
