// Local rules pilot. No gameplay caller may award material or convert legacy
// gear until storage, the Forge flow and cloud admission are integrated.
export const ENCHANT_MATERIAL = 'Enchanting Dust';
export const ENCHANT_LINES = 3;
const thresholds = [1, 50, 90, 115, 140];
const ranges = {
  force: [[3,8],[6,14],[10,22],[14,30],[18,40]],
  focus: [[3,8],[6,14],[10,22],[14,30],[18,40]],
  guard: [[1,3],[2,5],[3,8],[5,11],[7,15]],
  vitality: [[15,45],[30,85],[50,130],[75,190],[100,260]],
  reserve: [[4,12],[8,20],[12,30],[16,42],[22,56]],
};
const mainSlots=['weapon','head','armor','shield','garment','footwear','accessory','accessory1','accessory2'];
const acc=['accessory','accessory1','accessory2'];
export const ENCHANT_STATS = Object.freeze({
  force:'atk',focus:'matk',guard:'def',vitality:'hp',reserve:'sp'
});
function tier(level=1){
  if(!Number.isSafeInteger(level)||level<1||level>150)return -1;
  return thresholds.findLastIndex(min=>level>=min);
}
export function enchantOptions(item){
  const slot=item?.slot;
  const at=tier(item?.equipLevel??1);
  if(!mainSlots.includes(slot)||at<0)return [];
  const normal=slot==='weapon'?['force','focus','reserve']:acc.includes(slot)?['focus','vitality','reserve']:['guard','vitality','reserve'];
  return normal.map(id=>({id,stat:ENCHANT_STATS[id],range:[...ranges[id][at]]}));
}
export function enchantLine(item,id,draw) {
  const opt=enchantOptions(item).find(x=>x.id===id);
  if(!opt||!Number.isFinite(draw)||draw<0||draw>=1)return null;
  const [low,high]=opt.range;
  return {id,value:low+Math.floor(draw*(high-low+1))};
}
export function validEnchantLines(item,lines){
  if(!Array.isArray(lines)||lines.length!==ENCHANT_LINES||new Set(lines.map(l=>l?.id)).size!==ENCHANT_LINES)return false;
  const by=new Map(enchantOptions(item).map(x=>[x.id,x]));
  return lines.every(l=>{const o=by.get(l?.id);return o&&Number.isSafeInteger(l.value)&&l.value>=o.range[0]&&l.value<=o.range[1];});
}
// The documented Origin options are inspiration, not copied math. These
// previews have no stat consumer yet: each effect must be balanced in combat.
const SPECIAL_RANK_RANGE=[1,4];
const protectiveSlots=['head','armor','shield','garment','footwear'];
const offensiveSlots=['weapon',...acc];
const specialCatalog=[
  ['razor_focus','Razor Focus',offensiveSlots,{crit:1,critDamagePct:1}],
  ['iron_force','Iron Force',offensiveSlots,{meleePhysicalDamagePct:1,atk:3}],
  ['farshot','Farshot',offensiveSlots,{rangedDamagePct:1,atk:3}],
  ['aether_surge','Aether Surge',offensiveSlots,{magicDamagePct:1,matk:3}],
  ['lifebloom','Lifebloom',protectiveSlots,{hpPct:1,healingReceivedPct:1}],
  ['stoneguard','Stoneguard',protectiveSlots,{defPct:1,hp:15}],
];
export function specialEnchantOptions(item){
  if(tier(item?.equipLevel??1)<0)return [];
  return specialCatalog.filter(([, ,slots])=>slots.includes(item?.slot)).map(([id,name,,effects])=>({id,name,range:[...SPECIAL_RANK_RANGE],effectsPerRank:{...effects}}));
}
const validDraw=x=>Number.isFinite(x)&&x>=0&&x<1;
export function validSpecialEnchant(item,line){
  if(line===null)return true;
  const option=specialEnchantOptions(item).find(x=>x.id===line?.id);
  return !!option&&Number.isSafeInteger(line.rank)&&line.rank>=option.range[0]&&line.rank<=option.range[1];
}
// Shared by the future forge preview and gear tooltip so ranks are explicit.
export function specialEnchantLabel(item,line){
  if(!line||!validSpecialEnchant(item,line))return null;
  const option=specialEnchantOptions(item).find(x=>x.id===line.id);
  return `${option.name} · Rank ${line.rank}`;
}
export function specialEnchantEffects(item,line){
  if(!line||!validSpecialEnchant(item,line))return {};
  const opt=specialEnchantOptions(item).find(x=>x.id===line.id);
  return Object.fromEntries(Object.entries(opt.effectsPerRank).map(([id,n])=>[id,n*line.rank]));
}
// Probability is supplied by the caller; balance has not approved live odds.
// A proposal never inherits an old fourth line. Keeping the current item
// cancels the whole proposal; accepting replaces the complete enchant roll.
export function rollEnchantProposal(item,{normalIds,normalDraws,specialChance,gateDraw,pickDraw,rankDraw}={}){
  if(!Array.isArray(normalIds)||normalIds.length!==ENCHANT_LINES||!Array.isArray(normalDraws)||normalDraws.length!==ENCHANT_LINES||
    !Number.isFinite(specialChance)||specialChance<0||specialChance>1||![gateDraw,pickDraw,rankDraw].every(validDraw))return null;
  const normal=normalIds.map((id,i)=>enchantLine(item,id,normalDraws[i]));
  if(!validEnchantLines(item,normal))return null;
  const options=specialEnchantOptions(item);
  const special=options.length&&gateDraw<specialChance?options[Math.floor(pickDraw*options.length)]:null;
  return {normal,special:special?{id:special.id,rank:special.range[0]+Math.floor(rankDraw*(special.range[1]-special.range[0]+1))}:null};
}
export function resolveEnchantProposal(item,current,proposal,accept){
  if(accept!==true)return current;
  if(!validEnchantLines(item,proposal?.normal)||!validSpecialEnchant(item,proposal?.special))return current;
  return {normal:proposal.normal.map(line=>({...line})),special:proposal.special?{...proposal.special}:null};
}
export const SPECIAL_ENCHANT_CHANCE=.05;
export const SPECIAL_ENCHANT_PITY=50;
function validAttemptState(state){
  return !!state&&Number.isSafeInteger(state.dust)&&state.dust>=0&&
    Number.isSafeInteger(state.misses)&&state.misses>=0&&state.misses<SPECIAL_ENCHANT_PITY&&
    Number.isSafeInteger(state.sequence)&&state.sequence>=0;
}
// Engine-only transaction. The future save/Forge caller must supply the cost
// and draws, bind the state to this item's UID, and persist it in one write.
export function beginPaidEnchant(item,state,{expectedSequence,cost,draws}={}){
  if(!validAttemptState(state)||state.pending!=null||state.sequence!==expectedSequence||state.sequence>=Number.MAX_SAFE_INTEGER||
    !Number.isSafeInteger(cost)||cost<1||state.dust<cost||!specialEnchantOptions(item).length)return null;
  const guaranteed=state.misses===SPECIAL_ENCHANT_PITY-1;
  const result=rollEnchantProposal(item,{...draws,specialChance:guaranteed?1:SPECIAL_ENCHANT_CHANCE});
  if(!result)return null;
  const sequence=state.sequence+1;
  return {...state,dust:state.dust-cost,misses:result.special?0:state.misses+1,sequence,pending:{sequence,guaranteed,result}};
}
export function settlePaidEnchant(item,state,{expectedSequence,accept}={}){
  if(!validAttemptState(state)||!state.pending||expectedSequence!==state.sequence||
    state.pending.sequence!==expectedSequence||typeof accept!=='boolean')return null;
  const result=state.pending.result;
  if(!validEnchantLines(item,result?.normal)||!validSpecialEnchant(item,result?.special))return null;
  return {...state,applied:resolveEnchantProposal(item,state.applied,result,accept),pending:null};
}
// Proposed pilot values (local only). Keep explicit price and account
// admission on the server; the fixture price is not a production default.
export const BALANCED_ENCHANT_DUST_COST=25;
// Independent of existing loot RNG and rates; only verified MVP payouts.

export const FIELD_ENCHANT_YIELD=Object.freeze({
  normal:Object.freeze([.02,1]),elite:Object.freeze([.10,2]),
  miniboss:Object.freeze([1,4]),mvp:Object.freeze([1,12])
});
export function enchantMaterialYield(rank,draw){
  if(!Object.hasOwn(FIELD_ENCHANT_YIELD,rank)||!Number.isFinite(draw)||draw<0||draw>=1)return 0;
  const [chance,amount]=FIELD_ENCHANT_YIELD[rank];
  return draw<chance?amount:0;
}
