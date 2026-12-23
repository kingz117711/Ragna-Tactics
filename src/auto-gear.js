import {gearTrait} from './gear-traits.js';
import {appliedEnchantStats} from './gear-enchant-save.js';
import {fieldLoadoutError} from './field-loadout.js';
import {CARDS, SKILLS, GEAR_ITEMS, OFFHAND_DAGGER_SLOT,
  characterGearSlots, gearFitsSlot, gearItemFor, gearSetPieceId, isDaggerGear, selectedBuild, gearUsesBothHands} from './data.js';
import {ARMORY, ARMORY_TIER_LEVELS, armoryFamilyFor, armoryWeaponPreference} from './armory.js';
import {equippedGearIds, gearSaleLocked} from './trade-in.js';

const SLOT_ORDER=['weapon',OFFHAND_DAGGER_SLOT,'shield','armor','head','garment','footwear','accessory1','accessory2'];
const FEEDS_OFFHAND = new Set(['gc-wound','gc-sustain']);
const SHORTLIST = 12;
const EPSILON=.01;

const instanceMark = i => i && typeof i==='object' ? [i.uid,i.itemId,i.refine||0,i.affixes||[],i.cards||[],i.cardStars||[],i.enchant?.applied,gearSaleLocked(i)] : i??null;
const logicMark = c => [c.id,c.job,c.level,c.buildId,c.attributes,c.skills,c.activeSkill,c.activeSkills,c.techniques?.ranks,c.techniques?.slots,c.equipment,c.refine,c.card,c.pet,c.element,
  SLOT_ORDER.map(k=>instanceMark(c.gear?.[k]))];

function roleFor(build,family) {
  if(build?.gearRole)return build.gearRole;
  if(build?.style==='support')return 'Support';
  if(build?.style==='tank')return 'Tank';
  if(/fist|hybrid|mixed|duple|copy/.test([build?.rotation,build?.id].join(' ')))return 'Hybrid';
  if(/mage|wizard|wl-|sorc-|sage|sl-strike|sr-drain|exorcist/i.test(build?.id||''))return 'Magic';
  if(build?.style==='ranged'||/bow|rifle|revolver|gatling|shotgun|grenade/.test(family||''))return 'Ranged';
  return 'Physical';
}
function score(st,role,active) {
  const signature=st.signature?.skills.some(id=>active.has(id))?st.signature.skillPct:0;
  const shapes=[...active].map(id=>SKILLS[id]?.shape).filter(shape=>['strike','area','ground'].includes(shape));
  const strikeShare=shapes.length?shapes.filter(shape=>shape==='strike').length/shapes.length:.4;
  const areaShare=1-strikeShare;
  const category=strikeShare*st.strikePct+areaShare*st.areaPct;
  const skillBonus=shapes.length?(st.skillDamagePct||0):0;
  const attacks=.35*st.basicPct+.65*(category+skillBonus)+.2*st.bossPct+.35*signature;
  const skills=category+skillBonus+.2*st.bossPct+.35*signature;
  const mobility=((st.footwearWalkPct||0)+(st.accessoryWalkPct||0))*.65;
  const combat = st.atk*(1+attacks/100)*(1+st.enchantPhysicalDamagePct/100)*(1+(st.crit||0)*(st.criticalHitMultiplier-1))
    *(1 + Math.max(0,(st.aspdExact||0)-150)*.008);
  const magic = st.matk * st.magicDamageMultiplier * (1+skills/100);
  const toughness=st.def+.62*st.mdef+.055*st.hp+st.flee*25;
  const utility=st.regen*3+st.sp*.09+st.skillBonus*.45+st.hit*32+st.blindRes*.3+st.skillCritChance*(40+st.skillBonus);
  if(role==='Support')return mobility+.35*combat+.85*magic*st.healingMultiplier+1.15*toughness+2*utility-10*st.castTime;
  if(role==='Tank')return mobility+.75*combat+.26*magic+2*toughness+utility;
  if(role==='Magic')return mobility+.18*combat+1.36*magic+.65*toughness+utility-16*st.castTime;
  if(role==='Hybrid')return mobility+.93*combat+.85*magic+.7*toughness+utility-7*st.castTime;
  return mobility+1.26*combat+.27*magic+.76*toughness+utility+(role==='Ranged'?st.range*20:st.range*3);
}

function rawRank(i,item,role,refineBonuses,slot) {
  const refine=refineBonuses(i, {offhand:slot===OFFHAND_DAGGER_SLOT}), value={atk:(item.atk||0)+refine.atk,matk:(item.matk||0)+refine.matk,def:(item.def||0)+refine.def};
  for(const id of i.cards||[]) for(const stat of ['atk','matk','def','hp','sp','crit','speed']) {
    value[stat]=(value[stat]||0)+(CARDS[id]?.[stat]||0);
  }
  const bonus=appliedEnchantStats(item,i);
  const innate=slot===OFFHAND_DAGGER_SLOT?null:gearTrait(item);
  for(const source of [innate?.stats,bonus]){
    if(source)for(const k in source)value[k]=(value[k]||0)+source[k];
  }
  const utility=(value.basicPct||0)+(value.strikePct||0)+(value.areaPct||0)+(value.bossPct||0)
    +(value.speedPct||0)+(value.walkPct||0)*.4+(value.skillDamagePct||0)+(value.critDamagePct||0)*.5+(value.castCutPct||0)+(value.spRegenPct||0)*.25
    +(role==='Support'?(value.healPct||0)*2:0)+(role==='Ranged'?(value.rangedDamagePct||0)*2:0)
    +(role==='Magic'?(value.magicDamagePct||0)*2:0)+(value.hpPct||0)+(value.defPct||0);
  const physical=role==='Support'||role==='Magic' ? .38 : 1.15, magical=role==='Support'||role==='Magic'?1.35:role==='Hybrid' ? .85 : .28;
  const attribute=key=>(item[key]||0)+(value[key]||0);
  return utility*4+.6*(value.mdef||0)+physical*value.atk*(slot===OFFHAND_DAGGER_SLOT ? .5 : 1)+magical*value.matk
    +(role==='Tank'?2:1)*(value.def+.6*(item.mdef||0)+.055*((item.hp||0)+(value.hp||0)))
    +(value.sp||0)*.13+attribute('int')*(magical*3)+attribute('str')*(physical*2)
    +attribute('dex')*(role==='Ranged'?3.3:1.3)+attribute('agi')*1.7+attribute('vit')*1.7+attribute('luk')*1.4
    +(item.walkSpeedPct||0)*.65+(value.crit||0)*2+(value.speed||0)*2+(value.skill||0)*1.2;
}
function eligibleSlot(slot,item,gear,dual,unarmed) {
  if(slot==='weapon')return !unarmed&&(!gear[OFFHAND_DAGGER_SLOT]||isDaggerGear(item))&&(!gear.shield||!gearUsesBothHands(item));
  if(slot===OFFHAND_DAGGER_SLOT)return !unarmed&&dual&&!gear.shield&&isDaggerGear(gearItemFor(gear.weapon));
  if(slot==='shield')return !gear[OFFHAND_DAGGER_SLOT]&&!gearUsesBothHands(gearItemFor(gear.weapon))
    &&!(dual&&isDaggerGear(gearItemFor(gear.weapon)));
  return true;
}
function affinity(item,preferred,novice) {
  if(!preferred)return 1;
  if(item.kind===preferred)return 2;
  if(novice&&['Mace','Dagger'].includes(item.kind))return 1;
  if(preferred==='Two-Handed Rod'&&item.kind==='Rod')return 1;
  if(preferred==='Two-Handed Sword'&&item.kind==='One-Handed Sword')return 1;
  return 0;
}

export function previewAutoGear(state,c,{canEquipGear,stats,refineBonuses,activeGearSets,activeCardCombos}) {
  const blocked=fieldLoadoutError(c); if(blocked)return {error:blocked};
  const build=selectedBuild(c.job,c.buildId);
  const novice=c.job==='novice', family=armoryFamilyFor(novice?{id:'novice'}:build);
  const topTier=ARMORY_TIER_LEVELS[ARMORY_TIER_LEVELS.length-1];
  const role=roleFor(build,family), preferred=armoryWeaponPreference(build)??ARMORY['armory_weapon_'+family+'_'+topTier]?.kind;
  const unarmed=family==='unarmed'||c.job==='taekwon', dual=build?.dualDaggers===true||FEEDS_OFFHAND.has(build?.id)||Boolean(c.gear?.[OFFHAND_DAGGER_SLOT]);
  const gear={...c.gear}, locked=[], changes=[], used=equippedGearIds(state), counts=new Map();
  const slots=characterGearSlots(c.job), order=SLOT_ORDER.filter(slot=>Object.hasOwn(slots,slot));
  const inventory=state.inventory.gearItems||[];
  for(const i of inventory)counts.set(i.uid,(counts.get(i.uid)||0)+1);
  const pool=order.map(slot=>[slot,[]]);
  for(const i of inventory) {
    if(!i.uid||!gearItemFor(i)||used.has(i.uid)||counts.get(i.uid)!==1||gearSaleLocked(i)||!canEquipGear(c.job,i.itemId,c.level))continue;
    const item=GEAR_ITEMS[i.itemId];
    for(const [slot,choices] of pool) {
      if(!gearFitsSlot(item,slot)||(slot==='weapon'&&!affinity(item,preferred,novice)))continue;
      choices.push({i,item,fit:slot==='weapon'?affinity(item,preferred,novice):1,rank:rawRank(i,item,role,refineBonuses,slot)});
    }
  }
  const active=new Set([c.activeSkill,...(c.activeSkills||[])]);
  const baseline=stats({...c,gear});
  let before=baseline;
  for(const [slot,choices] of pool) {
    const worn=gear[slot], current={...c,gear}, currentSets=activeGearSets(current), currentCombos=activeCardCombos(current);
    if(gearSaleLocked(worn)||worn?.cards?.some(Boolean)||typeof worn==='string') {
      locked.push({slot,reason:gearSaleLocked(worn)?'Locked':worn?.cards?.some(Boolean)?'Card slotted':'Legacy item'});continue;
    }
    if(slot==='weapon'&&unarmed) {locked.push({slot,reason:'Unarmed build'});continue;}
    const currentlyContributes=currentSets.some(set=>set.items.includes(gearSetPieceId(gearItemFor(worn))));
    choices.sort((a,b)=>b.fit-a.fit||b.rank-a.rank||a.i.uid.localeCompare(b.i.uid));
    const comparable=choices.filter(({i,item})=>!used.has(i.uid)&&eligibleSlot(slot,item,gear,dual,unarmed));
    // The cap is on eligible exact stat evaluations, not items that would
    // break a protected set or card combo. A pile of higher-ranked invalid
    // copies must not crowd a compatible refinement out of the review.
    const evaluated=new Map();
    let winner=null, best=score(before,role,active);
    for(const {i,item,fit} of comparable) {
      if(winner&&fit<winner.fit)break;
      if((evaluated.get(fit)||0)>=SHORTLIST)continue;
      const candidate={...c,gear:{...gear,[slot]:i}};
      const nextSets=currentSets.length?activeGearSets(candidate):[];
      if(!currentSets.every(set=>nextSets.some(x=>x.id===set.id)))continue;
      const nextCombos=currentCombos.length?activeCardCombos(candidate):[];
      if(!currentCombos.every(combo=>nextCombos.some(x=>x.id===combo.id)))continue;
      evaluated.set(fit,(evaluated.get(fit)||0)+1);
      const next=stats(candidate), value=score(next,role,active);
      if(value<=best+EPSILON)continue;
      winner={i,item,fit,next};best=value;
    }
    if(!winner) {
      if(currentlyContributes)locked.push({slot,reason:'Keeps active set'});
      else if(slot==='weapon'&&choices.some(x=>!eligibleSlot(slot,x.item,gear,dual,unarmed)))
        locked.push({slot,reason:gear[OFFHAND_DAGGER_SLOT]?'Keeps off-hand dagger':'Keeps worn shield'});
      continue;
    }
    gear[slot]=winner.i;used.add(winner.i.uid);
    changes.push({slot,before:worn||null,after:winner.i,statsBefore:before,statsAfter:winner.next,
      reason:winner.fit===2?'Preferred weapon for this build':!worn?'Fills an empty slot · '+role+' fit':role+' upgrade'});
    before=winner.next;
  }
  const key=JSON.stringify([logicMark(c),changes.map(x=>[x.slot,instanceMark(x.after)])]);
  return {key,build,role,changes,locked,before:baseline,after:before};
}
