import {savedBagItemLimit,fitsSavedGearBag} from './bag-budget.js';
import {MAX_ADVENTURE_NUMBER} from './tavern-adventure-ids.js';
import {hasJobCatchUp,CATCH_UP_ENVELOPE_VERSION} from './job-catch-up-protocol.js';
import {TAVERN_STATE_VERSION,TAVERN_GUEST_LIMIT,hasTavernState,validTavernState,ownedRoster} from './tavern-save-protocol.js';
import {validCatchUpLedger} from './job-catch-up.js';
import {isRoutineSpDamageSkill} from './skillcore.js';
import {validSkillRefund} from './skill-refund.js';
import {fieldVariantFloor} from './field-route-balance.js';
import {stagedFieldLedger} from './field-card-earnings.js';
import {fieldEnchantLedger} from './field-enchant-dust.js';
import {validGearEnchantSave} from './gear-enchant-save.js';
import {ENCHANT_MATERIAL} from './gear-enchant-rules.js';
import {validExpandedSkillShape} from './skill-rank-save-protocol.js';
import {mvpTierProfile} from './field-mvp-tier-tuning.js';
import {isThanatosPilot,vitalityScale,JOB_VITALITY_ENABLED} from './combat-vitality-rollout.js';
import {importRetiredJob} from './retired-job-save.js';
import {CARRY_LIMIT,SUPPLY_STOCK_LIMIT,SUPPLY_CATALOG,POTION_IDS,cleanPotionPriority,validTravelPack} from './travel-supplies.js';
import {autoSkillEnabled} from './skill-training.js';
import {legacyTrainingPreset} from './skill-build-cards.js';
import {encodeSaveEnvelope} from './save-envelope.js';
import {sanitizedMaterialAutoSale} from './material-auto-sell.js';
import {sanitizedAutoSale} from './trade-in.js';
import {validateCardAlbum, syncCardAlbum} from './card-album.js';
import {MAX_CARD_STARS, validCardStars, addLooseCard} from './card-stars.js';
import {characterGearSlots,dualDaggersEquipped,OFFHAND_DAGGER_SLOT,shieldEquipBlock,gearItemFor,assassinBowBlocked} from './data.js';
import { COMBAT_NUMBER_REVISION, combatNumberScaleFor, baselineMonsterMaxHp, usesFieldCombatWireHp, isGloomMvp, BASE_TEMPO_REVISION, previousTempoBaseNeed } from './data.js';
import {validHair,savedAppearance} from './wardrobe.js';
import {manualHotbarSlots} from './manual-hotbar.js';
import {MINIBOSS_RESPAWN_SECONDS} from './field-respawn.js';
import {areaSlotPoint,huntSlotCount,mapMonsterLimit} from './hunt-density.js';
import {NATIVE_SECTION_SAVE_VERSION,isNativeSection,migrateNativeSections} from './native-section-save.js';
import {AUTHORED_WORLD_SCALE,AUTHORED_WORLD_SCALE_VERSION,scalePoint} from './authored-scale.js';
import {runtimeImportedFields as importedFields, NATIVE_WORLD_EXPANSION, NATIVE_WORLD_SCALE_VERSION, NATIVE_WORLD_V1_UPGRADE} from './native-world-scale.js';
import { MVP_RESPAWN_MAX_SECONDS, FIELD_MVP_IDS, fieldMvpForMap, fieldMvpTelegraphShape } from './field-mvp.js';
import { fieldMvpLedgerIsSane } from './field-mvp-rewards.js';
import { FIELD_MVP_PHASES } from './field-mvp-lifecycle.js';
import { FIELD_MINIBOSS_REPLACEMENTS, RETIRED_FIELD_MINIBOSSES } from './field-minibosses.js';
import {snapToFloor} from './dungeon-navigation.js';
import { validAutoTarget, FIELD_SKILL_ALIASES, EXPANSION_MAP_IDS, FIELD_SKILLS, fieldSkillAvailable, SKILLS, canLearnSkill, skillMaxRank, learnedRank, signatureSkillId, defaultSkills, inheritedSkillPointCredit, prereqMet, ACTIVE_SLOTS, BUFF_SLOTS, isActiveSkill, isBuffSkill, combatJob, classBuilds, defaultBuild, gearKey, gearVariant, REFINEMENT, ORE_INFO, ELEMENTS, BOUNTIES, ATTRIBUTES, ATTRIBUTE_CAP, MAX_BASE_LEVEL, baseNeed, jobNeed, checkpointJobNeed, legacyBaseNeed, legacyJobNeed, CARDS, MONSTERS, REGULAR_COMBAT_REVISION, priorMonsterMaxHp, monsterMaxHp, FIELD_MONSTER_TUNING, ELITE_HP_MULT, HUNT_RADII, MAX_AUTO_BATTLE_RADIUS, VERSION, MAPS, mapBounds, JOBS, EQUIPMENT, GEAR_ITEMS, GEAR_AFFIXES, GEAR_SLOTS, gearFitsSlot, ITEMS, TACTICS, TACTIC_PRESETS, TARGET_PREFS, STATUS } from './data.js';
import { canEquipGear, manualSkillAim, availablePoints, stats, populateField, ensureFieldPopulation, ensureHuntDensity, ensureTripleDensity, ensureAreaDensity, areaMobDefaults, createGame, advanceExpeditionGoals, withdrawDisabledFieldMvps, ACHIEVEMENTS, CHAT_CHANNELS, CHAT_MAX_LENGTH, CHAT_HISTORY, ensureRecords, FIELD_AUTO_REVIVE_DELAY } from './sim.js';
import { PET_GRADES, PET_SPECIES } from './pets.js';
const ACHIEVEMENT_IDS = ACHIEVEMENTS.map(a => a.id);
const validPet = pet => valid(pet && typeof pet === 'object' && typeof pet.uid === 'string' && /^p\d+$/.test(pet.uid) && PET_GRADES.includes(pet.grade) && PET_SPECIES.includes(pet.species));

export const SAVE_KEY = 'ragna-tactics:save:v1';
export const BACKUP_KEY = 'ragna-tactics:backup:v1';
// Visible autosave cadence. Safety saves still happen on every accepted
// command and on hide/close; this interval only drives the periodic save
// (and the cloud sync that rides on it).
export const AUTOSAVE_INTERVAL_MS = 60_000;
export const MAX_GUILD_SLOTS = 3;
// Slot-aware keys. Slot 1 of the synthetic test session (profile id
// "guest", see auth.js testSession) keeps the legacy keys above so old
// saves, exports and browser tests keep working; every other
// profile/slot gets its own pair. Profile ids are the lower-cased
// username (see auth.js), already restricted to [a-z0-9_-].
export function saveKeysFor(profileId, slot) {
  const id = String(profileId || 'guest').toLowerCase();
  const n = Number.isInteger(slot) ? slot : 1;
  if (id === 'guest' && n === 1) return { saveKey: SAVE_KEY, backupKey: BACKUP_KEY };
  return { saveKey: `ragna-tactics:save:v1:${id}:${n}`, backupKey: `ragna-tactics:backup:v1:${id}:${n}` };
}
// Copy a legacy save into a profile slot's keys when the slot is still
// empty. Returns true when a copy was made. Never overwrites an existing
// slot save and never deletes the legacy copy.
export function migrateLegacySave(storage, profileId, slot = 1) {
  try {
    const { saveKey, backupKey } = saveKeysFor(profileId, slot);
    if (saveKey === SAVE_KEY) return false;
    if (storage.getItem(saveKey)) return false;
    const legacy = storage.getItem(SAVE_KEY);
    if (!legacy) return false;
    storage.setItem(saveKey, legacy);
    const legacyBackup = storage.getItem(BACKUP_KEY);
    if (legacyBackup && !storage.getItem(backupKey)) storage.setItem(backupKey, legacyBackup);
    return true;
  } catch { return false; }
}
const finite = (v, low = 0, high = 1e12) => typeof v === 'number' && Number.isFinite(v) && v >= low && v <= high;
const text = (v, max = 100) => typeof v === 'string' && v.length <= max;
// Returning characters retain their last field coordinates until redeployment.
const lastFieldBounds={x:Math.max(...Object.values(MAPS).map(m=>m.bounds.x)),y:Math.max(...Object.values(MAPS).map(m=>m.bounds.y))};
const coordinate = (v, bounds) => v && finite(v.x, -(bounds?.x ?? 30), bounds?.x ?? 30) && finite(v.y, -(bounds?.y ?? 30), bounds?.y ?? 30);
const own = (o, key) => typeof key === 'string' && Object.hasOwn(o, key);
const valid = condition => { if (!condition) throw new Error('This save is invalid or uses an unsupported format.'); };
function validateRankedSockets(instance) {
  if (instance.cardStars === undefined) return;
  valid(Array.isArray(instance.cardStars) && Array.isArray(instance.cards)
    && instance.cardStars.length === instance.cards.length && instance.cardStars.every(validCardStars));
}

// Specific IDs from older catalogs; unknown skill IDs still invalidate a save.
const RETIRED_NOVICE_RANKS=Object.freeze({novice_sword:5,novice_guard:5,play_dead:1});
const RETIRED_NOVICE_CASTS=new Set(['Novice Swordplay','Novice Guard','Play Dead']);
function clearRetiredNoviceSkills(c) {
  let removed=0;
  for(const [id,cap] of Object.entries(RETIRED_NOVICE_RANKS)){
    if(own(c.skills,id)){
      const rank=c.skills[id];
      if(Number.isInteger(rank)&&rank>0&&rank<=cap)removed+=rank;
      delete c.skills[id];
    }
    if(c.skillTimers&&typeof c.skillTimers==='object')delete c.skillTimers[id];
  }
  // Novice ranks were paid from their job's total. Promoted characters may
  // already have used carried credit for the same ranks: remove that credit
  // first rather than duplicating points. Loading again has nothing to refund.
  if(removed&&Number.isInteger(c.skillPointCarry)){
    c.skillPointCarry=c.job==='novice'?0:Math.max(0,c.skillPointCarry-removed);
  }
  if(own(RETIRED_NOVICE_RANKS,c.activeSkill))c.activeSkill=undefined;
  if(c.cast&&(own(RETIRED_NOVICE_RANKS,c.cast.skillId)||RETIRED_NOVICE_CASTS.has(c.cast.skill)))c.cast=null;
}

export function validateState(s, migration = null) {
  valid(s && (s.version === VERSION || s.version === TAVERN_STATE_VERSION) && s.ownerId === 'local-player');
  valid(Number.isInteger(s.seed) && finite(s.seed, 0, 4294967295) && finite(s.time) && Number.isSafeInteger(s.nextId) && s.nextId > 0);
  valid(Array.isArray(s.characters) && s.characters.length >= 1 && s.characters.length <= 5);
  // The Tavern moves saves to state v2 the first time a guest is stored. A v1
  // save must not carry guests and a v2 save must carry a valid Tavern, so an
  // older reader (which only accepts v1) can never load one and drop them.
  if (hasTavernState(s)) {
    valid(s.version === TAVERN_STATE_VERSION && validTavernState(s.tavern));
    const last=s.tavern.lastAdventurerNumber;
    valid(last===undefined || (Number.isInteger(last)&&last>=1&&last<=MAX_ADVENTURE_NUMBER));
    // Stored adventurers are detached from live parties; repair rather than
    // reject if a stale reference survived an older client round-trip.
    for (const guest of s.tavern.guests) {
      valid(guest && typeof guest === 'object');
      if (guest.partyId !== undefined && guest.partyId !== null) guest.partyId = null;
      delete guest.supportId;
    }
    // A stored adventurer can never lead a live party; repair the reference the
    // same way store-time cleanParties does, before party validation runs.
    for (const p of s.parties) {
      const members = s.characters.filter(v => v.partyId === p.id);
      if (!members.length) p.leaderId = null;
      else if (!members.some(v => v.id === p.leaderId)) p.leaderId = members[0].id;
    }
  } else valid(s.version !== TAVERN_STATE_VERSION);
  // Older saves held one contract in s.bounty; move it into the list of up to three.
  if (s.bounties === undefined) { s.bounties = s.bounty ? [s.bounty] : []; }
  delete s.bounty;
  valid(Array.isArray(s.bounties) && s.bounties.length <= 3 && new Set(s.bounties.map(b => b.id)).size === s.bounties.length);
  for (const contract of s.bounties) valid(own(BOUNTIES, contract.id) && Number.isInteger(contract.kills) && finite(contract.kills, 0, BOUNTIES[contract.id].count));
  valid(s.progressionVersion === undefined || s.progressionVersion === 1);
  const migrateProgression = s.progressionVersion === undefined;
  valid(s.baseTempoRevision === undefined || s.baseTempoRevision === BASE_TEMPO_REVISION);
  const migrateBaseTempo = s.baseTempoRevision === undefined;
  valid(s.fieldMinibossVersion === undefined || s.fieldMinibossVersion === 1);
  const migrateFieldMinibosses = s.fieldMinibossVersion === undefined;
  const ids = new Set(), gearInstanceIds = new Set(), returnedGear=[], returnedRelicCards=[];
  // These IDs are retired only in the old single relic slot and its stock.
  // The ordinary Guard shield deliberately keeps the same ID in GEAR_ITEMS.
  const retiredRelic = id => id === 'iron' || id === 'guard';
  for (const c of [...s.characters, ...(hasTavernState(s) ? s.tavern.guests : [])]) {
    valid(c && /^c[1-9]\d{0,3}$/.test(c.id) && !ids.has(c.id)); ids.add(c.id);
    valid(c.ownerId === s.ownerId && text(c.name, 20) && c.name.trim().length && ['m', 'f'].includes(c.sex));
    if(importRetiredJob(c,returnedGear)&&migration)migration.retiredJobs=(migration.retiredJobs||0)+1;
    if (retiredRelic(c.equipment)) {
      const stars=c.cardStars??0;
      valid(c.refine===undefined || (Number.isInteger(c.refine) && finite(c.refine,0,REFINEMENT.length-1)));
      valid(validCardStars(stars) && (c.card==null ? !stars : own(CARDS,c.card)));
      if (c.card) returnedRelicCards.push([c.card,stars,1]);
      c.equipment='training'; c.card=null; c.refine=0; delete c.cardStars;
    }
    valid(own(JOBS, c.job) && own(EQUIPMENT, c.equipment) && own(TACTICS, c.tactic));
    valid(c.element === undefined || (own(ELEMENTS,c.element) && own(ELEMENTS[c.element],combatJob(c.job))));
    if(c.gear===undefined)c.gear={};
    valid(c.gear&&typeof c.gear==='object'&&!Array.isArray(c.gear));
    for(const [slot,saved] of Object.entries(c.gear)){
      valid(own(characterGearSlots(c.job),slot));
      if(typeof saved==='string')c.gear[slot]={uid:`legacy_${c.id}_${slot}`,itemId:saved,refine:0,affixes:[]};
      const instance=c.gear[slot],item=GEAR_ITEMS[instance?.itemId];
      valid(item&&gearFitsSlot(item,slot)&&typeof instance.uid==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(instance.uid)&&!gearInstanceIds.has(instance.uid));
      gearInstanceIds.add(instance.uid);instance.refine??=0;instance.affixes??=[];
      valid(instance.saleLocked === undefined || typeof instance.saleLocked === 'boolean');
      valid(Number.isInteger(instance.refine)&&finite(instance.refine,0,20)&&(instance.refine===0||item.refineable));
      valid(Array.isArray(instance.affixes)&&instance.affixes.length<=3);
      valid(instance.cards === undefined || (Array.isArray(instance.cards) && instance.cards.length <= item.slots && instance.cards.every(id=>own(CARDS,id))));
      validateRankedSockets(instance);
      if(Object.hasOwn(instance,'enchant'))valid(!instance.affixes.length&&validGearEnchantSave(item,instance.enchant));
      const seenAffixes=new Set();
      for(const affix of instance.affixes){
        valid(affix&&own(GEAR_AFFIXES,affix.id)&&!seenAffixes.has(affix.id)&&GEAR_AFFIXES[affix.id].slots.includes(item.slot));seenAffixes.add(affix.id);
        valid(Number.isInteger(affix.value)&&finite(affix.value,GEAR_AFFIXES[affix.id].min,GEAR_AFFIXES[affix.id].max));
      }
    }
    // Return the validated original copy from the old inherited bow policy.
    if(assassinBowBlocked(c.job,gearItemFor(c.gear.weapon))){
      returnedGear.push(c.gear.weapon);
      gearInstanceIds.delete(c.gear.weapon.uid);
      delete c.gear.weapon;
    }
    if(c.gear.shield&&shieldEquipBlock(c)){
      // These combinations were previously legal. Move the validated exact
      // instance instead of dropping, selling or fabricating replacement gear.
      returnedGear.push(c.gear.shield);
      gearInstanceIds.delete(c.gear.shield.uid);
      delete c.gear.shield;
    }
    if(c.gear.offhand){
      valid(dualDaggersEquipped(c));
      for(const slot of ['weapon',OFFHAND_DAGGER_SLOT])valid(canEquipGear(c.job,c.gear[slot].itemId,c.level));
    }
    if (c.techniques !== undefined) {
      const {ranks,slots,timers} = c.techniques || {};
      valid(ranks && typeof ranks === 'object' && !Array.isArray(ranks));
      // Older v1 guilds saved the short field-technique IDs in all three records.
      // Migrate together so equipped skills and their remaining cooldown stay paired.
      if (Array.isArray(slots) && timers && typeof timers === 'object') {
        for (const [legacy,id] of Object.entries(FIELD_SKILL_ALIASES)) {
          if (!own(FIELD_SKILLS,id) || !own(ranks,legacy)) continue;
          valid(Number.isInteger(ranks[legacy]) && finite(ranks[legacy],1,FIELD_SKILLS[id].levels.length));
          ranks[id] = Math.max(ranks[legacy],ranks[id] ?? 0);
          delete ranks[legacy];
          for (const slot of slots) if (slot?.id === legacy) slot.id = id;
          if (own(timers,legacy)) {
            valid(finite(timers[legacy],0,FIELD_SKILLS[id].time));
            timers[id] = Math.max(timers[legacy],timers[id] ?? 0);
            delete timers[legacy];
          }
        }
      }
      for (const [id,rank] of Object.entries(ranks)) valid(fieldSkillAvailable(c.job,id) && Number.isInteger(rank) && finite(rank,1,FIELD_SKILLS[id].levels.length));
      valid(Array.isArray(slots) && slots.length === 2);
      const equipped = new Set();
      for (const slot of slots) if (slot !== null) {
        valid(slot && own(ranks,slot.id) && !equipped.has(slot.id) && typeof slot.auto === 'boolean');
        equipped.add(slot.id);
      }
      valid(timers && typeof timers === 'object' && !Array.isArray(timers));
      for (const [id,timer] of Object.entries(timers)) valid(own(ranks,id) && finite(timer,0,FIELD_SKILLS[id].time));
    }
    if (c.buildId === undefined) c.buildId = defaultBuild(c.job);
    valid(c.buildId === null || classBuilds(c.job).some(build => build.id === c.buildId));
    if(c.skillTrainingPreset!==undefined&&!legacyTrainingPreset(c.job,c.skillTrainingPreset))delete c.skillTrainingPreset;
    // Schema-v1 saves predate learnable skills: seed the class line's signature
    // skill at rank 1 so every existing adventurer has a usable active skill.
    const hadSkills = c.skills !== undefined;
    if (c.skills === undefined) c.skills = defaultSkills(c.job).skills;
    valid(c.skills && typeof c.skills === 'object' && !Array.isArray(c.skills));
    clearRetiredNoviceSkills(c);
    // Ranks left over from another job line are stale artifacts, not corruption:
    // drop them first so their (possibly impossible) rank never fails the check.
    c.skills = Object.fromEntries(Object.entries(c.skills).filter(([id]) => canLearnSkill(c.job, id) || !Object.hasOwn(SKILLS, id)));
    for (const [id, rank] of Object.entries(c.skills)) {
      // Only a skill this job line teaches can be saved (a foreign id is a
      // different line's artifact and is dropped below); a rank past the cap is
      // corruption in any case.
      if (!Object.hasOwn(SKILLS, id)) { valid(false); continue; }
      valid(Number.isInteger(rank) && finite(rank, 1, skillMaxRank(id)));
    }
    // Ranks left over from an earlier job line are stale, like a stale build id:
    // drop them instead of failing the whole save.
    const learned = Object.keys(c.skills).filter(id => canLearnSkill(c.job, id) && learnedRank(c, id) > 0);
    const learnedActives = learned.filter(isActiveSkill);
    c.skills = Object.fromEntries(learned.map(id => [id, learnedRank(c, id)]));
    const ranksSpent=Object.values(c.skills).reduce((sum,rank)=>sum+rank,0);
    if(Number.isInteger(c.skillPointCarry))c.skillPointCarry=Math.max(0,Math.min(ranksSpent,c.skillPointCarry));
    else {
      const inherited=inheritedSkillPointCredit(c);
      if(inherited>0)c.skillPointCarry=inherited;
      else delete c.skillPointCarry; // Leave untouched legacy characters unchanged.
    }
    if(c.skillResetJob!==c.job)delete c.skillResetJob;
    valid(validSkillRefund(c));
    if(Object.hasOwn(c,'jobCatchUp'))valid(validCatchUpLedger(c.job,c.jobCatchUp)&&!c.skillRefundJob);
    const explicitlyCleared = hadSkills && Array.isArray(c.activeSkills) && c.activeSkills.length === 0 && c.activeSkill === null;
    // Slot casts: up to ACTIVE_SLOTS learned active skills fire in order.
    if (c.activeSkills === undefined) {
      const sig = signatureSkillId(c.job);
      c.activeSkills = c.activeSkill && learnedActives.includes(c.activeSkill) ? [c.activeSkill]
        : learnedActives.length ? [sig && learnedActives.includes(sig) ? sig : learnedActives[0]] : [];
    }
    valid(Array.isArray(c.activeSkills) && c.activeSkills.length <= ACTIVE_SLOTS);
    c.activeSkills = [...new Set(c.activeSkills.filter(id => typeof id === 'string' && learnedActives.includes(id)))].slice(0, ACTIVE_SLOTS);
    if (c.activeSkill === undefined) c.activeSkill = c.activeSkills[0] ?? null;
    valid(c.activeSkill === null || Object.hasOwn(SKILLS, c.activeSkill));
    // The cast must be an active skill this adventurer knows; passive or stale
    // skills saved by earlier versions are repaired cleanly unless intentionally cleared.
    if (!explicitlyCleared && (!c.activeSkill || !learnedActives.includes(c.activeSkill))) {
      c.activeSkill = c.activeSkills[0] || learnedActives.slice().sort((a, b) => learnedRank(c, b) - learnedRank(c, a))[0] || null;
    }
    if (c.activeSkill && !c.activeSkills.includes(c.activeSkill)) {
      c.activeSkills = [c.activeSkill, ...c.activeSkills].slice(0, ACTIVE_SLOTS);
    }
    if (c.autoBuffs !== undefined) {
      valid(Array.isArray(c.autoBuffs) && c.autoBuffs.length <= BUFF_SLOTS);
      c.autoBuffs = [...new Set(c.autoBuffs.filter(id => typeof id === 'string' && isBuffSkill(id) && learnedActives.includes(id)))].slice(0, BUFF_SLOTS);
    }
    if (c.autoBuffEnabled !== undefined) valid(typeof c.autoBuffEnabled === 'boolean');
    if(c.appearance!==undefined){
      const original=c.appearance;
      const normalized=savedAppearance(original,JOBS[c.job]?.native);
      // A retired or invalid hairstyle cannot erase independent cosmetics.
      // Keep only the recognized accessory and dye IDs, with default hair.
      if(validHair(original)||normalized.accessories||normalized.outfitDye)c.appearance=normalized;
      else delete c.appearance;
    }
    if(c.manualHotbar!==undefined){
      valid(Array.isArray(c.manualHotbar)&&c.manualHotbar.length===8);
      c.manualHotbar=manualHotbarSlots(c);
    }

    if (c.buffTimer === undefined) c.buffTimer = 0;
    if (c.buffAtk === undefined) c.buffAtk = 0;
    valid(finite(c.buffTimer, 0, 60) && finite(c.buffAtk, 0, 0.5));
    if(c.wargSummoned!==undefined){
      if(c.job!=='ranger'||(!learnedRank(c,'warg_mastery')&&!learnedRank(c,'warg_strike'))||typeof c.wargSummoned!=='boolean')delete c.wargSummoned;
    }
    if(c.rangerUnlimit!==undefined&&(!Number.isFinite(c.rangerUnlimit)||c.rangerUnlimit<=0||c.rangerUnlimit>12||c.job!=='ranger'||!learnedRank(c,'unlimit')||!c.mapId||c.hp<=0))delete c.rangerUnlimit;
    valid(c.manualReviveReadyAt === undefined || finite(c.manualReviveReadyAt));
    // Old downed saves start a fresh timer on the next tick. A stale or invalid
    // optional timer must not discard otherwise valid player progress.
    if (c.autoReviveAt !== undefined && (!c.mapId || c.hp > 0 || !finite(c.autoReviveAt,0,s.time + FIELD_AUTO_REVIVE_DELAY + .001))) delete c.autoReviveAt;
    valid(c.resurrectionReadyAt === undefined || finite(c.resurrectionReadyAt));
    if (c.cast === undefined) c.cast = null;
    valid(c.cast === null || (c.mapId && c.cast && finite(c.cast.remaining, 0, 10) && finite(c.cast.total, 0.01, 10) && text(c.cast.skill, 80) && (c.cast.targetId === null || /^m\d+$/.test(c.cast.targetId))));
    if(c.cast?.kind==='manual-skill'&&c.cast.skillId==='gunslinger_desperado'&&c.cast.targetId!==null) c.cast=null;
    // A queued enemy cast cannot be reinterpreted as a ground or self cast.
    // Drop only the old unpaid wind-up, not the character's saved progress.
    if(c.cast?.kind==='manual-skill'&&typeof c.cast.targetId==='string'&&
      ['magnum_break','ignition_break','raid','meteor_assault_cross','solar_wrath','grand_cross',
        'magnetic_earth','diamond_dust','psychic_wave','severe_rainstorm','kagerou_shuriken','oboro_dance'].includes(c.cast.skillId)) c.cast=null;
    if(c.cast?.kind==='manual-skill'){
      const cast=c.cast, aim=manualSkillAim(c,cast.skillId), bounds=mapBounds(c.mapId);
      valid(cast.mapId===c.mapId && c.order!=='retreat' && cast.remaining<=cast.total &&
        aim && canLearnSkill(c.job,cast.skillId) && learnedRank(c,cast.skillId)>0 && cast.skill===SKILLS[cast.skillId]?.name);
      // Old queued Frost Nova and Rolling Cutter casts stored an enemy ID.
      // They were already caster-centered; keep the wind-up and migrate the aim.
      if(aim==='self'&&['frost_nova','rolling_cutter'].includes(cast.skillId)&&typeof cast.targetId==='string')cast.targetId=null;
      valid(aim==='enemy'?typeof cast.targetId==='string':cast.targetId===null);
      valid(aim==='ally'?typeof cast.allyId==='string'&&/^c[1-9]\d{0,3}$/.test(cast.allyId):cast.allyId===undefined);
      valid(aim==='ground'?cast.point&&finite(cast.point.x,-bounds.x,bounds.x)&&finite(cast.point.y,-bounds.y,bounds.y):cast.point===undefined);
    }else if(c.cast?.kind==='ranger-aimed-bolt'){
      valid(c.job==='ranger'&&learnedRank(c,'aimed_bolt')>0&&c.cast.skill==='Aimed Bolt'&&c.cast.total===1&&c.cast.remaining<=1&&typeof c.cast.targetId==='string');
    }else if (c.cast?.kind !== undefined) valid(c.cast.kind === 'retreat' && c.order === 'retreat' && c.cast.targetId === null && c.cast.skill === 'Return to town');
    if(c.cast?.spAssistSkillId!==undefined){
      const cast=c.cast,id=cast.spAssistSkillId;
      const def=typeof id==='string'&&own(SKILLS,id)?SKILLS[id]:null;
      // The saved windup binds an attack, never an inventory debit. Cancel a
      // stale or invalid marker rather than failing the player's whole save.
      if(!def||!isRoutineSpDamageSkill(def)||!canLearnSkill(c.job,id)||!learnedRank(c,id)||
         cast.skill!==def.name||typeof cast.targetId!=='string'||cast.remaining>cast.total||
         (id==='aimed_bolt'?cast.kind!=='ranger-aimed-bolt':cast.kind!==undefined)) c.cast=null;
    }
    valid(c.refine === undefined || (Number.isInteger(c.refine) && finite(c.refine,0,REFINEMENT.length-1) && (!c.refine || c.equipment !== 'training')));
    valid(c.card == null || (c.equipment !== 'training' && own(CARDS, c.card)));
    valid(c.cardStars === undefined || (own(CARDS,c.card) && validCardStars(c.cardStars)));
    // Schema-v1 saves predate per-character tactics; derive their settings from the saved preset.
    c.tactics = { ...TACTIC_PRESETS[c.tactic], ...(c.tactics || {}) };
    // Migrate the retired safety retreat and preserve any existing marked hunt radius.
    if (c.autoSupply !== undefined) {
      valid(c.autoSupply && typeof c.autoSupply === 'object' && !Array.isArray(c.autoSupply));
      for (const [effect,id] of Object.entries(c.autoSupply))
        valid(['move','haste','weapon'].includes(effect) && SUPPLY_CATALOG[id]?.effect === effect);
    }
    if (c.autoSupplyMode !== undefined) {
      valid(c.autoSupplyMode && typeof c.autoSupplyMode === 'object' && !Array.isArray(c.autoSupplyMode));
      for (const [effect,mode] of Object.entries(c.autoSupplyMode)) valid(['move','haste','weapon'].includes(effect) && ['packed','shared'].includes(mode));
    }
    if (c.autoBattle === undefined) {
      c.autoBattle = { enabled:true, target:'all', radius:c.farmRadius || 32, wholeMap:false };
      c.tactics.retreatAt = 0;
    }
    c.tactics.spPotionAt ??= 0;
    valid(c.autoBattle && typeof c.autoBattle === 'object' && !Array.isArray(c.autoBattle));
    if (c.autoBattle.standing === undefined) c.autoBattle.standing = false;
    valid(typeof c.autoBattle.standing === 'boolean');
    if (c.autoBattle.skillsOnly === undefined) c.autoBattle.skillsOnly = false;
    valid(typeof c.autoBattle.skillsOnly === 'boolean');
    valid(typeof c.autoBattle.enabled === 'boolean' && typeof c.autoBattle.wholeMap === 'boolean');
    valid(Number.isInteger(c.autoBattle.radius) && finite(c.autoBattle.radius, 3, MAX_AUTO_BATTLE_RADIUS));
    // Retired miniboss filters must remain usable, including undeployed characters.
    if (migrateFieldMinibosses && typeof c.autoBattle.target === 'string') {
      const elite = c.autoBattle.target.startsWith('elite:');
      const kind = elite ? c.autoBattle.target.slice(6) : c.autoBattle.target;
      const replacement = Object.values(FIELD_MINIBOSS_REPLACEMENTS).find(r => r.previous === kind);
      if (replacement && !validAutoTarget(c.autoBattle.target)) c.autoBattle.target = (elite ? 'elite:' : '') + replacement.kind;
    }
    // A variant retired because an MVP reclaimed its field can no longer be
    // farmed anywhere, so a save naming it as an auto-target is reset rather
    // than rejected. A filter is a re-settable preference, not earned progress,
    // and no other target is substituted behind the player's back.
    if (!validAutoTarget(c.autoBattle.target)) {
      const retiredMatch = c.autoBattle.target.startsWith('elite:')
        ? c.autoBattle.target.slice(6) : c.autoBattle.target;
      if (Object.values(RETIRED_FIELD_MINIBOSSES).some(r => r.kind === retiredMatch)) {
        // Falls back to unfiltered rather than keeping an impossible filter, so
        // the character keeps farming this field instead of standing idle.
        c.autoBattle.target = 'all';
      }
    }
    valid(validAutoTarget(c.autoBattle.target));
    valid(typeof c.tactics.autoSkill === 'boolean');
    for (const key of ['healAt', 'potionAt', 'spPotionAt', 'retreatAt']) valid(finite(c.tactics[key], 0, 0.95));
    valid(own(TARGET_PREFS, c.tactics.targetPref));
    valid(c.mapId === null || (own(MAPS, c.mapId) && !MAPS[c.mapId].towerInstance));
    const field = c.mapId ? mapBounds(c.mapId) : lastFieldBounds;
    valid(c.partyId === null || /^p\d+$/.test(c.partyId));
    if(c.autoSkillTraining!==undefined&&!autoSkillEnabled(c))delete c.autoSkillTraining;
    valid(Number.isInteger(c.level) && finite(c.level, 1, MAX_BASE_LEVEL) && Number.isInteger(c.jobLevel) && finite(c.jobLevel, 1, JOBS[c.job].jobLevelCap || (c.job === 'novice' ? 10 : 50)));
    valid(coordinate(c, field) && coordinate(c.home, field) && (c.destination === null || coordinate(c.destination, field)));
    valid(c.farmRadius === undefined || HUNT_RADII.includes(c.farmRadius));
    valid(c.farmCenter === undefined || coordinate(c.farmCenter, field));
    valid(['farm', 'move', 'hold', 'focus', 'retreat'].includes(c.order));
    valid(['camp', 'down', 'farming', 'fighting', 'moving', 'holding', 'searching', 'retreating'].includes(c.status));
    valid(['balanced', 'experience', 'materials'].includes(c.assignment));
    valid(c.targetId === null || /^m\d+$/.test(c.targetId));
    valid(['idle', 'walk', 'attack'].includes(c.stance) && Number.isInteger(c.direction) && finite(c.direction, 0, 7));
    for (const key of ['exp', 'jobExp', 'hp', 'sp', 'cooldown', 'attackTimer', 'attackFlash', 'potions', 'kills', 'earned']) valid(finite(c[key]));
    if (c.basicCadenceTargetId !== undefined &&
      (!c.mapId || c.hp <= 0 || !(c.attackTimer > 0) || typeof c.basicCadenceTargetId !== 'string' ||
        !/^m\d+$/.test(c.basicCadenceTargetId))) delete c.basicCadenceTargetId;
    if (migrateProgression) {
      c.exp = Math.min(1, c.exp / legacyBaseNeed(c.level)) * baseNeed(c.level);
      c.jobExp = Math.min(1, c.jobExp / legacyJobNeed(c.jobLevel)) * checkpointJobNeed(c.jobLevel, c.job);
    } else if (migrateBaseTempo && c.level < MAX_BASE_LEVEL) {
      const previous = previousTempoBaseNeed(c.level), next = baseNeed(c.level);
      // Keep the same fraction without erasing levels or affecting Job EXP.
      if (previous !== next) c.exp *= next / previous;
    }
    const savedJobThreshold=checkpointJobNeed(c.jobLevel,c.job), currentJobThreshold=jobNeed(c.jobLevel,c.job);
    if(savedJobThreshold!==currentJobThreshold)c.jobExp=c.jobExp*currentJobThreshold/savedJobThreshold;
    if (c.attributes !== undefined) {
      valid(c.attributes && typeof c.attributes === 'object' && !Array.isArray(c.attributes));
      for (const [id, count] of Object.entries(c.attributes)) valid(own(ATTRIBUTES,id) && Number.isInteger(count) && finite(count,0,ATTRIBUTE_CAP));
      valid(availablePoints(c) >= 0);
    }
    if(c.potionPriority!==undefined) {
      const cleaned=cleanPotionPriority(c.potionPriority);
      if(Object.keys(cleaned).length)c.potionPriority=cleaned;else delete c.potionPriority;
    }
    if(c.supplies!==undefined) {
      valid(c.supplies&&typeof c.supplies==='object'&&!Array.isArray(c.supplies));
      for(const [item,count] of Object.entries(c.supplies))valid(item!=='red_potion'&&POTION_IDS.includes(item)&&Number.isSafeInteger(count)&&finite(count,1,CARRY_LIMIT));
    }
    if(c.travelPack!==undefined){
      valid(validTravelPack(c));
    }
    if(c.supplyBuffs!==undefined) {
      valid(c.supplyBuffs&&typeof c.supplyBuffs==='object'&&!Array.isArray(c.supplyBuffs));
      for(const [effect,buff] of Object.entries(c.supplyBuffs)) {
        const product=Object.hasOwn(SUPPLY_CATALOG,buff?.item)?SUPPLY_CATALOG[buff.item]:null;
        valid(product?.seconds&&product.effect===effect&&finite(buff.remaining,0,product.seconds));
      }
    }
    const maxSt = stats(c, {legacyVitals:JOB_VITALITY_ENABLED});
    valid(c.hp <= Math.max(30000, (maxSt.hp/vitalityScale(c)) * 2) && c.sp <= Math.max(12000, maxSt.sp * 2) && c.potions <= 1000);
  }
  if (migrateProgression) s.progressionVersion = 1;
  s.baseTempoRevision = BASE_TEMPO_REVISION;
  // Parties persist until disbanded, so an emptied party (no leader) is a valid record.
  valid(Array.isArray(s.parties) && s.parties.length <= 5);
  const parties = new Set();
  for (const p of s.parties) {
    valid(/^p\d+$/.test(p.id) && !parties.has(p.id) && text(p.name)); parties.add(p.id);
    const members = s.characters.filter(c => c.partyId === p.id).length;
    valid(members <= 5 && (members === 0 ? p.leaderId === null : ids.has(p.leaderId) && s.characters.find(c => c.id === p.leaderId).partyId === p.id));
  }
  for (const c of s.characters) {
    valid(!c.partyId || parties.has(c.partyId));
    valid(c.supportId === undefined || (ids.has(c.supportId) && c.supportId !== c.id));
  }
  valid(s.bossBalanceVersion === undefined || s.bossBalanceVersion === 1);
  const oldBossMax = { baphomet:2400, phreeoni:5100, thanatos:11990, eremesMvp:14250 };
  const migrateBossBalance = s.bossBalanceVersion === undefined;
  valid(s.fieldBalanceVersion === undefined || [1, 2].includes(s.fieldBalanceVersion));
  const migrateFieldBalance = s.fieldBalanceVersion === undefined;
  const migrateSpeciesTuning = s.fieldBalanceVersion === 1;
  valid(s.regularCombatRevision === undefined || s.regularCombatRevision === REGULAR_COMBAT_REVISION);
  const migrateRegularCombat = s.regularCombatRevision === undefined;
  valid(s.combatNumberRevision === undefined || s.combatNumberRevision === 1 || s.combatNumberRevision === COMBAT_NUMBER_REVISION);
  const migrateCombatNumbers = s.combatNumberRevision !== COMBAT_NUMBER_REVISION;
  const hpForRevision = enemy=>baselineMonsterMaxHp(enemy)*combatNumberScaleFor(s.combatNumberRevision);
  const monsterIds = new Set();
  for (const key of Object.keys(MAPS)) {
    if (['morroc','lair','payon',...EXPANSION_MAP_IDS].includes(key) && s.maps && !Object.hasOwn(s.maps, key)) continue;
    const m = s.maps?.[key]; valid(m && m.id === key && Array.isArray(m.monsters) && m.monsters.length <= mapMonsterLimit(key));
    valid(finite(m.bossTimer, -1, 100) && typeof m.bossDefeated === 'boolean');
    if (m.mvpDefeatCount !== undefined) valid((MAPS[key].boss || fieldMvpForMap(key)) &&
      Number.isSafeInteger(m.mvpDefeatCount) && m.mvpDefeatCount>0);
    if (m.bossFirstClear !== undefined) valid(MAPS[key].boss && m.bossFirstClear===true);
    if (m.bossRespawnRemaining !== undefined) valid(MAPS[key].boss && m.bossDefeated &&
      m.bossFirstClear===true && finite(m.bossRespawnRemaining,0,MVP_RESPAWN_MAX_SECONDS));
    // Legacy clears remain clears for achievements and one-time rewards.
    // They become available again only on the next active entry.
    if (MAPS[key].boss && m.bossDefeated && m.bossFirstClear===undefined) {
      m.bossFirstClear=true; m.bossRespawnRemaining=0;
    }
    const mapField = mapBounds(key);
    valid(m.telegraph === null || (coordinate(m.telegraph, mapField) && finite(m.telegraph.radius, 0, 10) && finite(m.telegraph.remaining, -1, 10) && finite(m.telegraph.duration, 0.1, 10)));
    if (m.mvpWithdrawnCooldown !== undefined) valid(fieldMvpForMap(key) && finite(m.mvpWithdrawnCooldown, 0, MVP_RESPAWN_MAX_SECONDS) && m.mvpWithdrawnCooldown > 0
      && !m.monsters.some(e => e.isFieldMvp));
    if (m.lastGather !== undefined) valid(key === 'lair' && typeof m.lastGather === 'boolean');
    if (m.telegraph?.markedId !== undefined) valid(key === 'lair' && ids.has(m.telegraph.markedId));
    // Field MVPs share the telegraph channel, so the id it carries has to be a
    // real enemy on this map or a reloaded save could resolve a cast against
    // nothing (or against an unrelated monster).
    if (m.telegraph?.mvpId !== undefined) valid(m.monsters.some(e => e.id === m.telegraph.mvpId && e.isFieldMvp));
    if (m.telegraph?.mvpFollowUp !== undefined) valid(m.telegraph.mvpId
      && fieldMvpForMap(key)?.followUp && m.telegraph.mvpFollowUp === true
      && m.telegraph.innerRadius === undefined && m.telegraph.mvpAngle === undefined);
    const cast = m.telegraph;
    const enc = fieldMvpForMap(key);
    const pattern = enc && cast?.mvpId ? fieldMvpTelegraphShape(enc, cast) : null;
    if (cast?.mvpAngle !== undefined) valid(pattern && finite(cast.mvpAngle, -Math.PI, Math.PI) && cast.innerRadius === undefined);
    if (cast?.mvpWidth !== undefined) valid(pattern?.shape === 'lane' && cast.mvpWidth === pattern.width && Number.isFinite(cast.mvpAngle));
    if (cast?.mvpBeat !== undefined) valid(Number.isInteger(cast.mvpBeat) && cast.mvpBeat >= 2 && cast.mvpBeat <= (pattern?.pulses || 1));
    if (cast?.mvpZones !== undefined) valid(['spread','meteor'].includes(pattern?.shape) && Array.isArray(cast.mvpZones) && cast.mvpZones.length <= 4
      && cast.mvpZones.every(z=>coordinate(z,mapField) && z.radius === pattern.radius && Object.keys(z).every(k=>['x','y','radius'].includes(k))));
    if (cast?.mvpMarkIds !== undefined) valid(pattern?.shape === 'spread' && Array.isArray(cast.mvpMarkIds)
      && cast.mvpMarkIds.length === 1 + (cast.mvpZones?.length || 0)
      && new Set(cast.mvpMarkIds).size === cast.mvpMarkIds.length && cast.mvpMarkIds.every(id=>ids.has(id)));
    if (cast?.mvpGuarded !== undefined) valid(pattern?.shape === 'guard' && Array.isArray(cast.mvpGuarded)
      && cast.mvpGuarded.length <= s.characters.length && new Set(cast.mvpGuarded).size === cast.mvpGuarded.length && cast.mvpGuarded.every(id=>ids.has(id)));
    if (m.telegraph?.innerRadius !== undefined) valid(finite(m.telegraph.innerRadius, 0, m.telegraph.radius));
    const huntSlots=new Set();
    for (const enemy of m.monsters) {
      valid((enemy.areaMob===true)===Boolean(areaSlotPoint(key,enemy.huntPackSlot)));
      if(enemy.huntPackSlot!==undefined){
        const limit=huntSlotCount(key);
        valid(Number.isInteger(enemy.huntPackSlot)&&enemy.huntPackSlot>=0&&enemy.huntPackSlot<limit);
        valid(!huntSlots.has(enemy.huntPackSlot)&&!enemy.isElite&&!enemy.isMiniBoss&&!enemy.isFieldMvp);
        huntSlots.add(enemy.huntPackSlot);
      }
      valid(/^m\d+$/.test(enemy.id) && !monsterIds.has(enemy.id)); monsterIds.add(enemy.id);
      valid(own(MONSTERS, enemy.kind) && enemy.mapId === key && coordinate(enemy, mapField));
      if (enemy.home === undefined) enemy.home = { x: enemy.x, y: enemy.y };
      valid(coordinate(enemy.home, mapField));
      if (enemy.spawnHome === undefined) enemy.spawnHome = { ...enemy.home };
      valid(coordinate(enemy.spawnHome, mapField));
      if (enemy.contributors !== undefined) {
        valid(enemy.contributors && typeof enemy.contributors === 'object' && !Array.isArray(enemy.contributors));
        for (const [id, level] of Object.entries(enemy.contributors)) valid(ids.has(id) && Number.isInteger(level) && finite(level, 1, MAX_BASE_LEVEL));
      }
      if (enemy.statuses === undefined) enemy.statuses = {};
      valid(enemy.statuses && typeof enemy.statuses === 'object' && !Array.isArray(enemy.statuses));
      for (const [status, record] of Object.entries(enemy.statuses)) valid(own(STATUS, status) && record && finite(record.remaining, 0, 30) && finite(record.potency, 0, 100) && ids.has(record.sourceId));
      valid((enemy.isElite === undefined || typeof enemy.isElite === 'boolean') && (enemy.isMiniBoss === undefined || typeof enemy.isMiniBoss === 'boolean'));
      valid(enemy.isFieldMvp === undefined || enemy.isFieldMvp === true);
      valid(enemy.mvpUseFollowUp === undefined || (enemy.isFieldMvp
        && fieldMvpForMap(key)?.followUp && typeof enemy.mvpUseFollowUp === 'boolean'));
      valid(enemy.mvpRolloutManaged === undefined || (enemy.isFieldMvp && enemy.mvpRolloutManaged === true));
      if (enemy.isFieldMvp) {
        const enc = fieldMvpForMap(key);
        valid(enc !== null && enc.kind === enemy.kind && !enemy.isElite && !enemy.isMiniBoss);
        valid(m.monsters.filter(e => e.isFieldMvp).length === 1);
        valid(Array.isArray(enemy.mvpParticipants) && enemy.mvpParticipants.length <= s.characters.length && new Set(enemy.mvpParticipants).size === enemy.mvpParticipants.length && enemy.mvpParticipants.every(id => ids.has(id)));
        valid(enemy.targetId === null || enemy.mvpParticipants.includes(enemy.targetId));
        if (enemy.mvpPhase !== undefined) { valid(FIELD_MVP_PHASES.includes(enemy.mvpPhase)); if (enemy.mvpPhase === 'suspended') enemy.mvpParticipants = []; }
        // Who actually fought it, which is what the payout is limited to. A save
        // may omit it (a fight that never landed a hit), but a present one must
        // name real characters and nobody twice.
        if (enemy.mvpContributors !== undefined) {
          valid(enemy.mvpContributors && typeof enemy.mvpContributors === 'object' && !Array.isArray(enemy.mvpContributors));
          for (const id of Object.keys(enemy.mvpContributors)) valid(ids.has(id));
        }
      } else valid(enemy.mvpParticipants === undefined);

      const migratedBossBalance = migrateBossBalance && MAPS[key].boss &&
        MAPS[key].monster === enemy.kind && Object.hasOwn(oldBossMax, enemy.kind);
      if (migratedBossBalance) {
        const oldMax = oldBossMax[enemy.kind];
        valid(finite(enemy.hp, -10000, Math.max(10000, oldMax)));
        if (enemy.hp > 0) enemy.hp = Math.min(hpForRevision(enemy), enemy.hp / oldMax * hpForRevision(enemy));
      }
      if (migrateFieldBalance && FIELD_MONSTER_TUNING[enemy.kind] && enemy.hp > 0) {
        const oldMax = Math.round(FIELD_MONSTER_TUNING[enemy.kind].oldHp * (enemy.isElite ? ELITE_HP_MULT : 1));
        valid(finite(enemy.hp, 0, Math.max(10000,oldMax)));
        const max = migrateRegularCombat ? priorMonsterMaxHp(enemy) : hpForRevision(enemy);
        enemy.hp = Math.min(max, enemy.hp / oldMax * max);
      }
      if (migrateSpeciesTuning && enemy.hp > 0 && !enemy.isFieldMvp) {
        const max = migrateRegularCombat ? priorMonsterMaxHp(enemy) : hpForRevision(enemy);
        enemy.hp = Math.min(enemy.hp, max);
      }
      // A legacy dedicated boss was already translated to this checkpoint's
      // HP units above. An absent regular-combat marker must not scale it twice.
      if (migrateRegularCombat && !migratedBossBalance && enemy.hp > 0) {
        const oldMax = priorMonsterMaxHp(enemy), max = hpForRevision(enemy);
        if (oldMax !== max) enemy.hp = Math.min(1, enemy.hp / oldMax) * max;
      }
      if (enemy.hp > 0 && (migrateCombatNumbers || isGloomMvp(enemy) || isThanatosPilot(enemy) || mvpTierProfile(enemy) || usesFieldCombatWireHp(enemy))) {
        // Checkpoints keep revision-2 HP units for both boss tuning variants.
        const previous = hpForRevision(enemy);
        valid(finite(enemy.hp, 0, Math.max(10000, previous)));
        enemy.hp = stabilizeFieldFraction(enemy,Math.min(1, enemy.hp / previous) * monsterMaxHp(enemy));
      }
      const respawnCap = enemy.isFieldMvp ? Math.max(100, MVP_RESPAWN_MAX_SECONDS) :
        enemy.isMiniBoss ? MINIBOSS_RESPAWN_SECONDS : 100;
      valid(finite(enemy.hp, -10000, Math.max(10000, monsterMaxHp(enemy))) && finite(enemy.timer, -10, 100) && finite(enemy.respawn, -1, respawnCap));
      valid(enemy.threatLock === undefined || finite(enemy.threatLock,0,4));
      valid(enemy.targetId === null || ids.has(enemy.targetId));
      valid(['idle', 'walk', 'attack'].includes(enemy.stance) && Number.isInteger(enemy.direction) && finite(enemy.direction, 0, 7));
      valid(finite(enemy.attackFlash, 0, 2));
    }
  }
  s.bossBalanceVersion = 1;
  s.fieldBalanceVersion = 2;
  s.regularCombatRevision = REGULAR_COMBAT_REVISION;
  s.combatNumberRevision = COMBAT_NUMBER_REVISION;
  for (const c of s.characters) if (c.cast?.targetId) valid(s.maps[c.mapId]?.monsters.some(m => m.id === c.cast.targetId));
  valid(s.inventory && finite(s.inventory.zeny) && s.inventory.materials && typeof s.inventory.materials === 'object' && !Array.isArray(s.inventory.materials));
  if (s.inventory.minibossTokens === undefined) s.inventory.minibossTokens = {};
  valid(s.inventory.minibossTokens && typeof s.inventory.minibossTokens === 'object' && !Array.isArray(s.inventory.minibossTokens));
  for (const [id, count] of Object.entries(s.inventory.minibossTokens)) {
    // A field whose real MVP reclaimed the miniboss slot has no miniBoss today;
    // its earned tokens must still validate, because discarding them would
    // silently destroy progress. Retiring a variant never invalidates its trophy
    // material or collection records, which stay registered as species.
    valid(own(MAPS, id) && !MAPS[id].boss && (MAPS[id].miniBoss || fieldMvpForMap(id) ||
      Object.values(RETIRED_FIELD_MINIBOSSES).some(r => r.mapId === id)) && Number.isSafeInteger(count) && finite(count));
  }
  if(s.inventory.items===undefined)s.inventory.items={};
  valid(s.inventory.items&&typeof s.inventory.items==='object'&&!Array.isArray(s.inventory.items));
  for(const id of Object.keys(ITEMS))s.inventory.items[id]??=0;
  for(const [id,count] of Object.entries(s.inventory.items))valid(own(ITEMS,id)&&Number.isSafeInteger(count)&&finite(count,0,10000));
  if(s.inventory.supplyStock!==undefined) {
    const stock=s.inventory.supplyStock;
    valid(stock&&typeof stock==='object'&&!Array.isArray(stock));
    for(const [id,count] of Object.entries(stock))valid(own(SUPPLY_CATALOG,id)&&!SUPPLY_CATALOG[id].roId&&Number.isSafeInteger(count)&&finite(count,1,SUPPLY_STOCK_LIMIT));
  }
  if(s.inventory.gear===undefined)s.inventory.gear={};
  valid(s.inventory.gear&&typeof s.inventory.gear==='object'&&!Array.isArray(s.inventory.gear));
  // Old checkpoints could have 10,000 loose copies plus one equipped
  // bow per adventurer. Returning them must not invalidate the next save.
  // This is only reader headroom; acquisition keeps the normal bag budget.
  // Each of up to five older loadouts can return one disallowed bow or
  // shield. Preserve that same bounded allowance on subsequent reloads.
  for(const [id,count] of Object.entries(s.inventory.gear))
    valid(own(GEAR_ITEMS,id)&&Number.isSafeInteger(count)&&finite(count,0,savedBagItemLimit(id)));
  if (s.inventory.autoSale!==undefined) {
    const rule=sanitizedAutoSale(s.inventory.autoSale);
    // An invalid optional rule disables automation rather than invalidating a save.
    if (rule) s.inventory.autoSale=rule; else delete s.inventory.autoSale;
  }
  if (s.inventory.materialAutoSale!==undefined) {
    const rule=sanitizedMaterialAutoSale(s.inventory.materialAutoSale);
    if (rule) s.inventory.materialAutoSale=rule; else delete s.inventory.materialAutoSale;
  }
  const hadGearInstances=s.inventory.gearItems!==undefined;
  if(hadGearInstances)valid(Array.isArray(s.inventory.gearItems));
  if(!hadGearInstances){
    s.inventory.gearItems=[];let legacyIndex=0;
    for(const [itemId,count] of Object.entries(s.inventory.gear))for(let n=0;n<count;n++)s.inventory.gearItems.push({uid:`legacy_bag_${++legacyIndex}`,itemId,refine:0,affixes:[]});
  }
  valid(fitsSavedGearBag(s.inventory.gearItems,returnedGear));
  for(const gear of returnedGear){
    s.inventory.gearItems.push(gear);
    s.inventory.gear[gear.itemId]=(s.inventory.gear[gear.itemId]||0)+1;
  }
  const bagGearCounts={};
  for(const instance of s.inventory.gearItems){
    const item=GEAR_ITEMS[instance?.itemId];
    valid(item&&typeof instance.uid==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(instance.uid)&&!gearInstanceIds.has(instance.uid));
    gearInstanceIds.add(instance.uid);instance.refine??=0;instance.affixes??=[];
    valid(instance.saleLocked === undefined || typeof instance.saleLocked === 'boolean');
    valid(Number.isInteger(instance.refine)&&finite(instance.refine,0,20)&&(instance.refine===0||item.refineable));
    valid(Array.isArray(instance.affixes)&&instance.affixes.length<=3);
    valid(instance.cards === undefined || (Array.isArray(instance.cards) && instance.cards.length <= item.slots && instance.cards.every(id=>own(CARDS,id))));
    validateRankedSockets(instance);
    if(Object.hasOwn(instance,'enchant'))valid(!instance.affixes.length&&validGearEnchantSave(item,instance.enchant));
    const seenAffixes=new Set();
    for(const affix of instance.affixes){
      valid(affix&&own(GEAR_AFFIXES,affix.id)&&!seenAffixes.has(affix.id)&&GEAR_AFFIXES[affix.id].slots.includes(item.slot));seenAffixes.add(affix.id);
      valid(Number.isInteger(affix.value)&&finite(affix.value,GEAR_AFFIXES[affix.id].min,GEAR_AFFIXES[affix.id].max));
    }
    bagGearCounts[instance.itemId]=(bagGearCounts[instance.itemId]||0)+1;
  }
  if(hadGearInstances)for(const itemId of new Set([...Object.keys(s.inventory.gear),...Object.keys(bagGearCounts)]))valid((s.inventory.gear[itemId]||0)===(bagGearCounts[itemId]||0));
  s.inventory.gear=bagGearCounts;
  for (const [key, value] of Object.entries(s.inventory.materials || {})) valid((key===ENCHANT_MATERIAL || Object.hasOwn(ORE_INFO, key) || Object.values(MONSTERS).some(monster => monster.material === key)) && Number.isInteger(value) && finite(value));
  if (s.inventory.equipment) for (const id of ['iron','guard']) {
    if (own(s.inventory.equipment,id)) {
      valid(Number.isSafeInteger(s.inventory.equipment[id]) && finite(s.inventory.equipment[id]));
      delete s.inventory.equipment[id];
    }
  }
  if (s.inventory.equipment && s.inventory.equipment.dune === undefined) s.inventory.equipment.dune = 0;
  if (s.inventory.equipment && s.inventory.equipment.reliquary === undefined) s.inventory.equipment.reliquary = 0;
  for (const key of Object.keys(EQUIPMENT).filter(id => id.endsWith('_emblem'))) if (s.inventory.equipment && s.inventory.equipment[key] === undefined) s.inventory.equipment[key] = 0;
  for (const key of Object.keys(EQUIPMENT).filter(id => id !== 'training')) valid(Number.isInteger(s.inventory.equipment?.[key]) && finite(s.inventory.equipment[key]));
  for (const key of ['bossKills', 'forestKills']) valid(Number.isInteger(s.milestones?.[key]) && finite(s.milestones[key]));
  // One-time migration preserves slots already earned under the old MVP rules.
  if (s.milestones.legacyRosterLimit === undefined) {
    s.milestones.legacyRosterLimit = Math.min(5, 2 + Number(s.milestones.bossKills >= 1) + Number(s.milestones.forestKills >= 35) + Number(s.milestones.bossKills >= 3));
  }
  valid(Number.isInteger(s.milestones.legacyRosterLimit) && finite(s.milestones.legacyRosterLimit, 2, 5));
  s.milestones.miniBossKills ??= 0;
  s.milestones.miniBossMaps ??= {};
  valid(Number.isSafeInteger(s.milestones.miniBossKills) && finite(s.milestones.miniBossKills));
  valid(s.milestones.miniBossMaps && typeof s.milestones.miniBossMaps === 'object' && !Array.isArray(s.milestones.miniBossMaps));
  for (const [id, count] of Object.entries(s.milestones.miniBossMaps)) {
    valid(own(MAPS, id) && !MAPS[id].boss && Number.isSafeInteger(count) && finite(count, 1));
  }
  valid(Object.values(s.milestones.miniBossMaps).reduce((total, count) => total + count, 0) === s.milestones.miniBossKills);
  // Collection book and achievements are optional in older saves; when present they must name known content.
  if (s.collection !== undefined) {
    valid(s.collection && typeof s.collection === 'object');
    for (const [key, count] of Object.entries(s.collection.monsters || {})) valid(Object.hasOwn(MONSTERS, key) && Number.isSafeInteger(count) && count >= 0);
    for (const key of Object.keys(s.collection.items || {})) valid(Object.hasOwn(GEAR_ITEMS, key));
    for (const key of Object.keys(s.collection.cards || {})) valid(Object.hasOwn(CARDS, key));
  }
  if (s.achievements !== undefined) {
    valid(s.achievements && typeof s.achievements === 'object');
    for (const [key, time] of Object.entries(s.achievements.claimed || {})) valid(ACHIEVEMENT_IDS.includes(key) && Number.isFinite(time));
  }
  // Eggs and pets are optional in older saves. Equipped pets sit on a character, not in storage.
  if (s.inventory.eggs !== undefined) for (const [grade, count] of Object.entries(s.inventory.eggs)) valid(PET_GRADES.includes(grade) && Number.isSafeInteger(count) && count >= 0);
  if (s.inventory.pets !== undefined) { valid(Array.isArray(s.inventory.pets) && s.inventory.pets.length <= 500); s.inventory.pets.forEach(validPet); }
  for (const c of s.characters) if (c.pet != null) validPet(c.pet);
  // Chat and friends are optional in older saves. Messages stay local until multiplayer exists.
  if (s.chat !== undefined) {
    valid(Array.isArray(s.chat) && s.chat.length <= CHAT_HISTORY);
    for (const m of s.chat) valid(CHAT_CHANNELS.includes(m.channel) && typeof m.from === 'string' && m.from.length <= 40
      && typeof m.text === 'string' && m.text.length > 0 && m.text.length <= CHAT_MAX_LENGTH && (m.to === null || (typeof m.to === 'string' && m.to.length <= 20)) && Number.isFinite(m.time));
  }
  // The guild profile is optional in older saves. Logos are slot ids only, since artwork is not yet supplied.
  if (s.guild !== undefined) {
    valid(s.guild && typeof s.guild === 'object' && typeof s.guild.name === 'string' && s.guild.name.length >= 1 && s.guild.name.length <= 24);
    valid(s.guild.logo === null || (typeof s.guild.logo === 'string' && /^slot-(\d+)$/.test(s.guild.logo) && Number(s.guild.logo.slice(5)) >= 1 && Number(s.guild.logo.slice(5)) <= 12));
    valid(Number.isSafeInteger(s.guild.questStage) && s.guild.questStage >= 0 && s.guild.questStage <= 3);
    valid(Number.isSafeInteger(s.guild.questBase) && s.guild.questBase >= 0);
  }
  if (s.friends !== undefined) valid(Array.isArray(s.friends) && s.friends.length <= 30 && s.friends.every(f => typeof f === 'string' && f.length >= 1 && f.length <= 20));
  valid(s.milestones.bountiesClaimed === undefined || (Number.isSafeInteger(s.milestones.bountiesClaimed) && s.milestones.bountiesClaimed >= 0));
  valid(s.milestones.recruitsHired === undefined || (Number.isSafeInteger(s.milestones.recruitsHired) && s.milestones.recruitsHired >= 0));
  // New tutorial progress is optional in old v1 envelopes; infer forward from current state.
  if (s.milestones.expeditionStep === undefined) {
    const starters = s.characters.filter(c => ['c1', 'c2'].includes(c.id));
    const deployedBefore = starters.length === 2 && (starters.every(c => !!c.mapId) || starters.every(c => c.kills > 0 || s.journal.some(e => /deployed to/.test(e.message) && e.message.includes(c.name))));
    const readyBefore = starters.length === 2 && starters.every(c => c.job !== 'novice' || c.jobLevel >= 10) || s.journal.filter(e => /can now choose a first job/.test(e.message)).length >= 2;
    const jobBefore = starters.length === 2 && starters.every(c => c.job !== 'novice');
    const partyBefore = s.parties.some(p => {
      const members = s.characters.filter(c => c.partyId === p.id);
      return members.length >= 2 && members.every(c => carriedCount(c,'hp') >= 5);
    });
    let step = Number(deployedBefore);
    if (step >= 1 && readyBefore) step = 2;
    if (step >= 2 && jobBefore) step = 3;
    if (step >= 3 && partyBefore) step = 4;
    if (step >= 4 && (s.milestones.forestKills >= 35 || s.milestones.legacyRosterLimit >= 3)) step = 5;
    if (step >= 5 && s.characters.length >= 3) step = 6;
    s.milestones.expeditionStep = step;
  }
  valid(Number.isInteger(s.milestones.expeditionStep) && finite(s.milestones.expeditionStep, 0, 6));
  if(s.milestones.towerEndlessBest!==undefined)valid(Number.isSafeInteger(s.milestones.towerEndlessBest) && s.milestones.towerEndlessBest>=0 && s.milestones.towerEndlessBest<Number.MAX_SAFE_INTEGER);
  if(s.milestones.towerWeekly!==undefined){
    const progress=s.milestones.towerWeekly;
    valid(progress && typeof progress==='object' && !Array.isArray(progress) &&
      Number.isSafeInteger(progress.week) && Number.isSafeInteger(progress.best) && finite(progress.best,0,100));
  }
  valid(s.milestones.enemiesDefeated === undefined || (Number.isSafeInteger(s.milestones.enemiesDefeated) && finite(s.milestones.enemiesDefeated)));
  valid(!!fieldEnchantLedger(s));
  valid(!!stagedFieldLedger(s));
  // Field MVP progress. Absent on any save written before encounters could pay,
  // so it is created empty here: an old save gains NO retroactive first clear and
  // no reward the player never earned.
  s.milestones.mvpKills ??= 0;
  s.milestones.mvpMaps ??= {};
  valid(Number.isSafeInteger(s.milestones.mvpKills) && finite(s.milestones.mvpKills));
  valid(s.milestones.mvpMaps && typeof s.milestones.mvpMaps === 'object' && !Array.isArray(s.milestones.mvpMaps));
  for (const [id, count] of Object.entries(s.milestones.mvpMaps)) {
    valid(FIELD_MVP_IDS.includes(id) && Number.isSafeInteger(count) && finite(count));
  }
  valid(Object.values(s.milestones.mvpMaps).reduce((total, count) => total + count, 0) === s.milestones.mvpKills);
  // The ledger is bounded by encounters, never by kills, and every counter is a
  // non-negative safe integer. A malformed ledger is rejected rather than
  // repaired, so a corrupted file can never be read as a free first clear.
  if (s.mvpRewards !== undefined) valid(fieldMvpLedgerIsSane(s.mvpRewards, FIELD_MVP_IDS));
  valid(Array.isArray(s.journal) && s.journal.length <= 35 && s.journal.every(e => Number.isSafeInteger(e.id) && finite(e.time) && text(e.message, 500)));
  valid(s.nextId > Math.max(0, ...[...monsterIds, ...parties].map(id => Number(id.slice(1))), ...s.journal.map(e => e.id)));
  // Retire dated item announcements too. Do not match character names,
  // chat, unrelated Guard shields, or messages used by onboarding.
  s.journal=s.journal.filter(e=>!/\b(?:dropped|forged|crafted|equipped|received|bought|exchanged for|and)\s+(?:iron armament|guard insignia)\b/i.test(e.message));
  const populatedOnLoad=new Set();
  for (const key of ['morroc','lair','payon',...EXPANSION_MAP_IDS]) if (!s.maps[key]) {
    populateField(s,MAPS[key]);
    populatedOnLoad.add(key);
  }
  for (const field of ['cards', 'socketed', 'rankedSocketed']) {
    if (s.inventory[field] === undefined) {
      if (field === 'rankedSocketed') continue;
      s.inventory[field] = {};
    }
    const stock = s.inventory[field];
    valid(stock && typeof stock === 'object' && !Array.isArray(stock));
    for (const [key, count] of Object.entries(stock)) {
      const {item, card, rank, cardStars} = gearVariant(key);
      valid(field === 'cards' ? own(CARDS, key) : item !== 'training' && (own(EQUIPMENT, item) || retiredRelic(item)) && (!card || own(CARDS,card)) && (card || rank) &&
        Number.isInteger(rank) && finite(rank,0,REFINEMENT.length-1) && validCardStars(cardStars) &&
        (field === 'rankedSocketed' ? own(CARDS,card) && cardStars > 0 && count > 0 : cardStars === 0) && key === gearKey(item,card,rank,cardStars));
      valid(Number.isSafeInteger(count) && finite(count));
      if (field !== 'cards' && retiredRelic(item)) {
        if (card && count) returnedRelicCards.push([card,cardStars,count]);
        delete stock[key];
      }
    }
    if (field === 'rankedSocketed' && !Object.keys(stock).length) delete s.inventory.rankedSocketed;
  }
  const rankedCards = s.inventory.rankedCards;
  if (rankedCards !== undefined) {
    valid(rankedCards && typeof rankedCards === 'object' && !Array.isArray(rankedCards));
    for (const [id, ranks] of Object.entries(rankedCards)) {
      valid(own(CARDS,id) && ranks && typeof ranks === 'object' && !Array.isArray(ranks));
      for (const [stars, count] of Object.entries(ranks)) {
        valid(String(Number(stars)) === stars && Number.isInteger(Number(stars)) && finite(Number(stars),1,MAX_CARD_STARS)
          && Number.isSafeInteger(count) && finite(count,1));
      }
    }
  }
  for (const [card,stars,count] of returnedRelicCards) {
    const stock=stars?s.inventory.rankedCards?.[card]?.[stars]:s.inventory.cards[card];
    valid(finite((stock??0)+count));
    addLooseCard(s.inventory,card,stars,count);
  }
  valid(validateCardAlbum(s));
  syncCardAlbum(s);
  s.effects = []; // Transient effects never survive loading.
  const previousAuthoredScale=s.authoredWorldScaleVersion!==undefined;
  valid(s.authoredWorldScaleVersion === undefined || s.authoredWorldScaleVersion === AUTHORED_WORLD_SCALE_VERSION);
  function migrateWorldCoordinates(factors){
    const move=(id,p,k)=>{
      if(!p)return p;
      const scaled=scalePoint(p,k);
      return {...scaled,...snapToFloor(id,scaled)};
    };
    for(const c of s.characters){
      const k=factors[c.mapId]; if(!k)continue;
      Object.assign(c,move(c.mapId,c,k));
      for(const key of ['home','destination','farmCenter'])if(c[key])c[key]=move(c.mapId,c[key],k);
    }
    for(const [id,k] of Object.entries(factors)){
      const field=s.maps[id]; if(!field||populatedOnLoad.has(id))continue;
      if(field.telegraph)field.telegraph=scalePoint(field.telegraph,k);
      for(const m of field.monsters){
        Object.assign(m,move(id,m,k));
        m.home=move(id,m.home,k);
        m.spawnHome=move(id,m.spawnHome,k);
      }
    }
  }
  if(s.authoredWorldScaleVersion===undefined){
    migrateWorldCoordinates(Object.fromEntries(Object.entries(AUTHORED_WORLD_SCALE).filter(([id])=>!isNativeSection(id))));
    s.authoredWorldScaleVersion=AUTHORED_WORLD_SCALE_VERSION;
  }
  valid(s.nativeWorldScaleVersion===undefined || s.nativeWorldScaleVersion===1 || s.nativeWorldScaleVersion===NATIVE_WORLD_SCALE_VERSION);
  if(s.nativeWorldScaleVersion===undefined) migrateWorldCoordinates(NATIVE_WORLD_EXPANSION);
  if(s.nativeWorldScaleVersion===1) migrateWorldCoordinates(NATIVE_WORLD_V1_UPGRADE);
  s.nativeWorldScaleVersion=NATIVE_WORLD_SCALE_VERSION;
  valid(s.nativeSectionSaveVersion===undefined||(Number.isInteger(s.nativeSectionSaveVersion)&&s.nativeSectionSaveVersion>=1&&s.nativeSectionSaveVersion<=NATIVE_SECTION_SAVE_VERSION));
  if((s.nativeSectionSaveVersion??0)<NATIVE_SECTION_SAVE_VERSION){
    migrateNativeSections(s,previousAuthoredScale,populatedOnLoad);
    s.nativeSectionSaveVersion=NATIVE_SECTION_SAVE_VERSION;
  }
  if(s.geometryVersion!==2) {
    for(const c of s.characters) if(c.mapId){
      Object.assign(c,snapToFloor(c.mapId,c));
      c.home=snapToFloor(c.mapId,c.home);
      if(c.destination)c.destination=snapToFloor(c.mapId,c.destination);
      if(c.farmCenter)c.farmCenter=snapToFloor(c.mapId,c.farmCenter);
    }
    for(const field of Object.values(s.maps))for(const enemy of field.monsters){
      Object.assign(enemy,snapToFloor(field.id,enemy));
      enemy.home=snapToFloor(field.id,enemy.home);
      enemy.spawnHome=snapToFloor(field.id,enemy.spawnHome);
    }
    s.geometryVersion=2;
  }
  // These floors replaced authored geometry after imported-map version 1.
  // Repair old positions on these imported maps without relocating other fields.
  for (const [importedId, field] of Object.entries(importedFields)) {
    if (!field.worldScale) continue;
    for (const c of s.characters) if (c.mapId === importedId) {
      Object.assign(c, snapToFloor(importedId,c));
      c.home = snapToFloor(importedId,c.home);
      if (c.destination) c.destination = snapToFloor(importedId,c.destination);
      if (c.farmCenter) c.farmCenter = snapToFloor(importedId,c.farmCenter);
    }
    for (const enemy of s.maps[importedId]?.monsters ?? []) {
      Object.assign(enemy, snapToFloor(importedId,enemy));
      enemy.home = snapToFloor(importedId,enemy.home);
      enemy.spawnHome = snapToFloor(importedId,enemy.spawnHome);
    }
  }
  valid(s.importedMapVersion === undefined || s.importedMapVersion === 1);
  if(s.importedMapVersion === undefined){
    for(const c of s.characters)if(importedFields[c.mapId]){
      Object.assign(c,snapToFloor(c.mapId,c));
      c.home=snapToFloor(c.mapId,c.home);
      if(c.destination)c.destination=snapToFloor(c.mapId,c.destination);
      if(c.farmCenter)c.farmCenter=snapToFloor(c.mapId,c.farmCenter);
    }
    for(const field of Object.values(s.maps))if(importedFields[field.id])for(const enemy of field.monsters){
      Object.assign(enemy,snapToFloor(field.id,enemy));
      enemy.home=snapToFloor(field.id,enemy.home);
      enemy.spawnHome=snapToFloor(field.id,enemy.spawnHome);
    }
    s.importedMapVersion=1;
  }
  valid(s.populationVersion === undefined || s.populationVersion === 1);
  if (s.populationVersion === undefined) {
    for (const map of Object.values(MAPS)) ensureFieldPopulation(s, map);
    s.populationVersion = 1;
  }
  for(const map of Object.values(MAPS))ensureHuntDensity(s,map);
  if (migrateFieldMinibosses) {
    for (const [mapId, replacement] of Object.entries(FIELD_MINIBOSS_REPLACEMENTS)) {
      for (const enemy of s.maps[mapId].monsters) {
        if (!enemy.isMiniBoss || enemy.kind !== replacement.previous) continue;
        const oldMax = monsterMaxHp(enemy);
        const fraction = Math.max(0, enemy.hp) / oldMax;
        enemy.kind = replacement.kind;
        if (enemy.hp > 0) {
          const nextMax=monsterMaxHp(enemy);
          // A fixed campaign floor may give both legacy and current species
          // the same max. Keep existing HP instead of introducing a tiny
          // rounding difference from dividing and multiplying by that max.
          if(oldMax!==nextMax)enemy.hp=stabilizeFieldFraction(enemy,Math.min(nextMax,fraction*nextMax));
        }
        // A new creature must not inherit a previous fight's threat or DoTs.
        enemy.targetId = null; enemy.statuses = {}; delete enemy.contributors; delete enemy.threatLock;
        for (const c of s.characters) {
          if (c.mapId !== mapId) continue;
          if (c.cast?.targetId === enemy.id) c.cast = null;
          if (c.targetId === enemy.id) { c.targetId = null; if (c.order === 'focus') c.order = 'farm'; }
        }
      }
    }
    s.fieldMinibossVersion = 1;
  }
  if(s.alchemicalFields!==undefined){
    // Older saves simply have no pending fields. Drop malformed or expired
    // transient records instead of rejecting the player's entire checkpoint.
    s.alchemicalFields=(Array.isArray(s.alchemicalFields)?s.alchemicalFields:[]).slice(0,10).filter(v=>{
      if(!v||!['thorn_trap','spore_explosion'].includes(v.skillId)||!own(MAPS,v.mapId)||
        !Number.isInteger(v.rank)||!finite(v.rank,1,SKILLS[v.skillId].maxRank)||!finite(v.at,s.time,s.time+10.1))return false;
      const c=s.characters.find(unit=>unit.id===v.casterId);
      return c?.mapId===v.mapId&&c.hp>0&&canLearnSkill(c.job,v.skillId)&&learnedRank(c,v.skillId)>=v.rank&&
        (v.skillId==='thorn_trap'?coordinate(v,mapBounds(v.mapId)):typeof v.targetId==='string'&&/^m\d+$/.test(v.targetId));
    }).map(v=>({skillId:v.skillId,rank:v.rank,at:v.at,mapId:v.mapId,casterId:v.casterId,
      ...(v.skillId==='thorn_trap'?{x:v.x,y:v.y}:{targetId:v.targetId})}));
  }
  advanceExpeditionGoals(s);
  ensureTripleDensity(s);
  ensureAreaDensity(s);
  return s;
}
function unpackAreaMob(row,mapId,revision,regularRevision,combatNumberRevision){
  if(!Array.isArray(row))return row;
  const [id,slot,delta]=row;
  valid((row.length===2||row.length===3)&&Number.isSafeInteger(id)&&id>0&&Number.isInteger(slot));
  const defaults=areaMobDefaults(mapId,slot,'m'+id);
  valid(defaults&&(delta===undefined||(delta&&typeof delta==='object'&&!Array.isArray(delta))));
  if(delta)for(const key of ['id','mapId','kind','huntPackSlot','areaMob'])valid(!Object.hasOwn(delta,key));
  // Compact legacy rows omit HP when it equaled the old spawn default.
  // Expand using that default before validateState migrates the fraction.
  if(regularRevision===undefined)defaults.hp=priorMonsterMaxHp(defaults);
  else defaults.hp=baselineMonsterMaxHp(defaults)*combatNumberScaleFor(combatNumberRevision);
  const mob={...defaults,...delta};
  if(mapId==='prontera-culvert-2f' && (revision??0)<2){
    // This draft changed 2F's floor. Keep the slot and combat state, not
    // positions referenced to the replaced authored geometry.
    for(const key of ['x','y','home','spawnHome'])mob[key]=defaults[key];
  }
  return mob;
}
const stabilizeFieldFraction=(enemy,hp)=>fieldVariantFloor(enemy)===null?hp:Math.round(hp*1e8)/1e8;
export function encodeSave(state, now = Date.now()) {
  // Live Tower instances are transient and cannot yet be reconstructed on load.
  // Fail before creating any local or cloud checkpoint rather than writing one
  // that an older reader cannot restore. The caller must end the instance first.
  valid(!state?.characters?.some(c=>MAPS[c.mapId]?.towerInstance));
  return encodeSaveEnvelope(state,now,VERSION,areaMobDefaults,JOB_VITALITY_ENABLED ? c=>{
    // Reject an invalid runtime job with the normal save error before the
    // stat lookup; saveGame must not replace either recoverable checkpoint.
    valid(own(JOBS,c?.job));
    const current=stats(c), legacy=stats(c,{legacyVitals:true}), scale=vitalityScale(c);
    const hp=c.status==='down'?0:Math.max(0,Math.min(1,c.hp/current.hp))*(legacy.hp/scale);
    const sp=Math.max(0,Math.min(1,c.sp/current.sp))*legacy.sp;
    return {hp,sp};
  }:null);
}
export const MAX_SAVE_CHARACTERS = 2_000_000;
export const isSaveStorageQuotaError = error => error?.name === 'QuotaExceededError' || error?.name === 'NS_ERROR_DOM_QUOTA_REACHED';
export function decodeSave(raw, now = Date.now(), { fieldMvpGate } = {}) {
  valid(typeof raw === 'string' && raw.length <= MAX_SAVE_CHARACTERS);
  const envelope = JSON.parse(raw);
  // V2 also protects the last pre-promotion backup. Its state remains v1;
  // a rollback client must not silently restore it over a newer v2 primary.
  const supported=envelope.version===VERSION||envelope.version===CATCH_UP_ENVELOPE_VERSION;
  valid(envelope.format==='ragna-tactics'&&supported&&finite(envelope.savedAt,0,1e15));
  valid(validExpandedSkillShape(envelope.state,{footwearOnly:true}));
  if(envelope.state?.maps&&typeof envelope.state.maps==='object'){
    for(const [id,field] of Object.entries(envelope.state.maps)){
      if(Object.hasOwn(MAPS,id)&&Array.isArray(field?.monsters))field.monsters=field.monsters.map(m=>unpackAreaMob(m,id,envelope.state.nativeSectionSaveVersion,envelope.state.regularCombatRevision,envelope.state.combatNumberRevision));
    }
  }
  const migration={};
  const state = validateState(envelope.state,migration);
  for(const c of ownedRoster(state)){
    const scale=vitalityScale(c);
    // Legacy recovery allowed an intentionally loose sanity ceiling. Never lift
    // a legacy over-cap value into millions of current HP in the new runtime.
    if(JOB_VITALITY_ENABLED){
      const legacy=stats(c,{legacyVitals:true}), current=stats(c);
      c.hp=c.status==='down'?0:Math.max(0,Math.min(1,c.hp/(legacy.hp/scale)))*current.hp;
      c.sp=Math.max(0,Math.min(1,c.sp/legacy.sp))*current.sp;
    }else if(scale!==1)c.hp=c.status==='down'?0:Math.max(0,Math.min(stats(c).hp,c.hp*scale));
  }
  withdrawDisabledFieldMvps(state, fieldMvpGate);
  // Records such as chat, friends, the guild profile and the collection are created lazily by commands.
  // Fill them in at load time so older saves never reach the UI with missing fields.
  ensureRecords(state);
  const warning=migration.retiredJobs?'Adventurers from retired jobs were moved to the Acolyte line at camp. Levels and items were kept; old job-only skills can be retrained.':undefined;
  return { state, elapsed: Math.max(0, (now - envelope.savedAt) / 1000), savedAt: envelope.savedAt, ...(warning?{warning}:{}) };
}
export function loadGame(storage, now = Date.now(), keys = null) {
  const saveKey = keys?.saveKey || SAVE_KEY;
  const backupKey = keys?.backupKey || BACKUP_KEY;
  const raw = storage.getItem(saveKey);
  let error;
  if (raw !== null) {
    try { return decodeSave(raw, now); } catch (err) { error = err; }
  }
  const backup = storage.getItem(backupKey);
  if (backup !== null) {
    try { return { ...decodeSave(backup, now), warning: 'The latest save could not be read. Your previous checkpoint was restored.' }; } catch (err) { error ||= err; }
  }
  if (!error) return { state: createGame(), elapsed: 0, fresh: true };
  throw new Error('Your save could not be read. Export it from the recovery screen before starting a new save.', { cause:error });
}
// Call only for already validated checkpoints. Keep the original wire state,
// timestamp and progress; do not re-encode the simulation or advance time.
export function protectedBackup(raw,nextState){
  if(!hasJobCatchUp(nextState))return raw;
  // The common path already has a protected header. Avoid parsing a second
  // full save on every autosave. Never reinterpret an unknown generation.
  if(raw.startsWith(`{"format":"ragna-tactics","version":${CATCH_UP_ENVELOPE_VERSION},`))return raw;
  const envelope=JSON.parse(raw);
  if(envelope.version!==VERSION||envelope.format!=='ragna-tactics')return raw;
  envelope.version=CATCH_UP_ENVELOPE_VERSION;
  return JSON.stringify(envelope);
}
export function saveGame(storage, state, now = Date.now(), keys = null) {
  const saveKey = keys?.saveKey || SAVE_KEY;
  const backupKey = keys?.backupKey || BACKUP_KEY;
  const snapshot = encodeSave(state, now);
  // Never mark an unreadable checkpoint as saved or displace the recoverable pair.
  decodeSave(snapshot, now);
  const previous = storage.getItem(saveKey);
  if(hasJobCatchUp(state)){
    // Fence an existing readable v1 fallback before publishing the primary.
    // If storage refuses the upgrade, the original primary is still intact.
    const fallback=storage.getItem(backupKey);
    if(fallback){
      let fenced;
      try{fenced=protectedBackup(fallback,state);if(fenced!==fallback)decodeSave(fallback,now);}catch{fenced=null;/* retain unreadable bytes */}
      if(fenced&&fenced!==fallback)storage.setItem(backupKey,fenced);
    }
  }
  storage.setItem(saveKey, snapshot);
  if (previous) { try { decodeSave(previous, now); storage.setItem(backupKey, protectedBackup(previous,state)); } catch { /* Keep the existing backup if it cannot safely be replaced. */ } }
}
