import {gearTrait,traitText,TRAIT_LABELS,statSuffix} from './gear-traits.js';
import {gearJobRestriction,SKILLS} from './data.js';
import { CARDS, GEAR_ITEMS, GEAR_SLOTS, OFFHAND_DAGGER_SLOT, characterGearSlots, gearFitsSlot, isDaggerGear, selectedBuild, shieldEquipBlock } from './data.js';
import { canEquipGear, refineBonuses } from './sim.js';
import { appliedEnchantStats } from './gear-enchant-save.js';
import { ENCHANT_STATS, specialEnchantLabel } from './gear-enchant-rules.js';
import { ARMORY, ARMORY_TIER_LEVELS, armoryFamilyFor, armoryWeaponPreference } from './armory.js';
import { groupEquipmentCopies } from './equipment-display.js';

export const GEAR_GROUPS_PER_PAGE = 10;
export const GEAR_ROLLS_PER_PAGE = 16;
export const newGearFilters = () => ({query:'', kind:'', open:false, item:null, groupPage:0, rollPage:0, blockedPage:0});
const numeric = n => Number.isFinite(n) ? n : 0;
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const labels = {atk:'ATK', matk:'MATK', def:'DEF', mdef:'MDEF', hp:'HP', sp:'SP', crit:'CRIT', speed:'Attack speed', walkSpeedPct:'Walk speed', skill:'Skill Power'};
const nameOfStat = key => labels[key] || TRAIT_LABELS[key] || key.toUpperCase();
const kindOf = item => item.kind || GEAR_SLOTS[item.slot] || 'Equipment';
export function gearWorkbenchEnchant(item,instance){
  if(!instance?.enchant?.applied)return null;
  const stats=appliedEnchantStats(item,instance);
  if(!Object.keys(stats).length)return null;
  const applied=instance.enchant.applied;
  const lines=applied.normal.map(({id,value})=>nameOfStat(ENCHANT_STATS[id])+' +'+value+statSuffix(ENCHANT_STATS[id]));
  const special=specialEnchantLabel(item,applied.special);
  if(special)lines.push(special);
  return {lines,stats};
}
const cache = new WeakMap();
export function invalidateGearWorkbench() { revision++; }
let revision = 0;

function buildPreferences(character) {
  const build=selectedBuild(character.job,character.buildId);
  const proto=armoryFamilyFor(build);
  const topTier=ARMORY_TIER_LEVELS[ARMORY_TIER_LEVELS.length-1];
  const kinds=new Set((Array.isArray(proto)?proto:[proto]).map(f=>ARMORY['armory_weapon_'+f+'_'+topTier]?.kind).filter(Boolean));
  if(armoryWeaponPreference(build))kinds.add(armoryWeaponPreference(build));
  const mixed=/hybrid|spell-fist|mixed|duple|copy/.test([build?.rotation,build?.id].join(' '));
  const magic=!mixed&&(/^(mage|wizard|highWizard|warlock|sage|professor|sorcerer|soul_linker|soulReaper)$/i.test(character.job)||/elemental|magic|caster|spell/.test(build?.rotation||''));
  const style=build?.style;
  if (!kinds.size) {
    if (character.job==='thief') kinds.add('Dagger');
    else if (character.job==='archer') kinds.add('Bow');
    else if (character.job==='mage') kinds.add('Rod');
    else if (character.job==='acolyte') { kinds.add('Rod'); kinds.add('Mace'); }
    else if (character.job==='swordsman') kinds.add('One-Handed Sword');
  }
  if (!kinds.size && character.gear?.weapon) {
    const current=GEAR_ITEMS[character.gear.weapon.itemId]?.kind;
    if(current)kinds.add(current);
  }
  const weights=style==='support'
    ? {atk:.38,matk:1.1,sp:.31,hp:.10,def:1.1,mdef:.9,int:3,dex:2,vit:2,str:.7,agi:1,luk:1,skill:1.2,speed:1.6,crit:1}
    : magic
    ? {atk:.26,matk:1.25,sp:.2,hp:.07,def:.82,mdef:.66,int:3.4,dex:2.1,vit:1.5,str:.5,agi:1,luk:1,skill:1.9,speed:1.5,crit:1}
    : {atk:1.16,matk:mixed ? .75 : .27,sp:.12,hp:.078,def:style==='tank'?1.5:.95,mdef:.58,int:mixed?2:1,dex:style==='ranged'?3:1.8,vit:1.7,str:style==='ranged'?1.2:2.7,agi:2.25,luk:1.4,skill:1.4,speed:2.7,crit:2.2};
  Object.assign(weights,{critDamagePct:magic ? .3 : 2,speedPct:magic ? .5 : 3,basicPct:magic ? .5 : 3,
    strikePct:3,areaPct:3,bossPct:2,healPct:style==='support'?7:.3,castCutPct:magic||style==='support'?4:1,
    spRegenPct:1,magicDamagePct:magic?7:1,rangedDamagePct:style==='ranged'?7:0,
    meleePhysicalDamagePct:style==='ranged'||magic?0:6,hpPct:4,defPct:4,healingReceivedPct:2,flee:1});
  return {build, kinds, weights};
}

function resolveSlot(c,item,slot) {
  if (gearFitsSlot(item,slot)) return slot;
  if (item.slot==='accessory1') return c.gear?.accessory1&&!c.gear?.accessory2?'accessory2':'accessory1';
  return item.slot;
}
function blockedReason(c,instance,item,target) {
  if (!Object.hasOwn(characterGearSlots(c.job),target) || !gearFitsSlot(item,target)) return 'No slot for this item.';
  const restriction=gearJobRestriction(c.job,item);
  if (restriction) return restriction;
  if (c.level < (item.equipLevel || 0)) return 'Requires Base Lv. '+item.equipLevel+'.';
  if (!canEquipGear(c.job,instance.itemId,c.level)) return 'Not wearable by this job.';
  if(target==='shield'&&shieldEquipBlock(c))return shieldEquipBlock(c);
  if(target===OFFHAND_DAGGER_SLOT&&(c.gear?.shield||!isDaggerGear(GEAR_ITEMS[c.gear?.weapon?.itemId]))) return 'Equip a main-hand dagger without a shield.';
  return '';
}
function rankItem(record,weights) {
  const {instance,item,target,enchant}=record;
  const values={...refineBonuses(instance, {offhand:target===OFFHAND_DAGGER_SLOT})};
  const trait=target===OFFHAND_DAGGER_SLOT?null:gearTrait(item);
  for(const key of Object.keys(weights))values[key]=numeric(values[key])+numeric(trait?.stats[key])+numeric(item[key])+numeric(enchant?.stats[key]);
  for(const id of instance.cards||[]) {
    const card=CARDS[id];
    for(const key of Object.keys(weights))values[key]=numeric(values[key])+numeric(card?.[key]);
  }
  if(target===OFFHAND_DAGGER_SLOT) values.atk*=.5;
  let total=.65*(numeric(item.walkSpeedPct)+numeric(values.walkSpeedPct));
  for(const [key,weight] of Object.entries(weights))total+=numeric(values[key])*weight;
  const open=Math.max(0,(item.slots||0)-(instance.cards?.length||0));
  return total+open*.8;
}
const sortRows=(a,b)=>{
 const ac=a.fit?1:0,bc=b.fit?1:0;
 return bc-ac||b.score-a.score||numeric(b.instance.refine)-numeric(a.instance.refine)||a.item.name.localeCompare(b.item.name)||String(a.instance.uid).localeCompare(String(b.instance.uid),undefined,{numeric:true});
};
function group(rows) {
 const map=new Map();
 for(const row of rows) {
  const key=row.instance.itemId+'@'+row.target;
  if(!map.has(key))map.set(key,{key,rows:[],item:row.item,target:row.target});
  map.get(key).rows.push(row);
 }
 const groups=[...map.values()];
 for(const g of groups){
  g.rows.sort(sortRows);
  g.variants=groupEquipmentCopies(g.rows,row=>row.instance);
 }
 groups.sort((a,b)=>sortRows(a.rows[0],b.rows[0]));
 return groups;
}
const pageOf=(page,length,size)=>Math.max(0,Math.min(page||0,Math.ceil(length/size)-1));
const loadoutPart=c=>Object.entries(c.gear||{}).map(([slot,v])=>[slot,v?.uid,v?.itemId].join(':')).join('|');

export function collectGearWorkbench(character, inventory, {slot,scope='slot',...filters}) {
 const usable=inventory||[];
 const cacheKey=[revision,usable.length,character.job,character.level,character.buildId,loadoutPart(character),slot,scope].join('~');
 let source=cache.get(usable);
 if(!source||source.key!==cacheKey) {
  const {build,kinds,weights}=buildPreferences(character);
  const equipped=new Set(Object.values(character.gear||{}).map(x=>x?.uid));
  const rows=[];
  for(const instance of usable) {
   const item=GEAR_ITEMS[instance.itemId];
   if(!item||equipped.has(instance.uid)||(scope==='slot'&&!gearFitsSlot(item,slot)))continue;
   const target=resolveSlot(character,item,slot), reason=blockedReason(character,instance,item,target);
   // Only use weapon family preference when comparing weapons. Armor and accessories
   // are ordered by their actual build-weighted stats and refinement.
   const fit=!reason&&item.slot==='weapon'&&kinds.size>0&&kinds.has(item.kind);
   const enchant=gearWorkbenchEnchant(item,instance);
   const row={instance,item,target,reason,fit,kind:kindOf(item),enchant};
   row.score=rankItem(row,weights);
   row.chips=enchant?.lines??(item.walkSpeedPct?['Walk speed +'+item.walkSpeedPct+'%']:[]);
   row.search=[item.name,traitText(item,SKILLS),row.kind,target,GEAR_SLOTS[target],'+'+(instance.refine||0),...row.chips,...(instance.cards||[]).map(id=>CARDS[id]?.name)].join(' ').toLowerCase();
   rows.push(row);
  }
  source={key:cacheKey,rows,build,kinds:[...new Set(rows.map(r=>r.kind))].sort()};
  cache.set(usable,source);
 }
 const kind=source.kinds.includes(filters.kind)?filters.kind:'';
 const terms=String(filters.query||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
 const filterKey=[kind,terms.join(' ')].join('~');
 let filtered=source.filtered;
 if(!filtered||filtered.key!==filterKey) {
  const rows=source.rows.filter(r=>(!kind||kind===r.kind)&&terms.every(t=>r.search.includes(t)));
  filtered={key:filterKey,rows,wearable:group(rows.filter(r=>!r.reason)),blocked:group(rows.filter(r=>r.reason))};
  filtered.blockedCount=filtered.blocked.reduce((total,g)=>total+g.rows.length,0);
  source.filtered=filtered;
 }
 const {rows,wearable,blocked}=filtered;
 const groupPage=pageOf(filters.groupPage,wearable.length,GEAR_GROUPS_PER_PAGE);
 const groups=wearable.slice(groupPage*GEAR_GROUPS_PER_PAGE,(groupPage+1)*GEAR_GROUPS_PER_PAGE);
 const open=filters.open===false?null:groups.find(g=>g.key===filters.open)||groups[0]||null;
 const rollPage=pageOf(filters.rollPage,open?.variants.length||0,GEAR_ROLLS_PER_PAGE);
 const rolls=open?.variants.slice(rollPage*GEAR_ROLLS_PER_PAGE,(rollPage+1)*GEAR_ROLLS_PER_PAGE)
  .map(rows=>({...rows.find(row=>row.instance.uid===filters.item)||rows[0],count:rows.length}))||[];
 const blockedPage=pageOf(filters.blockedPage,blocked.length,GEAR_GROUPS_PER_PAGE);
 const unavailable=blocked.slice(blockedPage*GEAR_GROUPS_PER_PAGE,(blockedPage+1)*GEAR_GROUPS_PER_PAGE);
 const selection=rolls.find(r=>r.instance.uid===filters.item)||rolls[0]||groups[0]?.rows[0]||null;
 return {build:source.build,kinds:source.kinds,kind,rows,groups,open,rolls,selection,unavailable,groupPage,rollPage,blockedPage,
  groupCount:wearable.length,blockedGroupCount:blocked.length,blockedCount:filtered.blockedCount,count:rows.length};
}
export const gearCopyCount = n => plural(n,'copy').replace(/copys$/,'copies');
