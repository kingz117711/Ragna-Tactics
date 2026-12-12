import {gearTrait} from './gear-traits.js';
export const ENCHANT_MATERIAL = 'Enchanting Dust';
export const ENCHANT_LINES = 3;
const thresholds = [1, 50, 90, 115, 140];
const small=[[1,1],[1,2],[1,2],[1,3],[2,3]];
const medium=[[1,2],[1,3],[2,4],[2,5],[3,6]];
const ranges = {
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
// Each paid roll draws three different attributes from ONE focus.
// Only the focus ID comes from the browser. Values and types are server draws.
const focuses={
  assault:['Assault','force duel cleave hunt reserve haste','iron_force hunter'],
  duelist:['Duelist','force precision critical haste evasion duel','razor_focus flurry'],
  marksman:['Marksman','force volley precision critical hunt haste','farshot hunter'],
  sorcery:['Sorcery','focus tempo surge reserve cleave duel','aether_surge quickspell'],
  devotion:['Devotion','focus prayer tempo surge reserve vitality','benediction quickspell'],
  guard:['Guardian','guard ward vitality renewal evasion reserve','stoneguard lifebloom'],
  agility:['Evasion','evasion haste vitality ward guard renewal','fleetfoot stoneguard'],
  brawler:['Brawler','duel cleave guard vitality evasion reserve','stoneguard fleetfoot'],
  predator:['Predator','critical precision evasion haste ward vitality','fleetfoot lifebloom'],
  scout:['Scout','volley critical evasion guard reserve vitality','fleetfoot stoneguard'],
  arcane:['Arcane','cleave tempo surge ward reserve vitality','quickspell lifebloom'],
  sustain:['Recovery','prayer tempo surge reserve ward renewal','benediction lifebloom'],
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
  // Offensive armor lines live on the chest only, so a matching robe,
  // cloak and boots cannot triple a damage line.
  const chest=item.slot==='armor'&&({assault:'brawler',duelist:'predator',marksman:'scout',sorcery:'arcane'})[preferred];
  if(chest)return [chest,'guard','agility','sustain'];
  const first=['devotion','sorcery'].includes(preferred)?'sustain':['duelist','marksman','assault'].includes(preferred)?'agility':'guard';
  return [first,...['guard','agility','sustain'].filter(k=>k!==first)];
}
function optionsFor(item,ids){
  const at=tier(item.equipLevel??1);
  return ids.map(id=>({id,stat:ENCHANT_STATS[id],range:[...ranges[id][at]]}));
}
export function enchantFocuses(item){
  const specials=specialEnchantOptions(item,true);
  return focusKeys(item).map(id=>{
    const [name,stats,rare]=focuses[id];
    return {id,name,normal:optionsFor(item,stats.split(' ')),specials:specials.filter(s=>rare.split(' ').includes(s.id))};
  });
}
const optionCache=new WeakMap();
function allowedOptions(item){
  if(!item||typeof item!=='object')return new Map();
  if(optionCache.has(item))return optionCache.get(item);
  const ids=new Set(enchantOptions(item).map(o=>o.id));
  for(const k of focusKeys(item))for(const id of focuses[k][1].split(' '))ids.add(id);
  const byId=new Map(optionsFor(item,[...ids]).map(o=>[o.id,o]));
  optionCache.set(item,byId);
  return byId;
}
export function focusedDraws(item,focus,draws){
  if(draws?.length!==9||!draws.every(validDraw))return null;
  const pool=enchantFocuses(item).find(f=>f.id===focus);
  if(!pool)return null;
  const normalIds=draws.slice(0,3).map(x=>pool.normal.splice(Math.floor(x*pool.normal.length),1)[0].id);
  return {focus,normalIds,normalDraws:draws.slice(3,6),gateDraw:draws[6],pickDraw:draws[7],rankDraw:draws[8]};
}
export function enchantLine(item,id,draw) {
  const opt=allowedOptions(item).get(id);
  if(!opt||!Number.isFinite(draw)||draw<0||draw>=1)return null;
  const [low,high]=opt.range;
  return {id,value:low+Math.floor(draw*(high-low+1))};
}
export function validEnchantLines(item,lines){
  if(!Array.isArray(lines)||lines.length!==ENCHANT_LINES||new Set(lines.map(l=>l?.id)).size!==ENCHANT_LINES)return false;
  const by=allowedOptions(item);
  if(!lines.every(l=>{const o=by.get(l?.id);return o&&Number.isSafeInteger(l.value)&&l.value>=o.range[0]&&l.value<=o.range[1];}))return false;
  const legacy=enchantOptions(item).map(o=>o.id);
  if(lines.every(l=>legacy.includes(l.id)))return true;
  return focusKeys(item).some(k=>{
    const ids=focuses[k][1].split(' ');
    return lines.every(l=>ids.includes(l.id));
  });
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
     !focusKeys(item).some(k=>focuses[k][2].split(' ').includes(line.id)))return false;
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
export function rollEnchantProposal(item,{focus,normalIds,normalDraws,specialChance,gateDraw,pickDraw,rankDraw}={}){
  if(!Array.isArray(normalIds)||normalIds.length!==ENCHANT_LINES||!Array.isArray(normalDraws)||normalDraws.length!==ENCHANT_LINES||
    !Number.isFinite(specialChance)||specialChance<0||specialChance>1||![gateDraw,pickDraw,rankDraw].every(validDraw))return null;
  const normal=normalIds.map((id,i)=>enchantLine(item,id,normalDraws[i]));
  if(!validEnchantLines(item,normal))return null;
  const pool=focus===undefined?null:enchantFocuses(item).find(f=>f.id===focus);
  if(focus!==undefined&&(!pool||normalIds.some(id=>!pool.normal.some(o=>o.id===id))))return null;
  const options=pool?.specials??specialEnchantOptions(item);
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
