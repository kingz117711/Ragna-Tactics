import {gearTrait} from './gear-traits.js';
import {ownedRoster} from './tavern-save-protocol.js';
export const ENCHANT_MATERIAL = 'Enchanting Dust';
export const ENCHANT_LINES = 3;
export const MIXED_ENCHANT_READER='mixedEnchantReader';
export const MIXED_ENCHANT_RELOAD='Reload the game before opening or changing the new Forge rolls.';
const thresholds = [1, 50, 90, 115, 140];
const small=[[1,1],[1,2],[1,2],[1,3],[2,3]];
const medium=[[1,2],[1,3],[2,4],[2,5],[3,6]];
// Attribute bonuses follow the equipment requirement, never the wearer.
// Keep the original flat IDs and ranges below for saved and pending rolls.
const attributes=['str','agi','vit','int','dex','luk'];
const mixedNormalIds=[...attributes,'force','focus','guard'];
const mixedAttackRanges=[[4,10],[7,17],[12,26],[17,36],[22,48]];
const mixedDefenseRanges=[[1,4],[2,6],[4,10],[6,13],[9,18]];
const mixedFlatRanges={force:mixedAttackRanges,focus:mixedAttackRanges,guard:mixedDefenseRanges};
const attributeRanges=[[2,4],[3,6],[4,7],[5,9],[6,10]];
const oldAttributeRanges=[[1,2],[1,3],[2,3],[2,4],[3,5]];
const ranges = {
  ...Object.fromEntries(attributes.map(key=>[key,attributeRanges])),
  fortitude:small,
  precision:small,haste:small,tempo:small,prayer:medium,surge:medium,
  critical:medium,volley:small,hunt:small,duel:small,cleave:small,renewal:medium,
  evasion:[[1,3],[2,5],[3,7],[4,9],[5,12]],ward:[[1,3],[2,5],[3,8],[5,11],[7,15]],
  force: [[3,8],[6,14],[10,22],[14,30],[18,40]],
  focus: [[3,8],[6,14],[10,22],[14,30],[18,40]],
  guard: [[1,3],[2,5],[3,8],[5,11],[7,15]],
  vitality: [[15,45],[30,85],[50,130],[75,190],[100,260]],
  reserve: [[4,12],[8,20],[12,30],[16,42],[22,56]],
};
const mainSlots=['weapon','head','armor','shield','garment','footwear','accessory','accessory1','accessory2'];
const acc=['accessory','accessory1','accessory2'];
export const ENCHANT_STATS = Object.freeze({
  ...Object.fromEntries(attributes.map(key=>[key,key])),
  fortitude:'defPct',
  precision:'crit',haste:'speedPct',tempo:'castCutPct',prayer:'healPct',surge:'spRegenPct',
  critical:'critDamagePct',volley:'rangedDamagePct',hunt:'bossPct',duel:'strikePct',cleave:'areaPct',
  renewal:'healingReceivedPct',evasion:'flee',ward:'mdef',
  force:'atk',focus:'matk',guard:'def',vitality:'hp',reserve:'sp'
});
function tier(level=1){
  if(!Number.isSafeInteger(level)||level<1||level>150)return -1;
  return thresholds.findLastIndex(min=>level>=min);
}
// The original three-line format remains readable, including pending rolls.
export function enchantOptions(item){
  const slot=item?.slot;
  const at=tier(item?.equipLevel??1);
  if(!mainSlots.includes(slot)||at<0)return [];
  const normal=slot==='weapon'?['force','focus','reserve']:acc.includes(slot)?['focus','vitality','reserve']:['guard','vitality','reserve'];
  return normal.map(id=>({id,stat:ENCHANT_STATS[id],range:[...ranges[id][at]]}));
}
// Historical pools remain valid only for reading paid and pending rolls.
// Their special IDs determine which fourth lines suit each equipment family.
const focuses={
  assault:['Assault','str dex vit agi duel cleave','iron_force hunter'],
  duelist:['Duelist','str agi luk dex precision critical','razor_focus flurry'],
  marksman:['Marksman','dex agi luk vit volley hunt','farshot hunter'],
  sorcery:['Sorcery','int dex vit luk tempo cleave','aether_surge quickspell'],
  devotion:['Devotion','int dex vit agi prayer surge','benediction quickspell'],
  guard:['Guardian','vit int agi luk fortitude renewal','stoneguard lifebloom'],
  agility:['Evasion','agi luk dex vit haste renewal','fleetfoot stoneguard'],
  brawler:['Brawler','str vit agi dex duel cleave','stoneguard fleetfoot'],
  predator:['Predator','luk agi str vit critical precision','fleetfoot lifebloom'],
  scout:['Scout','dex agi luk vit volley critical','fleetfoot stoneguard'],
  arcane:['Arcane','int dex vit luk cleave tempo','quickspell lifebloom'],
  sustain:['Recovery','int vit dex agi prayer surge','benediction lifebloom'],
};
// Read-only compatibility with focused rolls from the first review build.
// Do not allow a mix of old and new IDs in one saved roll.
const previousPools={
  assault:'force duel cleave hunt reserve haste',
  duelist:'force precision critical haste evasion duel',
  marksman:'force volley precision critical hunt haste',
  sorcery:'focus tempo surge reserve cleave duel',
  devotion:'focus prayer tempo surge reserve vitality',
  guard:'guard ward vitality renewal evasion reserve',
  agility:'evasion haste vitality ward guard renewal',
  brawler:'duel cleave guard vitality evasion reserve',
  predator:'critical precision evasion haste ward vitality',
  scout:'volley critical evasion guard reserve vitality',
  arcane:'cleave tempo surge ward reserve vitality',
  sustain:'prayer tempo surge reserve ward renewal',
};
function focusKeys(item){
  if(!mainSlots.includes(item?.slot)||tier(item.equipLevel??1)<0)return [];
  const preferred=gearTrait(item)?.focus;
  if(acc.includes(item.slot))return ['assault','duelist','marksman','sorcery','devotion'];
  if(item.slot==='weapon'){
    if(preferred==='marksman')return ['marksman','duelist'];
    if(preferred==='devotion')return ['devotion','sorcery','duelist'];
    if(preferred==='sorcery')return ['sorcery','devotion',...(['Book','Dagger'].includes(item.kind)?['duelist']:[])];
    const pairs=preferred==='duelist'?['duelist','assault']:['assault','duelist'];
    if(item.kind==='Mace')pairs.push('devotion');
    if(item.matk)pairs.push('sorcery');
    return pairs;
  }
  const chest=item.slot==='armor'&&({assault:'brawler',duelist:'predator',marksman:'scout',sorcery:'arcane'})[preferred];
  if(chest)return [chest,'guard','agility','sustain'];
  const first=['devotion','sorcery'].includes(preferred)?'sustain':['duelist','marksman','assault'].includes(preferred)?'agility':'guard';
  return [first,...['guard','agility','sustain'].filter(k=>k!==first)];
}
function optionsFor(item,ids){
  const at=tier(item.equipLevel??1);
  return ids.map(id=>({id,stat:ENCHANT_STATS[id],range:[...ranges[id][at]]}));
}
export function normalEnchantOptions(item,{mixed=true}={}){
  if(!mainSlots.includes(item?.slot)||tier(item.equipLevel??1)<0)return [];
  return optionsFor(item,mixed?mixedNormalIds:attributes).map(o=>mixed&&Object.hasOwn(mixedFlatRanges,o.id)
    ? {...o,range:[...mixedFlatRanges[o.id][tier(item.equipLevel??1)]]}:o);
}
export function advancedEnchantOptions(item){
  const ids=new Set(focusKeys(item).flatMap(k=>focuses[k][2].split(' ')));
  if(ids.size&&(item.slot==='weapon'||acc.includes(item.slot)))ids.add('onslaught');
  return specialEnchantOptions(item,true).filter(o=>ids.has(o.id));
}
const optionCache=new WeakMap();
function allowedOptions(item){
  if(!item||typeof item!=='object')return {byId:new Map(),pools:[]};
  if(optionCache.has(item))return optionCache.get(item);
  const keys=focusKeys(item);
  const pools=[enchantOptions(item).map(o=>o.id)];
  if(keys.length)pools.push(attributes);
  for(const id of keys)pools.push(focuses[id][1].split(' '),previousPools[id].split(' '));
  const byId=new Map(optionsFor(item,[...new Set([...pools.flat(),...normalEnchantOptions(item).map(o=>o.id)])]).map(o=>[o.id,o]));
  const rules={byId,pools,oldRange:oldAttributeRanges[tier(item.equipLevel??1)]};
  optionCache.set(item,rules);
  return rules;
}
// Three independent type draws without replacement, three magnitudes,
// then the advanced chance, type and rank. No player-selected pool.
export function forgeDraws(item,draws,{mixed=true}={}){
  if(!Array.isArray(draws)||draws.length!==9||!draws.every(validDraw))return null;
  const pool=normalEnchantOptions(item,{mixed});
  if(!pool.length)return null;
  const normalIds=draws.slice(0,3).map(x=>pool.splice(Math.floor(x*pool.length),1)[0].id);
  return {normalIds,normalDraws:draws.slice(3,6),gateDraw:draws[6],pickDraw:draws[7],rankDraw:draws[8],...(mixed?{mixedPool:true}:{})};
}
export function enchantLine(item,id,draw) {
  const opt=allowedOptions(item).byId.get(id);
  if(!opt||!Number.isFinite(draw)||draw<0||draw>=1)return null;
  const [low,high]=opt.range;
  return {id,value:low+Math.floor(draw*(high-low+1))};
}
function validLines(item,lines,allowedIds){
  if(!Array.isArray(lines)||lines.length!==ENCHANT_LINES||new Set(lines.map(l=>l?.id)).size!==ENCHANT_LINES)return false;
  const {byId,pools,oldRange}=allowedOptions(item);
  if(!lines.every(l=>byId.has(l?.id)&&Number.isSafeInteger(l.value)))return false;
  const within=(n,[lo,hi])=>n>=lo&&n<=hi;
  if(lines.every(l=>allowedIds.includes(l.id))&&lines.every(l=>within(l.value,
    allowedIds===mixedNormalIds&&Object.hasOwn(mixedFlatRanges,l.id)?mixedFlatRanges[l.id][tier(item.equipLevel??1)]:byId.get(l.id).range)))return true;
  // A historical record must fit one entire old pool and the old bounds.
  return pools.some(ids=>lines.every(l=>ids.includes(l.id)))&&
    lines.every(l=>within(l.value,attributes.includes(l.id)?oldRange:byId.get(l.id).range));
}
export const validEnchantLines=(item,lines)=>validLines(item,lines,mixedNormalIds);
export function needsMixedEnchantReader(state,items){
  const worn=ownedRoster(state).flatMap(c=>Object.values(c?.gear??{}));
  const bag=Array.isArray(state?.inventory?.gearItems)?state.inventory.gearItems:[];
  return [...bag,...worn].some(instance=>instance?.enchant&&
    [instance.enchant.applied,instance.enchant.pending?.result].some(roll=>roll&&
      (!validLineOnLiveReader(items[instance.itemId],roll.normal)||
       (roll.special&&!specialEnchantOptions(items[instance.itemId]).some(o=>o.id===roll.special.id)))));
}
// The live flat-only reader does not know #259's attribute/advanced IDs either.
function validLineOnLiveReader(item,lines){
  const byId=new Map(enchantOptions(item).map(o=>[o.id,o.range]));
  return Array.isArray(lines)&&lines.length===ENCHANT_LINES&&lines.every(line=>line&&byId.has(line.id)&&line.value>=byId.get(line.id)[0]&&line.value<=byId.get(line.id)[1]);
}
// Rank is independent of normal attribute strength.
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
  ['hunter','Boss Hunter',offensiveSlots,{bossPct:2}],
  ['flurry','Flurry',offensiveSlots,{basicPct:1,speedPct:1}],
  ['quickspell','Quickspell',[...offensiveSlots,'armor'],{castCutPct:1,spRegenPct:2}],
  ['benediction','Benediction',mainSlots,{healPct:1,spRegenPct:2}],
  ['fleetfoot','Fleetfoot',protectiveSlots,{flee:3,speedPct:1}],
  ['onslaught','Onslaught',offensiveSlots,{strikePct:1,areaPct:1}],
];
export function specialEnchantOptions(item,expanded=false){
  if(tier(item?.equipLevel??1)<0)return [];
  const catalog=expanded?specialCatalog:specialCatalog.slice(0,6);
  return catalog.filter(([, ,slots])=>slots.includes(item?.slot)).map(([id,name,,effects])=>({id,name,range:[...SPECIAL_RANK_RANGE],effectsPerRank:{...effects}}));
}
const validDraw=x=>Number.isFinite(x)&&x>=0&&x<1;
export function validSpecialEnchant(item,line){
  if(line===null)return true;
  const option=specialEnchantOptions(item,true).find(x=>x.id===line?.id);
  if(option&&!specialCatalog.slice(0,6).some(([id])=>id===line.id)&&
     !advancedEnchantOptions(item).some(o=>o.id===line.id))return false;
  return !!option&&Number.isSafeInteger(line.rank)&&line.rank>=option.range[0]&&line.rank<=option.range[1];
}
// The Forge and gear tooltip share the same rank labels.
export function specialEnchantLabel(item,line){
  if(!line||!validSpecialEnchant(item,line))return null;
  const option=specialEnchantOptions(item,true).find(x=>x.id===line.id);
  return `${option.name} · Rank ${line.rank}`;
}
export function specialEnchantEffects(item,line){
  if(!line||!validSpecialEnchant(item,line))return {};
  const opt=specialEnchantOptions(item,true).find(x=>x.id===line.id);
  return Object.fromEntries(Object.entries(opt.effectsPerRank).map(([id,n])=>[id,n*line.rank]));
}
// Only a server-authorized paid attempt can award a roll.
// A proposal never inherits an old fourth line. Keeping the current item
// cancels the whole proposal; accepting replaces the complete enchant roll.
export function rollEnchantProposal(item,{normalIds,normalDraws,specialChance,gateDraw,pickDraw,rankDraw,mixedPool=false}={}){
  if(!Array.isArray(normalIds)||normalIds.length!==ENCHANT_LINES||!Array.isArray(normalDraws)||normalDraws.length!==ENCHANT_LINES||
    !Number.isFinite(specialChance)||specialChance<0||specialChance>1||![gateDraw,pickDraw,rankDraw].every(validDraw))return null;
  const optionsById=mixedPool?new Map(normalEnchantOptions(item).map(o=>[o.id,o.range])):null;
  const normal=normalIds.map((id,i)=>{
    if(!optionsById)return enchantLine(item,id,normalDraws[i]);
    const range=optionsById.get(id),draw=normalDraws[i];
    if(!range||!validDraw(draw))return null;
    return {id,value:range[0]+Math.floor(draw*(range[1]-range[0]+1))};
  });
  if(!validEnchantLines(item,normal))return null;
  const options=(mixedPool||normalIds.every(id=>attributes.includes(id)))?advancedEnchantOptions(item):specialEnchantOptions(item);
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
