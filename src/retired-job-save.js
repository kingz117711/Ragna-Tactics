// Import keys for old saves only. They are not classes or skills in the game catalog.
import {canLearnSkill, characterGearSlots, defaultBuild, defaultSkills, GEAR_ITEMS, gearFitsSlot, isActiveSkill, isBuffSkill, skillMaxRank} from './data.js';
import {canEquipGear,stats} from './sim.js';

const LEGACY_JOBS = Object.freeze({doram:'acolyte',spiritHandler:'priest'});
const LEGACY_SKILLS = new Set(['doram_bite','doram_heal','doram_tail','doram_silvervine','sh_beast','sh_mend']);
const record = value => value && typeof value==='object' && !Array.isArray(value);
const legacySkill = id => LEGACY_SKILLS.has(id);

function stripLegacySlots(c) {
  if(record(c.skills))for(const id of LEGACY_SKILLS)delete c.skills[id];
  if(legacySkill(c.activeSkill))c.activeSkill=undefined;
  for(const key of ['activeSkills','autoBuffs'])if(Array.isArray(c[key]))c[key]=c[key].filter(id=>!legacySkill(id));
  if(Array.isArray(c.manualHotbar))c.manualHotbar=c.manualHotbar.map(id=>legacySkill(id)?null:id);
  if(record(c.skillTimers))for(const id of LEGACY_SKILLS)delete c.skillTimers[id];
  if(legacySkill(c.cast?.skillId))c.cast=null;
}

export function importRetiredJob(c, returnedGear) {
  const job=Object.hasOwn(LEGACY_JOBS,c.job)?LEGACY_JOBS[c.job]:null;
  stripLegacySlots(c);
  if(!job)return false;
  // The source and replacement tiers use the same Job EXP curves and caps.
  // Keep Base/Job levels, EXP, stats, identity, currency and learned shared ranks.
  c.job=job;c.buildId=defaultBuild(job);
  if(record(c.skills)) {
    c.skills=Object.fromEntries(Object.entries(c.skills).filter(([id,rank])=>
      canLearnSkill(job,id)&&Number.isInteger(rank)&&rank>0&&rank<=skillMaxRank(id)));
    if(!Object.keys(c.skills).some(isActiveSkill)) {
      const starter=defaultSkills(job);
      if(starter.activeSkill)c.skills[starter.activeSkill]=1;
    }
    const active=Array.isArray(c.activeSkills)?c.activeSkills.filter(id=>c.skills[id]&&isActiveSkill(id)):[];
    c.activeSkills=active.length?active:Object.keys(c.skills).filter(isActiveSkill).slice(0,1);
    c.activeSkill=c.activeSkills[0]??null;
    const learned=Object.values(c.skills).reduce((n,r)=>n+r,0);
    c.skillPointCarry=Math.min(learned,Number.isInteger(c.skillPointCarry)?Math.max(0,c.skillPointCarry):0);
    if(Array.isArray(c.autoBuffs))c.autoBuffs=c.autoBuffs.filter(id=>c.skills[id]&&isBuffSkill(id));
  }
  delete c.element;delete c.autoSkillTraining;delete c.manualHotbar;delete c.supportId;
  c.skillTimers={};c.cast=null;c.summon=null;c.buffTimer=0;c.buffAtk=0;
  // Move incompatible equipped items back to the bag, keeping the full item
  // record. The bag validator still checks its UID, locks, cards and affixes.
  if(record(c.gear))for(const [slot,saved] of Object.entries(c.gear)){
    const itemId=typeof saved==='string'?saved:saved?.itemId;
    if(!Object.hasOwn(GEAR_ITEMS,itemId)||!gearFitsSlot(GEAR_ITEMS[itemId],slot))continue;
    if(Object.hasOwn(characterGearSlots(job),slot)&&canEquipGear(job,itemId,c.level))continue;
    returnedGear.push(typeof saved==='string'?{uid:`legacy_${c.id}_${slot}`,itemId,refine:0,affixes:[]}:saved);
    delete c.gear[slot];
  }
  // A former combat rotation cannot run during catch-up. Recover at camp.
  Object.assign(c,{mapId:null,order:'farm',targetId:null,destination:null,stance:'idle',x:0,y:0,home:{x:0,y:0}});
  delete c.basicCadenceTargetId;
  if(Number.isFinite(c.hp))c.status=c.hp>0?'camp':'down';
  if(Number.isFinite(c.level)&&Number.isFinite(c.hp)&&Number.isFinite(c.sp)&&record(c.gear)){
    const vitals=stats(c);
    c.hp=Math.min(c.hp,vitals.hp);c.sp=Math.min(c.sp,vitals.sp);
  }
  return true;
}
