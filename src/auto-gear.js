import {fieldLoadoutError} from './field-loadout.js';
import {ALL_GEAR_SETS, CARDS, GEAR_AFFIXES, GEAR_ITEMS, OFFHAND_DAGGER_SLOT,
  characterGearSlots, gearFitsSlot, gearItemFor, gearSetPieceId, isDaggerGear, selectedBuild} from './data.js';
import {PROGRESSION_WEAPONS, progressionWeaponFamilyFor, progressionWeaponPreference} from './progression-weapons.js';
import {equippedGearIds, gearSaleLocked} from './trade-in.js';

const SLOT_ORDER=['weapon',OFFHAND_DAGGER_SLOT,'shield','armor','head','garment','footwear','accessory1','accessory2'];
const BOTH_HANDS=/^(Two-Handed |Bow$|Katar$|Rifle$|Shotgun$|Gatling Gun$|Grenade Launcher$|Huuma Shuriken$)/i;
const FEEDS_OFFHAND = new Set(['gc-wound','gc-sustain']);
const SHORTLIST = 12;
const EPSILON=.01;

const instanceMark = i => i && typeof i==='object' ? [i.uid,i.itemId,i.refine||0,i.affixes||[],i.cards||[],i.cardStars||[],gearSaleLocked(i)] : i??null;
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
function score(st,role) {
  const mobility=(st.footwearWalkPct||0)*.65;
  const combat = st.atk*(1+(st.crit||0)*(st.criticalHitMultiplier-1))
    *(1 + Math.max(0,(st.aspdExact||0)-150)*.008);
  const magic = st.matk * st.magicDamageMultiplier;
  const toughness=st.def+.62*st.mdef+.055*st.hp+st.flee*25;
  const utility=st.sp*.09+st.skillBonus*.45+st.hit*32+st.blindRes*.3+st.skillCritChance*(40+st.skillBonus);
  if(role==='Support')return mobility+.35*combat+.85*magic*st.healingMultiplier+1.15*toughness+2*utility-10*st.castTime;
  if(role==='Tank')return mobility+.75*combat+.26*magic+2*toughness+utility;
  if(role==='Magic')return mobility+.18*combat+1.36*magic+.65*toughness+utility-16*st.castTime;
  if(role==='Hybrid')return mobility+.93*combat+.85*magic+.7*toughness+utility-7*st.castTime;
  return mobility+1.26*combat+.27*magic+.76*toughness+utility+(role==='Ranged'?st.range*20:st.range*3);
}

function rawRank(i,item,role,refineBonuses,slot) {
  const refine=refineBonuses(i, {offhand:slot===OFFHAND_DAGGER_SLOT}), value={atk:(item.atk||0)+refine.atk,matk:(item.matk||0)+refine.matk,def:(item.def||0)+refine.def};
  for(const affix of i.affixes||[]) {
    const stat=GEAR_AFFIXES[affix.id]?.stat;
    if(stat)value[stat]=(value[stat]||0)+affix.value;
  }
  for(const id of i.cards||[]) for(const stat of ['atk','matk','def','hp','sp','crit','speed']) {
    value[stat]=(value[stat]||0)+(CARDS[id]?.[stat]||0);
  }
  const physical=role==='Support'||role==='Magic' ? .38 : 1.15, magical=role==='Support'||role==='Magic'?1.35:role==='Hybrid' ? .85 : .28;
  return physical*value.atk*(slot===OFFHAND_DAGGER_SLOT ? .5 : 1)+magical*value.matk
    +(role==='Tank'?2:1)*(value.def+.6*(item.mdef||0)+.055*((item.hp||0)+(value.hp||0)))
    +(value.sp||0)*.13+(item.int||0)*(magical*3)+(item.str||0)*(physical*2)
    +(item.dex||0)*(role==='Ranged'?3.3:1.3)+(item.agi||0)*1.7+(item.vit||0)*1.7
    +(item.walkSpeedPct||0)*.65+(value.crit||0)*2+(value.speed||0)*2+(value.skill||0)*1.2;
}
function eligibleSlot(slot,item,gear,dual,unarmed) {
  if(slot==='weapon')return !unarmed&&(!gear[OFFHAND_DAGGER_SLOT]||isDaggerGear(item))&&(!gear.shield||!BOTH_HANDS.test(item.kind||''));
  if(slot===OFFHAND_DAGGER_SLOT)return !unarmed&&dual&&!gear.shield&&isDaggerGear(gearItemFor(gear.weapon));
  if(slot==='shield')return !gear[OFFHAND_DAGGER_SLOT]&&!BOTH_HANDS.test(gearItemFor(gear.weapon)?.kind||'')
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
  const novice=c.job==='novice', family=progressionWeaponFamilyFor(novice?{id:'novice'}:build);
  const role=roleFor(build,family), preferred=progressionWeaponPreference(build)??PROGRESSION_WEAPONS['progression_'+family+'_140']?.kind;
  const unarmed=family==='unarmed'||c.job==='taekwon', dual=build?.dualDaggers===true||FEEDS_OFFHAND.has(build?.id)||Boolean(c.gear?.[OFFHAND_DAGGER_SLOT]);
  const gear={...c.gear}, locked=[], changes=[];
  let used=equippedGearIds(state);
  const counts=new Map();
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
    // Bounded exact stat evaluation; the top pieces are selected using this role’s
    // approximate weights, then checked with real derived stats and set gates.
    const shortlisted=[...comparable.filter(x=>x.fit===2).slice(0,SHORTLIST), ...comparable.filter(x=>x.fit===1).slice(0,SHORTLIST)];
    let winner=null, best=score(before,role);
    for(const {i,item,fit} of shortlisted) {
      if(winner&&fit<winner.fit)break;
      const candidate={...c,gear:{...gear,[slot]:i}};
      const next=stats(candidate), value=score(next,role);
      if(value<=best+EPSILON)continue;
      if(currentSets.length&&!currentSets.every(set=>activeGearSets(candidate).some(x=>x.id===set.id)))continue;
      if(!currentCombos.every(combo=>activeCardCombos(candidate).some(x=>x.id===combo.id)))continue;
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
  // A partial set can look like a sidegrade slot-by-slot. Evaluate complete set
  // loadouts as a unit so Auto Gear does not dismantle a farmed set for tiny
  // individual upgrades.
  let setWinner=null,setBest=score(before,role);
  for(const set of ALL_GEAR_SETS){
    if(set.slots.length<2||!set.items.every(id=>canEquipGear(c.job,id,c.level)))continue;
    const candidateGear={...gear},candidateUsed=new Set(used),originalSets=activeGearSets({...c,gear});
    const candidateChanges=[];
    let complete=true;
    for(const slot of set.slots){
      const current=candidateGear[slot];
      if(current&&set.items.includes(gearSetPieceId(gearItemFor(current))))continue;
      const choices=inventory.filter(instance=>{
        if(!instance.uid||candidateUsed.has(instance.uid)||gearSaleLocked(instance))return false;
        const item=GEAR_ITEMS[instance.itemId];
        return item&&set.items.includes(gearSetPieceId(item))&&gearFitsSlot(item,slot)&&canEquipGear(c.job,instance.itemId,c.level);
      }).sort((a,b)=>rawRank(b,GEAR_ITEMS[b.itemId],role,refineBonuses,slot)-rawRank(a,GEAR_ITEMS[a.itemId],role,refineBonuses,slot));
      const choice=choices[0];
      if(!choice){complete=false;break;}
      candidateGear[slot]=choice;candidateUsed.add(choice.uid);
      candidateChanges.push({slot,before:current||null,after:choice,reason:`Completes ${set.name}`});
    }
    if(!complete)continue;
    const candidate={...c,gear:candidateGear},nextSets=activeGearSets(candidate),originalCombos=activeCardCombos({...c,gear});
    if(!nextSets.some(entry=>entry.id===set.id))continue;
    const currentSets=activeGearSets({...c,gear});
    if(!originalSets.every(entry=>nextSets.some(next=>next.id===entry.id)))continue;
    if(!originalCombos.every(combo=>activeCardCombos(candidate).some(next=>next.id===combo.id)))continue;
    const next=stats(candidate),value=score(next,role);
    if(value>setBest+EPSILON){setWinner={gear:candidateGear,used:candidateUsed,changes:candidateChanges,next};setBest=value;}
  }
  if(setWinner){
    for(const change of setWinner.changes){
      const existing=changes.find(entry=>entry.slot===change.slot);
      if(existing)Object.assign(existing,change);else changes.push(change);
      gear[change.slot]=change.after;setWinner.used.add(change.after.uid);
    }
    used=setWinner.used;before=setWinner.next;
  }
  const key=JSON.stringify([logicMark(c),changes.map(x=>[x.slot,instanceMark(x.after)])]);
  return {key,build,role,changes,locked,before:baseline,after:before};
}
