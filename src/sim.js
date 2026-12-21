import {variableCastProgress} from './cast-threshold.js';
import {towerSessionFor} from './challenger-tower/session-registry.js';
import { gearTrait, attackTraitPct } from './gear-traits.js';
import {recordEarlyPromotion,selectCatchUp,applyCatchUpExperience,catchUpTrainingError,applyCatchUpRank,planCatchUpRanks,validCatchUpLedger} from './job-catch-up.js';
import {skillSp as skillSpForJob,isRoutineSpDamageSkill} from './skillcore.js';
import {resolvedSkillOutputFactor,autoCatalogHealThreshold,weaponSkillGearFactor,sourceShapedSupport} from './combat-tuning.js';
import {encounterNumberUnit,isNativeEremesEncounter,isTowerMvp,isTowerTemplateUnit} from './data.js';
import expandedVerifiedSkills from './verified-client-audio-expansion.json' with {type:'json'};
import {isDoubleStrafe,recordVolleyDamage,damageVolleyCue,damageVolleyDuration} from './multi-hit-presentation.js';
import {approvedFieldNativeCue} from './approved-field-native-fx.js';
import {skillRefundProgress,skillRefundQuote,catchUpFullyCompleted} from './skill-refund.js';
import {armoryAdmitted,isArmoryId} from './armory-save-admission.js';
import {trackStagedFieldKill} from './field-card-earnings.js';
import {archbishopFieldKind} from './archbishop-original-fx.js';
import {falconCastCue} from './hunter-companion.js';
import {FORGE_SOCKET_ITEM,forgeGearAdmitted} from './forge-gear-catalog.js';
import {pendingFieldEnchantKills,plainEnchantDropsAdmitted,trackFieldEnchantKill} from './field-enchant-dust.js';
import {recordSampledFieldEnchantDust} from "./field-enchant-dust-sample.js";
import {appliedEnchantStats} from './gear-enchant-save.js';
import {footwearWalkingBonus} from './footwear-walking.js';
import {restockBatchQuote,restockQuote} from './restock.js';
import {equippedFutureMvpEffects,futureMvpCardFitsSlot,futureMvpPhysicalBonus,futureMvpPhysicalDefense,ifritJobBonus,baphometSplashFraction,eremesMoveGuard,ifritPulseChance} from './mvp-card-effects.js';
import {isReservedMvpReward} from './mvp-reward-catalog.js';
import {fieldBaseExpFactor} from './field-base-exp.js';
import {mvpTierProfile} from './field-mvp-tier-tuning.js';
import {THANATOS_MAP_ID,isThanatosPilot,THANATOS_OUTGOING_FACTOR,THANATOS_WARNING_FACTOR,THANATOS_CONTACT_FACTOR,THANATOS_CLEAVE_FACTOR,vitalityScale,healthUnitAtLevel,JOB_VITALITY_ENABLED,jobGrowth,WORLD_DAMAGE_GROWTH_ENABLED,worldDamageUnitAtLevel} from './combat-vitality-rollout.js';
const life=(c,n)=>n*vitalityScale(c);
// Ordinary farm damage keeps its prior share of the defender's HP. MVP
// attack numbers come from a fixed encounter tier, never the defending party.
const incomingVitalityScale=(m,c)=>isTowerTemplateUnit(m)?healthUnitAtLevel(m.towerMvpLevel)
  :m?.mapId===THANATOS_MAP_ID?healthUnitAtLevel(150)
  :mvpTierProfile(m)?healthUnitAtLevel(mvpTierProfile(m).vitalityLevel)
  :m?.isFieldMvp||m?.isMiniBoss||MONSTERS[m?.kind]?.mvp||MAPS[m?.mapId]?.boss
  ?healthUnitAtLevel(monsterLevel(m)):vitalityScale(c);
const incomingLife=(m,c,n)=>n*incomingVitalityScale(m,c);
// Fixed splash pressure rewards a defensive loadout, without checking +rank
// or party size. The marked hit remains separately interceptable by Provoke.
const ENDGAME_PRESSURE = Object.freeze({
  gloom: { power: 5400, defenseWeight: 19, label: 'Searing Embers' },
  eremes: { power: 10100, defenseWeight: 31, label: 'Containment Shock' },
  thanatos: { power: JOB_VITALITY_ENABLED ? 8900 : 7500, defenseWeight: JOB_VITALITY_ENABLED ? 27 : 22, label: 'Soul Resonance' },
});
function endgameMvpPulse(s,boss,fighters,{power,defenseWeight,label}){
  for(const c of fighters){
    if(c.hp<=0||c.order==='retreat')continue;
    const hit=Math.ceil(incomingLife(boss,c,Math.max(320,power-stats(c).def*defenseWeight)));
    c.hp=Math.max(0,c.hp-absorbPraefatio(c,hit));
    effect(s,boss.mapId,c.x,c.y,String(hit),'boss-hit');
  }
  effect(s,boss.mapId,boss.x,boss.y,label,'danger');
}

const vitalityAmount=(c,n,round=Math.round)=>life(c,round(n/vitalityScale(c)));
const renewalHpPayment=(c,maxHp,fraction)=>vitalityAmount(c,maxHp*fraction,Math.ceil);
const outgoingFactor=(m,actor)=>encounterNumberUnit(m)*(WORLD_DAMAGE_GROWTH_ENABLED
  ? worldDamageUnitAtLevel(actor?.level??monsterLevel(m))
  : isThanatosPilot(m)?THANATOS_OUTGOING_FACTOR:(mvpTierProfile(m)?.outgoingScale??1));
import {SEAL_HOLD_SECONDS,SEAL_RADIUS,REQUIRED_SOUL_SEALS,soulSealDamage,countSoulSeals,placeSoulSeals} from './thanatos-soul-seals.js';
import {warlockBuildFocus,warlockMvpFocus} from './mvp-build-focus.js';
import {katarHandlingPercent} from './katar-handling.js';
import {rankAfterRefineFailure} from './refine-economy-proposal.js';
import {ordinaryResalePrice} from './ordinary-resale.js';
import {isCuratedSetGear} from './trade-in.js';
import {ORE_EXCHANGE_COST, oreExchangeBlock} from './ore-exchange.js';
import { baseStatCapForLevel, attributeCapForLevel, aspdCapForLevel } from './advanced-stat-caps.js';
import {fieldLoadoutError} from './field-loadout.js';
import {ordinaryGearChance, REPEATABLE_FIELD_GEAR_KEEP} from './idle-gear-rates.js';
import {CARRY_LIMIT,TRAVEL_PACK_PROTOCOL,supplyCarryLimit,SUPPLY_STOCK_LIMIT,SUPPLY_CATALOG,SUPPLY_IDS,supplyStock,setSupplyStock,carriedSupply,setCarriedSupply,carriedCount,potionCarryRoom,selectCarriedPotion,validPotionPriority,supplyBuff,tickSupplyBuffs} from './travel-supplies.js';
import {trainingError,firstJobTrainingGate,autoSkillPlan,autoSkillEnabled,mayTrainSkillRank} from './skill-training.js';
import {successorBuildId} from './class-stage-routes.js';
import {legacyTrainingPreset} from './skill-build-cards.js';
import {orderedSkillRebuildStep,planEarlierJobRetraining} from './earlier-job-retraining.js';
import {canAcquireGear,bagPickupLimitReason,BAG_CAPACITY_MESSAGE,fitsSavedGearBag} from './bag-budget.js';
import { previewAutoGear } from './auto-gear.js';
import { receiveFieldMaterial, sanitizedMaterialAutoSale } from './material-auto-sell.js';
import { equippedGearIds, gearSaleLocked, quoteBulkGearSale, quoteAutoSaleDrop, isBossSetGear, sanitizedAutoSale, MAX_TRADE_BALANCE } from './trade-in.js';
import {ORDINARY_DAMAGE_CAP_PCT,cleanEnum,ordinaryCardProfile,ownNormalCard,normalAttackFactor,normalIncomingFactor,normalSkillCastFactor,normalCritByRace,nativeCardStatus,normalKillSp,normalHealItemFactor,cardSkillId} from './ordinary-card-effects.js';
import {MONSTER_CARD_TRAITS} from './card-monster-traits.js';
import {cardBattleEffects,cardPhysicalEvasionFactor,cardSpCost,mvpGroundFactor} from './card-playstyles.js';
import {applyAlbumCommand, characterAlbumBonuses, syncCardAlbum} from './card-album.js';
import {approvedPronteraFx,PRONTERA_FX_WINDOW} from './prontera-fx-selections.js';
import renewalFieldFx from './renewal-blender-fx-catalog.json' with {type:'json'};
import {activeSupportEffects,supportTimed,setSupportTimed,tickSupportTimed,absorbPraefatio,TARGET_AOE_SUPPORT,DIRECT_MAGIC_SUPPORT,BATTLE_PRIEST_BUILDS} from './support-ro-skills.js';
import {expandedWeaponReady,expandedWeaponKinds,expandedDamageScale} from './expanded-combat.js';
import { COMBAT_NUMBER_REVISION, PLAYER_DAMAGE_SCALE, baselineMonsterAtk, BASE_TEMPO_REVISION, AFFINITIES } from './data.js';
import { fieldMvpTelegraphShape, fieldMvpZoneContains, fieldMvpZones, fieldMvpCastName } from './field-mvp.js';
import {RENEWAL_BATTLE_STATE, TETRA_ELEMENTS, renewalState} from './renewal-advanced-magic.js';
import {RANGER_ARCHERY_SKILLS,RANGER_TRAP_SKILLS,wargSkill,wargPresent,aimedBoltStrikes,trapTraining,wargTeeth,unlimitFactor,placeRangerTrap,rangerTraps,stepRangerTraps,cueWargLunge} from './ranger-skills.js';
import {setWardrobeHair} from './wardrobe.js';
import {manualHotbarSlots} from './manual-hotbar.js';
import {cardForMonster,encounterCardRate,FIELD_CARDS,fieldCardDropRoll} from './field-card-expansion.js';
import {cardSignatureBonuses} from './card-tuning.js';
import {addLooseCard, cardStarLabel, cardUpgradeQuote, looseCardCount, scaledCardEffect, validCardStars} from './card-stars.js';
import {fieldRespawnDelay,roamingEliteSlot} from './field-respawn.js';
import {AREA_HUNTS,DENSITY_TRIAL,EXTRA_HUNT_PACKS,TRIPLE_DENSITY,areaSlotPoint,firstAreaSlot,firstTripleSlot,isDensityRoamer,mapMonsterLimit} from './hunt-density.js';
import {NATIVE_SECTION_SAVE_VERSION} from './native-section-save.js';
import {NATIVE_WORLD_SCALE_VERSION} from './native-world-scale.js';
import {AUTHORED_WORLD_SCALE_VERSION} from './authored-scale.js';
import {fieldMvpAllows, FIELD_MVP_BY_MAP, FIELD_MVP_ENCOUNTERS, FIELD_MVP_RESPAWN_SECONDS, sampleMvpRespawn, fieldMvpArtReady, fieldMvpForMap} from './field-mvp.js';
import {fieldMvpPhase, fieldMvpRoamTarget, fieldMvpRoamPhaseFor, fieldMvpClampToTerritory, FIELD_MVP_ROAM_INTERVAL} from './field-mvp-lifecycle.js';
import {resolveMvpPayout, commitMvpPayout, mvpRewardLedger, FIELD_MVP_REWARD_COOLDOWN} from './field-mvp-rewards.js';
import {clearFloorLine,onFloor,randomFloorCell,roamingRankedSpawnPoint,routeStep,planManualRoute,sameFloorRoom,snapToFloor,snapToFloorInRoom} from './dungeon-navigation.js';
// Pure, serializable simulation. No DOM, storage, wall clock, or camera dependencies.
import * as GM from './gm.js';
import {TAVERN_STATE_VERSION,TAVERN_GUEST_LIMIT} from './tavern-save-protocol.js';
import {lastAdventureNumber, MAX_ADVENTURE_NUMBER, starterDismissBlock} from './tavern-adventure-ids.js';
import { FIRST_JOB_KIT, PLACED_MONSTERS, validAutoTarget, FIELD_SKILLS, FIELD_SKILL_ALIASES, fieldSkillAvailable, SKILLS, canLearnSkill, skillUnlockLevel, learnedRank, learnedSkillPower, activeSkill, activeSkillId, activeSkillList, activeSlots, ACTIVE_SLOTS, BUFF_SLOTS, autoBuffSlots, isActiveSkill, isBuffSkill, jobTier, defaultSkills, skillMultiplier, skillPointsFor, inheritedSkillPointCredit, prereqMet, missingPrereqs, learnedPassive, passiveBonus, combatJob, REFINEMENT, gearKey, defaultBuild, selectedBuild, withBuildTrainingFallback, ELEMENTS, affinityMultiplier, spellElement, BOUNTIES, ATTRIBUTES, MAX_BASE_LEVEL, CARDS, FORGE, jobChoices, promotionLevel, promotionRequirement, HUNT_RADII, DEFAULT_HUNT_RADIUS, MAX_AUTO_BATTLE_RADIUS, VERSION, MAPS, mapBounds, JOBS, MONSTERS, REGULAR_COMBAT_REVISION, monsterMaxHp, monsterAtk, monsterHitDamage, monsterLabel, monsterLevel, monsterExpModifier, ELITE_REWARD_MULT, EQUIPMENT, GEAR_ITEMS, GEAR_AFFIXES, GEAR_SLOTS, GEAR_SHOP, gearFitsSlot, gearSetPieceId, gearSetOf, gearSetsFor, ITEMS, refineSuccessPercent, refineCost, refineSafeLimit, TACTICS, TACTIC_PRESETS, TARGET_PREFS, JOB_ROLES, STATUS, STEP, OFFLINE_CAP, baseNeed, jobNeed, skillCatalog, CARD_COMBOS } from './data.js';
import { PET_GRADES, PET_GRADE_INFO, EGG_HATCH, EGG_DROPS, PET_SPECIES, PET_MERGE_COUNT, nextPetGrade, petBonus } from './pets.js';
import { mobProfile, packForMonsterKind } from './mob-ai.js';
import { MERCHANT_EQUIP_MAX, ARMORY_DROP_CHANCE, armoryDraw, armoryTierForMap,
  armoryLootItem, armorySetStatus } from './armory.js';
import {reservedGear,mapLevels,OFFHAND_DAGGER_SLOT,characterGearSlots,isDaggerGear,dualDaggersEquipped,gearUsesBothHands,shieldEquipBlock,assassinBowBlocked,gearJobRestriction} from './data.js';
import { MINI_GEAR_SHARE, miniGearFor, fieldSpeciesGearPool, regionalGearPool, regionalAffixDrawItem, fieldMvpGearChance, FIELD_MVP_GEAR_POOLS } from './field-loot-policy.js';
import { tokenExchangeError, tokenExchangeFor, MVP_TOKEN_BATCH } from './miniboss-tokens.js';


// The elemental spellbook's flourish per element.
// Red Potions are bought at the camp merchant or found on the field; no free refills.
export const MAX_POTIONS = CARRY_LIMIT;
export const POTION_PRICE = 20;
// Field sustain. These two numbers are what keep a solo adventurer alive on a
// level-appropriate field without flattening party difficulty: HP recovers
// slowly on its own, and a potion is a fraction of the character's own pool.
// Measured in tools/balance-research/species-tuning.mjs.
// Field HP recovery is capped below full so sustain helps a losing character
// more than a comfortable one; see the measured notes in src/sim.js above.
export const FIELD_HP_REGEN_CEILING = 0.9;
export const FIELD_HP_REGEN_PER_SECOND = 0.0015;
export const POTION_HEAL_FRACTION = 0.18;
export const BLUE_POTION_PRICE = 100;
export const RETREAT_CAST_SECONDS = 2;
const SAFETY_RETREAT_CAST_SECONDS = 3;
const FIELD_MVP_MAP_IDS = Object.keys(FIELD_MVP_BY_MAP);
// Kept as the early-band price for back-compat with existing tests and saves;
// the live table is banded per field in src/miniboss-tokens.js.
export const MINIBOSS_TOKEN_PRICE = 20;
export const MINIBOSS_EXCHANGE_ITEMS = ['dune', 'reliquary'];
const POTION_FIND_CHANCE = 0.08;
const FREE_RED_TOP_UP=10;
export const MAX_PARTIES = 5;
export const PARTY_SIZE = 5;
const ELEMENT_FX = { fire: 'fireBall', water: 'frostNova', wind: 'jupitel', earth: 'quake', holy: 'holyLight', ghost: 'soulBlast', poison: 'venom' };
// A swing counter: the renderer restarts the attack animation whenever this
// changes. attackFlash alone cannot do it, because a fast attacker refreshes the
// flash before it decays and the sprite would never restart.
export const swing = unit => { unit.attackSwing = (unit.attackSwing || 0) + 1; return unit.attackSwing; };
// Skill flourishes that also stagger their victims.
const STUNNING_SKILL_FX = new Set(['quake', 'spark', 'gale']);
// Both spellings of the instrument kind exist in the equipment catalogs: the
// imported rAthena records and the armory ladder say "Musical Instrument", while
// older authored gear files still say "Instrument". A bard's damage must not
// depend on which one it is holding.
const RANGED_WEAPON_KINDS = new Set(['Bow', 'Musical Instrument', 'Instrument', 'Whip', 'Revolver',
  'Rifle', 'Gatling Gun', 'Shotgun', 'Grenade Launcher']);
const RANGED_FAMILIES = new Set(['archer', 'hunter', 'bard', 'dancer', 'gunslinger']);

export function random(state) {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 4294967296;
}
// Ragnarok Online Renewal status-point progression (Base Lv. 1–150, Base Stat 1–120).
export const RO_INITIAL_STAT_POINTS = 100;
export const statPointGain = level => (level < 100 ? Math.floor(level / 5) + 3 : Math.floor(level / 10) + 13);
export function totalStatPoints(level = 1) {
  let pts = RO_INITIAL_STAT_POINTS;
  const clamped = Math.max(1, Math.min(MAX_BASE_LEVEL, Math.floor(level || 1)));
  for (let l = 1; l < clamped; l++) pts += statPointGain(l);
  return pts;
}
export const statRaiseCost = baseStat => (baseStat < 100
  ? Math.floor((Math.max(1, baseStat) - 1) / 10) + 2
  : 4 * Math.floor((baseStat - 100) / 5) + 16);
export function statRangeCost(currentAdded = 0, addCount = 0) {
  let cost = 0;
  for (let step = 0; step < addCount; step++) cost += statRaiseCost(1 + currentAdded + step);
  return cost;
}
export function spentStatPoints(attributes = {}) {
  return Object.entries(attributes || {}).reduce((sum, [id, count]) => (
    Object.hasOwn(ATTRIBUTES, id) && count > 0 ? sum + statRangeCost(0, count) : sum
  ), 0);
}
export function availablePoints(c) {
  return totalStatPoints(c?.level || 1) - spentStatPoints(c?.attributes);
}
export function statResetQuote(c) {
  if (!c || c.mapId || c.hp<=0 || c.status==='down' || c.cast) return null;
  const rows=Object.keys(ATTRIBUTES).flatMap(id=>{
    const raised=c.attributes?.[id]??0;
    return raised>0?[{id,raised,refund:statRangeCost(0,raised)}]:[];
  });
  if(!rows.length)return null;
  const refund=rows.reduce((sum,row)=>sum+row.refund,0);
  return {rows,refund,available:totalStatPoints(c.level),key:JSON.stringify([c.id,c.level,rows])};
}
// Older checkpoints record inherited ranks as one aggregate credit. Refund only
// ranks in this job's own catalog when we can prove none of that credit is lost.
export function currentJobSkillResetQuote(c) {
  if (!c || c.mapId || c.hp<=0 || c.status==='down' || c.cast) return null;
  const rows=[], kept={};
  for(const id of Object.keys(c.skills??{}).sort()){
    const def=SKILLS[id],rank=learnedRank(c,id);
    if(!def||!rank||!canLearnSkill(c.job,id))continue;
    if(def.job===c.job)rows.push({id,rank});
    else kept[id]=rank;
  }
  if(!rows.length)return null;
  const carry=Number.isInteger(c.skillPointCarry)?Math.max(0,c.skillPointCarry):inheritedSkillPointCredit(c);
  if(Object.values(kept).reduce((sum,rank)=>sum+rank,0)<carry)return null;
  if(Object.keys(kept).some(id=>prereqMet(c.skills,SKILLS[id])&&!prereqMet(kept,SKILLS[id])))return null;
  const refunded=skillPointsFor({...c,skills:kept,skillPointCarry:carry})-skillPointsFor(c);
  if(refunded!==rows.reduce((sum,row)=>sum+row.rank,0))return null;
  return {rows,kept,carry,refunded,key:JSON.stringify([c.id,c.job,c.jobLevel,carry,rows,kept])};
}
// A skill's cast range does not decide what scales its damage. Bows and
// firearms use DEX status ATK, but swords, axes and thrown Huuma use STR.
const STAT_FOCUS = Object.freeze({
  melee: {str:12,agi:4,vit:2,dex:1},
  fastMelee: {str:11,agi:6,luk:3,vit:1},
  criticalMelee: {str:9,agi:7,luk:6},
  venomBasics: {agi:9,str:8,luk:5},
  battlePriest: {agi:9,str:8,int:3,luk:2},
  enchantBlade: {str:11,agi:6,int:3,vit:1},
  tank: {vit:7,str:4,agi:2,dex:1},
  ranged: {dex:13,agi:5,luk:2},
  rangerStorm: {dex:8,agi:6,vit:3,luk:2},
  rangedProc: {dex:12,luk:6,agi:3},
  rangedControl: {dex:13,int:4,agi:3,vit:1},
  rangedBulwark: {dex:12,vit:5,agi:3},
  caster: {int:12,dex:4,vit:2},
  support: {int:12,vit:4,dex:3},
  acolyteHealer: {int:7,vit:4,dex:3},
  acolyteStriker: {int:7,dex:4,vit:2},
  spiritBurst: {str:10,int:6,vit:3},
  meleeArtillery: {str:11,vit:5,int:3,dex:1},
  cartCannon: {str:12,dex:4,int:3,vit:2},
  dragonBreath: {str:11,vit:6,int:2,dex:1},
  holyVanguard: {str:11,int:5,vit:3,dex:1},
  spellblade: {int:11,agi:5,str:3,dex:2,vit:1},
  novice: {str:5,agi:3,vit:2,dex:1},
});
const CASTER_BUILDS = new Set(['mage-bolts','mage-control','wizard-storm','wizard-control','sage-elemental','priest-exorcist','acolyte-striker','soul-linker-spirit','ninja-magic','minstrel-echo']);
const RANGED_PROC_BUILDS = new Set(['sniper-falcon','ranger-warg','reb-desperado']);
const RANGED_CONTROL_BUILDS = new Set(['archer-trapper','sniper-traps','ranger-trapper','gunslinger-grenade']);
const SPIRIT_BURST_BUILDS = new Set(['monk-asura','sura-asura']);
const MELEE_ARTILLERY_BUILDS = new Set(['mechanic-mado','mech-mado']);
const ASSASSIN_JOBS = new Set(['assassin','assassinCross','guillotineCross']);

// Shared with both Stats entry points so the shown build and priority are
// exactly the ones used in the allocation, even for the explicit Crit card.
export function statAllocationFocus(c) {
  const build = selectedBuild(c.job, c.buildId), job=JOBS[c.job];
  let key='melee', buildName=build?.name;
  const explicitCombat=!!build&&build.id===c.buildId;
  const compatibleCritCard=c.job==='assassin'&&(!explicitCombat||c.buildId==='assassin-katar');
  const critCard=compatibleCritCard?legacyTrainingPreset(c.job,c.skillTrainingPreset??c.buildId):null;
  const style=build?.statStyle||build?.style;
  const id=build?.id;
  const weaponKind=build?.gearWeaponKind;
  if(critCard?.id==='assassin-crit'){
    key='criticalMelee';
    buildName=critCard.name;
  }else if(c.job==='novice')key='novice';
  else if(c.job==='assassin'&&id==='assassin-katar')key='criticalMelee';
  else if(SPIRIT_BURST_BUILDS.has(id)&&['champion','sura','monk'].includes(c.job))key='spiritBurst';
  else if(c.job==='guillotineCross'&&['gc-sustain','assassin-poison'].includes(id))key='venomBasics';
  else if(c.job==='guillotineCross'&&['gc-ripper','assassin-katar'].includes(id))key='criticalMelee';
  else if(id==='sorc-fist')key='spellblade';
  else if(['ab-duple','priest-mace-battle'].includes(id))key='battlePriest';
  else if(c.job==='acolyte')key=id==='acolyte-striker'?'acolyteStriker':'acolyteHealer';
  else if(id==='rk-blade')key='enchantBlade';
  // Soul Reaper's Curse preset shares SP and debuffs; its offensive gear tag
  // must not erase the INT/VIT role selected by the player.
  else if(c.job==='soulReaper'&&['sr-curse','soul-linker-support'].includes(id))key='support';
  // Grand Cross uses ATK in Tactics; Gloria Domini instead uses MATK.
  else if(id==='crusader-spear'&&c.job==='crusader')key='holyVanguard';
  else if(build?.gearRole==='Support'||style==='support')key='support';
  else if(CASTER_BUILDS.has(id)||style==='caster'||build?.gearRole==='Magic')key='caster';
  else if(style==='tank'||build?.gearRole==='Tank')key='tank';
  else if(MELEE_ARTILLERY_BUILDS.has(id))key='meleeArtillery';
  else if(id==='knight-dragon'&&c.job==='runeKnight')key='dragonBreath';
  else if(['genetic-cart','genetic-cannon'].includes(id))key='cartCannon';
  // Endgame Arrow Storm needs enough speed and HP to keep firing in a pack.
  else if(c.job==='ranger'&&['ranger-arrowstorm','sniper-auto'].includes(id))key='rangerStorm';
  else if(RANGED_WEAPON_KINDS.has(weaponKind)||
    (!weaponKind&&(RANGED_FAMILIES.has(job?.family||c.job)||id==='rogue-bow'||id==='sc-bow'))){
    key=id==='gun-shotgun'?'rangedBulwark':RANGED_PROC_BUILDS.has(id)?'rangedProc':RANGED_CONTROL_BUILDS.has(id)?'rangedControl':'ranged';
  }else if(ASSASSIN_JOBS.has(c.job)||job?.family==='thief'||weaponKind==='Huuma Shuriken')key='fastMelee';
  return {key,buildName,priorities:Object.keys(STAT_FOCUS[key])};
}
// The stat points that the selected combat build would spend, as an {attribute: raises} map a
// player can commit with the allocate command. Each raise uses the same cost curve as manual training.
export function autoAllocationPlan(c, budget = availablePoints(c)) {
  const weights = STAT_FOCUS[statAllocationFocus(c).key];
  const draft = { ...(c.attributes || {}) }, plan = {};
  let remaining = Math.max(0, budget);
  for (;;) {
    let best = null;
    for (const [id, weight] of Object.entries(weights)) {
      const current = draft[id] || 0;
      if (current >= attributeCapForLevel(c.level)) continue;
      const cost = statRaiseCost(1 + current);
      if (cost > remaining) continue;
      // Project the next raise rather than treating an untouched off-stat
      // as urgent. Ties keep the advertised priority (object insertion order).
      const score = (current + 1) / weight;
      if (!best || score < best.score - 1e-9) best = { id, score, cost };
    }
    if (!best) break;
    draft[best.id] = (draft[best.id] || 0) + 1;
    plan[best.id] = (plan[best.id] || 0) + 1;
    remaining -= best.cost;
  }
  return plan;
}
// Add weapon power gradually, with a larger reward after the final safe checkpoint.
const WEAPON_REFINE_PROGRESSION = Object.freeze([0,4,8,12,17,24,32,43,55,69,84,93,103,114,126,137,148,162,222,290,360]);

export function refineBonuses(instance, { offhand = false } = {}) {
  const item = GEAR_ITEMS[instance?.itemId] || (typeof instance === 'string' ? GEAR_ITEMS[instance] : null);
  const level = Math.max(0, Math.min(20, Number(instance?.refine) || 0));
  if (!item?.refineable || !level) return { atk:0, matk:0, def:0 };
  if (item.slot !== 'weapon') {
    let def = 0;
    for (let current = 1; current <= level; current++) def += Math.floor((3 + current) / 4);
    return { atk:0, matk:0, def };
  }
  const perLevel = {1:2,2:5,3:8,4:14}[item.weaponLevel] || 0;
  const highAt16 = {1:16,2:32,3:32,4:48}[item.weaponLevel] || 0;
  const highPerLevel = {1:1,2:2,3:2,4:3}[item.weaponLevel] || 0;
  const high = level >= 16 ? highAt16 + (level - 16) * highPerLevel : 0;
  const value = perLevel * level + high + (offhand ? 0 : Math.round(WEAPON_REFINE_PROGRESSION[Math.floor(level)] * perLevel / 14));
  return { atk:value, matk:value, def:0 };
}
function itemOfInstance(instance) { return GEAR_ITEMS[typeof instance === 'string' ? instance : instance?.itemId]; }
export function canEquipGear(jobId, itemId, baseLevel = MAX_BASE_LEVEL) {
  const item = GEAR_ITEMS[itemId];
  if (!item || baseLevel < (item.equipLevel || 0) || item.excluded?.includes(jobId) || assassinBowBlocked(jobId,item)) return false;
  if (!item.classes) return true;
  for (let current = jobId; current; current = JOBS[current]?.parent) {
    if (current === 'novice' && jobId !== 'novice') break;
    if (item.classes.includes(current) || item.classes.includes(JOBS[current]?.family)) return true;
  }
  return false;
}
// `>`, `>=`, `<`, `<=`, `==` as the combo scripts spell them.
export function compare(left, op, right) {
  return op === '>=' ? left >= right : op === '<=' ? left <= right : op === '>' ? left > right
    : op === '<' ? left < right : left === right;
}
// Every gear set the adventurer currently completes. A set counts only when all of its
// pieces are worn at once, and the gates the upstream combo script carried are honoured
// (a `Refine ≥ 9` clause is not a bonus at +8). A `Refine` gate names the equipment slot
// it watches (`EQI_ARMOR`, `EQI_GARMENT`, …), which is the same name the catalog uses.
export function activeGearSets(c) {
  const gear = Object.values(c.gear || {}).map(instance => ({ instance, item: itemOfInstance(instance) }))
    .filter(entry => entry.item);
  const legal = ({instance}) => canEquipGear(c.job, typeof instance==='string'?instance:instance.itemId, c.level);
  const pieces = gear.filter(entry => !entry.item.setPieceId || legal(entry))
    .map(({ item }) => gearSetPieceId(item)).filter(Boolean);
  return gearSetOf(pieces).filter(set => (!set.boss||set.items.every(id=>gear.some(entry=>gearSetPieceId(entry.item)===id&&legal(entry)))) && (set.requires || []).every(rule => {
    if (rule.on === 'BaseLevel') return compare(c.level || 1, rule.op, rule.value);
    if (rule.on !== 'Refine') return false;
    const watched = gear.find(({ item }) => item.slot === rule.slot);
    return Boolean(watched && compare(watched.instance.refine || 0, rule.op, rule.value));
  }));
}
// Cards worn anywhere on the adventurer: socketed on gear pieces, or in the legacy single slot.
const unrankedCardSet=new Map();
function highestCardStars(c){
  let best=null;
  for(const [slot,instance] of Object.entries(c.gear||{})){
    if(slot===OFFHAND_DAGGER_SLOT&&!dualDaggersEquipped(c))continue;
    instance?.cardStars?.forEach((stars,index)=>{
      const id=instance.cards?.[index];
      if(id&&stars>(best?.get(id)||0))(best ||= new Map()).set(id,stars);
    });
  }
  if(c.card&&c.cardStars>(best?.get(c.card)||0))(best ||= new Map()).set(c.card,c.cardStars);
  return best??unrankedCardSet;
}
export function wornCards(c) {
  const cards = [];
  for (const [slot,instance] of Object.entries(c.gear||{})) {
    if(slot===OFFHAND_DAGGER_SLOT&&!dualDaggersEquipped(c))continue;
    for(const id of instance?.cards||[])cards.push(id);
  }
  if (c.card) cards.push(c.card);
  return cards;
}
export function activeCardCombos(c) {
  const worn = new Set(wornCards(c));
  return CARD_COMBOS.filter(combo => combo.cards.every(id => worn.has(id)));
}
function cardComboBonus(c) {
  return activeCardCombos(c).reduce((sum, combo) => {
    for (const [key, value] of Object.entries(combo.bonus)) sum[key] = (sum[key] || 0) + value;
    return sum;
  }, {});
}
export function stats(c, {legacyVitals=false}={}) {
  const job = JOBS[c.job], item = EQUIPMENT[c.equipment] || EQUIPMENT.training;
  const pet = petBonus(c.pet);
  const combo = cardComboBonus(c), album=characterAlbumBonuses(c);
  const gear = Object.entries(c.gear || {}).filter(([slot])=>slot!==OFFHAND_DAGGER_SLOT||dualDaggersEquipped(c))
    .map(([slot,instance])=>({slot,instance,item:itemOfInstance(instance)})).filter(entry=>entry.item);
  const bonuses={};
  let signature=null;
  const enchants=gear.map(({item,instance,slot})=>{
    const id=typeof instance==='string'?instance:instance.itemId;
    if(!(slot===item.slot||(item.slot.startsWith('accessory')&&['accessory1','accessory2'].includes(slot))||
        (slot===OFFHAND_DAGGER_SLOT&&item.slot==='weapon'))||!canEquipGear(c.job,id,c.level))return null;
    const trait=slot===OFFHAND_DAGGER_SLOT?null:gearTrait(item);
    if(slot==='weapon')signature=trait;
    const roll=instance.enchant?appliedEnchantStats(item,instance):null;
    for(const source of [trait?.stats,roll]){
      if(source)for(const key in source)bonuses[key]=(bonuses[key]||0)+source[key];
    }
    return roll;
  });
  const gearBonus=key=>bonuses[key]||0;
  const weaponEntry = c.gear?.weapon ? itemOfInstance(c.gear.weapon) : null;
  const isRangedAtk = Boolean((weaponEntry?.kind && RANGED_WEAPON_KINDS.has(weaponEntry.kind))
    || (!weaponEntry && RANGED_FAMILIES.has(job.family || c.job)));
  const wornCardIds = wornCards(c);
  const bestStars=highestCardStars(c);
  const cardPlaystyles=cardBattleEffects(wornCardIds,bestStars);
  const ordinary=ordinaryCardProfile(c), ob=ordinary.stats;
  const futureMvp=equippedFutureMvpEffects(gear);
  const ifrit=ifritJobBonus(futureMvp,c.jobLevel);
  const mvpHit=ifrit-10*(futureMvp.baphomet||0);
  const mvpFlee=-30*(futureMvp.thanatos||0);
  const cardSignature = cardSignatureBonuses(wornCardIds.filter(id=>!ownNormalCard(id)), {ranged:isRangedAtk,bestStars});
  for(const [key,value] of Object.entries(ob))cardSignature[key]=(cardSignature[key]||0)+value;
  cardSignature.hitChance=(cardSignature.hitChance||0)+(ob.hitScore||0)*.002;
  cardSignature.flee=(cardSignature.flee||0)+(ob.fleeScore||0)*.002;
  cardSignature.crit=(cardSignature.crit||0)+(ob.critPct||0)/100;
  const gearAttribute = key => gearBonus(key) + gear.reduce((sum,{item}) => sum + (item[key] || 0),cardSignature[key] || 0);
  const attributeCap = attributeCapForLevel(c.level);
  // Preserve pre-existing allocations in saves. Above-cap points become active at Lv. 99.
  const effectiveAttribute = id => Math.min(attributeCap, c.attributes?.[id] || 0);
  const [str, vit, agi, int, dex, luk] = ['str','vit','agi','int','dex','luk'].map(effectiveAttribute);
  const bonusStr = gearAttribute('str'), bonusVit = gearAttribute('vit'), bonusAgi = gearAttribute('agi');
  const bonusInt = gearAttribute('int'), bonusDex = gearAttribute('dex')+(supportTimed(c,'marionette_control')?.dex||0), bonusLuk = gearAttribute('luk');
  const totalStr = Math.max(0,str + bonusStr), totalVit = Math.max(0,vit + bonusVit), totalAgi = Math.max(0,agi + bonusAgi);
  const totalInt = Math.max(0,int + bonusInt), totalDex = Math.max(0,dex + bonusDex), totalLuk = Math.max(0,luk + bonusLuk);
  const roStr = 1 + totalStr, roAgi = 1 + totalAgi, roVit = 1 + totalVit;
  const roInt = 1 + totalInt, roDex = 1 + totalDex, roLuk = 1 + totalLuk;
  const roAttributes = {
    str: { base: 1 + str, bonus: bonusStr, total: roStr, nextCost: str < attributeCap ? statRaiseCost(1 + str) : null },
    agi: { base: 1 + agi, bonus: bonusAgi, total: roAgi, nextCost: agi < attributeCap ? statRaiseCost(1 + agi) : null },
    vit: { base: 1 + vit, bonus: bonusVit, total: roVit, nextCost: vit < attributeCap ? statRaiseCost(1 + vit) : null },
    int: { base: 1 + int, bonus: bonusInt, total: roInt, nextCost: int < attributeCap ? statRaiseCost(1 + int) : null },
    dex: { base: 1 + dex, bonus: bonusDex, total: roDex, nextCost: dex < attributeCap ? statRaiseCost(1 + dex) : null },
    luk: { base: 1 + luk, bonus: bonusLuk, total: roLuk, nextCost: luk < attributeCap ? statRaiseCost(1 + luk) : null },
  };
  const element = spellElement(c);
  const build = selectedBuild(c.job, c.buildId);
  const activeId = activeSkillId(c);
  const learned = c.element ? null : activeSkill(c);
  const learnedRankNow = learned && activeId ? learnedRank(c, activeId) : 0;
  // Passive skill ranks feed every derived stat below.
  const passive = learnedPassive(c.skills);
  // A learned active skill replaces the signature name, SP cost and cooldown.
  // Elemental casters keep their prepared spell when explicitly attuned via Spellbook.
  const spell = c.element ? ELEMENTS[element][combatJob(c.job)] : learned ? learned.name : element ? ELEMENTS[element][combatJob(c.job)] : build?.style === 'support' ? job.skill : build?.skills?.at(-1) || job.skill;
  const refined = gear.map(({instance,slot}) => refineBonuses(instance, {offhand:slot===OFFHAND_DAGGER_SLOT}));
  const cardBonus = key => gear.reduce((sum,{instance})=>
    sum + (instance.cards || []).reduce((value,id,index)=>value + (ownNormalCard(id)?0:scaledCardEffect(CARDS[id][key],instance.cardStars?.[index])),0),0);
  const gearAtk = pet.atk + (combo.atk || 0) + cardBonus('atk') + cardSignature.atk
    + gear.reduce((sum,{slot,item},i)=>{
      const raw=(item.atk||0)+refined[i].atk+(enchants[i]?.atk||0);
      return sum+(slot===OFFHAND_DAGGER_SLOT?Math.floor(raw*.5):raw);
    },0);
  const gearMatk = (cardSignature.matk || 0) + gear.reduce((sum,{item},i) => sum + (item.matk || 0) + refined[i].matk,0) + gearBonus('matk');
  const gearDef = pet.def + (combo.def || 0) + cardBonus('def') + (cardSignature.def || 0) + gear.reduce((sum,{item},i) => sum + (item.def || 0) + refined[i].def,0) + gearBonus('def');
  const extraHp = gear.reduce((sum,{item}) => sum + (item.hp || 0),0) + gearBonus('hp') + cardSignature.hp + pet.hp + (combo.hp || 0);
  const extraSp = (cardSignature.sp || 0) + gear.reduce((sum,{item}) => sum + (item.sp || 0),0) + gearBonus('sp');
  const gearRange = Math.max(1,...gear.map(({item}) => item.range || 1)) - 1;
  // Set bonuses from rAthena's own item combinations: flat stats add, percentages scale
  // the stat they name, and recovery points fold into regen (see scripts/build_gear_sets.py).
  const sets = activeGearSets(c);
  const setBonus = key => sets.reduce((sum, set) => sum + (set.bonus[key] || 0), 0);

  // RO HIT / FLEE / Perfect Dodge / CRIT
  const hitScore = 175 + c.level + roDex + Math.floor(roLuk / 3) + Math.round(passive.hit * 100) + cardSignature.hitScore + Math.round(100*(cardPlaystyles.phreeoni||0));
  const fleeScore = Math.round((100 + c.level + roAgi + Math.floor(roLuk / 5) + (setBonus('flee')+gearBonus('flee')) + Math.round(passive.flee * 100)) * (1 + setBonus('fleePct') / 100));
  const perfectDodge = 1 + Math.floor(roLuk / 10) + (ob.perfectDodge||0);
  const hit = Math.max(0.65, Math.min(0.99, 0.94 + totalDex * 0.003 + totalLuk * 0.001 + (c.level - 1) * 0.0003 + passive.hit + cardSignature.hitChance));
  // The ceiling used to be 0.65 while the monster accuracy floor below capped
  // practical dodge at 0.45, so the top third of the FLEE curve did nothing.
  // The ceiling is now high enough that AGI from gear still buys dodge; the
  // accuracy floor is what actually shape the curve (see hitChance in mobAi).
  const flee = Math.max(0.02, Math.min(0.80, (0.03 + totalAgi * 0.0045 + totalLuk * 0.001 + (setBonus('flee')+gearBonus('flee')) * 0.002 + passive.flee + (cardSignature.flee || 0)) * (1 + setBonus('fleePct') / 100)));
  const crit = (totalLuk > 0 ? (1 + totalLuk * 0.3) / 100 : 0) + gearBonus('crit') / 100 + passive.crit + setBonus('crit') / 100 + (cardSignature.crit || 0) + (onCooldown(c,CARD_GLORIA_TIMER) ? .06 : 0) + (supportTimed(c,'focus_deadly')?.bonus||0);

  // RO Attack Speed (ASPD): 200 - interval * 50, capped at MAX_ASPD = 192 (0.16s / 6.25 hits/s).
  const maxAspd = aspdCapForLevel(c.level);
  const baseAspd = 200 - job.interval * 50;
  const speedPct = passive.speed + (setBonus('speed')+gearBonus('speedPct')+album.speed+(ob.speedPct||0)) / 100 + (supplyBuff(c,'haste') ? .12 : 0);
  const rawAspd = baseAspd + totalAgi * 0.28 + totalDex * 0.07;
  // Late-game attack speed used to be a class privilege, not a goal. Job interval
  // sets a hard ceiling (200 - interval*50) and the only way past it was to be a
  // bow or katar class: at max AGI+DEX an Assassin reached 192 while a Warlock
  // stopped at 167 and a Lord Knight at 189, with nothing a player could do
  // about it. The aim here is that 192 is reachable by investing in AGI, not
  // handed out for picking the right job.
  //
  // The term converges each job toward the cap in proportion to how far behind it
  // starts, so a Warlock gains more absolute points than an Assassin and the
  // *relative* gap between classes is preserved - but only up to 90% of it, so a
  // class still has to bring AGI and gear. It ramps from Lv. 99 (when the 192 cap
  // unlocks) and is gated on AGI investment: a character holding no AGI gets
  // nothing, which keeps the stat meaningful instead of making every character
  // fast for free.
  const ASPD_CONVERGENCE = 0.30;
  const aspdRamp = Math.max(0, Math.min(1, (c.level - 99) / 51));
  const agiShare = Math.min(1, totalAgi / 100);
  const aspdConvergence = Math.max(0, 192 - baseAspd) * ASPD_CONVERGENCE * aspdRamp * agiShare;
  const aspdExact = Math.min(maxAspd, 200 - (200 - (rawAspd + aspdConvergence)) * Math.max(0.25, 1 - speedPct));
  const baseAttackInterval = (200 - aspdExact) / 50;

  // Only the build’s variable cast is reduced by DEX and INT.
  const baseCastTime = build?.castTime ?? job.castTime ?? 0;
  const castProgress = variableCastProgress(roDex,roInt);
  const castReduction = Math.sqrt(Math.min(1, Math.max(0, castProgress)));
  const strings=Math.max(supportTimed(c,'magic_strings')?.reduction||0,supportTimed(c,'ninja_sixteenth_night')?.reduction||0);
  const castCutPct=Math.min(40,gearBonus('castCutPct'));
  const castFactor=1-castCutPct/100;
  const castTime = baseCastTime > 0
    ? (castProgress >= 1 ? 0 : Math.max(0.05, Math.round(baseCastTime * (1 - castReduction) * Math.max(.5,1+(ob.castPct||0)/100) * (1-strings) * castFactor * 100) / 100))
    : 0;
  const instantCast = baseCastTime > 0 && castTime === 0;
  const castReductionPct = Math.min(castProgress >= 1 ? 100 : 99, Math.round((1-(1-castReduction)*(1-strings)*castFactor)*100));

  // RO Status ATK + Equip ATK (melee STR-primary, ranged Bow/Gun/Instrument/Whip DEX-primary).
  const statusAtkDelta = isRangedAtk
    ? totalDex * 2 + Math.floor(totalStr / 5) + Math.floor(totalLuk / 3) + Math.floor(roDex / 10) ** 2
    : totalStr * 2 + Math.floor(totalDex / 5) + Math.floor(totalLuk / 3) + Math.floor(roStr / 10) ** 2;
  const statusAtk = job.atk + (c.level - 1) * 2 + statusAtkDelta + passive.atk;
  const equipAtk = item.atk + 2 * (c.refine || 0) + gearAtk + setBonus('atk') + album.atk + (!ownNormalCard(c.card)?scaledCardEffect(CARDS[c.card]?.atk,c.cardStars):0);
  const astral=RENEWAL_BATTLE_STATE.get(c), astralStance=astral?.mapId===c.mapId?astral.stance:null;
  const solar = astralStance?.name === 'solar' ? 0.035 + 0.015 * astralStance.rank : 0;
  const katarPower = 1 + katarHandlingPercent(weaponEntry,c.gear?.weapon?.refine) / 100;
  const atk = Math.round((statusAtk + equipAtk) * (1 + Math.max(c.buffAtk||0,supportTimed(c,'sn_blessing')?.attack||0,supportTimed(c,'so_striking')?.attack||0,supportTimed(c,'maximize_power')?.attack||0) + solar) * (1 + setBonus('atkPct') / 100) * katarPower);

  // RO Status MATK + Equip MATK.
  const statusMatkDelta = Math.floor(totalInt * 2 + Math.floor(totalInt / 2) + Math.floor(totalDex / 5) + Math.floor(totalLuk / 3) + Math.floor(roInt / 10) ** 2);
  const statusMatk = job.atk + (c.level - 1) * 2 + statusMatkDelta + passive.matk;
  const equipMatk = (item.matk || 0) + gearMatk + setBonus('matk') + album.matk;
  const matk = Math.round((statusMatk + equipMatk) * (1+Math.max(supportTimed(c,'moonlight_serenade')?.bonus||0,supportTimed(c,'mystical_amplification')?.bonus||0)) * (1 + (setBonus('matkPct')+(ob.matkPct||0)) / 100));

  // RO Soft DEF + Hard DEF & Soft MDEF + Hard MDEF.
  const softDef = job.def + Math.floor((c.level - 1) / 3) + Math.floor(totalVit / 2) + passive.def;
  const hardDef = item.def + (c.refine || 0) + gearDef + setBonus('def') + album.guard - 30*(futureMvp.thanatos||0) + (!ownNormalCard(c.card)?scaledCardEffect(CARDS[c.card]?.def,c.cardStars):0);
  const angelusDef=Math.max(supportTimed(c,'angelus')?.defense||0,supportTimed(c,'assumptio')?.defense||0,supportTimed(c,'professor_spirit_ward')?.defense||0);
  const lunarDef=.03*learnedRank(c,'sg_lunar_comfort')+(astralStance?.name==='lunar'? .025+.012*astralStance.rank:0);
  const firearmGuard=['Revolver','Rifle','Shotgun','Gatling Gun','Grenade Launcher'].includes(weaponEntry?.kind)?learnedRank(c,'rl_field_guard')*.02:0;
  const bladeGuard=weaponEntry?.kind==='Two-Handed Sword'?.02*learnedRank(c,'lk_iron_guard'):0;
  const def = Math.round((softDef*(1+Math.max(angelusDef,supportTimed(c,'echo_song')?.bonus||0)+lunarDef+bladeGuard+firearmGuard) + hardDef) * (1 + (setBonus('defPct')+gearBonus('defPct')) / 100) * (unlimitFactor(c)>0?.7:1));
  const softMdef = totalInt + Math.floor(totalVit / 5) + Math.floor(totalDex / 5);
  const hardMdef = gear.reduce((sum,{item}) => sum + (item.mdef || 0),0) + setBonus('mdef') + gearBonus('mdef') + (cardSignature.mdef || 0) + album.guard;
  const mdef = softMdef + hardMdef - (cardPlaystyles.detaleBoss?20:0);

  const classGrowth = JOB_VITALITY_ENABLED && !legacyVitals;
  const growth = classGrowth ? jobGrowth(c.level,job.family||c.job) : {hp:(c.level-1)*14,sp:c.level*4};
  // Some third jobs inherited the second job’s base HP from the roster data.
  // Preserve the best base HP within that promotion chain, not a second bonus
  // to VIT, cards, or equipment. Keep the old value for legacy saves.
  let jobHp=job.hp;
  if(classGrowth){
    for(let p=job.parent;p&&JOBS[p];p=JOBS[p].parent)jobHp=Math.max(jobHp,JOBS[p].hp);
  }
  const steelHp=c.job==='champion' ? 1+.03*learnedRank(c,'champion_steel_body') : 1;
  const baseHp = Math.max(1,Math.round((jobHp + growth.hp + totalVit * 10 + extraHp + setBonus('hp') + passive.hp) * (1 + totalVit * 0.004 + (setBonus('hpPct')+gearBonus('hpPct')+(ob.hpPct||0)) / 100)*(cardPlaystyles.eddga ? .75:1)*steelHp));
  const swingHaste=supportTimed(c,'swing_dance')?.haste||0;
  const stellarInterval=astralStance?.name==='stellar'?1-(.045+.015*astralStance.rank):1;
  const interval=Math.max((200-maxAspd)/50,baseAttackInterval*stellarInterval/(1+swingHaste));
  const effectiveAspd=200-interval*50;
  const footwear=c.gear?.footwear;
  const footwearId=typeof footwear==='string'?footwear:footwear?.itemId;
  const accessoryWalkPct=gearBonus('walkPct');
  const footwearWalkPct=footwearId&&canEquipGear(c.job,footwearId,c.level)?footwearWalkingBonus(itemOfInstance(footwear)):0;
  return { ...job, speed: job.speed * 1.3 * (1+(footwearWalkPct+accessoryWalkPct)/100+swingHaste+Math.max(merchantMoveBonus(c),supportTimed(c,'whitesmith_cart_boost')?.speed||0)+(supplyBuff(c,'move') ? .25 : 0)+(supportTimed(c,'stalker_chase_walk')?.speed||0)+(c.mapId? .12*(cardPlaystyles.eddga||0):0)), element, build, skill:spell,
    cost:learned ? skillSpForJob(learned,learnedRankNow,c.job) : job.cost, cooldown:learned ? learned.cooldown : job.cooldown,
    skillRank:learnedRankNow,
    skillFx:learned ? learned.fx : element ? ELEMENT_FX[element] || 'bolt' : null,
    baseCastTime, castTime, castReductionPct, instantCast,
    hit, flee, hitScore, fleeScore, perfectDodge,
    footwearWalkPct, accessoryWalkPct, aspd: Math.min(maxAspd,Math.round(effectiveAspd)),
    aspdExact:effectiveAspd, maxAspd, interval,
    roAttributes, isRangedAtk,
    stellarInterval,
    statusAtk, equipAtk, statusMatk, equipMatk, softDef, hardDef, softMdef, hardMdef,
    skillBonus:totalDex * 2 + passive.skill,
    healStatBonus:totalInt * 2 + passive.skill,
    crit,
    criticalHitMultiplier:1.5 * (1 + (setBonus('critDamagePct')+gearBonus('critDamagePct')+(ob.critDamagePct||0)) / 100),
    skillCritChance:setBonus('skillCritPct') / 100,
    cardPlaystyles, ordinary, futureMvp,
    magicDamageMultiplier:1 + (setBonus('magicDamagePct')+album.magic+gearBonus('magicDamagePct')) / 100,
    signature,castCutPct,skillDamagePct:gearBonus('skillDamagePct'),basicPct:gearBonus('basicPct'),strikePct:gearBonus('strikePct'),
    areaPct:gearBonus('areaPct'),bossPct:gearBonus('bossPct'),
    enchantPhysicalDamagePct:gearBonus(isRangedAtk?'rangedDamagePct':'meleePhysicalDamagePct'),
    healingReceivedMultiplier:1+gearBonus('healingReceivedPct')/100,
    regen:(ob.regenMask&2)?0:Math.max(0,(0.9+Math.min(0.8,Math.max(0,c.level-10)*.02)+totalInt*.03+passive.regen+setBonus('hpRegen')*.01+setBonus('spRegen')*.02+(cardSignature.spRegen||0)+(supportTimed(c,'song_of_mana')?.bonus||0))*(1+((ob.spRegenPct||0)+gearBonus('spRegenPct'))/100)),
    // On-field HP recovery. There was none: a character on a field could only be
    // healed by a potion or a party healer, so a solo adventurer's HP only ever
    // went down. Scaled from max HP, because a flat number is meaningless once a
    // late character carries thousands of HP. See docs/balance/SPECIES-TUNING-
    // AND-EVIDENCE.md for the measured before/after.
    hpRegen:(ob.regenMask&1)?0:life(c,Math.max(0,(Math.max(1.2,Math.round(baseHp*FIELD_HP_REGEN_PER_SECOND*100)/100)+(cardSignature.hpRegen||0))*(1+(ob.hpRegenPct||0)/100))),
    skillPower:learnedSkillPower(c),
    healingMultiplier:1 + (setBonus('healPct') + gearBonus('healPct') + album.healing) / 100,
    hp:life(c,baseHp),
    // Raw formula inputs versus character-sheet attack in actual damage units.
    atk, def, matk, mdef,
    combatAtk: Math.round(atk * PLAYER_DAMAGE_SCALE * worldDamageUnitAtLevel(c.level)),
    combatMatk: Math.round(matk * PLAYER_DAMAGE_SCALE * worldDamageUnitAtLevel(c.level)),
    damageScale: PLAYER_DAMAGE_SCALE * worldDamageUnitAtLevel(c.level),
    blindRes:gear.reduce((sum,{item}) => sum + (item.blindRes || 0),0),
    sp:Math.round((45 + growth.sp + totalInt * 4 + extraSp + setBonus('sp') + passive.sp) * (1 + totalInt * 0.003 + (setBonus('spPct')+(ob.spPct||0)) / 100)),
    range:(BATTLE_PRIEST_BUILDS.has(build?.id)||['sc-dagger-menace','sorc-fist'].includes(build?.id))&&!isRangedAtk?Math.min(2.7,job.range+gearRange+passive.range):job.range+gearRange+passive.range };
}
export function character(id, name, sex = 'm') {
  return { id, ownerId: 'local-player', name, sex, job: 'novice', level: 1, exp: 0, jobLevel: 1, jobExp: 0,
    hp: 100, sp: 49, mapId: null, partyId: null, x: 0, y: 0, home: { x: 0, y: 0 },
    direction: 0, stance: 'idle', status: 'camp', order: 'farm', destination: null, targetId: null,
    cooldown: 0, attackTimer: 0, attackFlash: 0, cast: null, potions: 10, tactic: 'safe', tactics: { ...TACTIC_PRESETS.safe, retreatAt: 0, spPotionAt: 0 }, autoBattle: { enabled: true, target: 'all', radius: 32, wholeMap: false, standing: false, skillsOnly: false }, equipment: 'training', gear:{},
    assignment: 'balanced', buildId: null, buffTimer: 0, buffAtk: 0, kills: 0, earned: 0,
    skills: { first_aid: 1 }, activeSkill: 'first_aid', activeSkills: ['first_aid'] };
}
function refreshGearCounts(s) {
  const counts = {};
  for (const instance of s.inventory.gearItems || []) counts[instance.itemId] = (counts[instance.itemId] || 0) + 1;
  s.inventory.gear = counts;
}
function makeGearInstance(s,itemId,affixes=[]) { return {uid:`g${s.nextId++}`,itemId,refine:0,affixes:affixes.map(a=>({...a}))}; }
export function rollGearAffixes(s,itemId) {
  const item=GEAR_ITEMS[itemId];
  if(!item) return [];
  const candidates=Object.entries(GEAR_AFFIXES).filter(([,affix])=>!affix.progressionOnly&&affix.slots.includes(item.slot));
  const count=1+Math.floor(random(s)*3), rolled=[];
  for(let i=0;i<count&&candidates.length;i++) {
    const [id,affix]=candidates.splice(Math.floor(random(s)*candidates.length),1)[0];
    rolled.push({id,value:affix.min+Math.floor(random(s)*(affix.max-affix.min+1))});
  }
  return rolled;
}
export function rollDroppedGearAffixes(s,itemId){
  // Keep the old RNG draws so cards, ore, eggs and combat do not jump streams.
  rollGearAffixes(s,itemId);
  return [];
}
function returnInvalidOffhand(s,c) {
  const offhand=c.gear?.offhand;
  if(!offhand)return false;
  if(dualDaggersEquipped(c)&&['weapon',OFFHAND_DAGGER_SLOT].every(slot=>{
    const gear=c.gear[slot];return canEquipGear(c.job,typeof gear==='string'?gear:gear.itemId,c.level);
  }))return false;
  delete c.gear.offhand;
  s.inventory.gearItems.push(typeof offhand==='string'?makeGearInstance(s,offhand):offhand);
  log(s,`${c.name} returned the off-hand dagger to the bag.`);
  return true;
}
// Only the standard roll from a regular field monster can enter this route.
export function receiveRegularFieldGear(s,itemId,affixes) {
  // GM-only gear never drops from a regular field monster.
  if (!Object.hasOwn(GEAR_ITEMS,itemId) || GEAR_ITEMS[itemId].gmOnly || !canPickUpFieldGear(s)) return {item:null,zeny:0};
  if (!s.inventory.autoSale) return {item:addGearToBag(s,itemId,affixes),zeny:0};
  const item=makeGearInstance(s,itemId,affixes);
  s.inventory.gearItems ??= [];
  const zeny=quoteAutoSaleDrop(s,item,sellPrice);
  if (zeny) s.inventory.zeny+=zeny;
  else {s.inventory.gearItems.push(item);refreshGearCounts(s);}
  discoverRecords(s,{item:itemId});
  return {item,zeny};
}
export function addGearToBag(s,itemId,affixes=[]) {
  // `gm: true` is the only way an admin-only item enters a bag; the GM grant
  // path passes it, every ordinary acquisition path does not.
  if(!Object.hasOwn(GEAR_ITEMS,itemId)) return null;
  s.inventory.gearItems ||= [];
  const instance=makeGearInstance(s,itemId,affixes);
  s.inventory.gearItems.push(instance); refreshGearCounts(s); discoverRecords(s,{item:itemId}); return instance;
}
// World chat is local until multiplayer exists. Messages live in s.chat; drop and system
// lines are read from the journal by the UI, so combat code stays unchanged.
export const CHAT_CHANNELS = ['world', 'whisper', 'guild', 'friends'];
// The roster's logo has twelve slots. Artwork is supplied later; until then the slots stay empty.
export const GUILD_LOGO_SLOTS = 12;
// Expedition quests run in order. Each counts progress from the moment its stage opens.
export const GUILD_QUESTS = [
  { id: 'clear-fields', name: 'Clear the fields', text: 'Defeat 100 monsters with your adventurers.', metric: 'enemiesDefeated', count: 100, reward: 500 },
  { id: 'keep-word', name: 'Keep your word', text: 'Claim 3 bounty contracts.', metric: 'bountiesClaimed', count: 3, reward: 800 },
  { id: 'sanctuary', name: 'Sanctuary breaker', text: 'Defeat Baphomet.', metric: 'bossKills', count: 1, reward: 1500 },
];
export function guildMetric(s, key) {
  if (key === 'enemiesDefeated') return s.milestones.enemiesDefeated ?? 0;
  if (key === 'bountiesClaimed') return s.milestones.bountiesClaimed ?? 0;
  return s.milestones[key] ?? 0;
}
export function guildState(s) {
  ensureRecords(s);
  const g = s.guild, quest = GUILD_QUESTS[g.questStage] ?? null;
  const progress = quest ? Math.min(quest.count, Math.max(0, guildMetric(s, quest.metric) - g.questBase)) : quest;
  return { name: g.name, logo: g.logo, quest, progress, complete: !quest, members: s.characters };
}
// The roster holds up to this many hunting contracts at once; each counts kills separately.
export const MAX_CONTRACTS = 3;
export const CHAT_MAX_LENGTH = 200;
export const CHAT_HISTORY = 200;
// Collection book and achievements. Records are created lazily so older saves still load.
export function ensureRecords(s) {
  s.collection ||= { monsters: {}, items: {}, cards: {} };
  s.collection.monsters ||= {}; s.collection.items ||= {}; s.collection.cards ||= {};
  s.achievements ||= { claimed: {} }; s.achievements.claimed ||= {};
  s.milestones.bountiesClaimed ??= 0;
  s.inventory.eggs ||= { common: 0, rare: 0, epic: 0, legendary: 0 };
  s.inventory.pets ||= [];
  s.chat ||= [];
  s.friends ||= [];
  s.bounties ||= [];
  if (!s.guild) s.guild = { name: 'Adventurer Roster', logo: null, questStage: 0, questBase: 0 };
  s.guild.questBase ??= guildMetric(s, GUILD_QUESTS[Math.min(s.guild.questStage, GUILD_QUESTS.length - 1)].metric);
  return s;
}
export function discoverRecords(s,{monster,item,card}={}) {
  ensureRecords(s);
  if(monster) s.collection.monsters[monster]=(s.collection.monsters[monster]||0)+1;
  if(item) s.collection.items[item]=true;
  if(card) s.collection.cards[card]=true;
}
// Base resale is half the shop price. Ordinary high-value resale has a softer upper tier.
export const SELL_RATE = 0.5;
export function sellPrice(itemId) {
  const price=shopPrice(itemId);
  return Number.isFinite(price) ? ordinaryResalePrice(Math.floor(price*SELL_RATE),isCuratedSetGear(GEAR_ITEMS[itemId])) : 0;
}
const achievementKills=s=>s.milestones.enemiesDefeated??0;
const distinctMonsters=s=>PLACED_MONSTERS.filter(id => (s.collection?.monsters?.[id] || 0) > 0).length;
export const ACHIEVEMENTS = [
  { id:'first-hunt', name:'First hunt', text:'Defeat your first monster.', reward:50, done:s=>achievementKills(s)>=1 },
  { id:'hunter-50', name:'Field hand', text:'Defeat 50 monsters.', reward:300, done:s=>achievementKills(s)>=50 },
  { id:'hunter-250', name:'Veteran of the fields', text:'Defeat 250 monsters.', reward:1000, done:s=>achievementKills(s)>=250 },
  { id:'contract-done', name:'Contract kept', text:'Claim a bounty.', reward:200, done:s=>(s.milestones.bountiesClaimed??0)>=1 },
  { id:'first-boss', name:'Sanctuary breaker', text:'Defeat Baphomet.', reward:500, done:s=>s.milestones.bossKills>=1 },
  { id:'mvp-slayer', name:'Desert victor', text:'Defeat Phreeoni.', reward:500, done:s=>Boolean(s.maps?.lair?.bossFirstClear||s.maps?.lair?.bossDefeated) },
  { id:'collector-5', name:'Curious eye', text:'Record five kinds of monster in the book.', reward:200, done:s=>distinctMonsters(s)>=5 },
  { id:'collector-all', name:'Complete bestiary', text:'Record every kind of monster in the book.', reward:800, done:s=>PLACED_MONSTERS.every(id => (s.collection?.monsters?.[id] || 0) > 0) },
  { id:'first-card', name:'Card collector', text:'Find your first card.', reward:300, done:s=>Object.keys(s.collection?.cards||{}).length>=1 },
];
export function achievementState(s) {
  ensureRecords(s);
  return ACHIEVEMENTS.map(a => ({ ...a, complete:a.done(s), claimedAt:s.achievements.claimed[a.id] ?? null }));
}
export function effectiveTactics(c) {
  const preset = TACTIC_PRESETS[c.tactic] || TACTIC_PRESETS.safe;
  return { ...preset, spPotionAt: 0, ...(c.tactics || {}) };
}
export function roleOf(c) {
  if(BATTLE_PRIEST_BUILDS.has(c.buildId))return 'frontline';
  const build=selectedBuild(c.job,c.buildId);
  if(build?.skillIds && c.buildId===build.id){
    if(['frontline','tank'].includes(build.style))return 'frontline';
    if(['control','ranged'].includes(build.style))return 'ranged';
    if(build.style==='support')return 'support';
  }
  return JOB_ROLES[c.job]||'frontline';
}
export function partyOf(s, c) { return c.partyId ? s.parties.find(p => p.id === c.partyId) || null : null; }
export function leaderOf(s, c) { const p = partyOf(s, c); return p ? s.characters.find(v => v.id === p.leaderId) || null : null; }
export function isLeader(s, c) { const p = partyOf(s, c); return !!p && p.leaderId === c.id; }
function leaderAvailable(s, c) {
  const leader = leaderOf(s, c);
  return leader && leader !== c && active(leader) && leader.mapId === c.mapId && leader.order !== 'retreat' && leader.status !== 'retreating' ? leader : null;
}
function ensureLeaders(s) {
  for (const p of s.parties) {
    const members = s.characters.filter(c => c.partyId === p.id);
    if (members.length < 2) continue;
    const leader = members.find(c => c.id === p.leaderId);
    if (!leader || !active(leader)) {
      const next = members.find(c => active(c));
      if (next && next.id !== p.leaderId) { p.leaderId = next.id; log(s, next.name + ' takes the lead of ' + p.name + '.'); }
    }
  }
}
export function createGame(seed = 712711, { soloMapId, staticPopulationAnchors = false } = {}) {
  const s = { version: VERSION, geometryVersion:2, nativeSectionSaveVersion:NATIVE_SECTION_SAVE_VERSION, authoredWorldScaleVersion:AUTHORED_WORLD_SCALE_VERSION, nativeWorldScaleVersion:NATIVE_WORLD_SCALE_VERSION, importedMapVersion:1, populationVersion:1, bossBalanceVersion:1, progressionVersion:1, baseTempoRevision:BASE_TEMPO_REVISION, fieldBalanceVersion:2, regularCombatRevision:REGULAR_COMBAT_REVISION, combatNumberRevision:COMBAT_NUMBER_REVISION, fieldMinibossVersion:1, ownerId: 'local-player', seed, time: 0, nextId: 1, characters: [character('c1', 'Aren'), character('c2', 'Lyra', 'f')],
    parties: [], maps: {}, inventory: { zeny: 150, materials: {}, cards: {}, socketed: {}, minibossTokens: {}, items:{red_potion:0,blue_potion:0,phracon:0,emveretarcon:0,elunium:0,oridecon:0,bradium:0,carnium:0}, gear:{}, gearItems:[], equipment: Object.fromEntries(Object.keys(EQUIPMENT).filter(id => id !== 'training').map(id => [id, 0])) },
    milestones: { bossKills: 0, forestKills: 0, expeditionStep: 0, legacyRosterLimit: 2, miniBossKills: 0, miniBossMaps: {}, mvpKills: 0, mvpMaps: {} }, journal: [], effects: [], bounties: [] };
  ensureRecords(s);
  if(soloMapId!==undefined){
    if(!Object.hasOwn(MAPS,soloMapId))throw Error('Unknown solo map.');
    const map=MAPS[soloMapId];
    populateField(s,map.boss?map:{...map,count:0});
    return s;
  }
  for (const map of Object.values(MAPS)) populateField(s,map,undefined,{staticPopulationAnchors});
  // Allocate bonuses after the base roster so unrelated fields retain their
  // established monster IDs and deterministic simulation ordering.
  for (const map of Object.values(MAPS)) ensureHuntDensity(s,map);
  for (const itemId of ['knife','sword','bow','rod','mace','cotton_shirt','cotton_shirt','guard','guard','cap','cap','hood','hood','sandal','sandal','clip','clip']) addGearToBag(s,itemId);
  log(s, 'Your adventurers begin with two Novices. Deploy them together or explore them separately.');
  ensureTripleDensity(s);
  ensureAreaDensity(s);
  return s;
}
export function populateField(s, map, gate,{staticPopulationAnchors=false}={}) {
  const prior=s.maps[map.id], firstClear=map.boss&&(prior?.bossFirstClear||prior?.bossDefeated);
  s.maps[map.id] = { id: map.id, monsters: [], telegraph: null, bossTimer: 8, bossDefeated: false, respawn: 0,
    ...(firstClear ? {bossFirstClear:true} : {}),
    ...(prior?.mvpDefeatCount ? {mvpDefeatCount:prior.mvpDefeatCount} : {}) };
  const zones = map.zones || [];
  // Adding or repopulating a region must not advance the guild's established combat RNG.
  const placementRng = { seed: ((s.seed ^ (map.placementSeed || 0x5bd1e995)) >>> 0) || 1 };
  const bounds = mapBounds(map.id);

  if (map.boss) {
    const bossPos = map.bossSpawn || map.importedBossSeat || { x: 0, y: 0 };
    spawn(s, map.id, map.monster, bossPos);
    const retinue = map.retinue || (map.species || []).slice(1);
    for (let i = 1; i < map.count && retinue.length; i++) {
      const rKind = retinue[(i - 1) % retinue.length];
      const side = i % 2 === 1 ? -1 : 1;
      const rank = Math.floor((i - 1) / 2);
      const rx = bossPos.x + side * (5.5 + rank * 3.5 + random(placementRng) * 1.2);
      const ry = bossPos.y - 4.5 - rank * 2.5 - random(placementRng) * 1.2;
      spawn(s, map.id, rKind, { x: rx, y: ry });
    }
    return;
  }

  const species = map.species?.length ? map.species : [map.monster, map.alternateMonster].filter(Boolean);
  const miniSlot = map.miniBoss && map.count >= 4 ? map.count - 1 : -1;
  const eliteSlot = roamingEliteSlot(map);

  for (let i = 0; i < map.count; i++) {
    if (i === miniSlot) {
      const inner = zones.at(-1) || { x: 0, y: -Math.round(bounds.y * 0.45), r: 8 };
      const ang = random(placementRng) * Math.PI * 2;
      const rad = 1.5 + random(placementRng) * Math.min(5, inner.r || 6);
      const pocket={x:inner.x+Math.cos(ang)*rad,y:inner.y+Math.sin(ang)*rad};
      const position=staticPopulationAnchors?pocket:roamingRankedSpawnPoint(map.id,map.deploy,null,bounds,
        armoryDraw('miniboss:start:x:'+map.id+':'+s.seed),armoryDraw('miniboss:start:y:'+map.id+':'+s.seed));
      spawn(s,map.id,map.miniBoss,position,{isMiniBoss:true});
      continue;
    }
    const kind = species[i % species.length];
    const isElite = i === eliteSlot;
    // Small packs share an anchor. The first three use authored pockets;
    // subsequent packs use seeded walkable anchors across the field.
    const pocket = packPosition(map, i, placementRng);
    const position=isElite&&!staticPopulationAnchors?roamingRankedSpawnPoint(map.id,map.deploy,null,bounds,
      armoryDraw('elite:start:x:'+map.id+':'+s.seed),armoryDraw('elite:start:y:'+map.id+':'+s.seed)):pocket;
    spawn(s, map.id, kind, position, isElite ? { isElite: true } : undefined);
  }
  // Explicit fixtures can include a nominated boss. Normal field generation
  // and save repair wait for an occupied live tick before admitting a pilot.
  if (gate) populateFieldMvps(s, map, gate);
}
function packPosition(map, slot, rng) {
  const pack = Math.floor(slot / 2);
  // Derive the same anchor independently for both slots in the pack.
  const anchorRng = { seed: ((map.placementSeed || 0x5bd1e995) ^ Math.imul(pack + 1, 0x9e3779b1)) >>> 0 };
  const zones = map.zones || [];
  const anchor = pack < zones.length ? zones[pack] : randomFloorCell(map.id, random(anchorRng), random(anchorRng), mapBounds(map.id));
  const angle = random(rng) * Math.PI * 2, radius = Math.sqrt(random(rng)) * 1.8;
  return { x: anchor.x + Math.cos(angle) * radius, y: anchor.y + Math.sin(angle) * radius };
}
// Top up legacy saves without replacing existing monsters, targets, HP or timers.
export function ensureFieldPopulation(s, map) {
  if (map.boss) return;
  const field = s.maps[map.id];
  const rng = { seed: ((map.placementSeed || 0x5bd1e995) ^ 0x769ad143) >>> 0 };
  const species = map.species?.length ? map.species : [map.monster, map.alternateMonster].filter(Boolean);
  const ordinaryCount = field.monsters.filter(m => !m.isFieldMvp).length;
  for (let i = ordinaryCount; i < map.count; i++) {
    spawn(s, map.id, species[i % species.length], packPosition(map, i, rng));
  }
}
export function ensureHuntDensity(s,map){
  const plan=EXTRA_HUNT_PACKS[map.id],field=s.maps[map.id];
  if(!plan||!field||map.boss)return;
  const species=map.species??[],zones=map.zones??[];
  if(!species.length)return;
  const used=new Set(field.monsters.map(m=>m.huntPackSlot));
  const anchorFor=(key,i)=>{
    const entry=map.deploy;
    const ref=key==='trail'?entry:zones[key];
    if(!ref)return null;
    const candidates=[];
    // Choose actual on-floor sites visible from the existing pocket, not
    // random global cells or disconnected rooms.
    for(const r of key==='trail'?[7,8,9,10,11]:[5.5,6.5,7.5,8.5,9.5]){
      for(let j=0;j<16;j++){
        const ang=(j+i*5)*Math.PI/8,p={x:ref.x+r*Math.cos(ang),y:ref.y+r*Math.sin(ang)};
        if(!onFloor(map.id,p)||!clearFloorLine(map.id,ref,p))continue;
        if(Math.hypot(p.x-entry.x,p.y-entry.y)<6.8)continue;
        let clearance=0;
        for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]])if(onFloor(map.id,{x:p.x+dx,y:p.y+dy}))clearance++;
        if(clearance<3)continue;
        const distance=Math.min(10,...field.monsters.map(m=>Math.hypot(m.spawnHome.x-p.x,m.spawnHome.y-p.y)));
        if(distance>=2.5)candidates.push({p,score:distance*1.5+clearance});
      }
    }
    return candidates.sort((a,b)=>b.score-a.score)[0]?.p;
  };
  for(const [i,key] of plan.entries()){
    if(used.has(i*2)&&used.has(i*2+1))continue;
    const spot=anchorFor(key,i);
    if(!spot)continue;
    for(let j=0;j<2;j++){
      if(field.monsters.length>=mapMonsterLimit(map.id))return;
      const slot=i*2+j;if(used.has(slot))continue;
      const q={x:spot.x+(j===0?-.75:.75),y:spot.y};
      const before=field.monsters.length;
      spawn(s,map.id,species[(slot+i)%species.length],onFloor(map.id,q)&&clearFloorLine(map.id,spot,q)?q:spot);
      field.monsters[before].huntPackSlot=slot;
    }
  }
  const trial=DENSITY_TRIAL[map.id];
  if(!trial)return;
  let slot=plan.length*2;
  const add=([x,y],kind)=>{
    const current=slot++;
    if(used.has(current)||field.monsters.length>=mapMonsterLimit(map.id))return;
    const point={x,y};
    if(!onFloor(map.id,point)||distance(map.deploy,point)<25)return;
    spawn(s,map.id,kind,point);
    field.monsters.at(-1).huntPackSlot=current;
  };
  for(const [i,pack] of trial.packs.entries()){
    pack.forEach((point,j)=>add(point,j===3 ? species[(i+1)%species.length] : zones[i].kind));
  }
  trial.roam.forEach((point,i)=>add(point,species[i%species.length]));

}
// Allocate the new slots last, retaining all IDs and state from the 66-mob
// build while making save upgrades idempotent.
export function ensureTripleDensity(s){
  for(const [id,plan] of Object.entries(TRIPLE_DENSITY)){
    const map=MAPS[id],field=s.maps[id];
    const used=new Set(field.monsters.map(m=>m.huntPackSlot));
    let slot=firstTripleSlot(id);
    const add=([x,y],kind)=>{
      const current=slot++;
      if(used.has(current)||field.monsters.length>=mapMonsterLimit(id))return;
      const point={x,y};
      if(!onFloor(id,point)||distance(map.deploy,point)<26)return;
      spawn(s,id,kind,point);
      field.monsters.at(-1).huntPackSlot=current;
    };
    const {species}=map;
    for(const [i,pack] of plan.packs.entries()){
      pack.forEach((p,j)=>add(p,species[(i+Number(j===3))%species.length]));
    }
    plan.roam.forEach((p,i)=>add(p,species[i%species.length]));
  }
}
// Area slots use the packaged native-floor points. Their stable defaults
// also let the save codec store compact records without dropping live state.
export function areaMobDefaults(mapId,slot,id){
  const position=areaSlotPoint(mapId,slot);
  if(!position)return null;
  const map=MAPS[mapId],index=slot-firstAreaSlot(mapId),plan=AREA_HUNTS[mapId];
  const inPack=index<plan.firstRoamer;
  const speciesIndex=inPack ? Math.floor(index/3)+Number(index%3===2) : index-plan.firstRoamer;
  const kind=map.species[speciesIndex%map.species.length],[x,y]=position;
  const unit={id,kind,mapId,x,y,home:{x,y},spawnHome:{x,y},hp:0,timer:1,respawn:0,targetId:null,statuses:{},stance:'idle',direction:0,attackFlash:0,huntPackSlot:slot,areaMob:true};
  unit.hp=monsterMaxHp(unit);
  return unit;
}
export function ensureAreaDensity(s){
  for(const [mapId,plan] of Object.entries(AREA_HUNTS)){
    const field=s.maps[mapId];
    const known=new Set(field.monsters.map(m=>m.huntPackSlot));
    const start=firstAreaSlot(mapId);
    for(let i=0;i<plan.points.length;i++){
      const slot=start+i;
      if(known.has(slot)||field.monsters.length>=mapMonsterLimit(mapId))continue;
      field.monsters.push(areaMobDefaults(mapId,slot,'m'+s.nextId++));
    }
  }
}
export function log(s, message) {
  s.journal.unshift({ id: s.nextId++, time: s.time, message });
  s.journal.length = Math.min(s.journal.length, 35);
}
function spawn(s, mapId, kind, position, flags) {
  const boss = MAPS[mapId].boss && kind === MAPS[mapId].monster;
  let x, y;
  if (position) { x = position.x; y = position.y; }
  else if (boss) { ({x,y}=MAPS[mapId].bossSpawn || {x:0,y:0}); }
  else {
    const bounds = mapBounds(mapId);
    ({ x, y } = randomFloorCell(mapId, random(s), random(s), bounds));
  }
  ({x,y}=snapToFloor(mapId,{x,y}));
  const unit = { id: 'm' + s.nextId++, kind, mapId, x, y, home: { x, y },
    spawnHome: { x, y }, hp: MONSTERS[kind].hp, timer: 1, respawn: 0, targetId: null, statuses: {}, stance: 'idle', direction: 0, attackFlash: 0 };
  if (flags?.isElite) unit.isElite = true;
  if (flags?.isMiniBoss) unit.isMiniBoss = true;
  unit.hp = monsterMaxHp(unit);
  s.maps[mapId].monsters.push(unit);
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// A Tower team is a temporary combat group, not a persistent world party.
// In the isolated review simulation all characters belong to its single room.
function towerCombatMembers(s,c){
  if(!MAPS[c.mapId]?.towerInstance)return null;
  const tower=towerSessionFor(s);
  const crew=tower?.fight.run.party;
  if(tower&&(tower.fight.mapId!==c.mapId||!crew.includes(c.id)))return [c];
  return s.characters.filter(v=>v.mapId===c.mapId&&(!crew||crew.includes(v.id)));
}
export const partyMembers = (s,c) => towerCombatMembers(s,c) ??
  (c.partyId ? s.characters.filter(v=>v.partyId===c.partyId) : [c]);
export function kihopPhysicalFactor(s,c){
  const rank=learnedRank(c,'tk_kihop');
  if(!rank||!c.mapId)return 1;
  const allies=partyMembers(s,c).filter(v=>v!==c&&v.mapId===c.mapId&&v.hp>0&&v.order!=='retreat').length;
  return 1+Math.min(.1,rank*allies*.005);
}
const soloLocalHold=new WeakSet();
const active = c => !soloLocalHold.has(c) && c.mapId && c.hp > 0 && c.status !== 'down';
// Playtest values, not final balance: see docs/balance/HANDOFF-V3.md.
export const MANUAL_REVIVE_HP_FRACTION = 0.3;
export const MVP_MANUAL_REVIVE_COOLDOWN = 60;
export const FIELD_AUTO_REVIVE_DELAY = 10 * 60;
function fieldManualReviveRemaining(s, c) {
  return activeMvp(s,c.mapId,c) ? Math.max(0, (c.manualReviveReadyAt || 0) - s.time) : 0;
}
export function fieldReviveStatus(s, c) {
  if (!c.mapId || c.hp > 0) return null;
  const manualWait = fieldManualReviveRemaining(s,c);
  const autoWait = Math.max((c.autoReviveAt ?? (s.time + FIELD_AUTO_REVIVE_DELAY)) - s.time, manualWait);
  // Fixed-step time uses floats. Don't show an extra second at a step boundary.
  return { manualSeconds: Math.max(0,Math.ceil(manualWait - 1e-6)), autoSeconds: Math.max(0,Math.ceil(autoWait - 1e-6)) };
}
function activeMvp(s, mapId, character) {
  const map = MAPS[mapId], field = s.maps[mapId];
  return Boolean((map?.boss && !field.bossDefeated &&
    field.monsters.some(m => m.kind === map.monster && m.hp > 0)) ||
    field?.monsters.some(m => m.isFieldMvp && m.hp > 0 && m.mvpParticipants?.includes(character?.id)));
}

function restoreFallen(s, c, text = 'Revived!') {
  const st=stats(c);
  delete c.autoReviveAt;
  c.hp = Math.max(life(c,1), vitalityAmount(c,st.hp * (st.cardPlaystyles.osirisBoss?1:MANUAL_REVIVE_HP_FRACTION),Math.ceil));
  if(st.cardPlaystyles.osirisBoss)c.sp=st.sp;
  c.status = 'farming'; c.order = 'farm'; c.targetId = null; c.destination = null; c.cast = null;
  manualRoutes.delete(c); mvpCounterOrders.delete(c);
  c.stance = 'idle'; c.attackFlash = 0;
  effect(s, c.mapId, c.x, c.y, text, 'heal');
}
// Free roster recovery uses the deployment entrance. Priest-tree skills use
// restoreFallen directly and leave the target where they fell.
function reviveInField(s, c, automatic = false) {
  if (activeMvp(s,c.mapId,c)) c.manualReviveReadyAt = s.time + MVP_MANUAL_REVIVE_COOLDOWN;
  const entry = snapToFloor(c.mapId, MAPS[c.mapId].deploy || { x: -5, y: 8 });
  c.x = entry.x; c.y = entry.y; c.home = { ...entry };
  delete c.farmCenter; delete c.farmRadius; delete c.supportId;
  restoreFallen(s,c,automatic ? 'Auto-revived!' : 'Revived!');
  log(s, c.name + (automatic ? ' automatically revived at the map entrance.' : ' revived at the map entrance.'));
}
function tickFieldRevive(s, c) {
  if (!c.mapId || c.hp > 0) { delete c.autoReviveAt; return false; }
  if (c.status !== 'down') log(s, c.name + ' fell. Revive them at the map entrance.');
  RENEWAL_BATTLE_STATE.delete(c);
  c.hp = 0; c.status = 'down'; c.targetId = null; c.destination = null; c.cast = null; c.stance = 'idle'; c.attackFlash = 0;
  if (MAPS[c.mapId]?.towerInstance) { delete c.autoReviveAt; return true; }
  c.autoReviveAt ??= s.time + FIELD_AUTO_REVIVE_DELAY;
  if (s.time + 1e-6 >= c.autoReviveAt && fieldManualReviveRemaining(s,c) <= 1e-6) reviveInField(s,c,true);
  return true;
}
function expandSelection(s, ids) {
  return s.characters.filter(c => ids.includes(c.id) || (c.partyId && s.characters.some(v => ids.includes(v.id) && v.partyId === c.partyId)));
}
function point(p, mapId) {
  const b = mapBounds(mapId);
  return !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(p.x) <= b.x && Math.abs(p.y) <= b.y;
}
// Voluntary restock may only run after this exact in-memory cast completed.
const completedReturns=new WeakSet();
export const completedRetreat=cast=>!!cast&&completedReturns.has(cast);
const restockHunts=new WeakMap();
export function restockHuntDestination(c){
  const hunt=c&&restockHunts.get(c);
  return hunt?.restocked&&completedRetreat(hunt.cast)&&!c.mapId&&c.hp>0&&
    c.status==='camp'&&(c.partyId??null)===hunt.partyId?hunt.mapId:null;
}
// Complete the return after the casting time; the effect is left on the field.
function returnToCamp(s, c) {
  const mapId = c.mapId;
  if (!mapId) return;
  const origin = { x: c.x, y: c.y };
  if(c.cast?.kind==='retreat')completedReturns.add(c.cast);
  c.cast = null;
  effect(s, mapId, origin.x, origin.y, 'Butterfly Wing', 'status', 'butterflyWing');
  c.mapId = null; c.status = 'camp'; c.order = 'farm';
  c.x = 0; c.y = 0; c.home = { x: 0, y: 0 };
  c.targetId = null; c.destination = null; c.cast = null; c.stance = 'idle';
  delete c.supportId;
  log(s, c.name + ' returned to camp.');
}
// A deliberate recall is a short, visible cast. New movement orders cancel it;
// incoming damage remains dangerous but does not reset the return timer.
function beginRetreat(s, c, seconds = RETREAT_CAST_SECONDS) {
  if (!c.mapId || c.cast?.kind === 'retreat') return;
  restockHunts.delete(c);
  interruptCast(s, c, true);
  const retreatDuration=seconds*Math.max(.6,1+(ordinaryCardProfile(c).stats.travelPct||0)/100);
  c.cast = { kind:'retreat', remaining:retreatDuration, total:retreatDuration,
    targetId:null, skill:'Return to town' };
  c.order = 'retreat'; c.status = 'retreating'; c.stance = 'idle';
  c.destination = null; c.targetId = null; c.attackFlash = 0;
  delete c.supportId;
  effect(s, c.mapId, c.x, c.y, 'Returning to town', 'cast');
}
export function engaged(s, c) {
  return !!c.mapId && s.maps[c.mapId].monsters.some(m => m.hp > 0 && m.targetId === c.id);
}
export function rosterLimit(s) {
  const goals = s.milestones;
  const miniKills = goals.miniBossKills || 0;
  const distinct = Object.keys(goals.miniBossMaps || {}).length;
  const earned = 2 + Number(goals.forestKills >= 35) + Number(miniKills >= 5) + Number(miniKills >= 15 && distinct >= 3);
  // Saved grandfathered unlocks remain valid, without granting new boss-based slots.
  return Math.min(5, Math.max(earned, goals.legacyRosterLimit || 2, s.characters.length));
}

export function advanceExpeditionGoals(s) {
  // A detached Tower test instance is not a deployment or field progression.
  const maps = Object.keys(s.maps);
  if (maps.length === 1 && MAPS[maps[0]]?.towerInstance) return s.milestones.expeditionStep;
  const goals = s.milestones;
  const starters = s.characters.filter(c => c.id === 'c1' || c.id === 'c2');
  const ready = starters.length === 2 && starters.every(c => c.job !== 'novice' || c.jobLevel >= 10);
  const jobChosen = starters.length === 2 && starters.every(c => c.job !== 'novice');
  const prepared = s.parties.some(p => {
    const members = s.characters.filter(c => c.partyId === p.id);
    return members.length >= 2 && members.every(c => carriedCount(c,'hp') >= 5);
  });
  const completed = [
    starters.length === 2 && starters.every(c => !!c.mapId && !MAPS[c.mapId]?.towerInstance),
    ready,
    jobChosen,
    prepared,
    goals.forestKills >= 35,
    s.characters.length >= 3,
  ];
  let step = Math.min(6, Math.max(0, Number.isInteger(goals.expeditionStep) ? goals.expeditionStep : 0));
  const previous = step;
  while (step < completed.length && completed[step]) step++;
  if (step > previous) {
    goals.expeditionStep = step;
    const notices = [
      'Both starting Novices are deployed. Keep hunting until one reaches Job Lv. 10.',
      'Both Novices are ready to choose first jobs. Advance from the Job Path tab.',
      'Both first jobs are chosen. Form a party and check supplies before the boss.',
      `Your party is prepared. Baphomet awaits in ${MAPS.arena.name}.`,
      'Baphomet is defeated. Your roster can recruit a third Novice.',
      'A third Novice joined your roster. The expedition goals are complete.',
    ];
    for (let i = previous; i < step; i++) log(s, notices[i]);
  }
  return step;
}
export const autoGearPlan = (state,character) => previewAutoGear(state,character,
  {canEquipGear,stats,refineBonuses,activeGearSets,activeCardCombos});
export function command(s, cmd) {
  if(cmd.type==='thanatos-assign-seals')return assignThanatosSeals(s,cmd);
  syncCardAlbum(s);
  const isAlbum=['album-deposit','album-withdraw','album-assign','album-unassign','album-deploy'].includes(cmd.type);
  const result = isAlbum ? applyAlbumCommand(s, cmd) : applyCommand(s, cmd);
  if (result === null) {
    syncCardAlbum(s);
    advanceExpeditionGoals(s);
  }
  return result;
}
// Merchant price. The client price is the base, but dozens of endgame pieces are listed
// at a nominal 1-20z in the database (god items, event gear), which would make Asprika
// cheaper than a Cotton Shirt. When the listed price is clearly a placeholder for the
// item's stats, price the item from its power and required level instead.
export function shopPrice(itemId) {
  const item = GEAR_ITEMS[itemId];
  if (!item) return Infinity;
  if (item.progressionPrice > 0) return item.progressionPrice;
  const listed = item.buy || 0;
  const power = (item.atk || 0) + (item.matk || 0) + (item.def || 0) + (item.mdef || 0) * 2;
  const level = Math.max(1, item.equipLevel || 1);
  // A bounty pays 5-25 Zeny per monster and the guild starts with 150, so the ladder
  // runs from a few hundred Zeny to a few tens of thousands, not to six figures.
  const derived = 180 + power * 55 + level * level * 9 + (item.slots || 0) * 400;
  const base = listed >= Math.max(1000, derived * 0.5) ? listed : Math.max(listed, derived);
  return Math.max(120, Math.min(48000, Math.round(base * 1.25)));
}
export function forgePrice(s, item) {
  return Math.ceil(FORGE[item].zeny * (s.characters.some(c => combatJob(c.job) === 'blacksmith' && !c.mapId && c.hp > 0) ? 0.5 : 1));
}
function applyCommand(s, cmd) {
  if (cmd.type === 'card-upgrade') {
    const {card, stars} = cmd;
    if (!Object.hasOwn(CARDS,card)) return 'Choose a card to upgrade.';
    const quote = cardUpgradeQuote(s.inventory,card,stars);
    if (!quote) return 'Choose a card below the maximum star rank.';
    if (cmd.confirm !== true) return 'Review and confirm the card upgrade first.';
    if (!quote.ready) return `Upgrade needs a loose ${cardStarLabel(stars)} copy and ${quote.cost} extra 0★ duplicate${quote.cost === 1 ? '' : 's'}.`;
    addLooseCard(s.inventory,card,stars,-1);
    addLooseCard(s.inventory,card,0,-quote.cost);
    addLooseCard(s.inventory,card,quote.next);
    log(s,`Upgraded ${CARDS[card].name} to ${cardStarLabel(quote.next)}.`);
    return null;
  }
  if(cmd.type==='wardrobe-hair')return setWardrobeHair(s,cmd,job=>JOBS[job]?.native);
  if (cmd.type === 'mvp-move' || cmd.type === 'mvp-hold') return queueMvpCounter(s,cmd);
  if(cmd.type==='manual-hotbar-slot')return setManualHotbarSlot(s,cmd);
  if(cmd.type==='manual-skill'||cmd.type==='manual-skill-cancel'){
    const c=Array.isArray(cmd.ids)&&cmd.ids.length===1?s.characters.find(v=>v.id===cmd.ids[0]):null;
    if(typeof cmd.mapId!=='string')return 'Choose the field where you want to cast.';
    if(cmd.type==='manual-skill-cancel'){
      if(!c||c.mapId!==cmd.mapId||c.cast?.kind!=='manual-skill')return 'There is no pending manual cast to cancel.';
      interruptCast(s,c);
      return null;
    }
    return resolveManualSkill(s,c,cmd);
  }
  // Deploying a party sends all of its members at once: the party is the unit of the order.
  const ids = cmd.type === 'deploy' && cmd.partyId ? s.characters.filter(c => c.partyId === cmd.partyId).map(c => c.id) : cmd.ids;
  const selected = s.characters.filter(c => ids?.includes(c.id));
  const individual = cmd.individual === true && selected.length === 1 &&
    ['move','hold','focus','retreat','resume','rally'].includes(cmd.type);
  const units = individual ? selected : expandSelection(s, ids || []);
  // GM tools run through the same command boundary as normal orders so every
  // effect is validated, journaled and saved; the panel that calls them is only
  // mounted when the developer enables it.
  if (cmd.type === 'gm') {
    const target = selected[0] || null;
    switch (cmd.action) {
      case 'max-level': return target ? GM.maxLevel(target) : 'Select one adventurer.';
      case 'max-party': return GM.maxParty(s);
      case 'set-levels': {
        if(!target)return 'Select one adventurer.';
        const result=GM.setLevels(target,{level:cmd.level,jobLevel:cmd.jobLevel});
        if(!result&&returnInvalidOffhand(s,target))refreshGearCounts(s);
        return result;
      }
      case 'fill-points': return target ? GM.fillAttributePoints(target) : 'Select one adventurer.';
      case 'change-job': {
        if(!target)return 'Select one adventurer.';
        const result=GM.changeJob(s,target,cmd.job);
        if(!result&&returnInvalidOffhand(s,target))refreshGearCounts(s);
        return result;
      }
      case 'learn-all': return target ? GM.learnEverySkill(target) : 'Select one adventurer.';
      case 'reset-skills': return target ? GM.resetSkills(target) : 'Select one adventurer.';
      case 'learn-everything': return GM.unlockAllSkillsEverywhere(s);
      case 'give-zeny': return GM.giveZeny(s, cmd.amount);
      case 'materials': return GM.grantMaterials(s);
      case 'gear': return GM.stockGear(s);
      case 'cards': return GM.grantCards(s);
      case 'potions': return GM.restockPotions(s);
      case 'unlock': return GM.unlockMilestones(s);
      case 'roster': return GM.fillRoster(s);
      case 'heal': if (!target) return 'Select one adventurer.'; { const st = stats(target); target.hp = st.hp; target.sp = st.sp; delete target.autoReviveAt; if (target.status === 'down') target.status = target.mapId ? 'farming' : 'camp'; return null; }
      case 'heal-party': return GM.healParty(s);
      case 'retreat-party': return GM.retreatParty(s);
      case 'respawn': return GM.respawnField(s, cmd.mapId);
      case 'kill-field': return GM.killField(s, cmd.mapId);
      case 'boss': return GM.defeatBoss(s, cmd.mapId);
      case 'fx-all': return GM.spawnFxGallery(s, cmd.mapId, undefined, cmd.point);
      case 'fx-one': return GM.spawnFxGallery(s, cmd.mapId, [cmd.fx], cmd.point);
      case 'fx-clear': return GM.clearFx(s);
      default: return 'Unknown GM action.';
    }
  }
  if (cmd.type === 'recruit') {
    if (s.characters.length >= rosterLimit(s)) return 'Complete milestones to unlock another slot.';
    const name = String(cmd.name || '').trim().slice(0, 20);
    if (!name) return 'Give your new Novice a name.';
    const number = lastAdventureNumber(s) + 1;
    if (number > MAX_ADVENTURE_NUMBER) return 'The adventurer ID limit has been reached.';
    // Keep existing recruitment free. A fee would be a separate economy change.
    if (s.tavern) s.tavern.lastAdventurerNumber = number;
    s.characters.push(character('c' + number, name, cmd.sex === 'f' ? 'f' : 'm'));
    log(s, name + ' joined as a Novice.'); return null;
  }
  if (cmd.type === 'tavern-store') {
    const c = s.characters.find(v => v.id === cmd.id);
    if (!c) return 'Choose an adventurer to rest at the Tavern.';
    if (s.characters.length < 2) return 'At least one adventurer must stay with you.';
    if (c.hp <= 0 || c.status === 'down') return 'Revive this adventurer before resting them at the Tavern.';
    if (c.mapId) return 'Return to camp before resting this adventurer at the Tavern.';
    s.tavern ||= { version: 1, guests: [], lastAdventurerNumber: lastAdventureNumber(s) };
    if (s.tavern.guests.length >= TAVERN_GUEST_LIMIT) return 'The Tavern is full. Dismiss a guest to make room.';
    s.version = TAVERN_STATE_VERSION;
    // Fully detach from live play; the whole character object travels intact.
    c.mapId = null; c.status = 'camp'; c.order = 'farm'; c.targetId = null;
    c.destination = null; c.cast = null; c.stance = 'idle'; c.attackFlash = 0;
    c.partyId = null; delete c.supportId; cleanParties(s); c.home = { x: 0, y: 0 };
    s.characters.splice(s.characters.indexOf(c), 1);
    s.tavern.guests.push(c);
    log(s, c.name + ' will rest at the Tavern.'); return null;
  }
  if (cmd.type === 'tavern-recall') {
    const guests = s.tavern?.guests ?? [];
    const index = guests.findIndex(v => v.id === cmd.id);
    if (index < 0) return 'That adventurer is not resting at the Tavern.';
    if (s.characters.length >= rosterLimit(s)) return 'No roster slot is open. Rest an adventurer first.';
    const [back] = guests.splice(index, 1);
    s.characters.push(back);
    log(s, back.name + ' rejoins the roster.'); return null;
  }
  if (cmd.type === 'tavern-dismiss') {
    const guests = s.tavern?.guests ?? [];
    const index = guests.findIndex(v => v.id === cmd.id);
    if (index < 0) return 'That adventurer is not resting at the Tavern.';
    const gone = guests[index];
    const starterBlock=starterDismissBlock(s,gone.id);
    if(starterBlock)return starterBlock;
    const returned = SUPPLY_IDS.map(id => ({id, amount: carriedSupply(gone,id), stock: supplyStock(s.inventory,id)}))
      .filter(row => row.amount > 0);
    const full = returned.find(row => row.stock + row.amount > SUPPLY_STOCK_LIMIT);
    if (full) return `Make room in shared stock for ${full.amount} × ${SUPPLY_CATALOG[full.id].name} before dismissing this adventurer.`;
    const worn=Object.values(gone.gear ?? {}).filter(Boolean);
    if (!fitsSavedGearBag(s.inventory.gearItems??[],worn))
      return 'Make room in the equipment bag before dismissing this adventurer.';
    const legacyField=gone.equipment&&gone.equipment!=='training'
      ? gone.cardStars?'rankedSocketed':gone.card||gone.refine?'socketed':'equipment'
      : null;
    const legacyKey=legacyField&&gearKey(gone.equipment,gone.card,gone.refine,gone.cardStars);
    if (legacyField&&(s.inventory[legacyField]?.[legacyKey]??0)>=MAX_TRADE_BALANCE)
      return 'Make room in legacy equipment storage before dismissing this adventurer.';
    // Move the actual instances. Preserve lock, refine, cards and Forge
    // history. No state changes until all storage checks have succeeded.
    s.inventory.gearItems ||= [];
    for (const item of worn) s.inventory.gearItems.push(typeof item === 'string' ? makeGearInstance(s,item) : item);
    if (legacyField) {
      const stock=s.inventory[legacyField]??={};
      stock[legacyKey]=(stock[legacyKey]??0)+1;
    }
    for (const {id,amount,stock} of returned) setSupplyStock(s.inventory,id,stock+amount);
    s.tavern.lastAdventurerNumber = lastAdventureNumber(s);
    guests.splice(index, 1);
    refreshGearCounts(s);
    log(s, gone.name + ' departed. Equipment and unused supplies returned to the bag.'); return null;
  }
  if (cmd.type === 'bounty-accept') {
    ensureRecords(s);
    if (!Object.hasOwn(BOUNTIES,cmd.id)) return 'Choose one available contract.';
    if (s.bounties.some(b => b.id === cmd.id)) return 'You already hold that contract.';
    if (s.bounties.length >= MAX_CONTRACTS) return `You can hold ${MAX_CONTRACTS} contracts at once.`;
    s.bounties.push({ id:cmd.id, kills:0 }); log(s,'Accepted ' + BOUNTIES[cmd.id].name + '.'); return null;
  }
  if (cmd.type === 'bounty-claim' || cmd.type === 'bounty-abandon') {
    ensureRecords(s);
    const index = s.bounties.findIndex(b => b.id === cmd.id);
    if (index < 0) return 'This contract is no longer active.';
    const contract = s.bounties[index], bounty = BOUNTIES[cmd.id];
    if (cmd.type === 'bounty-claim') {
      if (contract.kills < bounty.count) return 'Complete the hunt to claim the bounty.';
      s.inventory.zeny += bounty.zeny;
      s.milestones.bountiesClaimed = (s.milestones.bountiesClaimed ?? 0) + 1;
      log(s,'Bounty paid: ' + bounty.zeny + ' Zeny.');
    }
    s.bounties.splice(index, 1); return null;
  }
  if (cmd.type === 'miniboss-exchange') {
    const field = MAPS[cmd.mapId];
    if (!field || field.boss) return 'Choose a valid field and exchange item.';
    // A field can hold tokens without a live miniboss: forest-ridge is the case
    // that matters, since its stand-in miniboss was retired and its tokens now
    // come from the Eddga encounter instead. Refusing the exchange there would
    // strand every token a player has earned on that field.
    if (!field.miniBoss && !FIELD_MVP_BY_MAP[cmd.mapId]) return 'Choose a valid field and exchange item.';
    if (!EQUIPMENT[cmd.item]) return 'Choose a valid field and exchange item.';
    const held = s.inventory.minibossTokens?.[cmd.mapId] || 0;
    const error = tokenExchangeError(cmd.mapId, held, cmd.item);
    if (error) return error;
    const { price } = tokenExchangeFor(cmd.mapId);
    s.inventory.minibossTokens[cmd.mapId] -= price;
    s.inventory.equipment[cmd.item]++;
    log(s, `Exchanged ${price} ${field.name} tokens for ${EQUIPMENT[cmd.item].name}.`);
    return null;
  }
  if (cmd.type === 'forge') {
    if (!Object.hasOwn(FORGE, cmd.item)) return 'Unknown recipe.';
    const ingredients = Object.entries(FORGE[cmd.item].materials), price = forgePrice(s, cmd.item);
    if (s.inventory.zeny < price || ingredients.some(([id, qty]) => (s.inventory.materials[id] || 0) < qty)) return 'Gather the required materials and Zeny.';
    s.inventory.zeny -= price;
    for (const [id, qty] of ingredients) s.inventory.materials[id] -= qty;
    s.inventory.equipment[cmd.item]++;
    log(s, 'Forged ' + EQUIPMENT[cmd.item].name + '.');
    return null;
  }
  if (cmd.type === 'guild-rename') {
    ensureRecords(s);
    const name = typeof cmd.name === 'string' ? cmd.name.trim() : '';
    if (!name || name.length > 24) return 'Roster names are 1 to 24 characters.';
    s.guild.name = name;
    return null;
  }
  if (cmd.type === 'guild-logo') {
    ensureRecords(s);
    const valid = cmd.logo === null || (typeof cmd.logo === 'string' && /^slot-(\d+)$/.test(cmd.logo) && Number(cmd.logo.slice(5)) >= 1 && Number(cmd.logo.slice(5)) <= GUILD_LOGO_SLOTS);
    if (!valid) return 'Choose one of the logo slots.';
    s.guild.logo = cmd.logo;
    return null;
  }
  if (cmd.type === 'guild-quest-claim') {
    ensureRecords(s);
    const quest = GUILD_QUESTS[s.guild.questStage];
    if (!quest) return 'Every expedition quest is complete.';
    if (guildMetric(s, quest.metric) - s.guild.questBase < quest.count) return 'The expedition quest is not complete yet.';
    s.inventory.zeny += quest.reward;
    s.guild.questStage++;
    s.guild.questBase = s.guild.questStage < GUILD_QUESTS.length ? guildMetric(s, GUILD_QUESTS[s.guild.questStage].metric) : 0;
    log(s, `Expedition quest ${quest.name} complete: ${quest.reward} Zeny.`);
    return null;
  }
  if (cmd.type === 'chat-send') {
    ensureRecords(s);
    if (!CHAT_CHANNELS.includes(cmd.channel)) return 'Choose a chat channel.';
    const text = typeof cmd.text === 'string' ? cmd.text.trim() : '';
    if (!text || text.length > CHAT_MAX_LENGTH) return `Messages are 1 to ${CHAT_MAX_LENGTH} characters.`;
    const to = cmd.channel === 'whisper' ? String(cmd.target || '').trim() : null;
    if (cmd.channel === 'whisper' && (!to || to.length > 20)) return 'Whisper to a name of up to 20 characters.';
    s.chat.push({ id: s.nextId++, time: s.time, channel: cmd.channel, from: s.characters[0]?.name || 'Team', to, text });
    s.chat.splice(0, Math.max(0, s.chat.length - CHAT_HISTORY));
    return null;
  }
  if (cmd.type === 'friend-add') {
    ensureRecords(s);
    const name = typeof cmd.name === 'string' ? cmd.name.trim() : '';
    if (!name || name.length > 20) return 'Friend names are 1 to 20 characters.';
    if (s.friends.some(f => f.toLowerCase() === name.toLowerCase())) return `${name} is already a friend.`;
    if (s.friends.length >= 30) return 'Your friends list is full.';
    s.friends.push(name);
    return null;
  }
  if (cmd.type === 'egg-hatch') {
    ensureRecords(s);
    const grade = cmd.grade;
    if (!Object.hasOwn(EGG_HATCH, grade)) return 'Choose an egg to hatch.';
    if (!(s.inventory.eggs[grade] > 0)) return `You have no ${PET_GRADE_INFO[grade].name} egg.`;
    s.inventory.eggs[grade]--;
    const roll = random(s) * 100;
    let acc = 0, petGrade = grade;
    for (const [candidate, chance] of Object.entries(EGG_HATCH[grade])) { acc += chance; if (roll < acc) { petGrade = candidate; break; } }
    const species = PET_SPECIES[Math.floor(random(s) * PET_SPECIES.length)];
    const pet = { uid: `p${s.nextId++}`, species, grade: petGrade };
    s.inventory.pets.push(pet);
    log(s, `A ${PET_GRADE_INFO[petGrade].name} ${MONSTERS[species].name} hatched.`);
    return null;
  }
  if (cmd.type === 'pet-equip') {
    ensureRecords(s);
    const c = s.characters.find(v => v.id === cmd.id);
    if (!c) return 'Choose an adventurer for the pet.';
    if (c.mapId) return 'Return to camp to change pets.';
    const index = s.inventory.pets.findIndex(v => v.uid === cmd.uid);
    if (index < 0) return 'That pet is not in shared storage.';
    if (c.pet) s.inventory.pets.push(c.pet);
    c.pet = s.inventory.pets.splice(index, 1)[0];
    log(s, `${c.name} is now with a ${PET_GRADE_INFO[c.pet.grade].name} ${MONSTERS[c.pet.species].name}.`);
    return null;
  }
  if (cmd.type === 'pet-unequip') {
    ensureRecords(s);
    const c = s.characters.find(v => v.id === cmd.id);
    if (!c || !c.pet) return 'No pet to put away.';
    if (c.mapId) return 'Return to camp to change pets.';
    s.inventory.pets.push(c.pet); c.pet = null;
    return null;
  }
  if (cmd.type === 'pet-merge') {
    ensureRecords(s);
    const next = nextPetGrade(cmd.grade);
    if (!next) return 'That grade cannot be merged further.';
    const matches = s.inventory.pets.filter(v => v.grade === cmd.grade);
    if (matches.length < PET_MERGE_COUNT) return `Merging needs ${PET_MERGE_COUNT} ${PET_GRADE_INFO[cmd.grade].name} pets.`;
    const used = new Set(matches.slice(0, PET_MERGE_COUNT).map(v => v.uid));
    s.inventory.pets = s.inventory.pets.filter(v => !used.has(v.uid));
    const species = PET_SPECIES[Math.floor(random(s) * PET_SPECIES.length)];
    s.inventory.pets.push({ uid: `p${s.nextId++}`, species, grade: next });
    log(s, `Three ${PET_GRADE_INFO[cmd.grade].name} pets merged into a ${PET_GRADE_INFO[next].name} ${MONSTERS[species].name}.`);
    return null;
  }
  if (cmd.type === 'gear-sale-lock') {
    const item = (s.inventory.gearItems || []).find(v => v.uid === cmd.uid);
    if (!item || typeof cmd.locked !== 'boolean') return 'Choose an unworn item in your bag.';
    if (cmd.locked) item.saleLocked = true;
    else delete item.saleLocked;
    return null;
  }
  if (cmd.type === 'material-auto-sell') {
    if (cmd.rule===null) { delete s.inventory.materialAutoSale; return null; }
    const rule=sanitizedMaterialAutoSale(cmd.rule);
    if(!rule) return 'Material rules or prices changed. Review them again. Nothing was sold.';
    s.inventory.materialAutoSale=rule;
    return null;
  }
  if (cmd.type === 'gear-auto-sell') {
    if (cmd.rule===null) { delete s.inventory.autoSale; return null; }
    const rule=sanitizedAutoSale(cmd.rule);
    if (!rule||rule.entries.some(([id,price])=>sellPrice(id)!==price))
      return 'Auto-sell rules or prices changed. Review them again. Nothing was sold.';
    s.inventory.autoSale=rule;
    return null;
  }
  if (cmd.type === 'gear-sell-bulk') {
    if(Array.isArray(cmd.uids)&&s.inventory.gearItems.some(i=>cmd.uids.includes(i.uid)&&i.cards?.some(isReservedMvpReward)))
      return 'Remove the MVP card before selling that equipment.';
    const quote = quoteBulkGearSale(s, cmd.uids, sellPrice);
    if (quote.error) return quote.error;
    if (cmd.expectedZeny !== quote.total) return 'The sale quote changed. Review it again. Nothing was sold.';
    s.inventory.gearItems = s.inventory.gearItems.filter(item => !quote.requested.has(item.uid));
    refreshGearCounts(s);
    s.inventory.zeny += quote.total;
    log(s, `Sold ${quote.count} pieces of equipment to the merchant for ${quote.total} Zeny.`);
    return null;
  }
  if (cmd.type === 'gear-sell') {
    const index = (s.inventory.gearItems || []).findIndex(v => v.uid === cmd.uid);
    if (index < 0) return 'That equipment is not in shared storage.';
    const instance = s.inventory.gearItems[index], price = sellPrice(instance.itemId);
    if (equippedGearIds(s).has(instance.uid)) return 'Equipped items cannot be sold.';
    if(instance.cards?.some(isReservedMvpReward))return 'Remove the MVP card before selling that equipment.';
    if(instance.enchant)return 'Items with Forge enchant history cannot be sold yet.';
    if(isBossSetGear(GEAR_ITEMS[instance.itemId]))return 'Boss-set gear cannot be sold.';
    if (gearSaleLocked(instance)) return 'Unlock that equipment before selling it.';
    if (instance.cardStars?.some(Boolean) && cmd.confirmLoss !== true) return 'Confirm the sale of equipment that has an upgraded card.';
    if (s.inventory.zeny + price > MAX_TRADE_BALANCE) return 'That sale would exceed the Zeny limit.';
    ensureRecords(s);
    s.inventory.gearItems.splice(index, 1); refreshGearCounts(s);
    s.inventory.zeny += price;
    log(s, `Sold ${GEAR_ITEMS[instance.itemId].name} to the merchant for ${price} Zeny.`);
    return null;
  }
  if (cmd.type === 'achievement-claim') {
    ensureRecords(s);
    const achievement = ACHIEVEMENTS.find(a => a.id === cmd.id);
    if (!achievement || !achievement.done(s)) return 'That achievement is not complete yet.';
    if (s.achievements.claimed[achievement.id] !== undefined) return 'That reward was already claimed.';
    s.achievements.claimed[achievement.id] = s.time;
    s.inventory.zeny += achievement.reward;
    log(s, `Achievement ${achievement.name}: ${achievement.reward} Zeny.`);
    return null;
  }
  if (cmd.type === 'gear-buy') {
    const item = GEAR_ITEMS[cmd.item];
    if (!item) return 'Unknown equipment.';
    if ((item.equipLevel||0)>MERCHANT_EQUIP_MAX) return `Equipment above Base Lv. ${MERCHANT_EQUIP_MAX} drops in combat.`;
    if (!GEAR_SHOP.includes(cmd.item)) return 'That equipment is not on the merchant\u2019s list.';
    if(isArmoryId(cmd.item)&&!armoryAdmitted())return 'Armory equipment is not available in this session.';
    const price = shopPrice(cmd.item);
    if (s.inventory.zeny < price) return `The merchant wants ${price} Zeny for that.`;
    const buyer = cmd.id ? s.characters.find(c => c.id === cmd.id)
      : s.characters.find(c => !c.mapId && canEquipGear(c.job, cmd.item, c.level));
    if (!buyer || buyer.mapId || !canEquipGear(buyer.job, cmd.item, buyer.level)) return 'None of your adventurers can equip that yet.';
    if (!bagAllowsGear(s,true)) return BAG_CAPACITY_MESSAGE;
    s.inventory.zeny -= price;
    const instance = addGearToBag(s, cmd.item);
    log(s, `Bought ${item.name} for ${price} Zeny.`);
    return instance ? null : 'The merchant is out of stock.';
  }
  if (cmd.type === 'deploy' && cmd.partyId && !selected.length) return 'That party has no members to deploy.';
  if (cmd.type === 'disband') {
    const party = s.parties.find(p => p.id === cmd.partyId);
    if (!party) return 'That party no longer exists.';
    const members = s.characters.filter(c => c.partyId === party.id);
    if (members.some(c => engaged(s, c))) return 'Retreat before disbanding a party in combat.';
    for (const c of members) c.partyId = null;
    s.parties = s.parties.filter(p => p !== party);
    log(s, party.name + ' disbanded.'); return null;
  }
  if(cmd.type==='restock-return'){
    if(selected.length!==1)return 'Choose one adventurer to return.';
    const c=selected[0];
    if(!c.mapId||c.mapId!==cmd.mapId||c.hp<=0||c.status==='down'||c.cast?.kind==='retreat')
      return 'Choose an active adventurer on the current field.';
    const hunt=c.order==='farm'&&!MAPS[c.mapId].boss&&!MAPS[c.mapId].bossSpawn&&!activeMvp(s,c.mapId,c)?{
      mapId:c.mapId,partyId:c.partyId??null,home:{...c.home},
      center:c.farmCenter?{...c.farmCenter}:null,radius:c.farmRadius
    }:null;
    beginRetreat(s,c);
    if(hunt)restockHunts.set(c,{...hunt,cast:c.cast,restocked:false});
    return null;
  }
  if(cmd.type==='restock-resume'){
    if(selected.length!==1)return 'Choose one adventurer to resume hunting.';
    const c=selected[0], mapId=restockHuntDestination(c), hunt=restockHunts.get(c);
    if(!mapId||!s.maps[mapId]||activeMvp(s,mapId,c))return 'This hunt is no longer available. Choose a destination.';
    if(!point(hunt.home,mapId)||!onFloor(mapId,hunt.home)||
       (hunt.center&&(!point(hunt.center,mapId)||!onFloor(mapId,hunt.center))))
      return 'This hunt area is no longer available. Choose a destination.';
    restockHunts.delete(c);
    const arrival=snapToFloor(mapId,MAPS[mapId].deploy||{x:-5,y:8});
    Object.assign(c,arrival,{mapId,home:hunt.home,status:'farming',order:'farm',targetId:null,destination:null,stance:'idle'});
    delete c.supportId;
    if(hunt.center)c.farmCenter=hunt.center;else delete c.farmCenter;
    if(HUNT_RADII.includes(hunt.radius))c.farmRadius=hunt.radius;else delete c.farmRadius;
    log(s,c.name+' resumed the hunt in '+MAPS[mapId].name+'.');
    return null;
  }
  if(cmd.type==='supply-restock'){
    if(selected.length!==1)return 'Choose one adventurer to restock.';
    const c=selected[0];
    if(c.mapId||c.hp<=0||c.status==='down')return 'Return to camp before packing supplies.';
    const expanded=cmd.travelPackProtocol===TRAVEL_PACK_PROTOCOL;
    const perType=cmd.potionCarryProtocol===1;
    const q=cmd.lines===undefined ? restockQuote(s.inventory,c,cmd.item,cmd.target,perType,expanded)
      : restockBatchQuote(s.inventory,c,cmd.lines,perType,expanded);
    if(!q||q.key!==cmd.expected)return 'Supplies changed. Review the updated restock price.';
    if(!q.affordable)return q.lines?'Not enough Zeny to restock these supplies.':'Not enough Zeny to restock this supply.';
    const rows=(q.lines??[q]).filter(row=>row.final>row.held);
    if(!rows.length)return q.lines?'No more of these supplies can be packed.':'No more of this supply can be packed.';
    // Validate the complete basket before writing any of its lines.
    for (const row of rows) {
      if(row.shared) setSupplyStock(s.inventory,row.item,row.final);
      else {
        setSupplyStock(s.inventory,row.item,supplyStock(s.inventory,row.item)-row.fromStock);
        setCarriedSupply(c,row.item,row.final,{expanded});
      }
    }
    s.inventory.zeny-=q.cost;
    const previousHunt=restockHunts.get(c);
    if(previousHunt&&completedRetreat(previousHunt.cast))previousHunt.restocked=true;
    log(s,`${c.name} restocked ${rows.map(row=>SUPPLY_CATALOG[row.item].name+' to '+row.final).join(', ')}.`);
    return null;
  }
  if (['supply-buy','supply-transfer','supply-use'].includes(cmd.type)) {
    const expanded=cmd.travelPackProtocol===TRAVEL_PACK_PROTOCOL;
    const {item,quantity}=cmd, product=typeof item==='string'&&Object.hasOwn(SUPPLY_CATALOG,item)?SUPPLY_CATALOG[item]:null;
    if(!product)return 'Choose a travel supply.';
    const stock=supplyStock(s.inventory,item);
    if(cmd.type==='supply-buy') {
      if(!Number.isSafeInteger(quantity)||quantity<1||quantity>1000)return 'Buy between 1 and 1,000 at a time.';
      const price=quantity*product.price;
      if(stock+quantity>SUPPLY_STOCK_LIMIT)return 'Shared stock is full for this item.';
      if(s.inventory.zeny<price)return 'Not enough Zeny for those supplies.';
      s.inventory.zeny-=price; setSupplyStock(s.inventory,item,stock+quantity);
      log(s,`Bought ${quantity} × ${product.name} for ${price} Zeny.`);return null;
    }
    if(selected.length!==1)return 'Choose one adventurer.';
    const c=selected[0];
    if(cmd.type==='supply-transfer'){
      if(!expanded&&!['hp','sp'].includes(product.effect))return 'Use this item directly from shared stock.';
      if(c.mapId||c.status==='down')return 'Assign and return potions at camp.';
      if(!Number.isSafeInteger(quantity)||quantity===0||Math.abs(quantity)>1000)return 'Choose a valid potion quantity.';
      const carried=carriedSupply(c,item);
      const limit=expanded?supplyCarryLimit(item):CARRY_LIMIT;
      if(quantity>0&&(quantity>stock||quantity>(expanded?limit-carried:potionCarryRoom(c,item,cmd.potionCarryProtocol===1))))
        return expanded?`Not enough shared stock or room in the ${limit} carry limit for ${product.name}.`:'Not enough shared stock or space in this adventurer’s 100-potion carry limit.';
      if(quantity<0&&(-quantity>carried||stock-quantity>SUPPLY_STOCK_LIMIT))return 'Not enough carried potions or room in shared stock.';
      setSupplyStock(s.inventory,item,stock-quantity); setCarriedSupply(c,item,carried+quantity,{expanded});
      log(s,`${c.name} ${quantity>0?'packed':'returned'} ${Math.abs(quantity)} × ${product.name}.`);return null;
    }
    if(!product.seconds)return 'Recovery potions are carried and used automatically at your thresholds.';
    if(!c.mapId||c.hp<=0||c.status==='down')return 'Choose an active adventurer in the field.';
    if(!(expanded?carriedSupply(c,item):stock))return expanded?'Pack this supply at camp first.':'No stock for this supply.';
    if(supplyBuff(c,product.effect))return 'Wait until the current effect ends.';
    if(expanded)setCarriedSupply(c,item,carriedSupply(c,item)-1,{expanded:true});
    else setSupplyStock(s.inventory,item,stock-1);
    (c.supplyBuffs??={})[product.effect]={item,remaining:product.seconds};
    log(s,`${c.name} used ${product.name}.`);
    return null;
  }
  if (!selected.length) return 'Select at least one adventurer.';
  if (cmd.type === 'party') {
    if (selected.length < 2) return 'Select at least two characters to form a party.';
    if (s.parties.length >= MAX_PARTIES) return `You can keep at most ${MAX_PARTIES} parties.`;
    if (selected.some(c => c.mapId !== selected[0].mapId)) return 'Gather the selected characters on the same map first.';
    if (selected.some(c => engaged(s, c))) return 'Regroup after combat before changing parties.';
    if (selected.some(c => c.partyId)) return 'Split those adventurers from their current party first.';
    const id = 'p' + s.nextId++;
    const name = String(cmd.name || '').trim().slice(0, 20) || selected[0].name + "’s party";
    const leader = selected.find(c => c.id === cmd.leaderId) || selected[0];
    s.parties.push({ id, name, leaderId: leader.id });
    for (const c of selected) c.partyId = id;
    log(s, selected.map(c => c.name).join(' & ') + ' formed ' + name + '.'); return null;
  }
  if (cmd.type === 'party-join') {
    const party = s.parties.find(p => p.id === cmd.partyId);
    if (!party) return 'That party no longer exists.';
    const members = s.characters.filter(c => c.partyId === party.id);
    if (selected.some(c => c.partyId)) return 'Split those adventurers from their current party first.';
    if (members.some(c => c.mapId) || selected.some(c => c.mapId)) return 'Adventurers join a party at camp.';
    if (members.length + selected.length > PARTY_SIZE) return `A party holds at most ${PARTY_SIZE} adventurers.`;
    for (const c of selected) c.partyId = party.id;
    log(s, selected.map(c => c.name).join(' & ') + ' joined ' + party.name + '.'); return null;
  }
  if (cmd.type === 'split') {
    if (units.some(c => engaged(s, c))) return 'Retreat before splitting a party in combat.';
    for (const c of selected) c.partyId = null;
    cleanParties(s); return null;
  }
  if (cmd.type === 'deploy') {
    if (!Object.hasOwn(MAPS, cmd.mapId) || MAPS[cmd.mapId].towerInstance) return 'Choose a valid destination.';
    if (units.some(c => c.hp <= 0)) return 'Revive defeated characters before deploying.';
    if (units.some(c => c.order === 'retreat')) return 'Wait for the return cast to finish.';
    if (units.some(c => engaged(s, c))) return 'Use Retreat to leave an active fight.';
    if (MAPS[cmd.mapId].boss && units.filter(c => c.job !== 'novice').length < 2) return 'Bring at least two adventurers who have chosen their first job.';
    if (MAPS[cmd.mapId].boss && !s.maps[cmd.mapId].bossDefeated && !s.characters.some(c => c.mapId === cmd.mapId))
      resetArena(s, cmd.mapId);
    const arrival = MAPS[cmd.mapId].deploy || { x: -5, y: 8 };
    units.forEach((c, i) => { delete c.supportId; restockHunts.delete(c); c.mapId = cmd.mapId; c.x = arrival.x + i * 1.6; c.y = arrival.y + i % 2; ({x:c.x,y:c.y}=snapToFloor(c.mapId,c)); c.home = { x: c.x, y: c.y };
      delete c.farmRadius;
      delete c.farmCenter;
      c.status = 'farming'; c.order = 'farm'; c.destination = null; c.targetId = null;
      const destination=MAPS[cmd.mapId];
      if (destination.bossSpawn && !s.maps[cmd.mapId].bossDefeated) {
        c.order='focus'; c.targetId=s.maps[cmd.mapId].monsters.find(m=>m.kind===destination.monster&&m.hp>0)?.id ?? null;
      } else if(destination.zones?.length && distance(arrival,destination.zones[0])>12) {
        const {x,y}=destination.zones[0]; c.home={x,y};
      }
    });
    log(s, units.map(c => c.name).join(', ') + ' deployed to ' + MAPS[cmd.mapId].name + '.'); return null;
  }
  if (cmd.type === 'promote') {
    if (selected.length !== 1) return 'Choose one Novice to advance.';
    const c = selected[0];
    if (c.hp <= 0 || c.status === 'down') return 'Recover this adventurer before advancing.';
    if (c.cast?.kind === 'retreat') return 'Finish or cancel retreat before advancing.';
    if (!jobChoices(c.job).some(([id]) => id === cmd.job)) return 'Choose an available job path.';
    const requirement = promotionRequirement(c.job);
    if (c.jobLevel < requirement.jobLevel) return 'Reach Job Lv. ' + requirement.jobLevel + ' first.';
    if (c.level < requirement.baseLevel) return 'Reach Base Lv. ' + requirement.baseLevel + ' first.';
    if(skillRefundProgress(c)?.total)return 'Finish spending refunded skill points before advancing.';
    if(autoSkillEnabled(c)&&autoSkillPlan(c)?.futureReserved)
      return 'Automatic training is holding skill points for later ranks. Train them manually before advancing, or keep levelling to preserve the build plan.';
    const wasNovice=c.job==='novice';
    let catchUp=null;
    if(catchUpAdmission()&&(c.jobCatchUp||c.jobLevel<JOBS[c.job].jobLevelCap)){
      try{catchUp=recordEarlyPromotion(c.jobCatchUp,c.job,cmd.job,c.jobLevel,
        {buildId:c.buildId,auto:autoSkillEnabled(c)});}
      catch{return 'Earlier-job training data is invalid; promotion was not applied.';}
    }
    // A shared ID or an explicitly mapped successor denotes the same build.
    // Never infer a new build or enable auto-training without an existing opt-in.
    const successor=successorBuildId(c.job,cmd.job,c.buildId);
    const matchingBuild=c.buildId && selectedBuild(c.job,c.buildId)?.id===c.buildId &&
      selectedBuild(cmd.job,successor)?.id===successor ? successor : null;
    const keepAuto=!!matchingBuild && autoSkillEnabled(c);
    const starter = wasNovice && FIRST_JOB_KIT[cmd.job];
    if (starter&&!bagAllowsGear(s,true)) return BAG_CAPACITY_MESSAGE;
    const previousVitals = c.mapId ? stats(c) : null;
    delete c.autoSkillTraining;
    delete c.skillTrainingPreset;
    delete c.skillResetJob;
    delete c.skillRefundJob;
    c.job = cmd.job; c.jobLevel = 1; c.jobExp = 0; c.buildId = matchingBuild ?? defaultBuild(cmd.job);
    if(catchUp&&Object.keys(catchUp.stages).length)c.jobCatchUp=catchUp;
    if(assassinBowBlocked(c.job,itemOfInstance(c.gear?.weapon))){
      const bow=c.gear.weapon;
      delete c.gear.weapon;
      s.inventory.gearItems ||= [];
      s.inventory.gearItems.push(typeof bow==='string'?makeGearInstance(s,bow):bow);
      refreshGearCounts(s);
      log(s,`${c.name} returned the bow to the Personal Bag. Assassins cannot equip bows.`);
    }

    // Skills keep their ranks across a promotion as long as the job line still
    // teaches them (Swordsman → Knight keeps Bash), exactly like RO. Ranks the new
    // line cannot teach are dropped, and the new job's signature skill is added.
    const keepsTraining = JOBS[cmd.job]?.tier === 'transcendent' || JOBS[cmd.job]?.tier === 'third';
    const kept = keepsTraining
      ? Object.fromEntries(Object.entries(c.skills || {}).filter(([, rank]) => rank > 0))
      : Object.fromEntries(Object.entries(c.skills || {}).filter(([id, rank]) => canLearnSkill(cmd.job, id) && rank > 0));
    c.skillPointCarry = Object.values(kept).reduce((sum,rank)=>sum+rank,0);
    const promoted = defaultSkills(cmd.job);
    for(const [id,rank] of Object.entries(promoted.skills))
      if(!firstJobTrainingGate({...c,skills:kept},id))kept[id]=Math.max(kept[id]||0,rank);
    c.skills = kept;
    const slots = (Array.isArray(c.activeSkills) ? c.activeSkills : []).filter(id => kept[id] && isActiveSkill(id));
    c.activeSkills = (slots.length ? slots : Object.keys(kept).filter(isActiveSkill)).slice(0, ACTIVE_SLOTS);
    if (!c.activeSkills.length) c.activeSkills = Object.keys(promoted.skills).filter(id=>kept[id]&&isActiveSkill(id)).slice(0, ACTIVE_SLOTS);
    if(wasNovice&&promoted.activeSkill&&kept[promoted.activeSkill])
      c.activeSkills=[...new Set([promoted.activeSkill,...c.activeSkills])].slice(0,ACTIVE_SLOTS);
    c.activeSkill = c.activeSkills[0] || null;
    if (Array.isArray(c.autoBuffs)) c.autoBuffs = c.autoBuffs.filter(id => kept[id] && isBuffSkill(id)).slice(0, BUFF_SLOTS);
    c.skillTimers = {}; c.summon = null;
    if (previousVitals) {
      // Changing job in a field preserves health and SP ratios rather than
      // functioning as a free mid-fight full heal. Cancel any former cast.
      c.cast = null;
      c.stance = 'idle';
      if (returnInvalidOffhand(s,c)) refreshGearCounts(s);
      const changed=stats(c);
      c.hp=Math.max(1,Math.min(changed.hp,changed.hp*c.hp/previousVitals.hp));
      c.sp=Math.min(changed.sp,changed.sp*c.sp/previousVitals.sp);
    } else {
      const changed=stats(c);
      c.hp=changed.hp;c.sp=changed.sp;
    }
    log(s, c.name + ' became a ' + JOBS[c.job].name + '!');
    if(keepAuto){
      c.autoSkillTraining={job:c.job,buildId:matchingBuild};
      applyAutoSkillPlan(s,c,autoSkillPlan(c));
      log(s,c.name+' continues automatic skill training for the selected build.');
    }
    if (starter) {
      addGearToBag(s,starter);
      log(s,GEAR_ITEMS[starter].name + ' added to shared storage for ' + c.name + '.');
    }
    return null;
  }
  if (cmd.type === 'rename') {
    const name = String(cmd.name || '').trim().slice(0, 20);
    if (selected.length !== 1 || !name) return 'Choose one character and enter a name.';
    selected[0].name = name; return null;
  }
  if (cmd.type === 'revive') {
    // Revival is deliberately individual, never expanded to unselected party members.
    const fallen = selected.filter(c => c.hp <= 0 && c.mapId);
    if (!fallen.length) return 'Select a defeated adventurer on a field to revive.';
    const ready = fallen.filter(c => fieldManualReviveRemaining(s,c) <= 1e-6);
    if (ready.length !== fallen.length) {
      const waiting = fallen.filter(c => !ready.includes(c));
      return `MVP revival is on cooldown for ${Math.ceil(Math.max(...waiting.map(c => c.manualReviveReadyAt - s.time)))}s.`;
    }
    for (const c of ready) reviveInField(s,c);
    return null;
  }
  if (cmd.type === 'recover') {
    const camp = units.filter(c => !c.mapId);
    if (!camp.length) return 'Return to camp before recovering.';
    for (const c of camp) { c.hp = stats(c).hp; c.sp = stats(c).sp; c.status = 'camp'; c.order = 'farm'; }
    return null;
  }
  if (cmd.type === 'potion-buy') {
    const quantity = cmd.quantity === undefined ? 1 : cmd.quantity;
    const expanded=cmd.travelPackProtocol===TRAVEL_PACK_PROTOCOL, limit=expanded?supplyCarryLimit('red_potion'):MAX_POTIONS;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > limit) return `Buy between one and ${limit} potions at a time.`;
    if (selected.some(c => c.mapId || c.status === 'down')) return 'Buy potions at camp with recovered adventurers.';
    const plan = selected.map(c => ({ c, count: Math.max(0, Math.min(quantity, expanded?limit-carriedSupply(c,'red_potion'):potionCarryRoom(c,'red_potion',cmd.potionCarryProtocol===1))) }));
    const cost = plan.reduce((total, entry) => total + entry.count * POTION_PRICE, 0);
    if (!cost) return `Everyone selected already carries ${limit} potions.`;
    if (s.inventory.zeny < cost) return `The merchant wants ${cost} Zeny for those potions.`;
    s.inventory.zeny -= cost;
    for (const {c,count} of plan)setCarriedSupply(c,'red_potion',carriedSupply(c,'red_potion')+count,{expanded});
    log(s, `Bought ${plan.reduce((n, entry) => n + entry.count, 0)} Red Potions for ${cost} Zeny.`); return null;
  }
  if (cmd.type === 'equip') {
    if (selected.length !== 1 || !Object.hasOwn(EQUIPMENT, cmd.item)) return 'Choose one character and an item.';
    const c = selected[0];
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    const card = cmd.card ?? null, cardStars = cmd.cardStars ?? 0;
    if (!validCardStars(cardStars) || (!card && cardStars)) return 'Unknown card star rank.';
    if (card !== null && (!Object.hasOwn(CARDS, card) || cmd.item === 'training')) return 'Unknown socketed item.';
    const rank = cmd.rank === undefined ? 0 : cmd.rank;
    if (!Number.isInteger(rank) || rank < 0 || rank >= REFINEMENT.length || (rank && cmd.item === 'training')) return 'Invalid refinement rank.';
    if (c.equipment === cmd.item && (c.card || null) === card && (c.cardStars || 0) === cardStars && (c.refine || 0) === rank) return null;
    const stock = cardStars ? s.inventory.rankedSocketed || {} : card || rank ? s.inventory.socketed : s.inventory.equipment;
    const key = gearKey(cmd.item,card,rank,cardStars);
    if (cmd.item !== 'training' && !(stock[key] > 0)) return 'That item is not in storage.';
    if (c.equipment !== 'training') {
      const oldStock = c.cardStars ? (s.inventory.rankedSocketed ||= {}) : c.card || c.refine ? s.inventory.socketed : s.inventory.equipment;
      const oldKey = gearKey(c.equipment,c.card,c.refine,c.cardStars);
      oldStock[oldKey] = (oldStock[oldKey] || 0) + 1;
    }
    if (cmd.item !== 'training') {
      stock[key]--;
      if (cardStars && stock[key] === 0) {
        delete stock[key];
        if (!Object.keys(stock).length) delete s.inventory.rankedSocketed;
      }
    }
    c.equipment = cmd.item; c.card = card; c.refine = rank;
    if (cardStars) c.cardStars = cardStars; else delete c.cardStars;
    const max = stats(c); c.hp = Math.min(c.hp,max.hp); c.sp = Math.min(c.sp,max.sp); return null;
  }
  if (cmd.type === 'refine') {
    const c = selected[0], rank = (c.refine || 0) + 1, cost = REFINEMENT[rank];
    if (selected.length !== 1 || c.mapId || c.equipment === 'training') return 'Equip field gear at camp to refine it.';
    if (!cost || cmd.rank !== rank) return 'Select the next refinement rank.';
    const material = cost.material || EQUIPMENT[c.equipment].refineMaterial;
    if (!material || (s.inventory.materials[material] || 0) < cost.ore || s.inventory.zeny < cost.zeny) return `Gather ${material || 'refinement ore'} and Zeny required.`;
    s.inventory.materials[material] -= cost.ore; s.inventory.zeny -= cost.zeny;
    c.refine = rank; log(s,c.name + ' refined ' + EQUIPMENT[c.equipment].name + ' to +' + rank + '.'); return null;
  }
  if (cmd.type === 'gear-auto-apply') {
    if (selected.length !== 1) return 'Choose one adventurer to manage equipment.';
    const c=selected[0], plan=autoGearPlan(s,c);
    if (plan.error) return plan.error;
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    if (typeof cmd.key!=='string'||plan.key!==cmd.key||!plan.changes.length)
      return 'Auto Gear recommendations changed. Review them again. Nothing was equipped.';
    const taken=new Set(plan.changes.map(x=>x.after.uid)), gear={...c.gear};
    const bag=s.inventory.gearItems.filter(i=>!taken.has(i.uid));
    for(const {slot,before,after} of plan.changes){
      if(before)bag.push(before);
      gear[slot]=after;
    }
    c.gear=gear; s.inventory.gearItems=bag;
    refreshGearCounts(s);
    const limits=stats(c); c.hp=Math.min(c.hp,limits.hp); c.sp=Math.min(c.sp,limits.sp);
    log(s,`${c.name} equipped ${plan.changes.length} Auto Gear recommendations.`);
    return null;
  }
  if (cmd.type === 'gear-equip' || cmd.type === 'gear-unequip') {
    if (selected.length !== 1) return 'Choose one adventurer to manage equipment.';
    const c=selected[0]; const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    const slot=cmd.slot, wornSlots=characterGearSlots(c.job); if(!Object.hasOwn(wornSlots,slot)) return 'Choose a valid equipment slot.';
    c.gear ||= {}; s.inventory.gearItems ||= [];
    const old=c.gear[slot] || null, wanted=cmd.type==='gear-unequip'?null:cmd.item;
    const bagIndex=wanted?(cmd.uid?s.inventory.gearItems.findIndex(v=>v.uid===cmd.uid):s.inventory.gearItems.findIndex(v=>v.itemId===wanted)):-1;
    const chosen=bagIndex>=0?s.inventory.gearItems[bagIndex]:null, itemId=chosen?.itemId || wanted, item=itemId?GEAR_ITEMS[itemId]:null;
    if(itemId&&(!item||!gearFitsSlot(item,slot))) return 'That item does not fit this equipment slot.';
    if(item&&!canEquipGear(c.job,itemId,c.level)) return gearJobRestriction(c.job,item)||(c.level<(item.equipLevel||0)?`This item requires Base Lv. ${item.equipLevel}.`:'This job cannot equip that item.');
    if(wanted&&!chosen) return 'That item instance is not in your bag.';
    if(chosen&&slot==='shield'&&shieldEquipBlock(c))return shieldEquipBlock(c);
    if(chosen&&slot===OFFHAND_DAGGER_SLOT&&(c.gear.shield||!isDaggerGear(itemOfInstance(c.gear.weapon))))
      return 'Equip a main-hand dagger and remove your shield first.';
    if(chosen&&old?.uid===chosen.uid) return null;
    if(cmd.type==='gear-unequip'&&!old) return null;
    if(old) s.inventory.gearItems.push(typeof old==='string'?makeGearInstance(s,old):old);
    if(chosen){s.inventory.gearItems.splice(bagIndex,1);c.gear[slot]=chosen;} else delete c.gear[slot];
    if(slot==='weapon'&&gearUsesBothHands(item)&&c.gear.shield){
      const shield=c.gear.shield;
      delete c.gear.shield;
      s.inventory.gearItems.push(typeof shield==='string'?makeGearInstance(s,shield):shield);
      log(s,`${c.name} returned the shield to the bag.`);
    }
    returnInvalidOffhand(s,c);
    refreshGearCounts(s); c.hp=Math.min(c.hp,stats(c).hp); c.sp=Math.min(c.sp,stats(c).sp);
    log(s,itemId?`${c.name} equipped ${item.name}${chosen?.refine?` +${chosen.refine}`:''}.`:`${c.name} removed ${wornSlots[slot]}.`); return null;
  }
  if (cmd.type === 'gear-card') {
    if (selected.length !== 1 || selected[0].mapId || selected[0].status === 'down') return 'Manage cards on equipped gear at camp.';
    const instance = Object.values(selected[0].gear || {}).find(item=>item.uid === cmd.uid);
    const item = itemOfInstance(instance);
    if (!item?.slots) return 'Equip an item with card sockets first.';
    const cards = instance.cards || [], ranks = instance.cardStars || cards.map(() => 0);
    const stars = cmd.cardStars ?? 0;
    if (!validCardStars(stars)) return 'Unknown card star rank.';
    if (cmd.card === null) {
      if (!Number.isInteger(cmd.index) || cmd.index < 0 || cmd.index >= cards.length) return 'Choose a socketed card.';
      const [removed] = cards.splice(cmd.index,1), [removedStars] = ranks.splice(cmd.index,1);
      addLooseCard(s.inventory,removed,removedStars);
    } else {
      if (instance.itemId===FORGE_SOCKET_ITEM&&!forgeGearAdmitted()) return 'This socket needs a compatible cloud save.';
      if (!Object.hasOwn(CARDS,cmd.card) || !looseCardCount(s.inventory,cmd.card,stars) || cards.length >= item.slots) return 'A loose card and an open socket are required.';
      if(!futureMvpCardFitsSlot(cmd.card,item.slot))return 'This MVP card does not fit that gear slot.';
      addLooseCard(s.inventory,cmd.card,stars,-1); cards.push(cmd.card); ranks.push(stars);
    }
    instance.cards = cards;
    if (ranks.some(Boolean)) instance.cardStars = ranks; else delete instance.cardStars;
    const c = selected[0], max = stats(c);
    c.hp = Math.min(c.hp,max.hp); c.sp = Math.min(c.sp,max.sp);
    return null;
  }
  if (cmd.type === 'refine-gear') {
    if(selected.length!==1||selected[0].mapId) return 'Refine equipment at camp with one adventurer selected.';
    const c=selected[0],uid=cmd.uid,bagIndex=s.inventory.gearItems?.findIndex(v=>v.uid===uid)??-1;
    const worn=Object.entries(c.gear||{}).find(([,v])=>v?.uid===uid)?.[0]||null;
    const instance=bagIndex>=0?s.inventory.gearItems[bagIndex]:worn?c.gear[worn]:null;
    if(!instance) return 'Select an item instance to refine.';
    const item=GEAR_ITEMS[instance.itemId];
    const cost=refineCost(item,instance.refine),items=s.inventory.items||{};
    if(!cost) return 'This item cannot be refined further.';
    if(s.inventory.zeny<cost.zeny||(items[cost.material]||0)<cost.amount) return `Refining needs ${cost.amount} ${ITEMS[cost.material].name} and ${cost.zeny} Zeny.`;
    const chance=refineSuccessPercent(item,instance.refine); s.inventory.zeny-=cost.zeny; items[cost.material]-=cost.amount;
    if(random(s)*100<chance){instance.refine++;log(s,`${c.name} refined ${item.name} to +${instance.refine} (${chance}% chance).`);}
    else {
      const previous=instance.refine;
      instance.refine=rankAfterRefineFailure(previous);
      const result=instance.refine===previous?`the +${previous} milestone held`:`the rank fell from +${previous} to +${instance.refine}`;
      log(s,`Refining ${item.name} failed: ${result}. The item and cards were kept.`);
    }
    c.hp=Math.min(c.hp,stats(c).hp);c.sp=Math.min(c.sp,stats(c).sp);return null;
  }
  if (cmd.type === 'refine-convert') {
    const {from,to,quantity=1}=cmd,items=s.inventory.items||{};
    const blocked=oreExchangeBlock(s.inventory,selected.length===1?selected[0]:null,from,to,quantity);
    if(blocked)return blocked;
    const used=ORE_EXCHANGE_COST.items*quantity;
    items[from]-=used;items[to]=(items[to]||0)+quantity;s.inventory.zeny-=ORE_EXCHANGE_COST.zeny*quantity;
    log(s,`Exchanged ${used} ${ITEMS[from].name} for ${quantity} ${ITEMS[to].name}.`);return null;
  }
  if (cmd.type === 'build') {
    const c = selected[0];
    if (selected.length !== 1) return 'Choose one adventurer to change builds.';
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    const build = selectedBuild(c.job, cmd.buildId);
    if (!build || build.id !== cmd.buildId) return 'Choose a build available to this class.';
    if(selectedBuild(c.job,c.buildId)?.id!==build.id||c.skillTrainingPreset)delete c.autoSkillTraining;
    delete c.skillTrainingPreset;
    c.buildId = build.id;
    if (!c.mapId) c.cooldown = 0;
    if(build.skillIds){
      const learned=id=>canLearnSkill(c.job,id)&&learnedRank(c,id)>0;
      const actives=withBuildTrainingFallback(c,build,build.skillIds).filter(id=>learned(id)&&isActiveSkill(id)&&!isBuffSkill(id));
      const buffs=[...new Set([...(build.setup||[]),...build.skillIds])].filter(id=>learned(id)&&isBuffSkill(id));
      if(actives.length){c.activeSkills=actives.slice(0,ACTIVE_SLOTS);c.activeSkill=c.activeSkills[0];}
      if(buffs.length){c.autoBuffs=buffs.slice(0,BUFF_SLOTS);c.autoBuffEnabled=true;}
      // A pure basic-attack path keeps the existing hotbar but stops automated casts.
      if(!actives.length&&buffs.length&&build.id==='sorc-fist'){
        c.activeSkills=[];c.activeSkill=null;
      }
    }
    log(s, c.name + ' prepared the ' + build.name + ' build.'); return null;
  }
  if(cmd.type==='skill-training-preset'){
    if(selected.length!==1)return 'Choose one adventurer to set a training preset.';
    const c=selected[0],blocked=fieldLoadoutError(c,{betweenCasts:true});
    if(blocked)return blocked;
    const preset=legacyTrainingPreset(c.job,cmd.presetId);
    if(!preset)return 'Choose a training preset for this job.';
    c.skillTrainingPreset=preset.id;
    delete c.autoSkillTraining;
    log(s,c.name+' selected '+preset.name+' for skill allocation.');
    return null;
  }
  if(cmd.type==='job-catch-up-select'){
    if(!catchUpAdmission())return 'Earlier-job catch-up is not available yet.';
    if(selected.length!==1)return 'Choose one adventurer for earlier-job training.';
    const c=selected[0];
    if(skillRefundProgress(c))return 'Finish rebuilding refunded skill points first.';
    try{c.jobCatchUp=selectCatchUp(c.job,c.jobCatchUp,cmd.stage??null);}
    catch{return 'Choose an available earlier-job training stage.';}
    return null;
  }
  if(cmd.type==='job-catch-up-auto'){
    if(!catchUpAdmission())return 'Earlier-job catch-up is not available yet.';
    if(selected.length!==1)return 'Choose one adventurer for earlier-job training.';
    const c=selected[0],stage=cmd.stage,row=c.jobCatchUp?.stages?.[stage];
    if(!validCatchUpLedger(c.job,c.jobCatchUp)||!row?.buildId||typeof cmd.enabled!=='boolean')return 'Choose an available earlier-job build.';
    if(skillRefundProgress(c))return 'Finish rebuilding refunded skill points first.';
    c.jobCatchUp={...c.jobCatchUp,stages:{...c.jobCatchUp.stages,[stage]:{...row,auto:cmd.enabled}}};
    if(cmd.enabled)autoTrainCatchUp(s,c,stage);
    return null;
  }
  if(cmd.type==='job-catch-up-learn'){
    if(!catchUpAdmission())return 'Earlier-job catch-up is not available yet.';
    if(selected.length!==1)return 'Choose one adventurer for earlier-job training.';
    const c=selected[0],error=catchUpTrainingError(c,cmd.stage,cmd.skillId);
    if(error)return error;
    trainCatchUpRank(c,cmd.stage,cmd.skillId);
    log(s,c.name+' trained '+SKILLS[cmd.skillId].name+' using a '+JOBS[cmd.stage].name+' catch-up point.');
    return null;
  }
  if (cmd.type === 'skill-learn') {
    if (selected.length !== 1) return 'Select one adventurer to train skills.';
    const c=selected[0],err=trainingError(c,cmd.skillId);
    if(err)return err;
    trainRank(c,cmd.skillId);
    log(s,c.name+' trained '+SKILLS[cmd.skillId].name+' to rank '+learnedRank(c,cmd.skillId)+' (Job Lv. '+c.jobLevel+').');
    return null;
  }
  if(cmd.type==='skill-auto-apply'||cmd.type==='skill-auto-enable'||cmd.type==='skill-auto-disable'){
    if(selected.length!==1)return 'Select one adventurer to train skills.';
    const c=selected[0];
    if(cmd.type==='skill-auto-disable'){delete c.autoSkillTraining;return null;}
    const plan=autoSkillPlan(c);
    if(!plan||cmd.expected!==plan.key)return 'Your skills, build or points changed. Review the new plan first.';
    if(cmd.type==='skill-auto-enable'&&plan.build.trainingOnly)return 'Use Apply once with this skill preset.';
    if(cmd.type==='skill-auto-apply'&&!plan.steps.length)return 'No build skills can gain ranks right now.';
    if(cmd.type==='skill-auto-enable')c.autoSkillTraining={job:c.job,buildId:plan.build.id};
    applyAutoSkillPlan(s,c,plan);
    return null;
  }
  if(cmd.type==='full-skill-refund'){
    if(selected.some(c=>!catchUpFullyCompleted(c)))return 'Finish earlier-job catch-up and spend its points before resetting skills.';
    if(selected.length!==1)return 'Choose one adventurer to reset skills.';
    const c=selected[0],reset=skillRefundQuote(c);
    if(!reset||reset.key!==cmd.expected)return 'Review your skills at camp again before resetting.';
    delete c.jobCatchUp;
    c.skills=reset.kept;
    c.skillRefundJob=c.job;
    delete c.skillResetJob;
    c.skillPointCarry=Object.values(reset.kept).reduce((n,rank)=>n+rank,0);
    c.activeSkills=[];c.activeSkill=null;
    if(Array.isArray(c.autoBuffs))c.autoBuffs=[];
    if(Array.isArray(c.manualHotbar))c.manualHotbar=c.manualHotbar.map(()=>null);
    c.skillTimers={};c.summon=null;
    delete c.autoSkillTraining;
    delete c.rangerUnlimit;
    delete c.wargSummoned;
    const max=stats(c);
    c.hp=Math.min(c.hp,max.hp);c.sp=Math.min(c.sp,max.sp);
    log(s,`${c.name} reset skills and has ${reset.total} skill points available by job.`);
    return null;
  }
  if(cmd.type==='ordered-skill-rebuild'){
    if(selected.some(c=>!catchUpFullyCompleted(c)))return 'Finish earlier-job catch-up and spend its points before resetting skills.';
    if(selected.length!==1)return 'Choose one adventurer to rebuild skills.';
    const c=selected[0], plan=!skillRefundProgress(c)&&orderedSkillRebuildStep(c,cmd.stages);
    if(!plan?.ready||plan.key!==cmd.expected)return 'Finish reviewing all earlier job points at camp before resetting.';
    if(Object.entries(plan.draft).some(([id,rank])=>rank>learnedRank(c,id)&&!mayTrainSkillRank(id,rank)))
      return 'Connect to a compatible cloud save to train those ranks.';
    delete c.jobCatchUp;
    c.skills=plan.draft;
    c.skillPointCarry=plan.quote.carry;
    c.skillResetJob=c.job;
    c.activeSkills=activeSlots(c);
    c.activeSkill=c.activeSkills[0]??null;
    if(Array.isArray(c.autoBuffs))c.autoBuffs=autoBuffSlots(c);
    if(Array.isArray(c.manualHotbar))c.manualHotbar=manualHotbarSlots(c);
    delete c.autoSkillTraining;
    if(!learnedRank(c,'unlimit'))delete c.rangerUnlimit;
    if(!learnedRank(c,'warg_mastery')&&!learnedRank(c,'warg_strike'))delete c.wargSummoned;
    const max=stats(c);
    c.hp=Math.min(c.hp,max.hp);c.sp=Math.min(c.sp,max.sp);
    log(s,`${c.name} rebuilt earlier-job skills first and has ${plan.quote.available} current-job skill points.`);
    return null;
  }
  if(cmd.type==='current-job-skill-reset'){
    if(selected.length!==1)return 'Choose one adventurer to reset skills.';
    const c=selected[0], reset=!skillRefundProgress(c)&&currentJobSkillResetQuote(c);
    if(!reset||reset.key!==cmd.expected)return 'Review the current job skills at camp before resetting.';
    c.skills=reset.kept;
    c.skillPointCarry=reset.carry;
    c.activeSkills=activeSlots(c);
    c.activeSkill=c.activeSkills[0]??null;
    if(Array.isArray(c.autoBuffs))c.autoBuffs=autoBuffSlots(c);
    if(Array.isArray(c.manualHotbar))c.manualHotbar=manualHotbarSlots(c);
    delete c.autoSkillTraining;
    if(!learnedRank(c,'unlimit'))delete c.rangerUnlimit;
    if(!learnedRank(c,'warg_mastery')&&!learnedRank(c,'warg_strike'))delete c.wargSummoned;
    const max=stats(c);
    c.hp=Math.min(c.hp,max.hp);c.sp=Math.min(c.sp,max.sp);
    log(s,`${c.name} refunded ${reset.refunded} current-job skill points.`);
    return null;
  }
  if(cmd.type==='earlier-job-retrain'){
    if(selected.some(c=>!catchUpFullyCompleted(c)))return 'Finish earlier-job catch-up and spend its points before resetting skills.';
    if(selected.length!==1)return 'Choose one adventurer to retrain skills.';
    const c=selected[0], plan=!skillRefundProgress(c)&&planEarlierJobRetraining(c,cmd.stage,cmd.ranks);
    if(!plan||plan.key!==cmd.expected)return 'Review your earlier job skill changes at camp before applying.';
    if(plan.changes.some(({id,from,to})=>to>from&&!mayTrainSkillRank(id,to)))return 'Connect to a compatible cloud save to train those ranks.';
    delete c.jobCatchUp;
    c.skills=plan.draft;
    c.activeSkills=activeSlots(c);
    c.activeSkill=c.activeSkills[0]??null;
    if(Array.isArray(c.autoBuffs))c.autoBuffs=autoBuffSlots(c);
    if(Array.isArray(c.manualHotbar))c.manualHotbar=manualHotbarSlots(c);
    delete c.autoSkillTraining;
    for(const {id,to} of plan.changes)if(to===0&&c.skillTimers)delete c.skillTimers[id];
    const max=stats(c);
    c.hp=Math.min(c.hp,max.hp);c.sp=Math.min(c.sp,max.sp);
    log(s,`${c.name} retrained ${JOBS[plan.stage].name} skills without changing job or points.`);
    return null;
  }
  if (cmd.type === 'skill-active') {
    const c = selected[0];
    if (selected.length !== 1) return 'Choose one adventurer to arrange skills.';
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    if (!canLearnSkill(c.job, cmd.skillId) || learnedRank(c, cmd.skillId) <= 0) return 'Learn that skill before setting it active.';
    if (!isActiveSkill(cmd.skillId)) return 'Passive skills are always active and do not use a cast slot.';
    c.activeSkill = cmd.skillId;
    // Selecting an already-slotted skill makes it Priority #1 of the combo rotation.
    const slots = (Array.isArray(c.activeSkills) ? c.activeSkills : []).filter(id => id !== cmd.skillId && isActiveSkill(id));
    c.activeSkills = [cmd.skillId, ...slots].slice(0, ACTIVE_SLOTS);
    log(s, c.name + ' will cast ' + SKILLS[cmd.skillId].name + ' first.'); return null;
  }
  if (cmd.type === 'skill-slot') {
    const c = selected[0];
    if (selected.length !== 1) return 'Choose one adventurer to arrange skills.';
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    const slots = activeSlots(c);
    if (cmd.remove) {
      c.activeSkills = slots.filter(id => id !== cmd.skillId);
    } else if (Number.isInteger(cmd.slotIndex) && cmd.slotIndex >= 0 && cmd.slotIndex < ACTIVE_SLOTS) {
      if (!canLearnSkill(c.job, cmd.skillId) || learnedRank(c, cmd.skillId) <= 0) return 'Learn that skill before slotting it.';
      if (!isActiveSkill(cmd.skillId)) return 'Passive skills are always active and do not use a cast slot.';
      const next = [...slots];
      const existingIdx = next.indexOf(cmd.skillId);
      if (cmd.slotIndex < next.length) {
        if (existingIdx >= 0) {
          const prev = next[cmd.slotIndex];
          next[cmd.slotIndex] = cmd.skillId;
          next[existingIdx] = prev;
        } else {
          next[cmd.slotIndex] = cmd.skillId;
        }
      } else {
        if (existingIdx >= 0) next.splice(existingIdx, 1);
        if (next.length < ACTIVE_SLOTS) next.push(cmd.skillId);
      }
      c.activeSkills = next.slice(0, ACTIVE_SLOTS);
    } else {
      if (!canLearnSkill(c.job, cmd.skillId) || learnedRank(c, cmd.skillId) <= 0) return 'Learn that skill before slotting it.';
      if (!isActiveSkill(cmd.skillId)) return 'Passive skills are always active and do not use a cast slot.';
      if (slots.includes(cmd.skillId)) return SKILLS[cmd.skillId].name + ' is already slotted.';
      if (slots.length >= ACTIVE_SLOTS) return 'All ' + ACTIVE_SLOTS + ' cast slots are full.';
      c.activeSkills = [...slots, cmd.skillId];
    }
    if (!c.activeSkills.includes(c.activeSkill)) c.activeSkill = c.activeSkills[0] || null;
    log(s, c.activeSkills.length ? `${c.name} arranged ${c.activeSkills.map(id => SKILLS[id].name).join(' → ')}.` : `${c.name} cleared their active cast combo.`);
    return null;
  }
  if (cmd.type === 'skill-buff-slot') {
    const c = selected[0];
    if (selected.length !== 1) return 'Choose one adventurer to arrange skills.';
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    const buffs = autoBuffSlots(c);
    if (cmd.remove) {
      c.autoBuffs = buffs.filter(id => id !== cmd.skillId);
    } else if (Number.isInteger(cmd.slotIndex) && cmd.slotIndex >= 0 && cmd.slotIndex < BUFF_SLOTS) {
      if (!canLearnSkill(c.job, cmd.skillId) || learnedRank(c, cmd.skillId) <= 0) return 'Learn that buff skill before slotting it.';
      if (!isBuffSkill(cmd.skillId)) return 'Only buff and summon skills go in Auto-Buff slots.';
      const next = [...buffs];
      const existingIdx = next.indexOf(cmd.skillId);
      if (cmd.slotIndex < next.length) {
        if (existingIdx >= 0) {
          const prev = next[cmd.slotIndex];
          next[cmd.slotIndex] = cmd.skillId;
          next[existingIdx] = prev;
        } else {
          next[cmd.slotIndex] = cmd.skillId;
        }
      } else {
        if (existingIdx >= 0) next.splice(existingIdx, 1);
        if (next.length < BUFF_SLOTS) next.push(cmd.skillId);
      }
      c.autoBuffs = next.slice(0, BUFF_SLOTS);
    } else {
      if (!canLearnSkill(c.job, cmd.skillId) || learnedRank(c, cmd.skillId) <= 0) return 'Learn that buff skill before slotting it.';
      if (!isBuffSkill(cmd.skillId)) return 'Only buff and summon skills go in Auto-Buff slots.';
      if (buffs.includes(cmd.skillId)) return SKILLS[cmd.skillId].name + ' is already in Auto-Buffs.';
      if (buffs.length >= BUFF_SLOTS) return 'All ' + BUFF_SLOTS + ' auto-buff slots are full.';
      c.autoBuffs = [...buffs, cmd.skillId];
    }
    log(s, c.autoBuffs.length ? `${c.name} set auto-buffs: ${c.autoBuffs.map(id => SKILLS[id].name).join(' · ')}.` : `${c.name} cleared their auto-buff slots.`);
    return null;
  }
  if (cmd.type === 'skill-buff-reorder') {
    const c = selected[0];
    if (selected.length !== 1) return 'Choose one adventurer to arrange skills.';
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    const buffs = autoBuffSlots(c);
    const index = buffs.indexOf(cmd.skillId);
    const nextIndex = index + (cmd.delta < 0 ? -1 : 1);
    if (index < 0 || nextIndex < 0 || nextIndex >= buffs.length) return 'Cannot move that buff slot further.';
    const next = [...buffs];
    const [moved] = next.splice(index, 1);
    next.splice(nextIndex, 0, moved);
    c.autoBuffs = next;
    return null;
  }
  if (cmd.type === 'skill-buff-preset') {
    const c = selected[0];
    if (selected.length !== 1) return 'Choose one adventurer to arrange skills.';
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    if (Array.isArray(cmd.buffs)) {
      c.autoBuffs = [...new Set(cmd.buffs)]
        .filter(id => isBuffSkill(id) && canLearnSkill(c.job, id) && learnedRank(c, id) > 0)
        .slice(0, BUFF_SLOTS);
      return null;
    }
    const learnedBuffs = Object.keys(c.skills || {})
      .filter(id => isBuffSkill(id) && canLearnSkill(c.job, id) && learnedRank(c, id) > 0)
      .sort((a, b) => (jobTier(JOBS[SKILLS[b].job]) - jobTier(JOBS[SKILLS[a].job])) || (learnedRank(c, b) - learnedRank(c, a)));
    if (!learnedBuffs.length) return 'Learn at least one buff or summon skill first.';
    c.autoBuffs = learnedBuffs.slice(0, BUFF_SLOTS);
    log(s, `${c.name} loaded auto-buffs: ${c.autoBuffs.map(id => SKILLS[id].name).join(' · ')}.`);
    return null;
  }
  if (cmd.type === 'skill-buff-toggle') {
    const targets = selected.length ? selected : [];
    if (!targets.length || typeof cmd.value !== 'boolean') return 'Choose an adventurer to toggle Auto-Buff.';
    for (const c of targets) c.autoBuffEnabled = cmd.value;
    return null;
  }
  if (cmd.type === 'skill-reorder') {
    const c = selected[0];
    if (selected.length !== 1) return 'Choose one adventurer to arrange skills.';
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    const slots = activeSlots(c);
    const index = slots.indexOf(cmd.skillId);
    const nextIndex = index + (cmd.delta < 0 ? -1 : 1);
    if (index < 0 || nextIndex < 0 || nextIndex >= slots.length) return 'Cannot move that combo slot further.';
    const nextSlots = [...slots];
    const [moved] = nextSlots.splice(index, 1);
    nextSlots.splice(nextIndex, 0, moved);
    c.activeSkills = nextSlots;
    c.activeSkill = nextSlots[0] || null;
    log(s, `${c.name} reordered combo: ${nextSlots.map(id => SKILLS[id].name).join(' → ')}.`);
    return null;
  }
  if (cmd.type === 'skill-preset') {
    const c = selected[0];
    if (selected.length !== 1) return 'Choose one adventurer to arrange skills.';
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    if (Array.isArray(cmd.skills)) {
      const explicit = [...new Set(cmd.skills)]
        .filter(id => isActiveSkill(id) && canLearnSkill(c.job, id) && learnedRank(c, id) > 0)
        .slice(0, ACTIVE_SLOTS);
      c.activeSkills = explicit;
      c.activeSkill = explicit[0] || null;
      log(s, explicit.length
        ? `${c.name} loaded combo: ${explicit.map(id => SKILLS[id].name).join(' → ')}.`
        : `${c.name} cleared their active combo slots.`);
      return null;
    }
    const build = selectedBuild(c.job, c.buildId);
    const preferred = (build?.skillIds || build?.skills || []).filter(id => isActiveSkill(id) && !isBuffSkill(id) && canLearnSkill(c.job, id) && learnedRank(c, id) > 0);
    const allCombatActives = Object.keys(c.skills || {})
      .filter(id => isActiveSkill(id) && !isBuffSkill(id) && canLearnSkill(c.job, id) && learnedRank(c, id) > 0)
      .sort((a, b) => (jobTier(JOBS[SKILLS[b].job]) - jobTier(JOBS[SKILLS[a].job])) || (learnedRank(c, b) - learnedRank(c, a)) || ((SKILLS[b].sp || 0) - (SKILLS[a].sp || 0)));
    const learnedBuffs = Object.keys(c.skills || {})
      .filter(id => isBuffSkill(id) && canLearnSkill(c.job, id) && learnedRank(c, id) > 0)
      .sort((a, b) => (jobTier(JOBS[SKILLS[b].job]) - jobTier(JOBS[SKILLS[a].job])) || (learnedRank(c, b) - learnedRank(c, a)));
    const merged = [...new Set([...preferred, ...allCombatActives, ...(allCombatActives.length ? [] : learnedBuffs)])].slice(0, ACTIVE_SLOTS);
    if (!merged.length && !learnedBuffs.length) return 'Learn at least one active skill first.';
    c.activeSkills = merged;
    c.activeSkill = merged[0] || null;
    if (learnedBuffs.length) c.autoBuffs = learnedBuffs.slice(0, BUFF_SLOTS);
    log(s, `${c.name} loaded combo: ${(merged.length ? merged : learnedBuffs).map(id => SKILLS[id].name).join(' → ')}.`);
    return null;
  }
  if (cmd.type === 'attune') {
    const c = selected[0];
    if (selected.length !== 1 || !(Object.hasOwn(ELEMENTS,cmd.element) && Object.hasOwn(ELEMENTS[cmd.element],combatJob(c.job)) || cmd.element === 'support' && roleOf(c) === 'support')) return 'Choose one caster and a valid element.';
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    if (cmd.element === 'support') delete c.element;
    else c.element = cmd.element;
    log(s,c.name + ' prepared ' + stats(c).skill + '.'); return null;
  }
  if (cmd.type === 'stat-reset') {
    if (selected.length!==1) return 'Choose one adventurer to reset stats.';
    const c=selected[0], reset=statResetQuote(c);
    if(!reset||reset.key!==cmd.expected)return 'Review the current stats at camp before resetting.';
    c.attributes={};
    const max=stats(c);
    c.hp=Math.min(c.hp,max.hp);c.sp=Math.min(c.sp,max.sp);
    log(s,`${c.name} refunded ${reset.refund} status points.`);
    return null;
  }
  if (cmd.type === 'allocate') {
    const c = selected[0], additions = cmd.points;
    if (selected.length !== 1 || !additions || typeof additions !== 'object' || Array.isArray(additions)) return 'Select one adventurer to train attributes.';
    if (c.status === 'down') return 'Recover this adventurer before training attributes.';
    const draft = { ...c.attributes };
    let totalRaises = 0, totalCost = 0;
    for (const [id, amount] of Object.entries(additions)) {
      if (!Object.hasOwn(ATTRIBUTES,id) || !Number.isSafeInteger(amount) || amount <= 0) return 'Invalid stat allocation.';
      const current = draft[id] || 0;
      if (current + amount > attributeCapForLevel(c.level)) return `Base attributes cap at ${baseStatCapForLevel(c.level)}.`;
      totalCost += statRangeCost(current, amount);
      draft[id] = current + amount;
      totalRaises += amount;
    }
    if (!totalRaises || totalCost > availablePoints(c)) return 'Choose an allocation within your available status points.';
    c.attributes = draft;
    log(s, `${c.name} trained +${totalRaises} base stats (${totalCost} status pts).`); return null;
  }
  if (cmd.type === 'socket') {
    const c = selected[0], card = cmd.card, stars = cmd.cardStars ?? 0;
    if (selected.length !== 1 || c.mapId || c.equipment === 'training') return 'Equip a field armament or insignia at camp.';
    if (card && isReservedMvpReward(card)) return 'Socket this MVP card into matching gear in the Gear panel.';
    if (!validCardStars(stars) || (!card && stars)) return 'Unknown card star rank.';
    if (card !== null && (!Object.hasOwn(CARDS,card) || !looseCardCount(s.inventory,card,stars))) return 'That card is unavailable.';
    if (card === (c.card || null) && stars === (c.cardStars || 0)) return 'Socket already has that configuration.';
    if (c.card) addLooseCard(s.inventory,c.card,c.cardStars || 0);
    if (card) addLooseCard(s.inventory,card,stars,-1);
    c.card = card;
    if (stars) c.cardStars = stars; else delete c.cardStars;
    const max = stats(c); c.hp = Math.min(c.hp,max.hp); c.sp = Math.min(c.sp,max.sp);
    return null;
  }
  if (cmd.type === 'tactic') {
    if (!Object.hasOwn(TACTICS, cmd.tactic)) return 'Unknown tactic.';
    selected.forEach(c => { const {spPotionAt}=effectiveTactics(c); c.tactic = cmd.tactic; c.tactics = { ...TACTIC_PRESETS[cmd.tactic], spPotionAt }; }); return null;
  }
  if (cmd.type === 'field-potion-settings') {
    const c = selected[0];
    if (selected.length !== 1 || !c.mapId || c.mapId !== cmd.mapId || c.hp <= 0 || c.status === 'down') return 'Choose one adventurer on the current field.';
    const {hp,sp} = cmd;
    if (![hp,sp].every(value=>Number.isFinite(value)&&value>=0&&value<=.95)) return 'Potion thresholds must be between 0% and 95%.';
    const priorities=Object.entries({hp:cmd.hpPriority,sp:cmd.spPriority}).filter(([,id])=>id!==undefined);
    if(priorities.some(([type,id])=>id!==''&&!validPotionPriority(type,id))) return 'Choose an HP or SP potion that matches its priority.';
    c.tactics = {...effectiveTactics(c), potionAt:hp, spPotionAt:sp};
    if(priorities.length){
      const next={...c.potionPriority};
      for(const [type,id] of priorities){if(id)next[type]=id;else delete next[type];}
      if(Object.keys(next).length)c.potionPriority=next;else delete c.potionPriority;
    }
    return null;
  }
  if (cmd.type === 'tactic-config') {
    const key = cmd.key, value = cmd.value;
    if (!['autoSkill', 'healAt', 'potionAt', 'spPotionAt', 'retreatAt', 'targetPref'].includes(key)) return 'Unknown tactics setting.';
    if (key === 'autoSkill' && typeof value !== 'boolean') return 'Automatic skill use must be enabled or disabled.';
    if (['healAt', 'potionAt', 'spPotionAt', 'retreatAt'].includes(key) && (!Number.isFinite(value) || value < 0 || value > 0.95)) return 'Potion and healing thresholds must be between 0% and 95%.';
    if (key === 'targetPref' && !Object.hasOwn(TARGET_PREFS, value)) return 'Choose a valid target preference.';
    selected.forEach(c => { c.tactics = { ...effectiveTactics(c), [key]: value }; }); return null;
  }
  if (cmd.type === 'auto-supply') {
    const product = SUPPLY_CATALOG[cmd.item];
    if (selected.length !== 1 || !product?.seconds || typeof cmd.enabled !== 'boolean') return 'Choose a field boost.';
    const c = selected[0];
    c.autoSupply ??= {};
    c.autoSupplyMode ??= {};
    if (cmd.enabled) { c.autoSupply[product.effect] = cmd.item; c.autoSupplyMode[product.effect] = cmd.travelPackProtocol === TRAVEL_PACK_PROTOCOL ? 'packed' : 'shared'; }
    else if (c.autoSupply[product.effect] === cmd.item) { delete c.autoSupply[product.effect]; delete c.autoSupplyMode[product.effect]; }
    return null;
  }
  if (cmd.type === 'auto-battle') {
    const { enabled, target, radius, wholeMap, standing = false, skillsOnly, resumeHeld = false } = cmd;
    if (typeof enabled !== 'boolean' || typeof wholeMap !== 'boolean' || typeof standing !== 'boolean' || (skillsOnly !== undefined && typeof skillsOnly !== 'boolean') || typeof resumeHeld !== 'boolean' ||
        !Number.isInteger(radius) || radius < 3 || radius > MAX_AUTO_BATTLE_RADIUS ||
        !validAutoTarget(target))
      return 'Choose a valid auto-battle target and range.';
    for (const c of selected) {
      c.autoBattle = { enabled, target, radius, wholeMap, standing, skillsOnly: skillsOnly ?? c.autoBattle?.skillsOnly ?? false };
      if (skillsOnly === true) c.tactics = { ...effectiveTactics(c), autoSkill: true };
      if (enabled && standing && c.order === 'focus') { c.order = 'farm'; c.targetId = null; }
      // Changing a preference alone must never cancel someone's Hold order.
      // Only the explicit Apply & resume action does so, and never during a boss counter.
      if (resumeHeld && enabled && !standing && canResumeAutoBattleHold(c)) {
        c.order = 'farm'; c.destination = null;
        if (c.farmCenter) c.home = { ...c.farmCenter };
      }
      if (c.order !== 'focus') c.targetId = null;
    }
    return null;
  }
  if (cmd.type === 'blue-potion-buy') {
    if (!Number.isInteger(cmd.quantity) || cmd.quantity < 1 || cmd.quantity > 100) return 'Choose 1 to 100 Blue Potions.';
    const cost = cmd.quantity * BLUE_POTION_PRICE;
    if (s.inventory.zeny < cost) return 'Not enough Zeny for Blue Potions.';
    if ((s.inventory.items.blue_potion || 0) + cmd.quantity > 10000) return 'The personal bag is full.';
    s.inventory.zeny -= cost; s.inventory.items.blue_potion = (s.inventory.items.blue_potion || 0) + cmd.quantity;
    log(s, `Bought ${cmd.quantity} Blue Potions for ${cost} Zeny.`); return null;
  }
  if (cmd.type === 'leader') {
    if (selected.length !== 1 || !selected[0].partyId) return 'Select one member of a party.';
    const party = partyOf(s, selected[0]);
    if (s.characters.filter(c => c.partyId === party.id).length < 2) return 'A party needs at least two members.';
    if (selected[0].mapId && engaged(s, selected[0])) return 'Wait until combat ends before changing the leader.';
    party.leaderId = selected[0].id;
    log(s, selected[0].name + ' is now leading ' + party.name + '.'); return null;
  }
  if (cmd.type === 'assignment') {
    if (!['balanced', 'experience', 'materials'].includes(cmd.assignment)) return 'Unknown assignment.';
    selected.forEach(c => { c.assignment = cmd.assignment; }); return null;
  }
  if (['field-order', 'technique-train', 'technique-slot', 'technique-cast'].includes(cmd.type)) {
    if (selected.length !== 1) return 'Select one adventurer.';
    const [c] = selected;
    // Older saves and hotbars used the field-skill aliases; fold them onto the
    // catalog ids the whole game now shares.
    if (cmd.skillId && FIELD_SKILL_ALIASES[cmd.skillId]) cmd.skillId = FIELD_SKILL_ALIASES[cmd.skillId];
    if (cmd.type === 'field-order') return fieldOrder(s,c,cmd);
    if (cmd.type === 'technique-cast') {
      if (!active(c) || c.mapId !== cmd.mapId || ['move','retreat'].includes(c.order)) return 'Watch this adventurer on their field to cast.';
      if (cmd.slot === 0) {
        return useSkill(s,c,livingTarget(s,c),true) ? null : 'Signature skill needs SP, a ready cooldown and a valid target.';
      }
      if (!Number.isInteger(cmd.slot) || cmd.slot < 1 || cmd.slot > 2) return 'Unknown hotbar slot.';
      const entry = c.techniques?.slots[cmd.slot - 1];
      return entry && useTechnique(s,c,livingTarget(s,c),entry.id,true) ? null : 'Skill needs SP, a ready cooldown and a valid target.';
    }
    const blocked=fieldLoadoutError(c,{betweenCasts:true}); if(blocked)return blocked;
    if (!fieldSkillAvailable(c.job,cmd.skillId) && !canLearnSkill(c.job, cmd.skillId) && cmd.skillId !== null) return 'This class cannot use that skill.';
    const setup = c.techniques || { ranks:{}, slots:[null,null], timers:{} };
    if (cmd.type === 'technique-train') {
      const rank = setup.ranks[cmd.skillId] || 0;
      const levels = FIELD_SKILLS[cmd.skillId]?.levels || SKILLS[cmd.skillId]?.unlock;
      const level = levels?.[rank];
      if (level === undefined || c.jobLevel < level) return 'This skill rank is locked.';
      setup.ranks[cmd.skillId] = rank + 1;
    } else {
      if (![0,1].includes(cmd.slot) || typeof cmd.auto !== 'boolean' || (cmd.skillId !== null && !setup.ranks[cmd.skillId])) return 'Assign a learned skill to a valid slot.';
      const other = 1 - cmd.slot;
      if (cmd.skillId && setup.slots[other]?.id === cmd.skillId) setup.slots[other] = null;
      setup.slots[cmd.slot] = cmd.skillId === null ? null : {id:cmd.skillId, auto:cmd.auto};
    }
    c.techniques = setup; return null;
  }
  if (cmd.type === 'skill') {
    let cast = false;
    selected.forEach(c => { if (active(c) && !['move', 'retreat'].includes(c.order) && useSkill(s, c, s.maps[c.mapId].monsters.find(m => m.id === c.targetId && m.hp > 0), true)) cast = true; });
    return cast ? null : 'Skill needs SP, a ready cooldown, and a valid target in range (or missing HP).';
  }
  if (cmd.type === 'rally') {
    const radius = cmd.radius === undefined ? DEFAULT_HUNT_RADIUS : cmd.radius;
    if (!HUNT_RADII.includes(radius)) return 'Choose a supported hunting radius.';
    const field = s.maps[cmd.mapId];
    if (!field || MAPS[field.id].boss || !point(cmd.point, cmd.mapId)) return 'Choose a point inside a farming field.';
    if (!onFloor(cmd.mapId,cmd.point)) return 'Choose walkable ground for the hunt.';
    const farmers = units.filter(c => active(c) && c.mapId === field.id);
    if (!farmers.length) return 'Select adventurers deployed on this field.';
    for (const c of farmers) {
      if (c.cast?.kind === 'retreat') interruptCast(s, c, true);
      delete c.supportId;
      c.home = { ...cmd.point };
      c.farmCenter = { ...cmd.point };
      c.farmRadius = radius;
      c.autoBattle = { ...(c.autoBattle || { enabled:true, target:'all' }), radius, wholeMap:false };
      c.order = 'farm';
      c.targetId = null;
      c.destination = null;
    }
    return null;
  }
  if (!['move', 'hold', 'resume', 'focus', 'retreat'].includes(cmd.type)) return 'Unknown command.';
  if (['move', 'hold'].includes(cmd.type) && cmd.point) {
    // Validate against the map the order is aimed at; the visible map wins when given.
    const scope = (cmd.mapId && MAPS[cmd.mapId] ? cmd.mapId : null) || units.find(c => c.mapId)?.mapId;
    if (!point(cmd.point, scope)) return 'Choose a point inside the battlefield.';
    if (!onFloor(scope,cmd.point)) return 'Choose walkable ground on this field.';
  }
  const deployed = units.filter(c=>active(c) && (!MAPS[cmd.mapId]?.towerInstance || c.mapId===cmd.mapId));
  if (!deployed.length) return 'Deploy your selection first.';
  if (cmd.type === 'focus' && !deployed.some(c => s.maps[c.mapId].monsters.some(m => m.id === cmd.targetId && m.hp > 0))) return 'Choose a living enemy on this map.';
  deployed.forEach((c, i) => {
    mvpCounterOrders.delete(c);
    delete c.supportId;
    if (cmd.type === 'retreat') beginRetreat(s, c);
    else if (cmd.type === 'move') {
      if (!cmd.point) return;
      const b = mapBounds(c.mapId);
      interruptCast(s, c, true);
      c.order = 'move';
      c.destination = { x: Math.max(-b.x, Math.min(b.x, cmd.point.x + i * 0.8)), y: Math.max(-b.y, Math.min(b.y, cmd.point.y)) };
      c.destination=snapToFloor(c.mapId,c.destination);
      c.targetId = null;
    }
    else if (cmd.type === 'hold') { interruptCast(s, c, true); c.order = 'hold'; c.home = cmd.point ? { ...cmd.point } : { x: c.x, y: c.y }; c.destination = null; c.targetId = null; }
    else if (cmd.type === 'resume') {
      if (c.cast?.kind === 'retreat') interruptCast(s, c, true);
      c.order = 'farm'; c.destination = null; c.targetId = null;
      if (c.farmCenter) c.home = { ...c.farmCenter };
    }
    else if (cmd.type === 'focus') {
      const enemy = s.maps[c.mapId].monsters.find(m => m.id === cmd.targetId && m.hp > 0);
      if (!enemy) return;
      if (enemy.isFieldMvp) {
        syncLiveFieldMvp(s, s.maps[c.mapId], enemy);
        enemy.mvpParticipants ||= [];
        if (!enemy.mvpParticipants.includes(c.id)) enemy.mvpParticipants.push(c.id);
        enemy.mvpPhase = 'engaged';
      }
      if (c.cast?.kind === 'retreat') interruptCast(s, c, true);
      // A new deliberate enemy click supersedes the old Move or Hold point.
      // Keep a bounded chase from the click, not the original deployment
      // point. Reclicking the same live lock does not extend that leash.
      if (c.order !== 'focus' || c.targetId !== enemy.id) c.home = { x: c.x, y: c.y };
      manualRoutes.delete(c);
      c.destination = null;
      c.order = 'focus'; c.targetId = cmd.targetId;
      face(c, enemy);
    }
  });
  return null;
}
function livingTarget(s,c) {
  return s.maps[c.mapId]?.monsters.find(m => m.id === c.targetId && m.hp > 0);
}
function supportedAlly(s,c) {
  return c.supportId && s.characters.find(ally => ally.id === c.supportId &&
    c.partyId && ally.partyId === c.partyId && active(ally) && ally.mapId === c.mapId && ally.order !== 'retreat');
}
// Shared by simulation and UI: the search circle follows the adventurer.
// Marked hunts, Hold and support may impose additional separate boundaries.
export function autoBattleArea(_s, c, auto, _preview = false, stat = stats(c)) {
  return { x:c.x, y:c.y, radius:auto.wholeMap ? Infinity : auto.radius,
    standing:Boolean(auto.standing && c.order !== 'focus'), attackRadius:stat.range };
}

function fieldOrder(s,c,cmd) {
  if (!active(c) || c.mapId !== cmd.mapId || c.order === 'retreat') return 'Select a deployed adventurer on this field.';
  const map = MAPS[c.mapId];
  if (cmd.order === 'support') {
    const ally = s.characters.find(unit=>unit.id === cmd.allyId && unit !== c && c.partyId &&
      unit.partyId === c.partyId && unit.mapId === c.mapId && active(unit) && unit.order !== 'retreat');
    if (!ally) return 'Choose a living party member on the same map.';
    c.supportId = ally.id; c.order = 'farm'; c.destination = null; c.targetId = null;
    return null;
  }
  if (cmd.order === 'boss') {
    const boss = map.boss && s.maps[c.mapId].monsters.find(m=>m.kind === map.monster && m.hp > 0);
    if (!boss) return 'There is no active boss on this field.';
    delete c.supportId;
    c.order = 'focus'; c.home = {x:c.x,y:c.y}; c.targetId = boss.id; c.destination = null;
    return null;
  }
  if (cmd.order !== 'solo' || map.boss) return 'Solo farming is available on farming fields.';
  if (c.partyId && partyMembers(s,c).some(unit=>engaged(s,unit))) return 'Leave combat before separating from the party.';
  c.partyId = null; delete c.supportId; cleanParties(s);
  c.order = 'farm'; c.destination = null; c.targetId = null;
  c.home = c.farmCenter ? {...c.farmCenter} : {x:c.x,y:c.y};
  return null;
}
// Parties persist until someone disbands them: an emptied party keeps its name and waits
// for members, so only the leader is repaired here.
function cleanParties(s) {
  for (const p of s.parties) {
    const members = s.characters.filter(c => c.partyId === p.id);
    if (!members.length) { p.leaderId = null; continue; }
    if (!members.some(c => c.id === p.leaderId)) p.leaderId = members[0].id;
  }
}
function resetArena(s, id) {
  const previousGather = s.maps[id]?.lastGather;
  populateField(s, MAPS[id]);
  if (previousGather !== undefined) delete s.maps[id].lastGather;
}
function face(c, target) {
  const dx = target.x - c.x, dy = target.y - c.y;
  if (Math.abs(dx) + Math.abs(dy) < 0.001) return;
  const sx = dx - dy, sy = (dx + dy) * 0.5;
  // Native RO actions run counterclockwise from south.
  c.direction = ((Math.round(Math.atan2(-sx, sy) / (Math.PI / 4)) % 8) + 8) % 8;
}
// The waypoints are derived state; retargeting or loading a save never needs
// a route migration, and auto/monster pathing continues to use routeStep.
const manualRoutes=new WeakMap();
const mvpCounterOrders = new WeakMap();
export function canResumeAutoBattleHold(c) {
  return Boolean(c.mapId && c.hp > 0 && c.order === 'hold' && c.cast?.kind !== 'retreat' && !mvpCounterOrders.has(c));
}
function queueMvpCounter(s, cmd) {
  const field = s.maps[cmd.mapId];
  const cast = field?.telegraph;
  const boss = cast?.mvpId && field.monsters.find(m=>m.id===cast.mvpId && m.isFieldMvp && m.hp>0);
  if (!boss) return 'There is no active MVP warning on this map.';
  const fighters = s.characters.filter(c=>active(c) && c.mapId===field.id && c.order!=='retreat' && boss.mvpParticipants.includes(c.id));
  if (!fighters.length) return 'Join the MVP fight first.';
  const p = fieldMvpTelegraphShape(fieldMvpForMap(field.id),cast);
  const hold = cmd.type === 'mvp-hold';
  if (hold && p.shape !== 'guard') return 'This attack needs movement, not Hold fire.';
  if (!hold && (!Number.isFinite(cmd.point?.x) || !Number.isFinite(cmd.point?.y) || !onFloor(field.id,cmd.point))) return 'Choose a destination on the walkable floor.';
  for (const [i,c] of fighters.entries()) {
    interruptCast(s,c,true);
    delete c.supportId;
    c.targetId = null;
    if (hold) {
      c.order = 'hold'; c.home = {x:c.x,y:c.y}; c.destination = null;
    } else {
      const angle = i * (Math.PI * 2 / fighters.length);
      const spacing = p.shape === 'spread' && fighters.length > 1 ? 3.8 : 0.65;
      const pt = { x:cmd.point.x+Math.cos(angle)*spacing, y:cmd.point.y+Math.sin(angle)*spacing };
      c.order = 'move'; c.destination = snapToFloorInRoom(field.id,cmd.point,pt);
    }
    mvpCounterOrders.set(c, { mapId:field.id, bossId:boss.id });
  }
  return null;
}
function pendingMvpCounter(s,c) {
  const order = mvpCounterOrders.get(c);
  if (!order) return false;
  const field = s.maps[order.mapId], boss = field?.monsters.find(m=>m.id===order.bossId);
  if (!active(c) || c.mapId!==order.mapId || !boss?.mvpParticipants?.includes(c.id) || boss.hp<=0 || c.order==='retreat') {
    mvpCounterOrders.delete(c);
    return false;
  }
  if (field.telegraph?.mvpId === boss.id) return true;
  if (c.order === 'move' && c.destination) return true;
  mvpCounterOrders.delete(c);
  c.order = 'focus'; c.targetId = boss.id;
  return false;
}

export function remainingManualRoute(c){
  const plan=manualRoutes.get(c);
  if(c.order!=='move'||plan?.mapId!==c.mapId||plan?.destination!==c.destination||!plan?.points)return [];
  const remaining=[];
  for(let i=plan.index;i<plan.points.length;i++){
    const point=plan.points[i];
    remaining.push(point);
    if(point.portalExit)break;
  }
  return remaining;
}
function manualWaypoint(c,end) {
  let plan=manualRoutes.get(c);
  if(plan?.destination!==c.destination||plan?.mapId!==c.mapId){
    plan={destination:c.destination,mapId:c.mapId,points:planManualRoute(c.mapId,c,end),index:0};
    manualRoutes.set(c,plan);
  }
  const points=plan.points;
  if(!points)return null;
  while(plan.index<points.length-1&&!points[plan.index].portalExit&&distance(c,points[plan.index])<1e-6)plan.index++;
  return points[plan.index];
}
function move(c, target, speed, dt, manual = false) {
  const end=c.kind ? snapToFloorInRoom(c.mapId,c,target) : snapToFloor(c.mapId,target);
  const point=manual ? manualWaypoint(c,end) : null;
  target=point||routeStep(c.mapId,c,end);
  if(target.portalExit){
    c.x=target.portalExit.x;c.y=target.portalExit.y;c.stance='idle';
    if (point) manualRoutes.get(c).index++;
    return false; // Keep the original destination for the next movement tick.
  }
  const final=target.x===end.x && target.y===end.y;
  const d = distance(c, target);
  if (d < 0.1 && final) { c.stance = 'idle'; return true; }
  if (d === 0) return final;
  const dx = target.x - c.x, dy = target.y - c.y, n = Math.min(d, speed * dt);
  face(c, target);
  const b = mapBounds(c.mapId);
  c.x = Math.max(-b.x, Math.min(b.x, c.x + dx / d * n));
  c.y = Math.max(-b.y, Math.min(b.y, c.y + dy / d * n));
  c.stance = 'walk'; return final && n >= d;
}
// Monster status liveness. The field loop runs for every monster on an occupied
// map, and allocating an Object.keys() array per monster per step showed up as
// garbage-collection pressure in catch-up profiles. The count is maintained only
// where monster statuses are actually mutated (applyStatus and the decay loop in
// tickMonster). A record that never saw a mutation falls back to counting, which
// also covers monsters rebuilt from a save, where this cache is not persisted.
function mobStatusCount(m){
  const cached=m.statusCount;
  return Number.isInteger(cached)&&cached>=0?cached:Object.keys(m.statuses||{}).length;
}
function mobHasStatuses(m){ return mobStatusCount(m)>0; }

// How far from every player a monster must be before its AI body can be skipped.
// The widest aggro in the game is a map boss at 30, the widest leash is 30, and a
// monster can move at most a few units per step, so 96 cannot miss an activation.
// It is also one cheap pass per map rather than per monster.
const DORMANT_REACH = 96;
function dormantAt(players, m) {
  const limit = DORMANT_REACH;
  for (const c of players) {
    const dx = c.x - m.x, dy = c.y - m.y;
    if (dx * dx + dy * dy < limit * limit) return false;
  }
  return true;
}

// Presentation-only record. `fx` names the flourish the renderer draws beneath
// the floating text (see SKILLS[id].fx); nothing in the rules reads it back.
function effect(s, mapId, x, y, text, kind = 'hit', fx = null, presentation = null) {
  s.effects.push({ id: s.nextId++, mapId, x, y, text, kind, fx, life: 1.1, ...presentation });
  if (s.effects.length > 70) s.effects.shift();
}
// Verified cast sounds also attached to skills that can use a different art adapter.
const INDEPENDENT_CAST_SOUNDS=new Set([
  'wl_jack_frost','adoramus','wl_crimson_rock','warg_bite','sr_tiger_cannon','sr_knuckle_arrow',
  'wl_tetra_vortex','rg_banishing_point','rg_cannon_spear','rg_prestige',
  'rg_overbrand','gc_hallucination_walk','sr_rising_dragon','sr_rampage_blaster',
  'duple_light','epiclesis','highness_heal','unlimit',
  'reverberation','metallic_sound','great_echo','thorn_trap',
  // These casts already have original-client WAV routes, but their art is
  // supplied by other adapters which don't emit the dedicated sound key.
  'sonic_blow','grimtooth','soul_destroyer','meteor_assault_cross','judex',
  'focused_arrow_strike','psychic_wave',
  // Verified archive routes; the current field artwork chooses no audio key.
  'frost_nova','meteor_storm','diamond_dust','warg_strike',
  'enchant_poison','edp','severe_rainstorm',
  'rl_crimson_marker','rl_dragon_tail',
  // These field casts already have approved catalog routes (original or
  // existing fallback), but their visual adapters never carry that audio ID.
  'charge_arrow','arrow_repel','hiding','th_throw_stone','cross_ripper_slasher',
  'dark_illusion','comet','aimed_bolt','cross_impact','rolling_cutter','swing_dance','tk_counter',
  'gypsy_arrow_vulcan','sn_cold_bolt','sn_bash','sn_blessing',
  'ninja_kunai','ko_kunai_explosion','ko_kunai_splash','ko_swirling_petal','ninja_sixteenth_night','ab_renovatio',
]);
// Presentation metadata only: the existing cast event keeps its ID and
// impact position for effects, consumers and deterministic replay.
function committedCast(s,c,label,fx=null,at=c,skillId=null,visualAt=at,sonicDamage=0,damageVolley=null,landedHits=0,fxPoints=null){
  if (c.basicCadenceTargetId !== undefined) delete c.basicCadenceTargetId;
  const started=s.effects.some(e=>e.pendingCast===c.id&&!e.suppressText&&e.sound===skillId&&e.catalogAudioPhase==='start');
  for(const e of s.effects)if(e.pendingCast===c.id)e.suppressText=true;
  const title=Object.hasOwn(SKILLS,label)?SKILLS[label].name:label;
  const cue=skillId&&Object.hasOwn(renewalFieldFx,skillId)?renewalFieldFx[skillId]:null;
  const life=cue?Math.max(1.1,cue.seconds+.25):1.1;
  const presentation={castName:{casterId:c.id,x:c.x,y:c.y,label:title},...(skillId?{catalogSound:skillId}:{})};
  if(fxPoints?.origin)presentation.fxOrigin=fxPoints.origin;
  if(fxPoints?.aim)presentation.fxAim=fxPoints.aim;
  if(expandedVerifiedSkills[skillId]?.stage==='contact'&&landedHits>0)presentation.catalogLanded=true;
  if(started)presentation.catalogAudioStarted=true;
  // Filter only known offensive casts; heals, buffs and unknown cues keep their sound.
  if(skillId!=='epiclesis'&&['strike','area','ground'].includes(SKILLS[skillId]?.shape))presentation.attackAudioActorId=c.id;
  if(INDEPENDENT_CAST_SOUNDS.has(skillId))presentation.sound=skillId;
  if(skillId==='sonic_blow'&&sonicDamage>0)presentation.sonicDamage={x:visualAt.x,y:visualAt.y,total:Math.max(1,Math.round(sonicDamage))};
  const falcon=falconCastCue(skillId,c,visualAt);
  if(falcon)Object.assign(presentation,{customFx:falcon,sound:skillId,life:Math.max(1.1,falcon.duration),life0:Math.max(1.1,falcon.duration)});
  if(skillId==='asura_strike'&&landedHits>0&&visualAt?.id&&visualAt!==c){
    presentation.asuraImpact={from:{x:c.x,y:c.y},to:{x:visualAt.x,y:visualAt.y},targetId:visualAt.id};
  }
  // Only the light trails use this fixed contact. Keep the cast label at its source.
  if(['envenom','meteor_assault','ac_venom_edge','ac_venom_splasher','gx_poison_smoke','gx_counter_slash'].includes(skillId))
    presentation.assassinTarget={x:visualAt.x,y:visualAt.y};
  if(skillId==='first_aid')presentation.firstAidFx=true;
  const archbishopArt=archbishopFieldKind(skillId);
  if(archbishopArt)presentation.archbishopArt=archbishopArt;
  // Presentation only; never derive the marker from the hovered or nearest mob.
  if(skillId==='gc_dark_claw'&&visualAt?.id&&visualAt!==c)
    presentation.darkClawTargetId=visualAt.id;
  if(cue)Object.assign(presentation,{renewalFxId:skillId,sound:skillId,renewalTarget:{x:visualAt.x,y:visualAt.y},life,life0:life});
  if(!cue&&approvedPronteraFx(skillId))Object.assign(presentation,{
    pronteraFxId:skillId,pronteraTarget:{x:visualAt.x,y:visualAt.y},life:PRONTERA_FX_WINDOW,life0:PRONTERA_FX_WINDOW
  });
  if(!presentation.pronteraFxId&&!cue&&!presentation.archbishopArt&&!falcon){
    const original=approvedFieldNativeCue(skillId,c,visualAt,isDoubleStrafe(skillId)?(damageVolley?.targets[0]?.packets.length??0):SKILLS[skillId]?.hits);
    if(original){
      const duration=Math.max(life,original.duration+.05);
      Object.assign(presentation,{fieldNativeFx:original,life:duration,life0:duration});
    }
  }
  // Capture only the missing contact for a renderer that cannot infer it
  // from the cast label. Reuse the existing target on routed events.
  if(skillId&&visualAt!==at&&!presentation.assassinTarget&&!presentation.renewalTarget&&!presentation.pronteraTarget)
    presentation.classTarget={x:visualAt.x,y:visualAt.y};
  if(damageVolley){
    const duration=Math.max(presentation.life0??1.1,damageVolleyDuration(damageVolley));
    Object.assign(presentation,{damageVolley,life:duration,life0:duration});
  }
  effect(s,c.mapId,at.x,at.y,label,'skill',fx,presentation);
}
const QUIET_SKILL_FX=Object.freeze({suppressText:true});

// Experimental until the cloud reader and user-facing controls are ready.
let catchUpAdmission=()=>false;
export function setJobCatchUpAdmission(enabled){catchUpAdmission=typeof enabled==='function'?enabled:()=>enabled===true;}

// Same rank application for manual and confirmed automatic learning.
function trainRank(c,id){
  const rank=learnedRank(c,id),next=rank+1;
  if(!Number.isInteger(c.skillPointCarry))c.skillPointCarry=inheritedSkillPointCredit(c);
  if(id==='warg_mastery'&&wargPresent(c))c.wargSummoned=true;
  c.skills = { ...(c.skills || {}), [id]: next };
  seedTrainedSkillSlots(c,id,rank);
}
function seedTrainedSkillSlots(c,id,rank){
    // Only active skills occupy combo slots; passives apply permanently.
    // Newly learned buff/summon skills also auto-seed into the dedicated Auto-Buff bar when open.
    const slots = (Array.isArray(c.activeSkills) ? [...c.activeSkills] : (c.activeSkill ? [c.activeSkill] : []))
      .filter(isActiveSkill);
    if (isBuffSkill(id) && rank === 0) {
      const buffs = autoBuffSlots(c);
      if (buffs.length < BUFF_SLOTS && !buffs.includes(id) && !(Array.isArray(c.autoBuffs) && c.autoBuffs.length === 0 && c.autoBuffEnabled === false)) {
        c.autoBuffs = [...buffs, id];
      }
      if (!slots.length) slots.push(id);
    } else if (isActiveSkill(id)) {
      if (!slots.length) slots.push(id);
      else if (rank === 0 && slots.length < ACTIVE_SLOTS && !slots.includes(id)) slots.push(id);
    }
    c.activeSkills = slots.slice(0, ACTIVE_SLOTS);
    if (isActiveSkill(id) && (!activeSkillId(c) || activeSkillId(c) === id)) {
      c.activeSkill = id;
    } else if (!isActiveSkill(c.activeSkill)) {
      c.activeSkill = c.activeSkills[0] || null;
    }
}
function trainCatchUpRank(c,stage,id){
  const rank=learnedRank(c,id),draft=applyCatchUpRank(c,stage,id);
  c.skills=draft.skills;c.skillPointCarry=draft.skillPointCarry;c.jobCatchUp=draft.jobCatchUp;
  seedTrainedSkillSlots(c,id,rank);
}
function autoTrainCatchUp(s,c,stage){
  const row=c.jobCatchUp.stages[stage];
  if(!row.auto||!row.buildId)return;
  const plan=planCatchUpRanks(c,stage,row.buildId);
  for(const id of plan?.steps??[]){
    if(catchUpTrainingError(c,stage,id))break;
    trainCatchUpRank(c,stage,id);
  }
  if(plan?.steps.length)log(s,c.name+' trained '+JOBS[stage].name+' catch-up skills.');
}
function gainCatchUpExperience(s,c,amount){
  while(amount>0&&c.jobCatchUp?.selected){
    const stage=c.jobCatchUp.selected,row=c.jobCatchUp.stages[stage];
    const take=Math.min(amount,jobNeed(row.level,stage)-row.exp);
    const result=applyCatchUpExperience(c.job,c.jobCatchUp,take);
    c.jobCatchUp=result.ledger;amount-=take;
    if(result.earned)autoTrainCatchUp(s,c,stage);
  }
  return amount;
}
function applyAutoSkillPlan(s,c,plan){
  if(!plan?.steps.length)return;
  for(const id of plan.steps){if(trainingError(c,id))break;trainRank(c,id);}
  log(s,c.name+' auto-trained '+plan.rows.map(row=>row.name+' R'+learnedRank(c,row.id)).join(', ')+'.');
}
export function gainExp(s, c, exp, jobExp) {
  const previousJobLevel = c.jobLevel;
  c.exp += exp;
  if(catchUpAdmission()&&c.jobCatchUp?.selected&&validCatchUpLedger(c.job,c.jobCatchUp))
    jobExp=gainCatchUpExperience(s,c,jobExp);
  c.jobExp += jobExp;
  while (c.level < MAX_BASE_LEVEL && c.exp >= baseNeed(c.level)) {
    c.exp -= baseNeed(c.level); c.level++; c.hp = stats(c).hp; c.sp = stats(c).sp;
    log(s, `${c.name} reached Base Lv. ${c.level}.`);
  }
  if (c.level >= MAX_BASE_LEVEL) c.exp = Math.min(c.exp, baseNeed(MAX_BASE_LEVEL));
  const cap = JOBS[c.job]?.jobLevelCap || (c.job === 'novice' ? 10 : 50);
  // Train after each earned level, not after the whole XP award. Otherwise a
  // large quest/offline award can choose a different build from the same XP
  // delivered one level at a time. The planner still enforces all rank gates.
  const trainEachLevel=autoSkillEnabled(c);
  while (c.jobLevel < cap && c.jobExp >= jobNeed(c.jobLevel, c.job)) {
    c.jobExp -= jobNeed(c.jobLevel, c.job); c.jobLevel++;
    if(trainEachLevel)applyAutoSkillPlan(s,c,autoSkillPlan(c));
  }
  if (c.jobLevel >= cap) c.jobExp = Math.min(c.jobExp, jobNeed(cap, c.job));
  if (c.job === 'novice' && previousJobLevel < 10 && c.jobLevel === 10) {
    log(s, c.name + ' can now choose a first job.');
  }
}
// Per-encounter owner-local contribution ledger. It follows the monster through
// save/load and expires when it respawns. Damage, tanking and effective support
// count; there is no foreign-owner tagging until authoritative multiplayer exists.
function recordContribution(m, c) {
  if (!m || !c || c.mapId !== m.mapId || !fieldMvpAllows(m, c)) return;
  m.contributors ||= {};
  m.contributors[c.id] = Math.max(m.contributors[c.id] || 0, c.level);
  // A field MVP remembers who actually fought it, separately from the consent
  // roster: damage, effective support and tanking count only after joining.
  // A click alone or healing from outside the encounter cannot claim a payout.
  if (m.isFieldMvp) {
    m.mvpContributors ||= {};
    m.mvpContributors[c.id] = Math.max(m.mvpContributors[c.id] || 0, c.level);
  }
}
function recordSupport(s, caster, ally) {
  if (!caster.partyId || caster.partyId !== ally.partyId || caster.mapId !== ally.mapId) return;
  for (const m of s.maps[caster.mapId].monsters) {
    if (m.hp > 0 && (m.targetId === ally.id || m.contributors?.[ally.id]) && distance(caster, m) < 18) recordContribution(m, caster);
  }
}
// Owner reward settlement for a defeated field MVP.
//
// The policy itself lives in src/field-mvp-rewards.js and stays pure; this is the
// only place that touches a save. It is deliberately the single seam: the roster
// that was hit, the ledger that throttles it and the items it can mint are all
// resolved once, from data, and committed in one place.
//
// What cannot happen here: a duplicate kill (the caller only reaches this once,
// `rewarded` guards it), a payout to a bystander (only consented characters that
// actually contributed are eligible), a second payout inside the owner window
// (the ledger denies it but still records the attempt), or a payout to nobody
// (an empty eligible set records the attempt and pays nothing).
function awardEncounterCard(s,m,{preserveLegacyDraw=false}={}) {
  const cardId = cardForMonster(m.kind);
  if(isReservedMvpReward(cardId))return null; // Settled by the cloud encounter, never local farming.
  if (!Object.hasOwn(CARDS,cardId)) return null;
  const card = CARDS[cardId], map = MAPS[m.mapId];
  if(card.staged)return null;
  const isDedicatedBoss = Boolean(map?.boss && m.kind === map.monster);
  const roll = fieldCardDropRoll(s.seed,m.id);
  // Advance only the old legacy draw so non-card loot keeps its RNG stream.
  if (preserveLegacyDraw && m.kind !== 'phreeoni' && cardId === m.kind && !Object.hasOwn(FIELD_CARDS,cardId)) random(s);
  if (roll >= encounterCardRate({cardId,isElite:m.isElite,isMiniBoss:m.isMiniBoss,isFieldMvp:m.isFieldMvp,isDedicatedBoss})) return null;
  s.inventory.cards[cardId] = (s.inventory.cards[cardId] || 0) + 1;
  discoverRecords(s,{card:cardId});
  log(s, card.name + ' discovered in ' + map.name + '! Socket it into equipment at camp.');
  effect(s,m.mapId,m.x,m.y,card.name,'loot');
  return cardId;
}

function settleFieldMvpPayout(s, m, { contributorLevels, roster = [], plain, forgeGear, armoryGear }) {
  const enc = fieldMvpForMap(m.mapId);
  if (!enc) return null;
  const def = MONSTERS[m.kind];
  const consent = new Set(roster);
  // A downed contributor still counts while on the field. Leaving gives up the
  // share but does not erase their contribution from the anti-carry check.
  const participants = s.characters
    .filter(c => c.mapId === m.mapId && consent.has(c.id) && Object.hasOwn(contributorLevels, c.id))
    .map(c => ({ id: c.id, level: c.level }));
  const highestContributorLevel = Math.max(0, ...Object.values(contributorLevels));
  const now = Math.max(0, Math.floor(s.time));
  const ledger = mvpRewardLedger(s.mvpRewards);
  // The EXP pool is the species' own reward, doubled on a first clear by the
  // policy. It is NOT a new tuning number; it inherits whatever the MVP pays
  // until authored MVP stats replace the borrowed roster values.
  const expPool = Math.max(1, Math.round((def?.exp || 0)));
  const result = resolveMvpPayout({ encounterId: enc.id, participants, now, ledger, expPool, highestContributorLevel });
  s.mvpRewards = commitMvpPayout(ledger, result, now);
  if (!result.rewarded) {
    if (result.status === 'cooldown') log(s, `${enc.name} is resting — no further reward for ${Math.ceil(result.cooldownRemaining / 60)} min.`);
    else if (result.status === 'no-eligible-recipients') log(s, `${enc.name} fell with nobody eligible to claim it.`);
    return result;
  }
  for (const id of result.eligibleIds) {
    const c = s.characters.find(unit => unit.id === id);
    if (!c) continue;
    gainExp(s, c, result.exp, result.exp * 0.5);
    c.mvpKills = (c.mvpKills || 0) + 1;
  }
  // One roll per owner, not per character.
  const label = monsterLabel(m);
  awardEncounterCard(s,m);
  // The card remains its own once-per-owner roll. An earned first clear
  // also guarantees a regional boss gear roll; repeats are less generous.
  const gearChance = fieldMvpGearChance(enc.id,result);
  let paidGear = false;
  if (gearChance === 1 || (gearChance > 0 && random(s) < gearChance)) {
    const pool = FIELD_MVP_GEAR_POOLS[enc.id];
    const itemId = pool[Math.floor(random(s) * pool.length)];
    const gear = pickUpFieldGear(s,itemId,rollDroppedGearAffixes(s,itemId,plain));
    if (gear) { paidGear = true; log(s, `${label} awarded ${GEAR_ITEMS[itemId].name}.`); }
  }
  // One gear roll per payday: if the MVP already awarded a real item, the armory
  // rung waits for the next clear instead of stacking a second drop.
  if (!paidGear) awardArmoryLoot(s,m,'boss',result.firstClear,plain,null,forgeGear,armoryGear);
  const trophy = def?.material;
  if (trophy) s.inventory.materials[trophy] = (s.inventory.materials[trophy] || 0) + result.rolls;
  // Eddga inherits forest-ridge, whose stand-in miniboss was retired, so this is
  // that field's only token source. `tokenMapId` is what records the intent.
  if (enc.tokenMapId) {
    // An MVP pays a batch of its field's tokens, so the field keeps a token
    // economy after its miniboss was retired. The batch size is documented in
    // src/miniboss-tokens.js rather than derived from the exchange price.
    s.inventory.minibossTokens ||= {};
    s.inventory.minibossTokens[enc.tokenMapId] =
      (s.inventory.minibossTokens[enc.tokenMapId] || 0) + result.rolls * MVP_TOKEN_BATCH;
  }
  s.milestones.mvpKills = (s.milestones.mvpKills || 0) + 1;
  s.milestones.mvpMaps ||= {};
  s.milestones.mvpMaps[enc.id] = (s.milestones.mvpMaps[enc.id] || 0) + 1;
  log(s, `${label} defeated!${result.firstClear ? ' First clear bonus.' : ''} ${result.eligibleIds.length} adventurer(s) shared the reward.`);
  return result;
}

function sampleMvpDefeat(s,m) {
  const field=s.maps[m.mapId];
  field.mvpDefeatCount=(field.mvpDefeatCount??0)+1;
  return sampleMvpRespawn(s.seed,m.mapId+':'+m.kind,field.mvpDefeatCount);
}

// The real-item armory roll. Ordinary fields pay the ladder rung for their own
// level band, so a Lv.15 field hands out tier-10 gear and a Lv.140 field hands
// out tier-140 gear. It never repeats a name or an icon across the ladder.
function armoryHeld(s) {
  const held = new Set((s.inventory.gearItems || []).map(gear => gear.itemId));
  for (const adventurer of s.characters) {
    for (const gear of Object.values(adventurer.gear || {})) {
      held.add(typeof gear === 'string' ? gear : gear.itemId);
    }
  }
  return held;
}
function awardArmoryLoot(s,m,rank,first=false,plain=false,replace=null,forgeGear=forgeGearAdmitted(),armoryGear=armoryAdmitted()){
  if(!armoryGear)return;
  const mapUpper=mapLevels(m.mapId)?.[1]||0;
  const tier=armoryTierForMap(m.mapId,Math.max(mapUpper,monsterLevel(m)));
  const key=`${s.seed}:${m.mapId}:${m.id}:${s.maps[m.mapId]?.mvpDefeatCount||0}:${s.milestones.enemiesDefeated||0}`;
  const randomField=rank==='normal'||rank==='elite'||rank==='miniboss';
  const held=randomField?null:armoryHeld(s);
  const fieldPool=randomField?fieldSpeciesGearPool(m.mapId,m.kind,{armory:true,forgeGear}):null;
  const drawn=armoryLootItem({tier,rank,first,key,fieldPool,
    compatible:id=>s.characters.some(c=>canEquipGear(c.job,id)),
    owned:()=>held,
    setPieces:()=>armorySetStatus(tier,held),
    forgeGear});
  if(!drawn)return;
  const specialty=rank==='miniboss'&&armoryDraw(key+':mini-specialty')<MINI_GEAR_SHARE
    ? miniGearFor(m.mapId,m.kind) : null;
  const id=specialty??drawn;
  if(replace&&rank!=='boss'&&!first&&replace(id,armoryDraw(key+':chance'),ARMORY_DROP_CHANCE[rank]))return;
  if(pickUpFieldGear(s,id))
    log(s,`${monsterLabel(m)} dropped ${GEAR_ITEMS[id].name}${GEAR_ITEMS[id].tier?` (Lv. ${GEAR_ITEMS[id].tier} armory)`:''}.`);
}
const bagAllowsGear=(s,exact=false)=>canAcquireGear(s,{version:VERSION,areaMobDefaults,exact});
// Keep the save cap at the point of pickup, never on the combat path. This
// counter is transient: the away report can show skipped drops without saving
// another ever-growing field or changing the shape of cloud saves.
const skippedGearDrops=new WeakMap();
function canPickUpFieldGear(s) {
  if(bagAllowsGear(s))return true;
  skippedGearDrops.set(s,(skippedGearDrops.get(s)||0)+1);
  return false;
}
const nativeMvpLootCaptures=new WeakMap();
function pickUpFieldGear(s,itemId,affixes=[]) {
  const capture=nativeMvpLootCaptures.get(s);
  if(capture){
    if(!Object.hasOwn(GEAR_ITEMS,itemId))return null;
    const item={itemId,affixes:structuredClone(affixes)};
    capture.push(item);
    return item; // The receipt will later grant or retain this exact roll.
  }
  return canPickUpFieldGear(s)?addGearToBag(s,itemId,affixes):null;
}
export const refreshBagCapacity=s=>canAcquireGear(s,{version:VERSION,areaMobDefaults,exact:true});
// Scratch-only selection from the exact native repeat MVP loot pipeline. Use
// after a server-verified clear. Only drop deltas are returned; the scratch
// map, counters, EXP, unlocks, potions, timers, and kill milestones are discarded.
export function rollNativeRepeatMvpDrops(state,{mapId,kind,seed,partyIds,forgeGear=false,armoryGear=false,plainDrops=false}){
  const map=MAPS[mapId],field=fieldMvpForMap(mapId);
  const expected=field?.kind??(map?.boss?map.monster:null);
  if(!expected||expected!==kind||!Number.isSafeInteger(seed)||!Array.isArray(partyIds)||!partyIds.length||
     new Set(partyIds).size!==partyIds.length)throw RangeError('Invalid repeat MVP loot source');
  const scratch=createGame(seed,{soloMapId:mapId});
  const fieldState=scratch.maps[mapId];
  const m=field ? createFieldMvpFixture(scratch,field.id) : fieldState.monsters.find(m=>m.kind===kind);
  if(!m)throw Error('Native MVP source has no matching boss');
  scratch.characters=structuredClone(state.characters);scratch.parties=structuredClone(state.parties);
  scratch.inventory=structuredClone(state.inventory);
  const present=scratch.characters.filter(c=>partyIds.includes(c.id));
  if(present.length!==partyIds.length)throw Error('Missing Tower party member for MVP loot');
  for(const c of scratch.characters){
    if(!partyIds.includes(c.id)){c.mapId=null;continue;}
    c.mapId=mapId;c.hp=Math.max(1,c.hp);c.x=m.x;c.y=m.y;c.status='farming';c.order='hold';
  }
  if(field){
    scratch.time=FIELD_MVP_REWARD_COOLDOWN;
    scratch.mvpRewards=mvpRewardLedger(null);
    scratch.mvpRewards.bosses[field.id]={firstClearDone:true,rewardedAt:0,rewardedKills:1,attempts:1,kills:1};
    m.mvpParticipants=present.map(c=>c.id);
    m.mvpContributors=Object.fromEntries(present.map(c=>[c.id,c.level]));
  }else fieldState.bossFirstClear=true;
  const gear=[];
  nativeMvpLootCaptures.set(scratch,gear);
  kill(scratch,m,present[0],{plain:plainDrops,forgeGear,armoryGear});
  nativeMvpLootCaptures.delete(scratch);
  const inc=key=>Object.fromEntries(Object.entries(scratch.inventory[key]??{}).map(([id,count])=>
    [id,count-(state.inventory[key]?.[id]??0)]).filter(x=>Number.isSafeInteger(x[1])&&x[1]>0));
  return {gear,cards:inc('cards'),materials:inc('materials'),items:inc('items'),
    minibossTokens:inc('minibossTokens'),zeny:Math.max(0,scratch.inventory.zeny-state.inventory.zeny)};
}
// The isolated authoritative encounter captures the native final hit for
// replaying the existing payout against the actual, latest cloud inventory.
const soloFinalHits=new WeakMap();
const soloProofRuns=new WeakMap();
const soloRetinueHits=new WeakMap();
export function trackSoloMvpFinalHit(s,mapId){soloProofRuns.set(s,mapId);}
export function soloMvpRetinueHits(s){return soloRetinueHits.get(s)??[];}
export function soloMvpFinalHit(s){return soloFinalHits.get(s)??null;}
// This synchronous authoritative replay must honor already-saved catch-up
// selections even though the encounter worker is not the browser session.
export function applySoloMvpOutcome(s,options){
  const previous=catchUpAdmission;catchUpAdmission=()=>true;
  try{return applySoloMvpOutcomeInternal(s,options);}finally{catchUpAdmission=previous;}
}
function applySoloMvpOutcomeInternal(s,{mapId,bossKind,field,expectedDefeats,respawnSeconds,hit,party,clear=true,combatTime=0,retinueHits=[],plainDrops=false,forgeGear=false,armoryGear=false}){
  const map=s.maps[mapId];
  const boss=map?.monsters.find(m=>m.kind===bossKind&&Boolean(m.isFieldMvp)===field);
  const killer=s.characters.find(c=>c.id===hit?.killer&&c.mapId===mapId);
  if(!boss||boss.rewarded||(map.mvpDefeatCount??0)!==expectedDefeats||
     (clear&&(!killer||hit.kind!==boss.kind))||!Array.isArray(party)||
     !party.every(p=>s.characters.some(c=>c.id===p.id&&c.mapId===mapId)))return false;
  for(const combat of party){
    const c=s.characters.find(c=>c.id===combat.id);
    c.x=combat.x;c.y=combat.y;c.hp=combat.hp;c.sp=combat.sp;
    c.mapId=combat.mapId===mapId?mapId:null;
    c.status=combat.hp<=0?'down':c.mapId?'farming':'camp';c.order='farm';
    c.destination=null;c.targetId=null;c.cast=null;c.stance='idle';
    if(c.mapId&&c.hp>0&&combat.order==='retreat'&&combat.cast?.kind==='retreat'&&combat.cast.remaining>0){
      c.order='retreat';c.status='retreating';c.cast=structuredClone(combat.cast);
    }
    if(combat.hp<=0&&c.mapId)c.autoReviveAt=s.time+(Number.isFinite(combat.autoReviveAt)?Math.max(0,combat.autoReviveAt-combatTime):FIELD_AUTO_REVIVE_DELAY);
    else delete c.autoReviveAt;
    if(Number.isFinite(combat.manualReviveReadyAt)&&combat.manualReviveReadyAt>combatTime)
      c.manualReviveReadyAt=s.time+combat.manualReviveReadyAt-combatTime;
    else delete c.manualReviveReadyAt;
    for(const key of ['supplyBuffs','skillTimers','cooldown','attackTimer','buffTimer','buffAtk','rangerUnlimit','techniques']){
      if(combat[key]===undefined)delete c[key];else c[key]=structuredClone(combat[key]);
    }
    c.potions=combat.potions;c.supplies=structuredClone(combat.supplies);
    if(combat.travelPack===undefined)delete c.travelPack;else c.travelPack=structuredClone(combat.travelPack);
  }
  if(!clear)return true;
  if(!field)for(const add of retinueHits){
    const finisher=s.characters.find(c=>c.id===add.killer);
    if(!finisher)continue;
    let native=map.monsters.find(m=>m.id===add.id&&m.kind===add.kind);
    // Baphomet's existing waves may create additional willows after admission.
    // Preserve a real verified kill without inventing reward objects in the client.
    if(!native&&mapId==='arena'&&add.kind==='willow'){spawn(s,mapId,'willow',{x:add.x,y:add.y});native=map.monsters.at(-1);}
    if(native&&!native.rewarded){native.contributors=add.contributors;kill(s,native,finisher,{plain:plainDrops,forgeGear,armoryGear});}
  }
  boss.contributors=hit.contributors;
  if(field){boss.mvpParticipants=hit.participants;boss.mvpContributors=hit.mvpContributors;}
  kill(s,boss,killer,{plain:plainDrops,forgeGear,armoryGear});
  // Use the original encounter's sampled timer, not a second delay.
  if(field)boss.respawn=respawnSeconds;
  else map.bossRespawnRemaining=respawnSeconds;
  return true;
}
function kill(s, m, killer,{plain=plainEnchantDropsAdmitted(),forgeGear=forgeGearAdmitted(),armoryGear=armoryAdmitted()}={}) {
  sleepingEnemies.delete(m);
  if (m.rewarded) return;
  // Tower instances never use field drops, experience, counters or respawns.
  if (MAPS[m.mapId]?.towerInstance) {
    m.hp = 0; m.rewarded = true; m.targetId = null; m.statuses = {};
    return;
  }
  if(soloProofRuns.get(s)===m.mapId){
    const hit=structuredClone({id:m.id,kind:m.kind,killer:killer?.id,x:m.x,y:m.y,
      contributors:m.contributors??{},participants:m.mvpParticipants??[],mvpContributors:m.mvpContributors??{}});
    if(m.isFieldMvp||MAPS[m.mapId]?.boss&&MAPS[m.mapId].monster===m.kind)soloFinalHits.set(s,hit);
    else if(MAPS[m.mapId]?.boss){
      let events=soloRetinueHits.get(s);
      if(!events)soloRetinueHits.set(s,events=[]);
      if(events.length<250)events.push(hit);
    }
  }
  // A field MVP never pays ordinary farming drops or legacy boss rewards.
  if (m.isFieldMvp) {
    // Field MVPs use their own kill milestones and payout, but belong in the
    // same bestiary as any other real monster defeat.
    discoverRecords(s,{monster:m.kind});
    // Matches fieldMvpDefeat in src/field-mvp-lifecycle.js: cooldown is the only
    // route back, and the timer is the registry's, not a hardcoded constant.
    const contributorLevels = Object.fromEntries(Object.entries(m.mvpContributors || {}).map(([id, level]) => [
      id, Math.max(Number.isFinite(level) ? level : 0, m.contributors?.[id] || 0),
    ]));
    const roster = [...(m.mvpParticipants || [])];
    m.hp = 0; m.rewarded = true; m.respawn = sampleMvpDefeat(s,m); m.mvpPhase = 'cooldown';
    m.mvpParticipants = []; m.targetId = null; m.statuses = {}; m.stance = 'idle'; m.attackFlash = 0;
    delete m.contributors; delete m.threatLock;
    m.mvpContributors = {};
    if (s.maps[m.mapId].telegraph?.mvpId===m.id) s.maps[m.mapId].telegraph=null;
    settleFieldMvpPayout(s, m, { contributorLevels, roster,plain,forgeGear,armoryGear });
    return;
  }
  const mapDef=MAPS[m.mapId], mapState=s.maps[m.mapId];
  const expeditionBoss=mapDef.boss&&m.kind===mapDef.monster;
  if(!mapDef.boss&&!MONSTERS[m.kind].mvp)recordSampledFieldEnchantDust(s,m);
  const firstExpeditionClear=expeditionBoss&&!mapState.bossFirstClear&&!mapState.bossDefeated;
  const bossDelay=expeditionBoss
    ? sampleMvpDefeat(s,m) : 0;
  discoverRecords(s,{monster:m.kind});
  s.milestones.enemiesDefeated = (s.milestones.enemiesDefeated ?? 0) + 1;
  m.hp = 0; m.rewarded = true; m.respawn = fieldRespawnDelay(m, random(s));
  for (const contract of s.bounties || []) {
    const bounty = BOUNTIES[contract.id];
    if (bounty?.target === m.kind && bounty.map === m.mapId && contract.kills < bounty.count) {
      contract.kills++;
      if (contract.kills === bounty.count) log(s, bounty.name + ' complete. Claim your reward at the bounty board.');
    }
  }
  const def = MONSTERS[m.kind];
  const paceFieldBaseExp = !m.isMiniBoss && !def.mvp && !mapDef.boss;
  const label = monsterLabel(m);
  const rewardMult = m.isElite ? ELITE_REWARD_MULT : 1;
  const dropMult = m.isElite ? ELITE_REWARD_MULT : m.isMiniBoss ? 2.5 : 1;
  let zenyEarned = Math.round(def.zeny * rewardMult);
  const recipients = partyMembers(s, killer).filter(c => active(c) && c.mapId === m.mapId && distance(c, killer) < 18);
  const highest = Math.max(killer.level, ...Object.values(m.contributors || {}));
  if(!mapDef.boss&&!def.mvp)trackFieldEnchantKill(s,m,highest,mapLevels(m.mapId)?.[1]);
  if(!mapDef.boss&&!def.mvp)trackStagedFieldKill(s,m);
  const eligible = recipients.filter(c => Math.abs(highest - c.level) <= 20);
  const share = eligible.length ? (1 + 0.2 * (eligible.length - 1)) / eligible.length : 0;
  for (const c of recipients) {
    if (eligible.includes(c)) {
      const modifier = monsterExpModifier(monsterLevel(m), c.level);
      if (modifier > 0) {
        const basePace = paceFieldBaseExp ? fieldBaseExpFactor(c.level) : 1;
        gainExp(s, c, def.exp * rewardMult * share * modifier * (c.assignment === 'experience' ? 1.15 : 1) * basePace, def.jobExp * rewardMult * share * modifier);
      }
    }
    c.kills++; c.earned += zenyEarned / recipients.length;
  }
  s.inventory.zeny += zenyEarned;
  receiveFieldMaterial(s,def.material,killer.assignment === 'materials' ? 2 : 1,
    !m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&!def.mvp&&!mapDef.boss);
  if (m.isMiniBoss && !MAPS[m.mapId].boss) {
    s.inventory.minibossTokens ||= {};
    s.inventory.minibossTokens[m.mapId] = (s.inventory.minibossTokens[m.mapId] || 0) + 1;
    s.milestones.miniBossKills = (s.milestones.miniBossKills || 0) + 1;
    s.milestones.miniBossMaps ||= {};
    s.milestones.miniBossMaps[m.mapId] = (s.milestones.miniBossMaps[m.mapId] || 0) + 1;
    log(s, `${label} slain in ${MAPS[m.mapId].name}!`);
  }
  const ordinaryField = !m.isElite && !m.isMiniBoss && !m.isFieldMvp && !def.mvp && !mapDef.boss;
  // Exchange the rejected portion of the existing rolls, without drawing again.
  // Boss fights and their rewards remain on the original path.
  const replaceFieldGear=(itemId,roll,originalChance)=>{
    if(mapDef.boss||def.mvp||m.isFieldMvp||roll<originalChance*REPEATABLE_FIELD_GEAR_KEEP)return false;
    const value=sellPrice(itemId);
    if(!value||s.inventory.zeny+value>MAX_TRADE_BALANCE)return false;
    if(canPickUpFieldGear(s)){
      s.nextId++; // Same instance sequencing as the retained drop path.
      s.inventory.zeny+=value;
      zenyEarned+=value;
      for(const c of recipients)c.earned+=value/recipients.length;
      log(s, `${label} dropped ${value} extra Zeny instead of equipment.`);
    }
    return true;
  };
  const starterRelicRoll = random(s);
  // Keep the legacy draw count; crafted relics are never awarded by this roll.
  if (starterRelicRoll < 0.035 * dropMult) random(s);
  if (m.mapId === 'payon' && random(s) < (m.kind === 'skeleton' ? 0.35 : 0.15)) {
    s.inventory.materials.Emveretarcon = (s.inventory.materials.Emveretarcon || 0) + 1;
  }
  const refinedOre = m.mapId === 'payon' && m.kind === 'skeleton' ? 'Oridecon'
    : m.mapId === 'payon' && m.kind === 'zombie' ? 'Elunium' : null;
  if (refinedOre && random(s) < 0.015 * dropMult) {
    s.inventory.materials[refinedOre] = (s.inventory.materials[refinedOre] || 0) + 1;
    log(s, `${label} dropped ${refinedOre}.`);
  }
  awardEncounterCard(s,m,{preserveLegacyDraw:true});
  if (m.mapId === 'forest') s.milestones.forestKills++;
  if (expeditionBoss) {
    const field=mapState;
    field.bossDefeated=true; field.bossFirstClear=true; field.bossRespawnRemaining=bossDelay; field.telegraph=null;
    delete field.lastGather;
    for (const sub of field.monsters) {
      if (sub.hp > 0) { sub.hp = 0; sub.rewarded = true; }
    }
    if (firstExpeditionClear && mapDef.bossSpawn) {
      s.inventory.materials.Elunium=(s.inventory.materials.Elunium || 0)+1;
      log(s,def.name+' defeated! Your party recovered Elunium.');
    }
  }
  if (expeditionBoss && m.kind === 'phreeoni') log(s, 'Phreeoni defeated!');
  if (firstExpeditionClear && m.kind === 'baphomet') {
    s.milestones.bossKills++; s.inventory.equipment.sanctuary++;
    log(s, 'Baphomet defeated! A Sanctuary relic is in storage. Check your milestones.');
  }
  // New gear and refine drops are rolled after legacy drops to preserve their seeded outcomes.
  let paidExpeditionGear = false;
  const speciesPool = mapDef.boss ? null : fieldSpeciesGearPool(m.mapId,m.kind,{armory:armoryGear,forgeGear});
  const regionalRoll = random(s);
  if (regionalRoll < 0.035 * dropMult || (firstExpeditionClear && mapDef.bossSpawn)) {
    const pool=speciesPool ?? regionalGearPool(m.mapId);
    const draw=random(s);
    const itemId=pool[Math.floor(draw*pool.length)];
    const affixes=rollDroppedGearAffixes(s,regionalAffixDrawItem(m.mapId,m.kind,draw),plain);
    // Keep loot RNG draws for rolls rejected by the idle rate. This avoids
    // changing seeded card, ore, egg, and other independent reward draws.
    const chance=ordinaryField?ordinaryGearChance('regional',.035):.035*dropMult;
    if (itemId && (!reservedGear(itemId)||expeditionBoss) && (!ordinaryField || regionalRoll < chance) && !replaceFieldGear(itemId,regionalRoll,chance)) {
      const drop=ordinaryField?receiveRegularFieldGear(s,itemId,affixes):{item:pickUpFieldGear(s,itemId,affixes),zeny:0};
      const name=GEAR_ITEMS[itemId].name;
      if(expeditionBoss&&drop.item)paidExpeditionGear=true;
      if(drop.item)log(s,drop.zeny?`Auto-sold ${name} from ${label} for ${drop.zeny} Zeny.`:`${label} dropped ${name}.`);
    }
  }
  if ((m.mapId === 'payon' || m.mapId === 'mjolnir-dead-pit') && random(s) < 0.09) {
    const metal=random(s)<0.55?'elunium':random(s)<0.5?'oridecon':'emveretarcon';
    s.inventory.items[metal]=(s.inventory.items[metal]||0)+1;
    log(s,`${label} dropped ${ITEMS[metal].name}.`);
  }
  // Red Potions are found on the field, rolled after every other drop so earlier seeded outcomes hold.
  if (random(s) < POTION_FIND_CHANCE && carriedSupply(killer,'red_potion')<FREE_RED_TOP_UP && (killer.travelPack||carriedCount(killer)<MAX_POTIONS) && killer.hp>0) {
    killer.potions++; effect(s, m.mapId, killer.x, killer.y, '+Red Potion', 'loot');
  }
  // Eggs roll last so every earlier seeded outcome is unchanged.
  rollEggs(s, m, killer);
  // Staged-spec rolls follow ALL legacy rolls (including eggs). No extra RNG for live species.
  if (def.gearDrop) {
    const speciesRoll = random(s);
    if (speciesRoll < def.gearDrop.chance * dropMult) {
      const pool = speciesPool ?? def.gearDrop.pool;
      const itemId = pool[Math.floor(random(s) * pool.length)];
      const chance=ordinaryField?ordinaryGearChance('species',def.gearDrop.chance):def.gearDrop.chance*dropMult;
      if (itemId && (!reservedGear(itemId)||expeditionBoss) && (!ordinaryField || speciesRoll < chance) && !replaceFieldGear(itemId,speciesRoll,chance) && pickUpFieldGear(s,itemId)) {
        if(expeditionBoss)paidExpeditionGear=true;
        log(s, `${label} dropped ${GEAR_ITEMS[itemId].name}.`);
      }
    }
  }
  // Dedicated expedition adds do not get a second progression-roll path.
  if(!mapDef.boss||(expeditionBoss&&!paidExpeditionGear))
    // Field armory rewards use that species' pool regardless of roster or
    // inventory; dedicated and roaming MVP payout policy remains unchanged.
    awardArmoryLoot(s,m,expeditionBoss?'boss':m.isMiniBoss?'miniboss':m.isElite?'elite':'normal',firstExpeditionClear,plain,null,forgeGear,armoryGear);
  // Nogg Caldera 2F's ordinary monsters have a separate 3.5% roll for one
  // usable ore. The completed-kill counter survives save/reload; this
  // namespaced draw never consumes combat or existing reward RNG.
  if (ordinaryField && m.mapId === 'magma-2f' &&
      armoryDraw(`nogg-2f:oridecon:v1:${s.seed}:${m.id}:${s.milestones.enemiesDefeated}`) < 0.035) {
    s.inventory.items.oridecon = (s.inventory.items.oridecon || 0) + 1;
  }
  effect(s, m.mapId, m.x, m.y, '+' + zenyEarned + 'z', 'loot');
}
function rollEggs(s, m, killer) {
  ensureRecords(s);
  const table = m.kind === 'baphomet' ? EGG_DROPS.baphomet : m.kind === 'phreeoni' ? EGG_DROPS.phreeoni : EGG_DROPS.field;
  for (const [grade, chance] of Object.entries(table)) {
    if (random(s) < chance) {
      s.inventory.eggs[grade]++;
      log(s, `${MONSTERS[m.kind].name} dropped a ${PET_GRADE_INFO[grade].name} egg.`);
      effect(s, m.mapId, killer.x, killer.y, PET_GRADE_INFO[grade].name + ' egg', 'loot');
    }
  }
}
// These are capabilities of the authored job tree, not the character's learned
// ranks or build. Cache only valid job IDs; unrelated imports and save fields
// cannot grow this cache. Keep the two answers distinct for first_aid.
const healCapabilitiesByJob = new Map();
function healCapabilities(job) {
  if (!Object.hasOwn(JOBS, job)) return 0;
  if (healCapabilitiesByJob.has(job)) return healCapabilitiesByJob.get(job);
  let capability = 0;
  for (const [id] of skillCatalog(job)) if (SKILLS[id]?.shape === 'heal') {
    capability |= id === 'first_aid' ? 1 : 3;
    if (capability === 3) break;
  }
  healCapabilitiesByJob.set(job, capability);
  return capability;
}
export function canHeal(c) { return Boolean(healCapabilities(c.job) & 1); }
export function canHealAllies(c) { return Boolean(healCapabilities(c.job) & 2); }
// Dagger and katar specialists lead sustained attacks through equipped
// weapon pressure, without scaling all of their burst casts as well.
function assassinSustain(c,st) {
  if(!['assassin','assassinCross','guillotineCross'].includes(c.job)||
      !['Dagger','Katar'].includes(itemOfInstance(c.gear?.weapon)?.kind))return 1;
  return st.build?.id==='gc-sustain'?1.34:c.job==='guillotineCross'?1.23:1.16;
}
const isMvpTarget = m => Boolean(m && (isTowerMvp(m) || m.isFieldMvp || (MAPS[m.mapId]?.boss && MAPS[m.mapId].monster===m.kind)));
const suraAsuraPreset=(c,st)=>c.job==='sura'&&['sura-asura','monk-asura'].includes(st.build?.id);
function suraAsuraBurst(c,def,m,st) {
  if(c.job!=='sura'||def.id!=='asura_strike'||(!WORLD_DAMAGE_GROWTH_ENABLED&&!isMvpTarget(m)))return 1;
  // Reserve SP before the finisher: emptying the bar on filler casts
  // buys cadence but not the strongest opening blow.
  const reserve = Math.min(1,Math.max(0,c.sp/Math.max(1,st.sp)));
  // The roll-out keeps the legacy branch available; the unified curve makes
  // this mastery depend on the wielder's build and level, not the victim.
  const mastery = suraAsuraPreset(c,st)
    ? 8.7*Math.min(1,Math.max(0,WORLD_DAMAGE_GROWTH_ENABLED?(c.level-99)/51:((MONSTERS[m.kind]?.level || 0)-105)/30))
    : 0;
  return 1.35+mastery+(0.85+mastery*.16)*reserve;
}
// Reuse simulated, serialized timers; worker/reload boundaries must not
// refresh short card procs. Reserved keys do not identify learnable skills.
const CARD_PROC_TIMER='@card/proc', CARD_GLORIA_TIMER='@card/gloria';
const MAGIC_MVP_PATTERNS=new Set(['drake','pharaoh','darkLord','ifrit','detale','gloomUnderNight']);
const sleepingEnemies=new WeakMap();
const ordinaryCombatTarget = m => !!m && !isTowerMvp(m) && !m.isMiniBoss && !m.isFieldMvp && !m.isElite && !MAPS[m.mapId]?.boss;
const pacedDamageSkill = def => ['strike','area','ground'].includes(def.shape) && !STATUS[def.status]?.control;
const fieldTempoCooldown = seconds => Math.round(Math.max(seconds * 0.86, seconds - 0.9) * 10) / 10;

function damage(s, c, m, value, attackRange, kind = 'hit', options = null) {
  // All damaging paths re-check reach at the point of resolution. Target locks are
  // intentions, not permission to deal damage across a map or through an overshoot.
  const origin=options?.origin??c;
  if (!m || m.hp <= 0 || !c.mapId || c.mapId !== m.mapId || !fieldMvpAllows(m, c) || !sameFloorRoom(c.mapId,origin,m) ||
      distance(origin,m)>attackRange+1e-6 || (options?.origin&&!clearFloorLine(c.mapId,origin,m))) return false;
  if (!m.threatLock) {const acquired=!m.targetId;m.targetId=c.id;if(acquired)noteReplayPackTarget(m);}
  const st = stats(c), nativeMob = MONSTERS[m.kind];
  const mob = isTowerTemplateUnit(m) ? {...nativeMob,def:m.towerMvpDefense,speed:2} : nativeMob;
  const mobFlee = Math.min(0.16, 0.025 + mob.speed * 0.008 + mob.def * 0.002);
  const inferredMagic=kind==='skill-hit' && ['mage','wizard','sage','priest'].includes(combatJob(c.job));
  const magicPower=options?.magicPower??options?.magic??inferredMagic;
  const attackSkill=kind==='skill-hit'&&options?.playerTempo!==false;
  const hitChance = Math.max(0.62, Math.min(0.99, st.hit - mobFlee*cardPhysicalEvasionFactor(st.cardPlaystyles,magicPower) + (options?.bonusHit || 0)));
  // Keep the accuracy draw in its usual position for deterministic replays.
  // A successful critical roll ignores it, without bypassing reach or encounter gates.
  const missed = random(s) > hitChance;
  const skillCrit = (WORLD_DAMAGE_GROWTH_ENABLED || !missed) &&
    kind==='skill-hit' && options?.skillCrit!==false && st.skillCritChance>0 && random(s)<st.skillCritChance;
  const bypassDefense = WORLD_DAMAGE_GROWTH_ENABLED && (kind==='critical' || skillCrit);
  if (missed && !bypassDefense) { effect(s, m.mapId, m.x, m.y, 'Miss', 'miss'); return false; }
  const archery=kind==='hit'||kind==='critical'||RANGER_ARCHERY_SKILLS.has(options?.skillId);
  const boost=archery&&rangerUsesBow(c)?unlimitFactor(c):0;
  const exposure=m.statuses?.exposed?.remaining>0 && !magicPower;
  const traits=MONSTER_CARD_TRAITS[m.kind]||{};
  const attackType={...traits,magic:magicPower,element:AFFINITIES[m.kind]||traits.element||'neutral',boss:!!(isTowerMvp(m)||m.isFieldMvp||MONSTERS[m.kind]?.mvp||(MAPS[m.mapId]?.boss&&MAPS[m.mapId].monster===m.kind)||m.isMiniBoss),ranged:st.isRangedAtk,skillId:options?.skillId};
  const ordinaryScale=options?.cardSecondary?1:normalAttackFactor(st.ordinary,attackType);
  const mvpBonus=options?.cardSecondary?0:futureMvpPhysicalBonus(st.futureMvp,attackType);
  const cardScale=mvpBonus>0?Math.min(1+ORDINARY_DAMAGE_CAP_PCT/100,ordinaryScale+mvpBonus):ordinaryScale;
  const criticalMultiplier = (skillCrit || (WORLD_DAMAGE_GROWTH_ENABLED && kind==='critical')) ? st.criticalHitMultiplier : 1;
  const holyMark=options?.element==='holy'&&ordinaryCombatTarget(m)&&m.statuses?.oratio?.remaining>0?(m.statuses.oratio.potency||0):0;
  const physicalBonus=!magicPower&&!options?.cardSecondary&&options?.playerTempo!==false
    ?(value-(options?.basicInfusion||0))*st.enchantPhysicalDamagePct/100:0;
  const skill=attackSkill?SKILLS[options?.skillId]:null;
  const gearScale=1+attackTraitPct(st,kind,skill,attackType.boss,options)/100;
  const output=(value+physicalBonus)*gearScale*(1+holyMark)*(magicPower?st.magicDamageMultiplier:1)*criticalMultiplier*cardScale;
  const basicMvpCost=(kind==='hit'||kind==='critical')&&!magicPower&&!options?.cardSecondary&&st.futureMvp.thanatos;
  const pen=(!basicMvpCost||c.sp>=1)&&!options?.cardSecondary?st.futureMvp:null;
  const defense = mob.def*futureMvpPhysicalDefense(pen??{}, {magic:magicPower,critical:bypassDefense,armorPierce:options?.armorPierce||0});
  const mitigated = Math.max(1, Math.round(output*(exposure?1.25:1)*(1+boost) - defense));
  const regular = !WORLD_DAMAGE_GROWTH_ENABLED && options?.playerTempo !== false && ordinaryCombatTarget(m);
  const tuningSkill=attackSkill&&!options?.cardSecondary?SKILLS[options?.skillId]:null;
  const weapon=c.gear?.weapon;
  const skillLift=tuningSkill&&!isNativeEremesEncounter(m)?resolvedSkillOutputFactor(tuningSkill,learnedRank(c,tuningSkill.id)||1,c.level,c.job)*
    (c.level>=30?weaponSkillGearFactor(itemOfInstance(weapon),weapon?.refine||0):1):1;
  const dealt = Math.round(skillLift * (regular ? Math.round(mitigated * (kind === 'skill-hit' ? 1.10 : 1.06)) : mitigated) * PLAYER_DAMAGE_SCALE * outgoingFactor(m,c));
  const guard = m.isFieldMvp && s.maps[m.mapId].telegraph;
  if (guard?.mvpId === m.id && guard?.mvpGuarded && distance(c,m) < guard.radius) {
    if (!guard.mvpGuarded.includes(c.id)) {
      guard.mvpGuarded.push(c.id);
      const rebound = Math.min(c.hp-life(c,1),incomingLife(m,c,dealt),vitalityAmount(c,st.hp*.12));
      if (rebound > 0) { c.hp -= rebound; effect(s, c.mapId, c.x, c.y, String(rebound), 'boss-hit'); }
    }
    effect(s, m.mapId, m.x, m.y, 'Shielded', 'danger');
    return false;
  }
  const applied=soulSealLoss(s,m,dealt);
  if(!applied)return false;
  recordContribution(m, c);
  sleepingEnemies.delete(m);
  // Sonic's eight visual strikes must not add hit rolls, ticks, awards or IDs.
  const volley=options?.sonicDamage;
  const actual=Math.min(m.hp,applied),multi=options?.damageVolley;
  const finisher=kind==='skill-hit'&&Boolean(options?.skillId)&&!volley&&!multi&&applied>=m.hp
    ? {combatFinisher:true} : null;
  if(volley)volley.total+=actual;
  if(multi)recordVolleyDamage(multi,m,actual,skillCrit,options.packetIndex);
  m.hp -= applied; effect(s, m.mapId, m.x, m.y, String(applied), kind,null,{attackAudioActorId:c.id,...(skillCrit?{skillCrit:true}:{}),...(volley||multi?{suppressText:true}:{}),...finisher});
  if (m.hp <= 0) {
    const eligible=!(m.isFieldMvp||MAPS[m.mapId]?.boss);
    kill(s, m, c);
    if(eligible){
      c.hp=Math.min(st.hp,c.hp+life(c,st.ordinary.stats.killHp||0));
      c.sp=Math.min(st.sp,c.sp+normalKillSp(st.ordinary,traits.race));
      s.inventory.zeny+=(st.ordinary.stats.killZeny||0);
      const rollRules=st.ordinary.rules.filter(r=>r.kind==='onKill.itemDrop');
      const alreadyRolled=new Set();
      for(const {args:[roId,raceOrRate,rate]} of rollRules){
        if(alreadyRolled.has(roId)||rate!==undefined&&cleanEnum(raceOrRate)!==traits.race)continue;
        alreadyRolled.add(roId);
        if(random(s)>=(rate??raceOrRate)/10000)continue;
        if(roId===644){s.inventory.zeny+=25;log(s,'A card reward yielded 25 Zeny.');}
        else {const item=roId>=12000||roId===532?'blue_potion':'red_potion';const stock=supplyStock(s.inventory,item);if(stock<SUPPLY_STOCK_LIMIT){setSupplyStock(s.inventory,item,stock+1);log(s,'A card reward yielded '+ITEMS[item].name+'.');}}
      }
      const zeny=st.ordinary.rules.filter(r=>r.kind==='onKill.zeny').sort((a,b)=>b.args[0]-a.args[0])[0];
      if(zeny&&random(s)<zeny.args[1]/100)s.inventory.zeny+=1+Math.floor(random(s)*Math.min(100,zeny.args[0]));
    }
  } else if(!options?.cardSecondary&&(kind==='hit'||kind==='critical')){
    applyCardOnHit(s,c,m,st.ordinary,'attack');
    if(m.hp>0&&st.ordinary.stats.followUpPct>0&&random(s)<Math.min(.25,st.ordinary.stats.followUpPct/100))
      damage(s,c,m,value*.55,attackRange,'skill-hit',{cardSecondary:true,skillCrit:false,magicPower:false});
  }
  return true;
}
function applyCardOnHit(s,c,m,profile,when){
  if(m.isFieldMvp||MAPS[m.mapId]?.boss||m.isMiniBoss)return;
  for(const {kind,args:[a,b,z]} of profile.rules){
    if(when==='hit'&&kind==='proc.onHitChance1000'&&a==='PR_GLORIA'&&random(s)<Math.min(.12,z/1000)){
      startCooldown(c,CARD_GLORIA_TIMER,5);
      committedCast(s,c,'Gloria','gloria',c);
    }
    const status=nativeCardStatus(a);
    if(kind===(when==='attack'?'status.onAttackChance10000':'status.onHitChance10000')&&status&&random(s)<Math.min(.12,b/10000))applyStatus(s,c,m,status,2);
    if(kind===(when==='attack'?'proc.onAttackChance1000':'proc.onHitChance1000')&&!onCooldown(c,CARD_PROC_TIMER)){
      const skill=SKILLS[cardSkillId(a)];
      if(skill&&random(s)<Math.min(.12,z/1000)){
        startCooldown(c,CARD_PROC_TIMER,5);
        committedCast(s,c,skill.name,skill.fx,m);
        damage(s,c,m,stats(c).matk*(.45+Math.min(5,b)*.06),.5,'skill-hit',{origin:m,magicPower:true,skillCrit:false,cardSecondary:true});
      }
    }
  }
}
function applyStatus(s, c, target, key, duration, potency = 0, freshSound = null) {
  if (!STATUS[key] || !target || target.hp <= 0 || !fieldMvpAllows(target, c)) return;
  target.statuses ||= {};
  const current = target.statuses[key];
  const next = { remaining: duration, potency, sourceId: c.id };
  if (current) {
    if (STATUS[key].refresh === 'longest') next.remaining = Math.max(current.remaining, duration);
    if (STATUS[key].refresh === 'strongest') {
      if (current.potency > potency) { next.potency = current.potency; next.sourceId = current.sourceId; }
      next.remaining = Math.max(current.remaining, duration);
    }
  }
  target.statuses[key] = next;
  // Keep the cheap liveness count in step (see mobStatusCount). Only an
  // insertion changes it; a refresh keeps the key count identical.
  if (!current) target.statusCount = (Number.isInteger(target.statusCount) ? target.statusCount : Object.keys(target.statuses).length - 1) + 1;
  const cue = freshSound && !(current?.remaining > 0) ? {sound:freshSound,attackAudioActorId:c.id} : null;
  effect(s, target.mapId, target.x, target.y, STATUS[key].label, 'status', null, cue);
}
function applyBuildStatus(s, c, target, rotation, element) {
  if (rotation === 'trap-zone') applyStatus(s, c, target, 'slow', 4);
  else if (rotation === 'freeze-control') applyStatus(s, c, target, 'freeze', 2.4);
  else if (rotation === 'debuff-control') applyStatus(s, c, target, 'blind', 3.2);
  else if (rotation === 'rapid-poison' || rotation === 'poison-execute') applyStatus(s, c, target, 'poison', 5, 3 + c.level * 0.08);
  else if (element === 'fire') applyStatus(s, c, target, 'burning', 3, 2 + c.level * 0.05);
  else if (element === 'water') applyStatus(s, c, target, 'slow', 2.5);
}
function useTechnique(s,c,target,id,manual = false) {
  const skill = FIELD_SKILLS[id], rank = c.techniques?.ranks[id];
  if (!skill || !rank || c.cast || onCooldown(c,id) || (c.techniques.timers[id] || 0) > 0 || c.sp < skill.sp) return false;
  // Every technique now fires through the catalog cast so a hotbar skill and a
  // trained skill share cooldowns, statuses, variance and flourish reporting.
  const def = SKILLS[id];
  if (def) {
    if (!manual && !target && !['buff', 'heal', 'summon'].includes(def.shape)) return false;
    const st = stats(c);
    if (castSkillDef(s, c, st, def, Math.max(rank, c.techniques?.ranks[id] || 1), target, manual, skill.sp)) {
      c.techniques.timers[id] = Math.max(c.techniques.timers[id] || 0, skill.time);
      return true;
    }
    return false;
  }
  const st = stats(c), range = skill.range || st.range;
  // Safety skills (Provoke, Endure...) must never fire at nothing: an automatic
  // cast needs something to use them on.
  if (!manual && !target && !['buff', 'heal'].includes(skill.type)) return false;
  if (!manual && skill.type === 'taunt' && !(target?.targetId && target.targetId !== c.id)) return false;
  if (skill.type === 'taunt' && (!target || !fieldMvpAllows(target, c) || !sameFloorRoom(c.mapId,c,target))) return false;
  if (skill.type === 'taunt') target.threatLock = rank + 1;
  const map = s.maps[c.mapId], ally = supportedAlly(s,c);
  if (skill.type === 'buff' || skill.type === 'heal') {
    const allies = (skill.type === 'heal' && (!canHealAllies(c) || skill.id === 'first_aid') ? [c] : partyMembers(s,c)).filter(a=>active(a) && a.mapId === c.mapId && distance(c,a) <= 8 && sameFloorRoom(c.mapId,c,a));
    if (skill.type === 'buff') {
      if (!manual && (!target || allies.every(a=>a.buffTimer > 0))) return false;
      for (const a of allies) { a.buffTimer = 8 + rank; a.buffAtk = Math.max(a.buffAtk || 0,0.08 + rank * 0.04); recordSupport(s,c,a); }
    } else {
      const candidates = allies.filter(a=>a.hp < stats(a).hp * (manual ? 1 : effectiveTactics(c).healAt));
      const a = candidates.includes(ally) ? ally : candidates.sort((a,b)=>a.hp/stats(a).hp-b.hp/stats(b).hp)[0];
      if (!a) return false;
      const heal = Math.min(stats(a).hp - a.hp,life(a,25 + rank * 12 + st.skillBonus));
      a.hp += heal; if (heal > 0) recordSupport(s,c,a); effect(s,c.mapId,a.x,a.y,'+'+Math.round(heal),'heal');
    }
  } else {
    if (!target || target.mapId !== c.mapId || target.hp <= 0 || !sameFloorRoom(c.mapId,c,target) || distance(c,target) > range) return false;
    if (skill.type === 'taunt') {
      if (!manual && (!target.targetId || target.targetId === c.id)) return false;
      target.targetId = c.id;
      target.threatLock = rank + 1;
      markThanatosTaunt(s,c,target,rank);
    } else {
      const centre = ['magnum','cart'].includes(id) ? c : target;
      const victims = skill.radius ? map.monsters.filter(m=>m.hp > 0 && distance(m,centre) <= skill.radius) : [target];
      for (const m of victims) {
        const magicPower = Boolean(skill.element && combatJob(c.job) === 'mage');
        const power = magicPower ? st.matk : st.atk*kihopPhysicalFactor(s,c);
        if (damage(s,c,m,(power * (skill.power + rank * 0.18) + st.skillBonus) * affinityMultiplier(skill.element,m.kind),
          centre === c ? skill.radius : range + (skill.radius || 0), 'skill-hit',{magicPower}) && skill.status && m.hp > 0) {
          applyStatus(s,c,m,skill.status,1.5 + rank * 0.5,2 + rank);
        }
      }
    }
  }
  c.sp -= skill.sp; c.techniques.timers[id] = skill.time; c.attackFlash = 0.5; c.stance = 'attack';
  committedCast(s,c,skill.name);
  return true;
}
function tryAutoBuffs(s, c) {
  if (c.autoBuffEnabled === false || c.cooldown > 0) return false;
  const buffs = autoBuffSlots(c);
  if (!buffs.length) return false;
  const st = stats(c);
  for (const id of buffs) {
    const def = SKILLS[id], rank = learnedRank(c, id);
    if (def && rank > 0 && castSkillDef(s, c, st, def, rank, null, false)) return true;
  }
  return false;
}
function useAutoSkill(s,c,target,spAssist=null) {
  if (tryAutoBuffs(s, c)) return;
  for (const slot of c.techniques?.slots || []) {
    if (slot?.auto && useTechnique(s, c, target, slot.id)) return;
  }
  if(!useSkill(s, c, target)) spAssist?.();
}
// An area skill sweeps at most AREA_TARGETS foes; a strike skill hits exactly one.
// Kept separate from the build rotation so a trained skill reads the same whether
// it is auto-cast, hotbar-cast or pressed mid-fight.
const AREA_TARGETS = 3;
// Casts per character are tracked by skill id so a rotation can hold several.
// `SUMMON_LIFETIME` mirrors RO's timed falcon/warg/homunculus companions.
const SUMMON_LIFETIME = 40;
const skillCooldownOf = (def, rank) => Math.round((def.cooldown + (def.cdPer || 0) * (Math.max(1, rank) - 1)) * 10) / 10;
const skillValue = (def, rank) => sourceShapedSupport(def,rank,def.power + (def.powerPer || 0) * (Math.max(1, rank) - 1));
const skillHits = (def, rank, maxRank) => {
  if (!def.hits || def.hits < 2) return 1;
  return Math.min(def.hits, 1 + Math.floor((rank - 1) * (def.hits - 1) / Math.max(1, maxRank - 1)));
};
const onCooldown = (c, id) => (c.skillTimers?.[id] || 0) > 1e-6;
// Legacy field techniques track their own timers, so they never touch the
// catalog cooldowns (their hotbar cooldown is separate, as it always was).
const LEGACY_TIMER_IDS = new Set(Object.keys(FIELD_SKILLS));
export function startCooldown(c, id, seconds) {
  if (!LEGACY_TIMER_IDS.has(id))setSkillTimer(c,id,seconds);
}
function setSkillTimer(c,id,seconds) {
  c.skillTimers ||= {};
  c.skillTimers[id] = Math.max(c.skillTimers[id] || 0, seconds);
}
// Which power the skill rolls with: magic skills scale with MATK.
function skillUsesMagic(st, def, c) {
  if(def.magic||def.renewal?.scale==='matk')return true;
  if(DIRECT_MAGIC_SUPPORT.has(def.id)||(st.build?.id==='ab-exorcist'&&['judex','magnus_exorcismus'].includes(def.id)))return true;
  // Only spellcasters roll magic power; a Knight's elemental skill still uses ATK.
  const caster = c ? ['mage','wizard','highWizard','warlock','sage','professor','sorcerer','priest','highPriest','archBishop'].includes(combatJob(c.job)) : false;
  return caster && Boolean(def.element && def.element !== 'holy' && def.shape !== 'heal' && st.matk > st.atk * 0.9);
}
const AXE_SKILLS=new Set(['axe_boomerang','axe_tornado','power_swing']);
const MADO_SKILLS=new Set(['boost_knuckle','vulcan_arm','flame_launcher','cold_slower','arm_cannon','mado_repair']);
const SELF_SWEEPS=new Set(['axe_tornado','cart_tornado']);
const TARGET_SPLASHES=new Set(['cart_cannon','vulcan_arm','cold_slower','arm_cannon']);
const SHOP_SKILLS=new Set([...AXE_SKILLS,...MADO_SKILLS,'cart_cannon','cart_tornado','cart_boost','thorn_trap','spore_explosion']);
const axeEquipped=c=>/\bAxe$/.test(itemOfInstance(c.gear?.weapon)?.kind||'');
const madoActive=c=>Boolean(active(c)&&c.order!=='retreat'&&learnedRank(c,'mado_license')>0&&(c.skillTimers?.mado_gear||0)>5);
function merchantMoveBonus(c){
  if(!c.mapId||c.hp<=0||c.order==='retreat')return 0;
  const boost=canLearnSkill(c.job,'cart_boost')?learnedRank(c,'cart_boost'):0;
  if(boost&&(c.skillTimers?.cart_boost||0)>10+1e-6)return (9+3*boost)/100;
  return madoActive(c) ? .025*learnedRank(c,'mado_license') : 0;
}
function merchantSkillBlock(c,id){
  if(AXE_SKILLS.has(id)&&!axeEquipped(c))return 'Equip an axe to use this skill.';
  if(MADO_SKILLS.has(id)&&!madoActive(c))return 'Activate the suit with Mado Gear first.';
  return null;
}
function selfSweepTarget(s,c,def,preferred){
  const viable=s.maps[c.mapId]?.monsters.filter(m=>m.hp>0&&fieldMvpAllows(m,c)&&
    distance(c,m)<=def.radius+1e-6&&sameFloorRoom(c.mapId,c,m)&&clearFloorLine(c.mapId,c,m))||[];
  return viable.includes(preferred)?preferred:viable.sort((a,b)=>distance(c,a)-distance(c,b)||a.id.localeCompare(b.id))[0];
}
function knockbackAxe(s,c,m,rank){
  if(!ordinaryCombatTarget(m)||m.hp<=0)return;
  const d=distance(c,m);
  if(d<1e-4)return;
  for(const factor of [1,.6,.25]){
    const n=(.55+.17*rank)*factor/d,p={x:m.x+(m.x-c.x)*n,y:m.y+(m.y-c.y)*n};
    if(onFloor(c.mapId,p)&&sameFloorRoom(c.mapId,m,p)&&clearFloorLine(c.mapId,m,p)){m.x=p.x;m.y=p.y;return;}
  }
}
function queueAlchemicalField(s,c,def,rank,centre){
  const existing=s.alchemicalFields||[];
  s.alchemicalFields=existing.filter(v=>v.casterId!==c.id||v.skillId!==def.id);
  const trap=def.id==='thorn_trap';
  s.alchemicalFields.push({skillId:def.id,casterId:c.id,mapId:c.mapId,rank,at:s.time+(trap?10:1.2),
    ...(trap?{x:centre.x,y:centre.y}:{targetId:centre.id})});
}
function tickAlchemicalFields(s,suspendBossCombat,isolatedMap,heldActor){
  if(!s.alchemicalFields?.length)return;
  const pending=s.alchemicalFields;
  s.alchemicalFields=[];
  for(const v of pending){
    if(isolatedMap&&v.mapId===isolatedMap&&heldActor(v.casterId)){s.alchemicalFields.push(v);continue;}
    const c=s.characters.find(unit=>unit.id===v.casterId),map=s.maps[v.mapId],def=SKILLS[v.skillId];
    if(!c||!def||!active(c)||c.mapId!==v.mapId||c.order==='retreat'||!map||
      !canLearnSkill(c.job,v.skillId)||learnedRank(c,v.skillId)<v.rank||suspendBossCombat&&MAPS[v.mapId].boss)continue;
    const st=stats(c),magicPower=skillUsesMagic(st,def,c),power=(magicPower?st.matk:st.atk)*skillValue(def,v.rank)+st.skillBonus+st.skillPower;
    if(v.skillId==='thorn_trap'){
      if(s.time>=v.at||!onFloor(v.mapId,v))continue;
      const match=map.monsters.find(m=>m.hp>0&&ordinaryCombatTarget(m)&&distance(v,m)<=def.radius&&clearFloorLine(v.mapId,v,m));
      if(!match){s.alchemicalFields.push(v);continue;}
      const hit=damage(s,c,match,power,def.radius,'skill-hit',{origin:v,magicPower,element:def.element,skillId:def.id});
      if(hit&&match.hp>0){
        applySkillStatus(s,c,def,match,v.rank);
        applyStatus(s,c,match,'bleeding',3,Math.max(1,Math.round(power*.08)));
      }
      effect(s,v.mapId,v.x,v.y,'Thorn Trap sprung','skill','ankleSnare',QUIET_SKILL_FX);
    }else{
      const target=map.monsters.find(m=>m.id===v.targetId&&m.hp>0&&fieldMvpAllows(m,c));
      if(!target||suspendBossCombat&&target.isFieldMvp)continue;
      if(s.time+1e-6<v.at){s.alchemicalFields.push(v);continue;}
      const victims=map.monsters.filter(m=>m.hp>0&&fieldMvpAllows(m,c)&&!(suspendBossCombat&&m.isFieldMvp)&&
        distance(target,m)<=def.radius&&clearFloorLine(v.mapId,target,m))
        .sort((a,b)=>Number(b===target)-Number(a===target)||distance(a,target)-distance(b,target)).slice(0,AREA_TARGETS);
      // Renewal's spore detonates as two strikes. Normalize the packets to
      // avoid doubling the entire coefficient merely for the extra strike.
      const packet=power/Math.SQRT2,damageVolley=new Map();
      for(const m of victims)for(let i=0;i<2&&m.hp>0;i++)
        damage(s,c,m,packet,def.radius,'skill-hit',{damageVolley,packetIndex:i,origin:target,magicPower,element:def.element,skillId:def.id,areaCount:victims.length});
      const receipt=damageVolleyCue(damageVolley,def.id), life=receipt?damageVolleyDuration(receipt):1.1;
      effect(s,v.mapId,target.x,target.y,'Spore burst','skill','summonFlora',{...QUIET_SKILL_FX,damageVolley:receipt,life,life0:life,sound:def.id,catalogAudioPhase:'detonation',attackAudioActorId:c.id});
    }
  }
}
function skillVictims(s, c, def, centre, reach, direct = null, rank = 1) {
  const map = s.maps[c.mapId];
  const alive = map.monsters.filter(m => m.hp > 0 && fieldMvpAllows(m, c) && sameFloorRoom(c.mapId,c,m));
  const newRules=def.renewal;
  if (def.shape === 'strike' || (newRules?.splashRank && rank<newRules.splashRank))
    return alive.filter(m => m === centre).slice(0, 1);
  if(newRules?.origin==='lane'){
    const dx=centre.x-c.x, dy=centre.y-c.y, len=Math.hypot(dx,dy)||1, ux=dx/len, uy=dy/len;
    return alive.filter(m=>{
      const x=m.x-c.x, y=m.y-c.y, forward=x*ux+y*uy;
      return forward>=0 && forward<=reach && Math.abs(x*uy-y*ux)<=newRules.laneWidth && clearFloorLine(c.mapId,c,m);
    }).sort((a,b)=>distance(a,c)-distance(b,c)).slice(0,AREA_TARGETS);
  }
  const radius = def.radius || 2.6;
  if(def.id==='flame_launcher'){
    const aim=Math.atan2(centre.y-c.y,centre.x-c.x);
    return alive.filter(m=>{
      const d=distance(c,m),theta=Math.atan2(m.y-c.y,m.x-c.x)-aim;
      return d<=reach&&Math.cos(theta)>=.77&&clearFloorLine(c.mapId,c,m);
    }).sort((a,b)=>Number(b===centre)-Number(a===centre)||distance(c,a)-distance(c,b)).slice(0,AREA_TARGETS);
  }
  const aimedSplash=TARGET_SPLASHES.has(def.id);
  // A skill RO casts on the caster (Magnum Break, Frost Nova, Meteor Assault,
  // Rolling Cutter) sweeps around the caster, not around the chosen victim: a
  // targeted sweep would leak through the caster's own wall line. `cells === 0`
  // is the compiled RO "TargetType: Self" marker; skills outside the registry
  // keep the old `range === 0` reading.
  const selfCentred = def.cells === 0 || (def.cells == null && def.range === 0);
  const authoredOrigin = newRules?.origin || def.areaOrigin;
  const origin = authoredOrigin==='target' || authoredOrigin==='ground' || direct?.ground || TARGET_AOE_SUPPORT.has(def.id) || aimedSplash ? centre : authoredOrigin==='self' || selfCentred || def.shape === 'area' && def.radius >= 3.4 ? c : centre;
  // A visible primary target does not expose enemies on the other side of a wall.
  // Filter before damage and statuses, for both automatic and manual casts.
  const pool = alive.filter(m => distance(m, origin) <= radius + (origin === c||aimedSplash ? 0 : 0.4) &&
    clearFloorLine(c.mapId,origin,m));
  // Damage the intended target first, then everything close to it.
  pool.sort((a, b) => Number(b === centre) - Number(a === centre) || distance(a, centre) - distance(b, centre));
  return pool.slice(0, def.job === 'novice' ? 1 : AREA_TARGETS);
}
function renewalWeapon(c){
  const kind=itemOfInstance(c.gear?.weapon)?.kind?.toLowerCase()||'';
  return kind.endsWith('spear')?'spear':kind.endsWith('sword')?'sword':kind;
}
// Rolling counters belong to the current position and expire after ten seconds.
function activeCutter(s,c) {
  const state=renewalState(c), spin=state.cutter;
  if(spin && (spin.until<=s.time || spin.x!==c.x || spin.y!==c.y)) state.cutter=null;
  return state.cutter;
}
function renewalReadyError(s,c,def,target=null) {
  // Grandfather characters who already learned Chain Combo without Trifecta.
  // Once Trifecta is learned, Chain Combo is a short, same-target follow-up.
  if(def.id==='chain_combo'&&learnedRank(c,'raging_trifecta')){
    const opening=renewalState(c).monkCombo;
    if(!(opening?.until>s.time)||!s.maps[c.mapId]?.monsters.some(m=>m===opening.target&&m.hp>0)||
       (target&&target!==opening.target))return 'Land Raging Trifecta Blow on this enemy first.';
  }
  if(def.id==='ac_venom_splasher'&&target&&!(target.statuses?.poison?.remaining>0))return 'Choose a poisoned enemy for Venom Splasher.';
  if(def.id==='sc_deadly_infection'&&target&&!(target.statuses?.poison?.remaining>0))
    return 'Choose a poisoned enemy for Deadly Infection.';
  if(def.id==='dagger_ambush'&&!supportTimed(c,'stalker_chase_walk')?.opening)
    return 'Use Chase Walk to prepare Dagger Ambush.';
  if(def.id==='gx_poison_smoke'&&!(supportTimed(c,'gx_poisoning_weapon')?.charges>0))
    return 'Prepare a charge with Poisoning Weapon.';
  if(def.id==='sre_curse_explosion'){
    const mark=renewalState(c).soulCurse;
    if(!(mark?.until>s.time)||!s.maps[c.mapId]?.monsters.some(m=>m===mark.target&&m.hp>0)||
       (target&&target!==mark.target))return 'Land Soul Curse on this enemy first.';
  }
  if(def.id==='gx_counter_slash'){
    const mark=renewalState(c).gxCounter;
    if(!(mark?.until>s.time)||!s.maps[c.mapId]?.monsters.some(m=>m===mark.target&&m.hp>0)||
       (target&&target!==mark.target))return 'Block this enemy’s hit with Weapon Blocking first.';
  }
  if(def.id==='rl_dragon_tail'){
    const mark=renewalState(c).crimsonMarker;
    if(!(mark?.until>s.time)||!s.maps[c.mapId]?.monsters.some(m=>m===mark.target&&m.hp>0)||
       (target&&target!==mark.target))return 'Land Crimson Marker on this enemy first.';
  }
  if(def.id==='sr_fallen_empire'){
    const mark=renewalState(c).dragonCombo;
    if(!(mark?.until>s.time)||!s.maps[c.mapId]?.monsters.some(m=>m===mark.target&&m.hp>0)||
       (target&&target!==mark.target))return 'Land Dragon Combo on this enemy first.';
  }
  if(def.id==='chain_crush_combo'){
    const mark=renewalState(c).championChain;
    if(!(mark?.until>s.time)||!s.maps[c.mapId]?.monsters.some(m=>m===mark.target&&m.hp>0)||
       (target&&target!==mark.target))return 'Land Glacier Fist on this enemy first.';
  }
  const r=def.renewal;
  if(!r)return null;
  if(r.stanceNeeded && renewalState(c).stance?.name!==r.stanceNeeded)
    return 'Enter '+r.stanceNeeded+' stance first.';
  if(r.consumeTrigger && !(renewalState(c).trigger?.name===r.consumeTrigger && renewalState(c).trigger.until>s.time))
    return 'Land '+(r.consumeTrigger==='solar-kick'?'Blaze Kick':r.consumeTrigger==='lunar-kick'?'New Moon Kick':r.consumeTrigger==='esma'?'Estun':'Espa')+' first.';
  if(r.spendSoul && !((renewalState(c).soul?.count||0)>=r.spendSoul))
    return 'Collect more Soul Energy first.';
  if(r.weapon && !r.weapon.includes(renewalWeapon(c)))
    return 'Equip a '+r.weapon.join(' or ')+' to cast '+def.name+'.';
  if(r.shield && !itemOfInstance(c.gear?.shield))return 'Equip a shield to cast '+def.name+'.';
  if(r.spendCutter && !(activeCutter(s,c)?.count>0))
    return 'Land Rolling Cutter with a katar to charge this skill.';
  if(r.spendSphere && !(renewalState(c).spheres?.until>s.time && renewalState(c).spheres.count>=r.spendSphere))
    return 'Gather enough spirit spheres with Rising Dragon first.';
  if(r.hpCost && c.hp<=renewalHpPayment(c,stats(c).hp,r.hpCost))return 'Not enough HP to cast '+def.name+'.';
  if(r.consumeOrbs && !TETRA_ELEMENTS.every(e=>renewalState(c).orbs[e]>s.time))
    return 'Prepare all four elemental spheres first.';
  if(r.consumeStatus && target && !(target.statuses?.[r.consumeStatus]?.remaining>0))
    return 'Choose an enemy already affected by '+r.consumeStatus+'.';
  return null;
}
function renewalPush(c,m,centre,magnitude){
  if(!magnitude || !ordinaryCombatTarget(m))return;
  const dx=m.x-centre.x, dy=m.y-centre.y, len=Math.hypot(dx,dy);
  if(len<.05)return;
  const end={x:m.x+dx/len*magnitude,y:m.y+dy/len*magnitude};
  if(onFloor(m.mapId,end) && sameFloorRoom(m.mapId,m,end) && clearFloorLine(m.mapId,m,end)){
    m.x=end.x; m.y=end.y;
  }
}
function imbuedBasicAttack(s,c,st,target) {
  const state=RENEWAL_BATTLE_STATE.get(c), imbue=state?.imbue;
  if(!imbue || state.mapId!==c.mapId || imbue.until<=s.time || imbue.hits<=0)return null;
  if(imbue.type==='rune')return {imbue,amount:st.matk*(.14+.025*imbue.rank)};
  const best=[['fire_bolt','fire'],['cold_bolt','water'],['lightning_bolt','wind']]
    .map(([id,e])=>({rank:learnedRank(c,id),e})).sort((a,b)=>b.rank-a.rank)[0];
  return {imbue,amount:st.matk*(.6+.08*best.rank+.045*imbue.rank)*affinityMultiplier(best.e,target.kind)};
}
const performerSongBonus=(id,rank)=>['windmill_rush','echo_song'].includes(id)?rank*.02:id==='lover_symphony'?rank*.012:id==='song_of_mana'?rank*.12:id==='focus_deadly'?skillValue(SKILLS[id],rank):rank*.015;
const laterPerformerSongs=new Set(['windmill_rush','lover_symphony','moonlight_serenade','song_of_mana','echo_song','focus_deadly']);
const controlJobsOrdinaryOnly=new Set(['ko_shadow_snare','hw_gravity_field','glacier_fist','sc_chaos_panic','sre_esha','sn_cold_bolt','sr_earth_shaker','se_full_moon_kick','gen_demonic_fire']);
function applySkillStatus(s, c, def, m, rank, landedOnTarget = false) {
  if(def.id==='full_strip'&&landedOnTarget&&ordinaryCombatTarget(m))applyStatus(s,c,m,'exposed',2+rank*.4);
  if (!def.status || m.hp <= 0 || (controlJobsOrdinaryOnly.has(def.id)&&!ordinaryCombatTarget(m))) return;
  const time = (def.statusTime || 2) * (1 + (rank - 1) * 0.06)+(def.id==='se_full_moon_kick'?.2*learnedRank(c,'se_light_of_moon'):0);
  const power = def.statusPower ? def.statusPower * rank : 0;
  // Presentation only: preserve the existing status rules, even if the hit misses.
  const freshSound = !landedOnTarget ? null : def.id === 'sand_attack' ? 'blind-status' : def.id === 'envenom' ? 'envenom' : null;
  applyStatus(s, c, m, def.status, time, power, freshSound);
}
const activeBuffMap = new WeakMap();
const renewalBuffIds=Object.fromEntries(Object.values(SKILLS).flatMap(def=>{
  const rule=def.renewal;
  const key=rule?.personal??rule?.imbue??rule?.orb;
  return key?[[key,def.id]]:[];
}));
// UI projection only; never refreshes or infers effects from slotted skills.
export function activeFieldBuffs(c, now) {
  if (!c?.mapId || c.hp<=0 || c.status==='down') return [];
  const tracked=new Map();
  const add=(id,kind,remaining,details={})=>{
    if(!id||!Number.isFinite(remaining)||remaining<=1e-6)return;
    const prior=tracked.get(id);
    if(!prior||prior.remaining<remaining)tracked.set(id,{id,kind,remaining,...details});
  };
  if(c.buffTimer>1e-6){
    for(const [id,record] of Object.entries(activeBuffMap.get(c)??{}))if(Object.hasOwn(SKILLS,id))add(id,'skill',record.until-now,{attack:record.attack});
    // Older saves and some legacy casts keep the bonus and timer, not the
    // source skill. Report the actual bonus without guessing which skill cast it.
    if(!tracked.size && c.buffAtk>0)add('attack-boost','generic',c.buffTimer,{attack:c.buffAtk});
  }
  for(const {id,remaining,...details} of activeSupportEffects(c))if(Object.hasOwn(SKILLS,id))add(id,'skill',remaining,details);
  for(const [effect,buff] of Object.entries(c.supplyBuffs??{})){
    const product=Object.hasOwn(SUPPLY_CATALOG,buff?.item)?SUPPLY_CATALOG[buff.item]:null;
    if(product?.effect===effect)add(buff.item,'supply',buff.remaining);
  }
  if(unlimitFactor(c)>0)add('unlimit','skill',c.rangerUnlimit,{attack:unlimitFactor(c)});
  const renewal=RENEWAL_BATTLE_STATE.get(c);
  if(renewal?.mapId===c.mapId){
    const {orbs,imbue,guard,spheres,fallingStars,soul,championZen}=renewal;
    for(const [element,until] of Object.entries(orbs??{}))add(renewalBuffIds[element],'skill',until-now);
    if(imbue?.hits>0)add(renewalBuffIds[imbue.type],'skill',imbue.until-now,{charges:Number.isFinite(imbue.hits)?imbue.hits:undefined});
    if(guard)add(renewalBuffIds[guard.type],'skill',guard.until-now);
    if(spheres?.count>0)add(renewalBuffIds.spheres,'skill',spheres.until-now,{charges:spheres.count});
    if(fallingStars)add(renewalBuffIds['falling-stars'],'skill',fallingStars.until-now);
    if(soul)add(renewalBuffIds['soul-collection'],'skill',soul.until-now,{charges:soul.count});
    if(championZen?.charges>0)add('champion_zen','skill',championZen.until-now,{charges:championZen.charges});
  }
  return [...tracked.values()].sort((a,b)=>Number(b.id==='praefatio')-Number(a.id==='praefatio'));
}
function hasSkillBuffActive(v, skillId, now) {
  if(laterPerformerSongs.has(skillId)||['duple_light','praefatio','swing_dance','angelus','assumptio','marionette_control','magic_strings','full_chemical_protection'].includes(skillId))return !!supportTimed(v,skillId);
  if ((v.buffTimer || 0) <= 0) return false;
  const map = activeBuffMap.get(v);
  return map ? (map[skillId]?.until || 0) > now : true;
}

// Resurrection has its own saved absolute deadline. Unlike legacy catalog timers,
// this clock advances with simulation time in both live and offline settlement.
function resurrectionTarget(s, c, def, { ignoreSp = false } = {}) {
  if (!active(c) || learnedRank(c, def.id) <= 0 || !canLearnSkill(c.job, def.id) ||
      (c.resurrectionReadyAt || 0) > s.time || (!ignoreSp && c.sp < def.sp)) return null;
  return partyMembers(s, c).filter(ally => ally !== c && ally.mapId === c.mapId && ally.hp <= 0 &&
    distance(c, ally) <= def.radius && clearFloorLine(c.mapId, c, ally))
    .sort((a, b) => distance(c, a) - distance(c, b) || a.id.localeCompare(b.id))[0] || null;
}
function castResurrection(s, c, def, preferredAlly=null) {
  if (c.cast || c.cooldown > 0) return false;
  const ally = preferredAlly||resurrectionTarget(s, c, def);
  if (!ally) return false;
  c.sp -= def.sp;
  c.resurrectionReadyAt = s.time + def.cooldown;
  c.cooldown = Math.max(c.cooldown, 0.8);
  c.attackFlash = 0.5; c.stance = 'attack'; swing(c);
  restoreFallen(s, ally, 'Resurrection!');
  for (const member of partyMembers(s, c)) if (active(member) && member.mapId === c.mapId) recordSupport(s, c, member);
  committedCast(s,c,def.name,def.fx,c,def.id,ally);
  log(s, `${c.name} resurrected ${ally.name}.`);
  return true;
}
function healCandidates(s,c,def,direct) {
  return (!canHealAllies(c)||def.id==='first_aid'?[c]:partyMembers(s,c)).filter(v=>
    active(v)&&v.mapId===c.mapId&&distance(v,c)<=(def.radius||6)&&sameFloorRoom(c.mapId,c,v)&&
    (!direct||clearFloorLine(c.mapId,c,v)));
}
// Direct hotbar intents are deliberately separate from the auto rotation. A
// manual aim never rewrites a character/party's selected enemy or move order.
const allySkillReach=(c,def)=>(def.radius||6)+(def.id==='professor_spirit_transfer'?learnedRank(c,'professor_reach')*.3:0);
const PARTY_HEALS = new Set(['sanctuary','high_sanctuary','coluceo_heal','apple_of_idun','slim_potion_pitcher']);
const POINT_SKILLS = new Set(['meteor_storm']);
const rangerUsesBow=c=>c.job==='ranger'&&(!c.gear?.weapon||itemOfInstance(c.gear.weapon)?.kind==='Bow');
// Reach of a skill in simulator distance units.
//
// `def.range` is an *absolute* reach compiled from the real RO cell range (see
// scripts/build_skill_ranges.py): Fire Bolt is 9 cells, Soul Destroyer 4 cells,
// Magnum Break 0. It is not a bonus added on top of the character's basic
// attack, and it does not grow with the weapon — an archer's bow range must not
// stretch a caster's spell. Skills that RO scales by rank read `rangeByRank`.
// The old additive form (`st.range + def.range`) is what made every unauthored
// skill inherit melee reach, and is what this replaces.
const skillReach = (st,def,c) => {
  const rank=learnedRank(c,def.id)||1;
  if(def.id==='ranger_detonator')return 4.5+rank*.4;
  if(def.id==='ranger_warg_dash')return 3.2+rank*.45;
  if(def.id==='sc_dimensional_door')return 3.2+rank*.35;
  // Tactics uses Mado Gear as a targeted activation attack. Its source row
  // is a passive license with no cast range, not an equivalent attack.
  if(def.id==='mado_gear')return st.range+(def.radius||0)*.5;
  if(def.renewal?.origin==='self'||def.areaOrigin==='self')return def.renewal?.reach??def.radius;
  const trained=rankedRange(def,rank);
  const authored=trained == null ? def.renewal?.reach??def.reach??(def.range||null)
    : Math.max(trained,def.authoredRangeFloor||0);
  let reach=authored;
  if(reach==null)reach=st.range+(def.range||0)+
    (def.shape==='area'&&!TARGET_SPLASHES.has(def.id)&&def.id!=='spore_explosion'?(def.radius||0)*.5:0);
  else if(def.cells!==0&&(trained!=null||def.renewal?.reach==null&&def.reach==null))reach=Math.max(reach,st.range+.5);
  return reach+(RANGER_TRAP_SKILLS.has(def.id)&&c?.job==='ranger'?trapTraining(c)*.12:0);
};
// Tactics can train beyond the source game's final range rank; retain its
// last valid range instead of falling back to an unrelated default.
const rankedRange = (def,rank) => {
  const ladder=def.rangeByRank;
  if(!ladder)return null;
  for(let i=rank;i>0;i--)if(ladder[i]!=null)return ladder[i];
  return null;
};
const skillImpactReach=(st,def,c)=>
  def.shape==='area'&&def.cells===0?Math.max(def.radius||0,skillReach(st,def,c)):skillReach(st,def,c);
function rangerSkillError(c,id) {
  if((wargSkill(id)||id==='ranger_warg_dash')&&!wargPresent(c))return 'Summon your Warg first.';
  if((id==='aimed_bolt'||id==='unlimit')&&!rangerUsesBow(c))return 'Equip a bow to use this skill.';
  return null;
}

const MANUAL_CASTER_AREAS=new Set(['frost_nova','rolling_cutter']);
export function manualSkillAim(c, id) {
  const def=Object.hasOwn(SKILLS,id)?SKILLS[id]:null;
  if(!def||!isActiveSkill(id))return null;
  if((def.renewal?.origin||def.areaOrigin)==='self')return 'self';
  if(def.shape==='ground'||def.areaOrigin==='ground'||POINT_SKILLS.has(id))return 'ground';
  if(def.shape==='revive'||def.renewal?.allySp||['devotion','so_striking'].includes(id))return 'ally';
  if(SELF_SWEEPS.has(id)||MANUAL_CASTER_AREAS.has(id))return 'self';
  if(def.shape==='heal')return id==='first_aid'||id==='mado_repair'||!canHealAllies(c)||PARTY_HEALS.has(id)?'self':'ally';
  if(def.shape==='buff'||def.shape==='summon')return 'self';
  return 'enemy';
}
export function manualSkillCooldown(s,c,id) {
  return Math.max(0,c?.skillTimers?.[id]||0,c?.techniques?.timers?.[id]||0,
    id==='resurrection'?(c?.resurrectionReadyAt||0)-s.time:0);
}
export function manualSkillReadyError(s,c,id,mapId=c?.mapId) {
  const def=Object.hasOwn(SKILLS,id)?SKILLS[id]:null;
  if(!c||!active(c)||c.mapId!==mapId||!s.maps[mapId])return 'Choose a living adventurer on this field.';
  if(!def||!canLearnSkill(c.job,id)||!isActiveSkill(id)||!learnedRank(c,id)||!manualHotbarSlots(c).includes(id))
    return 'Equip a learned active skill in the manual hotbar first.';
  if(!expandedWeaponReady(def,expandedWeaponKinds(c,GEAR_ITEMS)))return `Equip a ${def.weapons.join(' or ')} to use ${def.name}.`;
  const rangerError=rangerSkillError(c,id);
  if(rangerError)return rangerError;
  if(c.order==='retreat')return 'Finish returning to camp first.';
  const equipmentBlock=merchantSkillBlock(c,id);
  if(equipmentBlock)return equipmentBlock;
  if(c.cast)return 'This adventurer is already casting.';
  if(manualSkillCooldown(s,c,id)>1e-6)return `${def.name} is on cooldown.`;
  if((c.cooldown||0)>1e-6)return 'Wait briefly before casting again.';
  if(c.sp<effectiveSkillCost(c,def,learnedRank(c,id)))return 'Not enough SP.';
  return renewalReadyError(s,c,def);
}

function setManualHotbarSlot(s,{ids,slot,skillId}) {
  const c=Array.isArray(ids)&&ids.length===1?s.characters.find(v=>v.id===ids[0]):null;
  if(!c)return 'Choose one adventurer for the manual hotbar.';
  if(!Number.isInteger(slot)||slot<0||slot>=8)return 'Choose a valid hotbar slot.';
  if(skillId!==null&&(typeof skillId!=='string'||!Object.hasOwn(SKILLS,skillId)||!isActiveSkill(skillId)||
      !canLearnSkill(c.job,skillId)||!learnedRank(c,skillId)))return 'Choose a learned active skill.';
  const slots=manualHotbarSlots(c).slice();
  if(skillId!==null){
    const prior=slots.indexOf(skillId);
    if(prior>=0)slots[prior]=null;
  }
  slots[slot]=skillId;
  c.manualHotbar=slots;
  return null;
}

function manualAimError(s,c,def,aim,order,st) {
  const {targetId,allyId,point:where}=order;
  const selected=Number(targetId!=null)+Number(allyId!=null)+Number(where!=null);
  if(selected!==(aim==='self'?0:1))return {error:'Choose one valid target for this skill.'};
  if(aim==='self'){
    if(MANUAL_CASTER_AREAS.has(def.id)&&!skillVictims(s,c,def,c,skillReach(st,def,c),null,learnedRank(c,def.id)).length)
      return {error:'No eligible enemy within reach.'};
    if(def.shape==='heal'&&!healCandidates(s,c,def,true).some(v=>v.hp<stats(v).hp))return {error:'No valid ally is missing HP.'};
    return {};
  }
  let target;
  if(aim==='enemy'){
    if(typeof targetId!=='string')return {error:'Choose a living enemy.'};
    target=s.maps[c.mapId].monsters.find(m=>m.id===targetId&&m.hp>0&&m.mapId===c.mapId&&fieldMvpAllows(m,c));
    if(!target)return {error:'Choose a living enemy on this field.'};
  }else if(aim==='ally'){
    if(typeof allyId!=='string')return {error:'Choose an eligible ally.'};
    target=partyMembers(s,c).find(v=>v.id===allyId&&v.mapId===c.mapId);
    if(def.shape==='revive'){
      if(!target||target===c||target.hp>0)return {error:'Choose a fallen party member.'};
    }else if(def.id==='devotion'||def.id==='so_striking'){
      if(!target||target===c||!active(target)||target.order==='retreat')return {error:'Choose another living party member.'};
    }else if(def.renewal?.allySp){
      if(!target||target===c||!active(target)||target.sp>=stats(target).sp)return {error:'Choose an ally who needs SP.'};
    }else if(!target||!active(target)||target.hp>=stats(target).hp)return {error:'Choose a living ally that is missing HP.'};
  }else{
    if(!point(where,c.mapId)||!onFloor(c.mapId,where))return {error:'Choose walkable ground for this skill.'};
    target={x:where.x,y:where.y,mapId:c.mapId};
  }
  const reach=aim==='ally'?allySkillReach(c,def):skillReach(st,def,c);
  if(distance(c,target)>reach+1e-6)return {error:'Target is out of range.'};
  if(!onFloor(c.mapId,target)||!sameFloorRoom(c.mapId,c,target)||!clearFloorLine(c.mapId,c,target))
    return {error:'There is no clear line to the target.'};
  if(aim==='ground'){
    const result=manualGroundEffect(s,c,def,target,st);
    return result.error?result:{target,groundEffect:result};
  }
  return {target};
}

// Pure targeting query shared by the isolated preview and the existing cast validator.
export function manualGroundReviewTarget(s,c,id,where){
  const error=manualSkillReadyError(s,c,id,c?.mapId);
  if(error)return {error};
  const def=SKILLS[id];
  if(manualSkillAim(c,id)!=='ground')return {error:'Choose a ground spell.'};
  const st=stats(c);
  const check=manualAimError(s,c,def,'ground',{point:where},st);
  if(check.error)return check;
  const condition=renewalReadyError(s,c,def,check.target);
  if(condition)return {error:condition};
  return check.groundEffect;
}
export function manualGroundReviewStyle(id){
  const def=SKILLS[id];
  if(groundMovement.has(id)||groundPlacements.has(id))return {kind:'point',radius:0};
  if(groundHelp.has(id))return {kind:'support',radius:def.radius};
  if(id==='ranger_detonator')return {kind:'attack',radius:2.9};
  return {kind:'attack',radius:groundEnemyRequired.has(id)?def.radius:(def?.radius||2.6)+.4};
}
const groundMovement=new Set(['ranger_warg_dash','sc_dimensional_door']);
const groundHelp=new Set(['so_warmer','epiclesis','cultivate_plant']);
const groundPlacements=new Set(['cluster_bomb','thorn_trap']);
const groundEnemyRequired=new Set(['so_vacuum','gen_illusion_doping','gx_poison_smoke','deep_sleep_lullaby']);
function groundEligibleMonsters(s,c,def,point){
  const poison=def.id==='gx_poison_smoke';
  return s.maps[c.mapId].monsters.filter(m=>m.hp>0&&ordinaryCombatTarget(m)&&
    (['so_vacuum','gen_illusion_doping'].includes(def.id)||fieldMvpAllows(m,c))&&distance(point,m)<=def.radius&&sameFloorRoom(c.mapId,point,m)&&clearFloorLine(c.mapId,point,m)&&
    !(poison&&m.statuses?.poison?.remaining>0)).sort((a,b)=>distance(a,point)-distance(b,point)).slice(0,poison?4:3);
}
function selectedArmedTrap(s,c,def,point,st){
  return rangerTraps(s).filter(t=>t.owner===c.id&&t.mapId===c.mapId&&t.armed<=s.time&&t.expires>s.time&&
      distance(t,point)<=def.radius&&distance(c,t)<=skillReach(st,def,c)&&sameFloorRoom(c.mapId,c,t)&&clearFloorLine(c.mapId,c,t))
      .sort((a,b)=>distance(a,point)-distance(b,point))[0];
}
function manualGroundEffect(s,c,def,point,st){
  const id=def.id,style=manualGroundReviewStyle(id);
  if(groundMovement.has(id))
    return distance(c,point)<(id==='ranger_warg_dash'?.5:.4)?{error:'Choose a destination farther away.'}:{...style,point,ids:[]};
  if(id==='ranger_detonator'){
    const trap=selectedArmedTrap(s,c,def,point,st);
    if(!trap)return {error:'Choose one of your armed traps.'};
    const ids=clusterBombCandidates(s,c,trap,false).sort((a,b)=>distance(trap,a)-distance(trap,b)).slice(0,AREA_TARGETS).map(m=>m.id);
    return {...style,point:{x:trap.x,y:trap.y},ids};
  }
  if(groundHelp.has(id)){
    if(id==='so_warmer'&&supportTimed(c,id))return {error:'Warmer is already active.'};
    const allies=supportAllies(s,c,point,def.radius,{fallen:id==='epiclesis'}).filter(a=>id==='epiclesis'||a.order!=='retreat');
    return {...style,point,ids:[],allyIds:allies.map(a=>a.id)};
  }
  if(groundPlacements.has(id))return {...style,point,ids:[]};
  if(groundEnemyRequired.has(id)){
    const targets=groundEligibleMonsters(s,c,def,point);
    if(!targets.length)return {error:'No eligible enemy in the selected area.'};
    return {...style,point,ids:targets.map(m=>m.id)};
  }
  return {...style,point,ids:skillVictims(s,c,def,point,skillReach(st,def,c),{ground:point},learnedRank(c,id)).map(v=>v.id)};
}

function castingCue(c,def,duration){
  if(expandedVerifiedSkills[def.id]?.stage!=='start')return {pendingCast:c.id};
  const life=Math.max(1.1,duration+.35);
  return {pendingCast:c.id,sound:def.id,catalogAudioPhase:'start',life,life0:life,
    ...(['strike','area','ground'].includes(def.shape)?{attackAudioActorId:c.id}:{})};
}

function resolveManualSkill(s,c,order,schedule=true) {
  const {skillId:id,mapId}=order,blocked=manualSkillReadyError(s,c,id,mapId);
  if(blocked)return blocked;
  const st=stats(c),def=SKILLS[id],rank=learnedRank(c,id),aim=manualSkillAim(c,id);
  const {error,target}=manualAimError(s,c,def,aim,order,st);
  if(error)return error;
  const condition=renewalReadyError(s,c,def,target);
  if(condition)return condition;
  const duration=Math.max((def.cast||0)*(1-st.castCutPct/100),st.castTime||0)*normalSkillCastFactor(st.ordinary,id);
  if(schedule&&duration>1e-6){
    if(target&&distance(c,target)>1e-6)face(c,target);
    c.cast={kind:'manual-skill',mapId,skillId:id,skill:def.name,remaining:duration,total:duration,
      targetId:aim==='enemy'?target.id:null,
      ...(aim==='ally'?{allyId:target.id}:aim==='ground'?{point:{x:target.x,y:target.y}}:{})};
    c.stance='idle';
    effect(s,mapId,c.x,c.y,'Casting '+def.name,'cast',def.fx,castingCue(c,def,duration));
    return null;
  }
  if(!castSkillDef(s,c,st,def,rank,aim==='enemy'?target:null,true,null,
    {ground:aim==='ground'?target:null,ally:aim==='ally'?target:null}))
    return 'The skill could not resolve on that target.';
  if(target&&distance(c,target)>1e-6)face(c,target);
  return null;
}

function supportAllies(s,c,point,radius,{fallen=false}={}){
  return partyMembers(s,c).filter(v=>v.mapId===c.mapId&&(fallen||active(v))&&
    distance(v,point)<=radius&&sameFloorRoom(c.mapId,point,v)&&clearFloorLine(c.mapId,point,v));
}
function supportChorus(s,c){
  return supportAllies(s,c,c,8).filter(v=>v!==c&&['minstrel','wanderer'].includes(v.job)).slice(0,2).length;
}
const mayLendMarionetteDex=(v,c,rank,manual)=>{
  if(v===c||v.order==='retreat')return false;
  const prior=supportTimed(v,'marionette_control');
  return !prior||rank*2>prior.dex||(manual&&rank*2===prior.dex);
};
const mayPlayMagicStrings=(v,rank,manual)=>{
  if(v.order==='retreat')return false;
  const prior=supportTimed(v,'magic_strings'),reduction=rank*.02;
  return !prior||reduction>prior.reduction||(manual&&reduction===prior.reduction);
};
const coatingRecipients=(s,c,def,rank,manual)=>supportAllies(s,c,c,def.radius).filter(v=>{
  if(v.order==='retreat')return false;
  const prior=supportTimed(v,def.id);
  if(prior&&(prior.reduction>rank*.02||(!manual&&prior.reduction===rank*.02)))return false;
  return manual||s.maps[c.mapId]?.monsters.some(m=>m.hp>0&&fieldMvpAllows(m,v)&&
    mobProfile(m,MONSTERS[m.kind],MAPS[c.mapId]).ranged&&
    distance(v,m)<=Math.max(3.5,MONSTERS[m.kind]?.range||0)+1.5&&
    sameFloorRoom(c.mapId,v,m)&&clearFloorLine(c.mapId,v,m));
});
function songRecipients(s,c,def,rank,manual){
  const bonus=performerSongBonus(def.id,rank);
  return supportAllies(s,c,c,def.radius).filter(v=>{
    if(!manual&&def.id==='song_of_mana'&&v.sp>=stats(v).sp*.82)return false;
    if(!manual&&def.id==='lover_symphony'&&!s.maps[c.mapId]?.monsters.some(m=>
      m.hp>0&&m.isFieldMvp&&MAGIC_MVP_PATTERNS.has(m.kind)&&m.mvpParticipants?.includes(v.id)&&sameFloorRoom(c.mapId,m,v)))return false;
    const current=supportTimed(v,def.id);
    return v.order!=='retreat'&&(!current||bonus>current.bonus||(manual&&bonus===current.bonus));
  });
}
function castLaterSong(s,c,def,rank,cost,manual,direct){
  const allies=songRecipients(s,c,def,rank,manual);
  if(!allies.length)return false;
  for(const ally of allies){
    setSupportTimed(ally,def.id,{remaining:12,bonus:performerSongBonus(def.id,rank)});
    recordSupport(s,c,ally);
    if(ally!==c)effect(s,c.mapId,ally.x,ally.y,def.name,'skill',def.fx,QUIET_SKILL_FX);
  }
  finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
}
function applyUniqueSupportBuff(s,c,def,rank,cost,manual,direct){
  const selective=def.id==='marionette_control'||def.id==='magic_strings'||def.id==='full_chemical_protection';
  const allies=def.id==='duple_light'?[c]:def.id==='full_chemical_protection'?coatingRecipients(s,c,def,rank,manual):supportAllies(s,c,c,def.radius).filter(v=>
    def.id==='marionette_control'?mayLendMarionetteDex(v,c,rank,manual):
    def.id==='magic_strings'?mayPlayMagicStrings(v,rank,manual):true);
  if(!allies.length||(!manual&&!selective&&allies.every(v=>supportTimed(v,def.id))))return false;
  for(const ally of allies){
    if(!manual&&!selective&&supportTimed(ally,def.id))continue;
    if(def.id==='duple_light')setSupportTimed(ally,def.id,{remaining:22+rank*1.5,rank,magic:false});
    if(['sn_blessing','maximize_power'].includes(def.id)){
      const attack=skillValue(def,rank),prior=supportTimed(ally,def.id);
      if(prior?.attack>attack)continue;
      setSupportTimed(ally,def.id,{remaining:8+rank*2,attack});
    }
    if(def.id==='angelus'||def.id==='assumptio'){
      const defense=skillValue(def,rank),prior=supportTimed(ally,def.id);
      if(!prior||prior.defense<=defense)setSupportTimed(ally,def.id,{remaining:10+rank*2,defense});
      effect(s,c.mapId,ally.x,ally.y,'+DEF','skill',def.fx,QUIET_SKILL_FX);
    }
    if(def.id==='full_chemical_protection'){
      const reduction=rank*.02,prior=supportTimed(ally,def.id);
      if(!prior||prior.reduction<=reduction)setSupportTimed(ally,def.id,{remaining:12,reduction});
    }
    if(def.id==='magic_strings'){
      setSupportTimed(ally,def.id,{remaining:12,reduction:rank*.02});
    }
    if(def.id==='marionette_control'){
      setSupportTimed(ally,def.id,{remaining:12,dex:rank*2});
    }
    if(def.id==='swing_dance'){
      const haste=.06+rank*.022,prior=supportTimed(ally,def.id);
      if(!prior||prior.haste<=haste)setSupportTimed(ally,def.id,{remaining:12+rank*1.5,haste});
    }
    if(def.id==='praefatio'){
      const hp=Math.max(life(ally,1),vitalityAmount(ally,stats(ally).hp*(.07+rank*.013)));
      const old=supportTimed(ally,def.id);
      if(!old||old.hp<=hp)setSupportTimed(ally,def.id,{remaining:18+rank,hp,hits:2+rank});
    }
    recordSupport(s,c,ally);
    if(ally!==c)effect(s,c.mapId,ally.x,ally.y,def.name,'skill',def.fx,QUIET_SKILL_FX);
  }
  finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
}
function castEpiclesis(s,c,def,rank,cost,direct){
  const point=direct?.ground??{x:c.x,y:c.y};
  if(!direct&&!supportAllies(s,c,point,def.radius,{fallen:true}).some(v=>v.hp<stats(v).hp*.72||v.sp<stats(v).sp*.4))return false;
  for(const ally of supportAllies(s,c,point,def.radius,{fallen:true})){
    if(ally.hp<=0&&ally!==c){restoreFallen(s,ally,'Epiclesis!');recordSupport(s,c,ally);}
  }
  setSupportTimed(c,'epiclesis',{remaining:10+rank*2,nextPulse:2,point,radius:def.radius,rank});
  finishCast(s,c,def,rank,cost,'attack',{impact:point,manualCatalog:!!direct});return true;
}
function pulseEpiclesis(s,c,dt){
  const spring=supportTimed(c,'epiclesis');if(!spring)return;
  spring.nextPulse-=dt;if(spring.nextPulse>1e-6)return;
  spring.nextPulse+=2;
  for(const ally of supportAllies(s,c,spring.point,spring.radius)){
    const st=stats(ally);
    const hp=Math.max(0,Math.min(st.hp-ally.hp,st.hp*(.015+spring.rank*.003)));
    const sp=Math.max(0,Math.min(st.sp-ally.sp,st.sp*(.012+spring.rank*.002)));
    ally.hp+=hp;ally.sp+=sp;
    if(hp>0||sp>0){
      recordSupport(s,c,ally);
      effect(s,c.mapId,ally.x,ally.y,hp>0?'+'+Math.round(hp):'+SP','heal');
    }
  }
}

// One cast of one skill, whatever its shape. Returns true when something landed.
const encoreSongs=new Set(['song_of_bravery','apple_of_idun','dance_of_vigour','focus_deadly','magic_strings','marionette_control','windmill_rush','song_of_mana','moonlight_serenade','lover_symphony','echo_song']);
const effectiveSkillCost=(c,def,rank)=>{
  const base=skillSpForJob(def,rank,c.job);
  const discount=['sl_estun','sl_eske','sl_esma'].includes(def.id)?supportTimed(c,'sl_kaina')?.discount||0:0;
  const encore=encoreSongs.has(def.id)?supportTimed(c,'performer_encore')?.discount||0:0;
  const music=['marionette_control','magic_strings','dance_of_vigour'].includes(def.id)?.02*learnedRank(c,'performer_breath_control'):0;
  return def.shape==='revive'?base:cardSpCost(cardBattleEffects(wornCards(c),highestCardStars(c)),Math.round(base*(1-Math.max(discount,encore,music))));
};

const clusterBombCandidates=(s,owner,trap,suspendCombat)=>s.maps[trap.mapId].monsters.filter(m=>m.hp>0&&
  (!suspendCombat||!m.isFieldMvp)&&fieldMvpAllows(m,owner)&&distance(trap,m)<=2.9&&
  sameFloorRoom(trap.mapId,trap,m)&&clearFloorLine(trap.mapId,trap,m));
function explodeClusterBomb(s,owner,trap,candidates){
  effect(s,trap.mapId,trap.x,trap.y,'Cluster Bomb','skill','landMine',QUIET_SKILL_FX);
  candidates.sort((a,b)=>distance(trap,a)-distance(trap,b));
  for(const m of candidates.slice(0,AREA_TARGETS))
    damage(s,owner,m,trap.power,2.9,'skill-hit',{origin:trap,skillId:'cluster_bomb'});
}

function plantRecoveryPad(s,c,def,rank,cost,direct){
  const point=direct?.ground??{x:c.x,y:c.y};
  if(!direct&&(supportTimed(c,def.id)||!supportAllies(s,c,point,def.radius).some(v=>v.hp<stats(v).hp*.8)))return false;
  setSupportTimed(c,def.id,{remaining:10+1e-5,next:2,point,rank,radius:def.radius});
  finishCast(s,c,def,rank,cost,'idle',{impact:point,manualCatalog:!!direct});return true;
}
function pulseRecoveryPad(s,c,dt){
  if(c.order==='retreat')return;
  for(const id of ['cultivate_plant','so_warmer']){
    const pad=supportTimed(c,id);
    if(!pad)continue;
    pad.next-=dt;
    if(pad.next>1e-6)continue;
    pad.next+=2;
    for(const ally of supportAllies(s,c,pad.point,pad.radius)){
      if(ally.order==='retreat')continue;
      const max=stats(ally).hp;
      const gain=Math.min(max-ally.hp,max*(id==='so_warmer'?.014+.005*pad.rank:.008+.0016*pad.rank));
      if(gain<=0)continue;
      ally.hp+=gain;
      recordSupport(s,c,ally);
      effect(s,c.mapId,ally.x,ally.y,'+'+Math.round(gain),'heal');
    }
  }
}
function pulseRenovatio(s,c,dt){
  const hot=supportTimed(c,'ab_renovatio');
  if(!hot||c.order==='retreat')return;
  const source=s.characters.find(v=>v.id===hot.source&&v.hp>0&&v.mapId===c.mapId);
  if(!source){hot.remaining=0;return;}
  hot.next-=dt;
  if(hot.next>1e-6)return;
  hot.next+=2;
  const max=stats(c).hp;
  const amount=Math.min(max-c.hp,max*(.014+.005*hot.rank));
  if(amount<=0)return;
  c.hp+=amount;recordSupport(s,source,c);
  effect(s,c.mapId,c.x,c.y,'+'+Math.round(amount),'heal');
}
function devotionConnected(s,ally){
  const link=supportTimed(ally,'devotion');
  if(!link||!active(ally)||ally.order==='retreat')return null;
  const guardian=partyMembers(s,ally).find(c=>c.id===link.guardianId&&c!==ally);
  return guardian&&active(guardian)&&guardian.order!=='retreat'&&guardian.mapId===ally.mapId&&
    learnedRank(guardian,'devotion')>0&&distance(guardian,ally)<=link.radius&&sameFloorRoom(ally.mapId,guardian,ally)&&clearFloorLine(ally.mapId,guardian,ally)
    ?{guardian,link}:null;
}
function devotionTarget(s,c,def,manual,preferred=null){
  if(c.order==='retreat'||(!manual&&s.characters.some(v=>devotionConnected(s,v)?.guardian===c)))return null;
  const eligible=partyMembers(s,c).filter(v=>{
    if(v===c||!active(v)||v.order==='retreat'||v.mapId!==c.mapId||distance(c,v)>def.radius||
       !sameFloorRoom(c.mapId,c,v)||!clearFloorLine(c.mapId,c,v))return false;
    const prior=devotionConnected(s,v);
    return !prior||prior.guardian===c;
  });
  return preferred?eligible.find(v=>v===preferred):eligible.sort((a,b)=>a.hp/stats(a).hp-b.hp/stats(b).hp)[0];
}
function castDevotion(s,c,def,rank,cost,manual,direct){
  const ally=devotionTarget(s,c,def,manual,direct?.ally);
  if(!ally)return false;
  for(const v of s.characters){
    const prior=supportTimed(v,'devotion');
    if(v!==ally&&prior?.guardianId===c.id)prior.remaining=0;
  }
  setSupportTimed(ally,'devotion',{guardianId:c.id,remaining:8+rank+learnedRank(c,'pal_guardian_vow')*.6,radius:def.radius,fraction:.20+.06*Math.min(5,rank)});
  recordSupport(s,c,ally);
  finishCast(s,c,def,rank,cost,'idle',{presentationTarget:ally});
  return true;
}
// One hop, after the original target's shield. No damage is duplicated or
// discarded if the guardian has less HP than the intercepted amount.
function redirectDevotionHit(s,target,hit){
  if(hit<=0)return hit;
  const shared=devotionConnected(s,target);
  if(!shared)return hit;
  const {guardian,link}=shared;
  const paid=Math.min(guardian.hp,Math.floor(hit*link.fraction));
  if(paid<=0)return hit;
  guardian.hp-=paid;
  if(guardian.hp<=0)tickFieldRevive(s,guardian);
  else if(!stats(guardian).ordinary.stats.noCastCancel)interruptCast(s,guardian);
  effect(s,guardian.mapId,guardian.x,guardian.y,String(paid),'incoming');
  return hit-paid;
}
const selectedAutoStance=c=>autoBuffSlots(c).find(id=>SKILLS[id]?.renewal?.stance);
function autoStanceReady(c,def){
  const {stance,manualStanceSelection}=renewalState(c);
  const chosen=selectedAutoStance(c);
  return (!chosen||chosen===def.id)&&(!stance||chosen===def.id&&chosen!==manualStanceSelection&&stance.name!==def.renewal.stance);
}
const needsSkillDash = (c, def, target) => !!(def?.renewal?.dash && target && distance(c,target)>2.1);
const autoSkillWouldMove = (c, def, target, manual) =>
  !manual && c.autoBattle?.standing && c.order !== 'focus' && needsSkillDash(c,def,target);
// Thanatos needs its established proactive party healing during patterns
// and seals. Ordinary farming still obeys the player-set HP threshold.
function catalogHealThreshold(c,st,id,manual){
  const legacyPriority=['highness_heal','hp_benediction'].includes(id)||st.build?.id==='priest-mace-battle';
  if(c.mapId===THANATOS_MAP_ID||c.mapId==='biolabs-3f')return !manual && legacyPriority ? .77 : 1;
  return autoCatalogHealThreshold({manual,legacyPriority,configured:effectiveTactics(c).healAt});
}

// A skill the rotation would fire right now from where the character already
// stands. `isRangedOpener` only recognises skills with an authored `def.reach`,
// which the compiled range registry does not set (it writes `def.range`), so
// most of the catalog - Fire Bolt, Bash, Double Strafe - never qualified as an
// opener and had to be walked into dagger range before it could be used.
//
// This is the decision the auto-battle actually wants: "can I hit the thing I
// am targeting from here, with a skill that is off cooldown?" Distance still
// has to be legal, because a skill is not a licence to shoot through a wall.
function readySkillInRange(s, c, st, target) {
  if (!target || target.hp <= 0 || target.mapId !== c.mapId) return null;
  if (!sameFloorRoom(c.mapId, c, target) || !clearFloorLine(c.mapId, c, target)) return null;
  const ready = nextReadyRotationSkill(s, c, st, target);
  if (!ready) return null;
  const reach = skillReach(st, ready.def, c);
  return reach != null && distance(c, target) <= reach ? ready : null;
}
function castSkillDef(s, c, st, def, rank, target, manual = false, costOverride = null, direct = null) {
  if(autoSkillWouldMove(c,def,target,manual))return false;
  if (!expandedWeaponReady(def,expandedWeaponKinds(c,GEAR_ITEMS)))return false;
  if (def.shape === 'revive') return castResurrection(s, c, def, direct?.ally);
  const map = s.maps[c.mapId];
  const cost = costOverride ?? effectiveSkillCost(c,def,rank);
  const aid=emergencySpCommit.get(c);
  const availableSp=aid?.id===def.id?Math.min(st.sp,c.sp+aid.potion.amount):c.sp;
  if (availableSp < cost || onCooldown(c, def.id) || (def.shape === 'buff' || def.shape === 'heal' || def.shape === 'summon' ? false : c.cast)) return false;
  if(rangerSkillError(c,def.id))return false;
  if(merchantSkillBlock(c,def.id))return false;
  if(def.id==='cart_boost'){
    if(!active(c)||c.cast||c.order==='retreat')return false;
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});
    return true;
  }
  if(def.id==='mado_repair'){
    const amount=Math.min(st.hp-c.hp,vitalityAmount(c,st.hp*skillValue(def,rank)));
    if(amount<=0)return false;
    c.hp+=amount;recordSupport(s,c,c);effect(s,c.mapId,c.x,c.y,'+'+amount,'heal','heal');
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});
    return true;
  }
  if(SELF_SWEEPS.has(def.id))target=selfSweepTarget(s,c,def,target);
  const rule=def.renewal, self=(rule?.origin||def.areaOrigin)==='self'||(manual&&!!direct&&MANUAL_CASTER_AREAS.has(def.id));
  if(renewalReadyError(s,c,def,target))return false;
  if(rule?.orb || rule?.imbue || rule?.personal || rule?.stance){
    const state=renewalState(c);
    if(rule.stance){
      if(!manual&&!autoStanceReady(c,def))return false;
      state.stance={name:rule.stance,rank};
      state.manualStanceSelection=manual?selectedAutoStance(c):undefined;
      state.fallingStars=null;
      state.trigger=null;
    }else if(rule.orb){
      if(!manual && state.orbs[rule.orb]>s.time+5)return false;
      state.orbs[rule.orb]=s.time+50+rank*10;
    }else if(rule.personal){
      if(rule.personal==='falling-stars'){
        if(!manual&&state.fallingStars?.until>s.time)return false;
        state.fallingStars={rank,until:s.time+13};
      }else if(rule.personal==='soul-collection'){
        if(!manual&&state.soul?.until>s.time+2)return false;
        const interval=8-rank*.45, cap=5+learnedRank(c,'sre_soul_energy_research')*3;
        state.soul={count:Math.min(cap,Math.max(state.soul?.count||0,3)),cap,interval,next:s.time+interval,until:s.time+26};
      }else if(rule.personal==='spheres'){
        if(!manual && state.spheres?.until>s.time && state.spheres.count>=3)return false;
        state.spheres={until:s.time+26,count:3+rank};
      }else{
        if(!manual && state.guard?.type===rule.personal && state.guard.until>s.time)return false;
        state.guard={type:rule.personal,until:s.time+(rule.personal==='prestige'?10:8),rank};
      }
    }else{
      if(!manual && state.imbue?.type===rule.imbue && state.imbue.until>s.time && state.imbue.hits>0)return false;
      state.imbue={type:rule.imbue,rank,until:s.time+(rule.imbue==='bolt'?14:20),hits:rule.imbue==='bolt'?Math.min(12,3+rank):Infinity};
    }
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});
    return true;
  }
  const centre = self ? c : direct?.ground || target || { x: c.x, y: c.y, mapId: c.mapId };
  if(rule?.allySp){
    const recipient=direct?.ally||partyMembers(s,c).filter(v=>v!==c&&active(v)&&v.mapId===c.mapId&&
      distance(c,v)<=allySkillReach(c,def)&&sameFloorRoom(c.mapId,c,v)&&clearFloorLine(c.mapId,c,v)&&v.sp<stats(v).sp*.67)
      .sort((a,b)=>a.sp/stats(a).sp-b.sp/stats(b).sp)[0];
    if(!recipient)return false;
    const transfer=def.id==='professor_spirit_transfer';
    const amount=Math.min(stats(recipient).sp-recipient.sp,transfer
      ? Math.min(cost,30+rank*2)
      : Math.round(stats(recipient).sp*(.10+rank*.035)));
    if(!(amount>0))return false;
    if(rule.spendSoul)renewalState(c).soul.count-=rule.spendSoul;
    if(rule.hpCost)c.hp-=renewalHpPayment(c,st.hp,rule.hpCost);
    recipient.sp+=amount;
    recordSupport(s,c,recipient);
    effect(s,c.mapId,recipient.x,recipient.y,'+'+amount+' SP','heal');
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct,presentationTarget:recipient});
    return true;
  }
  if(def.id==='gx_poisoning_weapon'){
    const prior=supportTimed(c,def.id);
    if(!manual&&prior?.charges>0)return false;
    setSupportTimed(c,def.id,{remaining:16,charges:3+Math.floor((rank-1)/3),potency:6+rank*2});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='gx_weapon_blocking'){
    if(!manual&&supportTimed(c,def.id))return false;
    setSupportTimed(c,def.id,{remaining:12,chance:.05+.02*rank});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='sc_shadow_spell'){
    const prior=supportTimed(c,def.id);
    if(!manual&&prior?.charges>0)return false;
    setSupportTimed(c,def.id,{remaining:18,chain:0,charges:3,factor:.25+rank*.023});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='whitesmith_cart_boost'||def.id==='maximum_power_thrust'){
    const prior=supportTimed(c,def.id);
    if(!manual&&(def.id==='whitesmith_cart_boost'?prior?.remaining>0:prior?.charges>0))return false;
    setSupportTimed(c,def.id,def.id==='whitesmith_cart_boost'?{remaining:14,speed:.08+rank*.02,power:.10+rank*.02,charged:true}:
      {remaining:16,charges:2+Math.floor((rank-1)/3),power:.10+rank*.02});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='stalker_chase_walk'||def.id==='counter_instinct'){
    const prior=supportTimed(c,def.id);
    if(!manual&&(def.id==='stalker_chase_walk'?prior?.opening:prior?.hits>0))return false;
    setSupportTimed(c,def.id,def.id==='stalker_chase_walk'?{remaining:10,opening:true,speed:.10+rank*.02}:
      {remaining:10,hits:Math.min(3,1+Math.floor((rank-1)/3)),reduction:.10+rank*.02});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='champion_zen'){
    const state=renewalState(c),prior=state.championZen;
    if(!manual&&prior?.until>s.time&&prior.charges>0)return false;
    state.championZen={until:s.time+32,charges:2+Math.floor((rank-1)/3),bonus:.12+rank*.02};
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='sc_dimensional_door'){
    const point=direct?.ground;
    if(!manual||!point||distance(c,point)<.4||distance(c,point)>skillReach(st,def,c)||
       !onFloor(c.mapId,point)||!sameFloorRoom(c.mapId,c,point)||!clearFloorLine(c.mapId,c,point))return false;
    c.x=point.x;c.y=point.y;manualRoutes.delete(c);
    finishCast(s,c,def,rank,cost,'idle',{impact:point,manualCatalog:true});return true;
  }
  if(laterPerformerSongs.has(def.id))return castLaterSong(s,c,def,rank,cost,manual,direct);
  if(def.id==='devotion')return castDevotion(s,c,def,rank,cost,manual,direct);
  if(def.id==='cultivate_plant')return plantRecoveryPad(s,c,def,rank,cost,direct);
  if(def.id==='ninja_sixteenth_night'){
    const reduction=.04+rank*.02;
    if(!manual&&(supportTimed(c,def.id)||supportTimed(c,'magic_strings')?.reduction>=reduction))return false;
    setSupportTimed(c,def.id,{remaining:12,reduction});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='performer_encore'){
    if(!manual||!direct||supportTimed(c,def.id))return false;
    setSupportTimed(c,def.id,{remaining:10,discount:.15+rank*.02});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:true});return true;
  }
  if(def.id==='sl_kaina'){
    if(!manual&&supportTimed(c,def.id))return false;
    setSupportTimed(c,def.id,{remaining:15,discount:.10+rank*.02});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='professor_spirit_ward'){
    if(!manual&&supportTimed(c,def.id))return false;
    setSupportTimed(c,def.id,{remaining:12,defense:skillValue(def,rank)});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='mystical_amplification'){
    if(!manual&&supportTimed(c,def.id))return false;
    setSupportTimed(c,def.id,{remaining:12,bonus:skillValue(def,rank)});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='rg_piety'){
    if(!manual)return false;
    const bonus=.035+rank*.009;
    const allies=supportAllies(s,c,c,def.radius).filter(v=>v.order!=='retreat'&&(supportTimed(v,def.id)?.bonus??0)<=bonus);
    if(!allies.length)return false;
    for(const ally of allies)setSupportTimed(ally,def.id,{remaining:12,bonus});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});return true;
  }
  if(def.id==='ab_oratio'){
    if(!manual||!direct)return false;
    const foes=map.monsters.filter(m=>m.hp>0&&ordinaryCombatTarget(m)&&distance(c,m)<=def.radius&&
      sameFloorRoom(c.mapId,c,m)&&clearFloorLine(c.mapId,c,m))
      .sort((a,b)=>distance(c,a)-distance(c,b)).slice(0,3);
    if(!foes.length)return false;
    for(const m of foes)applyStatus(s,c,m,'oratio',4+rank*.35,.05+rank*.01);
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:true});return true;
  }
  if(def.id==='ab_renovatio'){
    const allies=healCandidates(s,c,def,true).filter(v=>v.order!=='retreat'&&v.hp<stats(v).hp*(manual?1:.78)&&
      (supportTimed(v,def.id)?.rank??0)<rank);
    const ally=direct?.ally?allies.find(v=>v===direct.ally):allies.sort((a,b)=>a.hp/stats(a).hp-b.hp/stats(b).hp)[0];
    if(!ally)return false;
    setSupportTimed(ally,def.id,{remaining:10+1e-5,rank,source:c.id,next:2});
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct,presentationTarget:ally});return true;
  }
  if(def.id==='so_striking'){
    const attack=skillValue(def,rank);
    const allies=supportAllies(s,c,c,def.radius).filter(v=>v!==c&&v.order!=='retreat'&&
      Math.max(v.buffAtk||0,supportTimed(v,'sn_blessing')?.attack||0,supportTimed(v,'maximize_power')?.attack||0)<attack&&
      ((supportTimed(v,def.id)?.attack??-1)<attack||(manual&&supportTimed(v,def.id)?.attack===attack)));
    const ally=direct?.ally?allies.find(v=>v===direct.ally):allies.sort((a,b)=>stats(b).atk-stats(a).atk)[0];
    if(!ally)return false;
    setSupportTimed(ally,def.id,{remaining:13+rank*.4,attack});
    recordSupport(s,c,ally);
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct,presentationTarget:ally});return true;
  }
  if(def.id==='so_vacuum'||def.id==='gen_illusion_doping'){
    if(!manual||!direct?.ground)return false;
    const {ground}=direct;
    const pinned=groundEligibleMonsters(s,c,def,ground);
    if(!pinned.length)return false;
    for(const m of pinned)applyStatus(s,c,m,def.id==='so_vacuum'?'immobilize':'blind',1.5+rank*.35);
    finishCast(s,c,def,rank,cost,'idle',{impact:ground,manualCatalog:true});return true;
  }
  if(def.id==='so_warmer'){
    if(!manual||!direct?.ground||supportTimed(c,def.id))return false;
    setSupportTimed(c,def.id,{remaining:10+1e-5,next:2,point:direct.ground,rank,radius:def.radius});
    finishCast(s,c,def,rank,cost,'idle',{impact:direct.ground,manualCatalog:true});return true;
  }
  if(def.id==='epiclesis')return castEpiclesis(s,c,def,rank,cost,direct);
  if(['duple_light','praefatio','swing_dance','angelus','assumptio','marionette_control','magic_strings','full_chemical_protection','sn_blessing','maximize_power'].includes(def.id))return applyUniqueSupportBuff(s,c,def,rank,cost,manual,direct);
  if(def.id==='gloomy_day'){
    if(!target||target.mapId!==c.mapId||target.hp<=0||!fieldMvpAllows(target,c)||distance(c,target)>skillReach(st,def,c)||
      !sameFloorRoom(c.mapId,c,target)||!clearFloorLine(c.mapId,c,target))return false;
    applyStatus(s,c,target,'gloomyDay',5+rank,Math.min(.35,.10+rank*.04));
    finishCast(s,c,def,rank,cost,'attack',{impact:target,manualCatalog:!!direct});return true;
  }
  if(def.id==='warg_mastery'){
    if(!manual&&(wargPresent(c)||c.wargSummoned===false))return false;
    c.wargSummoned=!wargPresent(c);
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});
    effect(s,c.mapId,c.x,c.y,c.wargSummoned?'Warg called':'Warg dismissed','status');
    return true;
  }
  if(def.id==='unlimit'){
    const enemy=target||map.monsters.find(m=>m.id===c.targetId&&m.hp>0);
    if(c.rangerUnlimit>0||(!manual&&(!enemy||enemy.hp<=0||distance(c,enemy)>st.range||
      !fieldMvpAllows(enemy,c)||!sameFloorRoom(c.mapId,c,enemy)||!clearFloorLine(c.mapId,c,enemy))))return false;
    c.rangerUnlimit=12;
    finishCast(s,c,def,rank,cost,'idle',{manualCatalog:!!direct});
    return true;
  }
  if(def.id==='ranger_warg_dash'){
    if(!manual||!direct?.ground||distance(c,direct.ground)<.5||!clearFloorLine(c.mapId,c,direct.ground))return false;
    const end=direct.ground;
    c.x=end.x;c.y=end.y;manualRoutes.delete(c);
    finishCast(s,c,def,rank,cost,'idle',{impact:end,manualCatalog:true});return true;
  }
  if(def.id==='ranger_detonator'){
    if(!manual||!direct?.ground)return false;
    const point=direct.ground;
    const trap=selectedArmedTrap(s,c,def,point,st);
    if(!trap)return false;
    explodeClusterBomb(s,c,trap,clusterBombCandidates(s,c,trap,false));
    stepRangerTraps(s,v=>v!==trap);
    finishCast(s,c,def,rank,cost,'attack',{impact:trap,manualCatalog:true,fxOverride:null});return true;
  }
  if(def.id==='cluster_bomb'){
    if((!direct?.ground&&!target)||distance(c,centre)>skillReach(st,def,c)||!onFloor(c.mapId,centre)||
       !sameFloorRoom(c.mapId,c,centre)||!clearFloorLine(c.mapId,c,centre))return false;
    const power=st.atk*skillValue(def,rank)+st.skillBonus+st.skillPower+trapTraining(c)*9;
    if(!placeRangerTrap(s,c,centre,rank,power))return false;
    finishCast(s,c,def,rank,cost,'attack',{impact:centre,manualCatalog:!!direct,fxOverride:null});
    return true;
  }
  if (def.shape === 'heal') {
    const allies = direct?.ally?[direct.ally]:healCandidates(s,c,def,!!direct);
    const threshold=catalogHealThreshold(c,st,def.id,manual);
    const wounded = allies.filter(v => v.hp < stats(v).hp*threshold).sort((a, b) => a.hp / stats(a).hp - b.hp / stats(b).hp);
    // Acolyte-tier healing is single-target; promoted healers mend the party.
    const tier = JOBS[c.job]?.tier || 'novice';
    const wholeParty = ['sanctuary', 'high_sanctuary', 'coluceo_heal', 'apple_of_idun'].includes(def.id) || (['second', 'transcendent', 'third', 'expandedSecond', 'expandedThird'].includes(tier));
    const recipients = wholeParty && !['highness_heal','hp_benediction'].includes(def.id) ? wounded : wounded.slice(0, 1);
    if (!recipients.length) return false;
    for (const ally of recipients) {
      const amount = Math.min(stats(ally).hp - ally.hp, stats(ally).healingReceivedMultiplier * life(ally,(skillValue(def, rank) + c.level * 4 + (def.id==='first_aid'?st.skillBonus:st.healStatBonus) + st.skillPower) * st.healingMultiplier * (def.id==='potion_pitcher'?1+.02*learnedRank(c,'al_potion_craft'):1) * (['hp_benediction','high_sanctuary'].includes(def.id)?1+.02*learnedRank(c,'hp_mercy'):1) * (ally.id!==c.id?1+Math.min(.3,(st.ordinary.stats.healPct||0)/100):1)));
      ally.hp += amount;
      if (amount > 0) recordSupport(s, c, ally);
      effect(s, c.mapId, ally.x, ally.y, '+' + Math.round(amount), 'heal', def.id==='first_aid'?null:def.fx);
    }
    finishCast(s, c, def, rank, cost, def.id==='first_aid'?'idle':'attack', {manualCatalog:!!direct,presentationTarget:recipients[0]});
    return true;
  }
  if (def.shape === 'buff' || def.shape === 'summon') {
    const allies = (combatJob(c.job) === 'novice' ? [c] : partyMembers(s, c))
      .filter(v => active(v) && v.mapId === c.mapId && distance(v, c) <= (def.radius || 4) && sameFloorRoom(c.mapId,c,v));
    if (!allies.length) return false;
    // Automatic casts refresh per distinct buff skill instead of spamming every cooldown.
    if (!manual && allies.every(v => hasSkillBuffActive(v, def.id, s.time))) return false;
    const duration = Math.min(60, 8 + rank * 2);
    const bonus = Math.min(0.5, skillValue(def, rank));
    for (const ally of allies) {
      const rec = activeBuffMap.get(ally) || {};
      rec[def.id] = {until:s.time + duration,attack:bonus};
      activeBuffMap.set(ally, rec);
      ally.buffTimer = Math.min(60, Math.max(ally.buffTimer || 0, duration));
      ally.buffAtk = Math.min(0.5, Math.max(ally.buffAtk || 0, bonus));
      recordSupport(s, c, ally);
      effect(s, c.mapId, ally.x, ally.y, '+ATK', 'skill', def.fx);
    }
    if (def.shape === 'summon' && def.summon) {
      c.summon = { kind: def.summon, remaining: SUMMON_LIFETIME, power: 0.3 + rank * 0.06 };
      effect(s, c.mapId, c.x, c.y, 'Summoned!', 'skill', def.fx, QUIET_SKILL_FX);
    }
    finishCast(s, c, def, rank, cost, 'idle', {manualCatalog:!!direct});
    return true;
  }
  if (!self && !direct?.ground && (!target || target.mapId !== c.mapId || target.hp <= 0 || !sameFloorRoom(c.mapId,c,target))) return false;
  if(wargSkill(def.id)&&!clearFloorLine(c.mapId,c,target))return false;
  if((def.areaSight||rule&&!self) && !clearFloorLine(c.mapId,c,centre))return false;
  if (!SELF_SWEEPS.has(def.id)&&distance(c, centre) > skillReach(st,def,c) + (direct?1e-6:0)) return false;
  if(TARGET_AOE_SUPPORT.has(def.id)&&!clearFloorLine(c.mapId,c,centre))return false;
  // Record authored visual delivery points before movement or knockback.
  const contactFx=['gun_dust','axe_boomerang','sr_knuckle_arrow'].includes(def.id)?
    {x:centre.x,y:centre.y}:null;
  const startFx=def.id==='sr_knuckle_arrow'?{x:c.x,y:c.y}:null;
  const authoredOrigin=rule?.origin||def.areaOrigin;
  const centeredFx=!direct?.ground&&def.shape==='area'&&!TARGET_SPLASHES.has(def.id)&&!TARGET_AOE_SUPPORT.has(def.id)&&
    (SELF_SWEEPS.has(def.id)||authoredOrigin==='self'||(!authoredOrigin&&def.cells===0));
  const aimFx=centeredFx&&target&&target!==c?{x:target.x,y:target.y}:null;
  if(needsSkillDash(c,def,centre)){
    const d=distance(c,centre), step=d-1.65;
    const end={x:c.x+(centre.x-c.x)*step/d,y:c.y+(centre.y-c.y)*step/d};
    if(!onFloor(c.mapId,end)||!sameFloorRoom(c.mapId,c,end)||!clearFloorLine(c.mapId,c,end))return false;
    c.x=end.x;c.y=end.y;
  }
  if((TARGET_SPLASHES.has(def.id)||SHOP_SKILLS.has(def.id)&&!SELF_SWEEPS.has(def.id))&&!clearFloorLine(c.mapId,c,centre))return false;
  if(def.id==='gx_poison_smoke'){
    const ready=supportTimed(c,'gx_poisoning_weapon');
    if(!manual||!direct?.ground||!(ready?.charges>0))return false;
    const targets=groundEligibleMonsters(s,c,def,centre);
    if(!targets.length)return false;
    ready.charges--;
    for(const m of targets)applyStatus(s,c,m,'poison',3+.2*rank,ready.potency);
    finishCast(s,c,def,rank,cost,'attack',{impact:centre,manualCatalog:!!direct});return true;
  }
  if(def.id==='deep_sleep_lullaby'){
    if(!manual||!direct?.ground)return false;
    const targets=groundEligibleMonsters(s,c,def,centre);
    if(!targets.length)return false;
    for(const m of targets){
      sleepingEnemies.set(m,s.time+1.8+.22*rank);
      effect(s,c.mapId,m.x,m.y,'Asleep','status');
    }
    finishCast(s,c,def,rank,cost,'idle',{impact:centre,manualCatalog:!!direct});return true;
  }
  if(def.id==='sc_deadly_infection'){
    const source=target?.statuses?.poison;
    if(!(source?.remaining>0))return false;
    const victims=map.monsters.filter(m=>m!==target&&m.hp>0&&ordinaryCombatTarget(m)&&fieldMvpAllows(m,c)&&
      distance(m,target)<=def.radius&&sameFloorRoom(c.mapId,m,target)&&clearFloorLine(c.mapId,target,m)&&
      !(m.statuses?.poison?.remaining>0)).slice(0,AREA_TARGETS);
    if(!victims.length)return false;
    for(const m of victims)applyStatus(s,c,m,'poison',Math.min(source.remaining,2+rank*.35),Math.min(Math.max(1,source.potency||0),Math.max(1,Math.round(st.matk*.08+rank*3))));
    finishCast(s,c,def,rank,cost,'attack',{impact:target,manualCatalog:!!direct,presentationTarget:target});
    return true;
  }
  if(def.id==='thorn_trap'||def.id==='spore_explosion'){
    if(!onFloor(c.mapId,centre)||def.id==='spore_explosion'&&(!target||!fieldMvpAllows(target,c)))return false;
    queueAlchemicalField(s,c,def,rank,centre);
    finishCast(s,c,def,rank,cost,'attack',{impact:centre,manualCatalog:!!direct});
    return true;
  }
  const victims = skillVictims(s, c, def, centre, skillReach(st,def,c),direct,rank);
  if (!victims.length&&!direct?.ground) return false;
  const magicPower=skillUsesMagic(st,def,c);
  const power = magicPower ? st.matk : st.atk*kihopPhysicalFactor(s,c);
  const weapon=renewalWeapon(c);
  const crossTraining=weapon==='katar'&&['sonic_blow','meteor_assault_cross'].includes(def.id)?learnedRank(c,'ac_katar_technique'):
    weapon==='dagger'&&['soul_destroyer','ac_venom_splasher'].includes(def.id)?learnedRank(c,'ac_dagger_technique'):0;
  const rogueTraining=weapon==='bow'&&def.id==='rogue_double_strafe'?learnedRank(c,'rogue_bowcraft'):
    weapon==='dagger'&&['back_stab','raid','strip_armor'].includes(def.id)?learnedRank(c,'rogue_ambushcraft'):0;
  const guardTraining=weapon==='spear'&&['rg_banishing_point','rg_cannon_spear','rg_overbrand'].includes(def.id)?learnedRank(c,'rg_lance_discipline'):
    ['rg_shield_press','shield_spell'].includes(def.id)&&itemOfInstance(c.gear?.shield)?learnedRank(c,'rg_shield_discipline'):0;
  const spearForm=weapon==='spear'&&['spiral_pierce','brandish_spear'].includes(def.id)?learnedRank(c,'lk_spear_form'):0;
  const hits = def.id==='aimed_bolt'?aimedBoltStrikes(centre.kind,random(s)):SELF_SWEEPS.has(def.id)?def.hits: rule?.hitElements?.length || rule?.fixedHits ||
    (def.id==='metallic_sound'?2:rule?.daggerDouble&&renewalWeapon(c)==='dagger'?2:skillHits(def,rank,def.id==='napalm_vulcan'?5:def.maxRank));
  const remod=['cart_tornado','cart_cannon'].includes(def.id)?learnedRank(c,'cart_remodeling'):0;
  const cartRank=def.id==='cart_revolution'?Math.max(0,learnedRank(c,'pushcart')-1):0;
  const chorus=def.id==='great_echo'?supportChorus(s,c):0;
  const astralFocus=def.id==='star_mark'?1+.03*learnedRank(c,'sg_stellar_anger'):
     victims.length>=2&&['solar_wrath','sg_nova'].includes(def.id)?1+.02*learnedRank(c,'sg_solar_warmth'):1;
  // A taunt drags attention onto the caster, like Provoke in RO.
  if (def.shape === 'taunt') {
    for (const m of victims) { m.targetId = c.id; m.threatLock = rank + 1; markThanatosTaunt(s,c,m,rank); }
    applySkillStatus(s, c, def, victims[0], rank);
    finishCast(s, c, def, rank, cost, 'attack', {manualCatalog:!!direct});
    return true;
  }
  const championState=['glacier_fist','chain_crush_combo','raging_palm_strike'].includes(def.id)?renewalState(c):null;
  const zen=def.id==='raging_palm_strike'&&championState.championZen?.until>s.time&&championState.championZen.charges>0
    ?championState.championZen:null;
  const ram=def.id==='cart_termination'?supportTimed(c,'whitesmith_cart_boost'):null;
  if(def.id==='chain_combo')renewalState(c).monkCombo=null;
  if(def.id==='gx_counter_slash')renewalState(c).gxCounter=null;
  if(def.id==='sre_curse_explosion')renewalState(c).soulCurse=null;
  if(def.id==='sr_fallen_empire')renewalState(c).dragonCombo=null;
  if(def.id==='rl_dragon_tail')renewalState(c).crimsonMarker=null;
  const sniperMark=def.id==='focused_arrow_strike'?renewalState(c).sniperMark:null;
  const markedShot=sniperMark?.until>s.time&&sniperMark.target===target&&renewalWeapon(c)==='bow';
  const drainable=def.id==='gen_blood_sucker'&&ordinaryCombatTarget(target),beforeDrain=drainable?target.hp:0;
  let landed = 0;
  const sonicDamage=def.id==='sonic_blow'?{total:0}:null;
  const damageVolley=(hits>1||isDoubleStrafe(def.id))&&!sonicDamage?new Map():null;
  if(rule?.consumeOrbs)renewalState(c).orbs={};
  const cutterPower=rule?.spendCutter?1+renewalState(c).cutter.count*.14:1;
  if(rule?.spendSphere)renewalState(c).spheres.count-=rule.spendSphere;
  if(rule?.spendSoul)renewalState(c).soul.count-=rule.spendSoul;
  if(rule?.consumeTrigger)renewalState(c).trigger=null;
  if(rule?.hpCost)c.hp-=renewalHpPayment(c,st.hp,rule.hpCost);
  for (const m of victims) {
    let landedOnTarget=false;
    if(RANGER_ARCHERY_SKILLS.has(def.id)||RANGER_TRAP_SKILLS.has(def.id)||wargSkill(def.id)){
    let targetHits=0;
    for (let hit = 0; hit < hits; hit++) {
      if (m.hp <= 0) break;
      const rangerBonus=(wargSkill(def.id)?wargTeeth(c)*6:0)+(RANGER_TRAP_SKILLS.has(def.id)?trapTraining(c)*9:0);
      // Aimed Bolt's individual contacts are lighter than a full skill, preventing
      // each extra hit from repeating the entire build's skill bonus.
      const value = (def.id==='aimed_bolt'
        ? power*skillValue(def,rank)*.52+(st.skillBonus+st.skillPower)/hits
        : power * (skillValue(def, rank))*(1+.02*cartRank) * (hits > 1 ? 1 / Math.sqrt(hits) : 1) + st.skillBonus + st.skillPower + rangerBonus) * affinityMultiplier(def.element,m.kind);
      const ground=direct?.ground;
      const range=ground?(def.radius||2.6)+.4:skillImpactReach(st,def,c);
      const calibrated=['claymore_trap','land_mine'].includes(def.id)?1+.02*learnedRank(c,'sniper_trap_calibration'):1;
      const hitLanded=damage(s,c,m,value*calibrated*(markedShot?1+sniperMark.bonus:1),range,'skill-hit',{damageVolley,packetIndex:hit,skillId:def.id,magicPower,element:def.element,areaCount:def.shape==='area'||def.shape==='ground'?victims.length:0,...(ground?{origin:centre}:{})});
      if(!hitLanded){if(def.id==='aimed_bolt')continue;break;}
      landed++;targetHits++;
      if(wargSkill(def.id))cueWargLunge(c,m,s.time);
    }
    if (m.hp <= 0) continue;
    if(def.id==='warg_bite'){
      if(targetHits&&!m.isFieldMvp&&!m.isMiniBoss&&!(MAPS[c.mapId].boss&&MAPS[c.mapId].monster===m.kind))
        applyStatus(s,c,m,'immobilize',def.statusTime+.12*(rank-1)+.08*wargTeeth(c));
      continue; // A Warg Bite root does not stun or interrupt attacks.
    }
    } else {
    if(SHOP_SKILLS.has(def.id)){
    let victimHit=false;
    for (let hit = 0; hit < hits; hit++) {
      if (m.hp <= 0) break;
      const value = (power * (skillValue(def,rank)+remod*(def.id==='cart_tornado'?.08:.10)) * (hits > 1 ? 1 / Math.sqrt(hits) : 1) + st.skillBonus + st.skillPower) * affinityMultiplier(def.element, m.kind);
      const ground=direct?.ground, aimed=TARGET_SPLASHES.has(def.id),isSweep=SELF_SWEEPS.has(def.id);
      const origin=ground||aimed?centre:SHOP_SKILLS.has(def.id)?c:null;
      const reach=aimed||isSweep?def.radius:ground?(def.radius||2.6)+.4:
        SHOP_SKILLS.has(def.id)?skillReach(st,def,c):st.range+(def.radius||0);
      const bonusHit=remod*.009+(AXE_SKILLS.has(def.id)?learnedRank(c,'axe_mastery')*.005:0);
      if (!damage(s,c,m,value,reach,'skill-hit',{damageVolley,packetIndex:hit,magicPower,skillId:def.id,element:def.element,areaCount:def.shape==='area'||def.shape==='ground'?victims.length:0,...(origin?{origin,bonusHit}:{})})) {
        if(isSweep)continue;
        break;
      }
      landed++;victimHit=true;
    }
    if (m.hp <= 0||SHOP_SKILLS.has(def.id)&&!victimHit) continue;
    if(def.id==='axe_boomerang')knockbackAxe(s,c,m,rank);
    } else {
    for (let hit = 0; hit < hits; hit++) {
      if (m.hp <= 0) break;
      const marked=rule?.bonusStatus && m.statuses?.[rule.bonusStatus]?.remaining>0;
      const bonus=expandedDamageScale(def.id,rank,id=>learnedRank(c,id),MONSTERS[m.kind])*suraAsuraBurst(c,def,m,st)*(WORLD_DAMAGE_GROWTH_ENABLED
        ? warlockBuildFocus(c.job,st.build?.id,def.id,c.level,m===target)
        : warlockMvpFocus(c.job,st.build?.id,def.id,m,m===target));
      const value = (power * skillValue(def, rank) * (1+chorus*.18) * bonus * (hits > 1 ? 1 / Math.sqrt(hits) : 1) + st.skillBonus + st.skillPower)
        * affinityMultiplier(rule?.hitElements?.[hit]??def.element,m.kind) * (marked?rule.bonusMultiplier:1) * cutterPower * astralFocus * (zen?1+zen.bonus:1) * (ram?.charged?1+ram.power:1)
        * (c.job==='champion'&&def.id==='asura_strike'?1+.03*learnedRank(c,'champion_asura_mastery'):1)
        * (1+.02*crossTraining) * (1+.02*spearForm) * (1+.02*guardTraining) * (1+.02*rogueTraining)
        * (['gloria_domini','sacrifice_paladin'].includes(def.id)?1+.02*learnedRank(c,'pal_holy_focus'):1)
        * (['fire_bolt','cold_bolt','lightning_bolt','soul_change'].includes(def.id)?1+.02*learnedRank(c,'professor_bolt_study'):1)
        * (['sl_estun','sl_esma'].includes(def.id)?1+.02*learnedRank(c,'sl_projection'):1)
        * (['rl_mass_spiral','rl_anti_material_blast','rl_fire_dance','rl_round_trip','rl_dragon_tail','rl_crimson_marker'].includes(def.id)?1+.015*learnedRank(c,'rl_weapon_drill'):1)
        * (['ko_kunai_explosion','ko_kunai_splash','ko_swirling_petal'].includes(def.id)?1+.02*learnedRank(c,'ko_throwing_form'):1)
        * (['ko_shadow_snare','ninja_ice','oboro_dance'].includes(def.id)?1+.02*learnedRank(c,'ko_spell_form'):1)
        * (['acid_terror','demonstration'].includes(def.id)?1+.02*learnedRank(c,'al_acid_craft'):1)
        * (['magnetic_earth','spell_breaker'].includes(def.id)?1+.02*learnedRank(c,'sage_ley_focus'):1)
        * (['hw_gravity_field','storm_gust','lord_of_vermilion','meteor_storm'].includes(def.id)?1+.02*learnedRank(c,'hw_stormcraft'):1);
      const burst=direct?.ground || (rule?.origin==='target' && def.shape!=='strike') || TARGET_AOE_SUPPORT.has(def.id) || def.areaOrigin==='target' || def.areaOrigin==='ground';
      const reach=burst?(def.radius||2.6)+.4:skillImpactReach(st,def,c);
      const damageOpts=burst?{origin:centre,magic:def.magic||rule?.scale==='matk'||DIRECT_MAGIC_SUPPORT.has(def.id),armorPierce:def.armorPierce,magicPower}:rule||def.armorPierce?{...(rule?{origin:c}:{}),magic:def.magic||rule?.scale==='matk',armorPierce:def.armorPierce,magicPower}:{magicPower};
      if (!damage(s,c,m,value,reach,'skill-hit',{...damageOpts,sonicDamage,damageVolley,packetIndex:hit,skillId:def.id,element:rule?.hitElements?.[hit]??def.element,areaCount:def.shape==='area'||def.shape==='ground'?victims.length:0})){
        if(rule?.hitElements||def.id==='metallic_sound')continue;
        break;
      }
      landed++; landedOnTarget=true;
      if(def.knockback&&m.hp>0)renewalPush(c,m,c,def.knockback);
    }
    if (m.hp <= 0 || (rule&&!landedOnTarget)) continue;
    if(rule?.consumeStatus)delete m.statuses[rule.consumeStatus];
    if(def.id==='ac_venom_splasher'&&m===target&&m.statuses?.poison)delete m.statuses.poison;
    if(def.id==='adoramus'&&landedOnTarget&&random(s)<.35+rank*.04){
      applyStatus(s,c,m,'blind',3+rank*.4);applyStatus(s,c,m,'slow',3+rank*.4);
    }
    }
    }
    applySkillStatus(s, c, def, m, rank, landedOnTarget);
    if(rule?.knockback)renewalPush(c,m,rule.dash?c:centre,rule.knockback);
    // Area and control skills hold the pack back; hard control buys real time.
    const hold = !['sc_chaos_panic','sre_esha','sre_curse_explosion','sr_earth_shaker','se_new_moon_kick','se_full_moon_kick','rl_round_trip','rl_dragon_tail','gen_demonic_fire','ac_venom_splasher'].includes(def.id) && (STUNNING_SKILL_FX.has(def.fx) || def.shape === 'area' || def.shape === 'ground') ? 2 : 0;
    if (hold) m.timer = Math.max(m.timer, hold);
    // Hard control (stun / freeze / snare / sleep) pins the victim for its duration.
    if (def.status && STATUS[def.status]?.control && (!controlJobsOrdinaryOnly.has(def.id)||ordinaryCombatTarget(m))) {
      m.timer = Math.max(m.timer, Math.min(3, Math.max(2, (def.statusTime || 2) * (1 + (rank - 1) * 0.06))));
    }
  }
  if(landed&&drainable&&c.hp>0){
    const paid=Math.max(0,beforeDrain-Math.max(0,target.hp));
    const heal=Math.max(0,Math.min(st.hp-c.hp,paid*.12,st.hp*(.015+rank*.003)));
    if(heal>0){c.hp+=heal;effect(s,c.mapId,c.x,c.y,'+'+Math.round(heal),'heal');}
  }
  if(landed&&ram?.charged)ram.charged=false;
  if(landed&&def.id==='dagger_ambush'){
    const opening=supportTimed(c,'stalker_chase_walk');
    if(opening)opening.opening=false;
  }
  if(landed&&def.id==='sre_soul_curse'&&target?.hp>0){
    renewalState(c).soulCurse={target,until:s.time+5+rank*.35};
    effect(s,c.mapId,target.x,target.y,'Soul Curse','status');
  }
  if(landed&&markedShot)renewalState(c).sniperMark=null;
  if(landed&&def.id==='sniper_mark'&&target?.hp>0)renewalState(c).sniperMark={target,until:s.time+7,bonus:.06+rank*.012};
  if(landed&&def.id==='rl_crimson_marker'&&target?.hp>0)renewalState(c).crimsonMarker={target,until:s.time+5+rank*.6};
  if(landed&&def.id==='raging_trifecta'&&target?.hp>0)renewalState(c).monkCombo={target,until:s.time+5};
  if(landed&&def.id==='sr_dragon_combo'&&target?.hp>0)renewalState(c).dragonCombo={target,until:s.time+5};
  if(landed&&def.id==='glacier_fist')championState.championChain={target,until:s.time+5};
  if(def.id==='chain_crush_combo')championState.championChain=null;
  if(landed&&zen)zen.charges--;
  if(landed && def.id==='rolling_cutter' && renewalWeapon(c)==='katar'){
    const state=renewalState(c), previous=activeCutter(s,c)?.count||0;
    state.cutter={until:s.time+10,count:Math.min(10,previous+1),x:c.x,y:c.y};
  }
  if(landed && rule?.trigger)renewalState(c).trigger={name:rule.trigger,until:s.time+7};
  if (!landed&&!direct&&def.id!=='gx_counter_slash'&&!rule?.consumeOrbs&&!rule?.spendSphere&&!rule?.spendCutter&&!rule?.consumeTrigger&&!rule?.spendSoul&&!SHOP_SKILLS.has(def.id)) return false;
  // Party-wide threat tools (Provoke / Endure / tank builds) pull the pack in.
  if (def.id === 'provoke' || def.shape === 'taunt' || st.build?.style === 'tank') {
    for (const m of map.monsters) if (m.hp > 0 && fieldMvpAllows(m, c) && sameFloorRoom(c.mapId,c,m) && distance(m, c) < 5) m.targetId = c.id;
  }
  const fieldTempo = landed > 0 && pacedDamageSkill(def) && (WORLD_DAMAGE_GROWTH_ENABLED || victims.every(ordinaryCombatTarget));
  const quickAsura=suraAsuraPreset(c,st) && def.id==='asura_strike' && landed>0 &&
    (WORLD_DAMAGE_GROWTH_ENABLED?c.level>=105:isMvpTarget(target) && (MONSTERS[target.kind]?.level || 0)>=105);
  finishCast(s, c, def, rank, cost, 'attack', {impact:direct?.ground || (['target','ground'].includes(authoredOrigin)||TARGET_AOE_SUPPORT.has(def.id)||TARGET_SPLASHES.has(def.id)||AXE_SKILLS.has(def.id)&&!SELF_SWEEPS.has(def.id)||MADO_SKILLS.has(def.id)?centre:null),fieldTempo,quickAsura,manualCatalog:!!direct,presentationTarget:!self?target:null,visualContact:contactFx??(centeredFx?c:null),fxPoints:(startFx||aimFx)?{origin:startFx,aim:aimFx}:null,sonicDamage:sonicDamage?.total,damageVolley:damageVolley?damageVolleyCue(damageVolley,def.id,isDoubleStrafe(def.id)&&hits===1):null,landedHits:landed});
  return true;
}
function finishCast(s, c, def, rank, cost, stance, {impact=null,fieldTempo=false,quickAsura=false,fxOverride=def.fx,presentationTarget=null,visualContact=null,fxPoints=null,sonicDamage=0,damageVolley=null,landedHits=0}={}) {
  const aid=emergencySpCommit.get(c);
  if(aid?.id===def.id && c.sp<cost){
    emergencySpCommit.delete(c);
    drinkFieldPotion(s,c,aid.st,'sp',aid.potion);
  }
  c.sp -= cost;
  if(!['rolling_cutter','cross_ripper_slasher','dark_illusion'].includes(def.id))renewalState(c).cutter=null;
  if(!['raging_trifecta','chain_combo'].includes(def.id))renewalState(c).monkCombo=null;
  const encore=encoreSongs.has(def.id)?supportTimed(c,'performer_encore'):null;
  if(encore)encore.remaining=0;
  const seconds = skillCooldownOf(def, rank);
  const cooldown = quickAsura ? Math.min(seconds,10) : fieldTempo && def.id!=='arrow_storm' && !(def.id==='mado_gear'&&learnedRank(c,'mado_license')) ? fieldTempoCooldown(seconds) : seconds;
  // Every catalog cast uses its catalog timer, even when that skill also
  // exists on the old technique board. Legacy technique casts run separately.
  setSkillTimer(c, def.id, cooldown);
  const actionDelay=['rolling_cutter','ninja_kunai'].includes(def.id)?0.2:def.id==='cross_ripper_slasher'?Math.max(0.3,0.5-(rank-1)*0.05):(fieldTempo?0.7:0.8);
  c.cooldown = Math.max(c.cooldown, actionDelay);
  if (def.shape !== 'buff' && def.shape !== 'heal') { c.attackFlash = 0.5; swing(c); }
  c.stance = stance;
  const at=impact||c;
  committedCast(s,c,def.name,fxOverride,at,def.id,visualContact||impact||presentationTarget||at,sonicDamage,damageVolley,landedHits,fxPoints);
}
// The cast the AI should try next. Learned skills in the active slots come first,
// then the build rotation's own family skills, then the legacy class rotation.
function rotationSkills(c) {
  const out = activeSlots(c);
  if (!out.length && !(Array.isArray(c.activeSkills) && c.activeSkills.length === 0 && c.activeSkill === null)) {
    // No cast slotted: fall back to the build's suggested active skills that are learned.
    const build = selectedBuild(c.job, c.buildId);
    for (const id of build?.skillIds || build?.skills || []) if (isActiveSkill(id) && canLearnSkill(c.job, id) && learnedRank(c, id) > 0) out.push(id);
  }
  return out;
}
// Check both the prediction and the actual instant cast. A Sura who has
// reserved enough SP for Asura must not lose it when resolving the rotation.
function wouldSpendAsuraReserve(c,st,def,rank,target,manual,rotation,availableSp=c.sp){
  if(manual || !suraAsuraPreset(c,st) || (!WORLD_DAMAGE_GROWTH_ENABLED&&!isMvpTarget(target)) ||
    def.id==='asura_strike' || !['strike','area','ground'].includes(def.shape) || !rotation.includes('asura_strike'))return false;
  const asuraRank=learnedRank(c,'asura_strike');
  return asuraRank>0 && availableSp-effectiveSkillCost(c,def,rank) <
    Math.max(st.sp*.28,effectiveSkillCost(c,SKILLS.asura_strike,asuraRank));
}
function isRangedOpener(def, stationary = false) {
  if(!def)return false;
  const origin=def.renewal?.origin||def.areaOrigin;
  const compiledRanged=Math.abs(def.cells||0)>1;
  return (!stationary || !def.renewal?.dash) &&
    (def.reach != null || def.renewal?.reach != null || compiledRanged) && origin !== 'self' &&
    (def.shape === 'strike' || origin === 'target' || origin === 'ground' ||
      (compiledRanged&&def.id==='grimtooth') ||
      (origin === 'lane' && Number.isFinite(def.renewal?.laneWidth)&&def.renewal.laneWidth>0));
}
function nextReadyRotationSkill(s, c, st, target, manual = false, {availableSp=c.sp, filter=null} = {}) {
  const rotation=rotationSkills(c);
  for (const id of rotation) {
    const def = SKILLS[id], rank = learnedRank(c, id);
    if (!def || filter&&!filter(def) || ['sc_dimensional_door','deep_sleep_lullaby','gx_poison_smoke','so_warmer','so_vacuum','gen_illusion_doping','ranger_warg_dash','ranger_detonator','rg_piety','ab_oratio','performer_encore'].includes(id)||rank <= 0 || onCooldown(c, id) || renewalReadyError(s,c,def,target)||rangerSkillError(c,id)||(!manual&&id==='warg_mastery'&&(wargPresent(c)||c.wargSummoned===false))||(!manual&&id==='unlimit'&&(!target||c.rangerUnlimit>0))) continue;
    if(def.renewal?.stance&&!autoStanceReady(c,def))continue;
    if(def.renewal?.personal==='falling-stars' && renewalState(c).fallingStars?.until>s.time)continue;
    if(def.renewal?.personal==='soul-collection' && renewalState(c).soul?.until>s.time+2)continue;
    if(def.renewal?.allySp){
      if(availableSp<effectiveSkillCost(c,def,rank))continue;
      if(partyMembers(s,c).some(v=>v!==c&&active(v)&&v.mapId===c.mapId&&distance(c,v)<=allySkillReach(c,def)&&sameFloorRoom(c.mapId,c,v)&&clearFloorLine(c.mapId,c,v)&&v.sp<stats(v).sp*.67))
        return {id,def,rank,cost:effectiveSkillCost(c,def,rank)};
      continue;
    }
    if(def.renewal?.orb && renewalState(c).orbs[def.renewal.orb]>s.time+5)continue;
    if(def.renewal?.personal==='spheres' && renewalState(c).spheres?.until>s.time && renewalState(c).spheres.count>=3)continue;
    if(def.renewal?.personal && renewalState(c).guard?.type===def.renewal.personal && renewalState(c).guard.until>s.time)continue;
    if(def.renewal?.imbue && renewalState(c).imbue?.until>s.time && renewalState(c).imbue?.hits>0)continue;
    const cost = effectiveSkillCost(c,def,rank);
    if (wouldSpendAsuraReserve(c,st,def,rank,target,manual,rotation,availableSp)) continue;
    if (availableSp < cost || merchantSkillBlock(c,id) || !expandedWeaponReady(def,expandedWeaponKinds(c,GEAR_ITEMS))) continue;
    if(def.id==='gx_poisoning_weapon'){
      if(!(supportTimed(c,id)?.charges>0))return {id,def,rank,cost};
      continue;
    }
    if(def.id==='gx_weapon_blocking'){
      if(!supportTimed(c,id))return {id,def,rank,cost};
      continue;
    }
    if(def.id==='sc_shadow_spell'){
      if(!(supportTimed(c,id)?.charges>0))return {id,def,rank,cost};
      continue;
    }
    if(def.id==='whitesmith_cart_boost'||def.id==='maximum_power_thrust'){
      const prior=supportTimed(c,id);
      if(!(id==='whitesmith_cart_boost'?prior?.remaining>0:prior?.charges>0))return {id,def,rank,cost};
      continue;
    }
    if(def.id==='stalker_chase_walk'||def.id==='counter_instinct'){
      const prior=supportTimed(c,id);
      if(!(id==='stalker_chase_walk'?prior?.opening:prior?.hits>0))return {id,def,rank,cost};
      continue;
    }
    if(id==='gen_blood_sucker'&&(!target||c.hp>=st.hp*.86||!ordinaryCombatTarget(target)))continue;
    if(id==='ab_renovatio'){
      if(healCandidates(s,c,def,true).some(v=>v.order!=='retreat'&&v.hp<stats(v).hp*.78&&(supportTimed(v,id)?.rank??0)<rank))
        return {id,def,rank,cost};
      continue;
    }
    if(def.id==='cultivate_plant'){
      if(!supportTimed(c,id)&&supportAllies(s,c,c,def.radius).some(v=>v.order!=='retreat'&&v.hp<stats(v).hp*.8))
        return {id,def,rank,cost};
      continue;
    }
    if(def.id==='champion_zen'){
      const prior=renewalState(c).championZen;
      if(!(prior?.until>s.time&&prior.charges>0))return {id,def,rank,cost};
      continue;
    }
    if(laterPerformerSongs.has(id)){
      if(songRecipients(s,c,def,rank,manual).length)return {id,def,rank,cost};
      continue;
    }
    if(def.id==='full_chemical_protection'){
      if(coatingRecipients(s,c,def,rank,manual).length)return {id,def,rank,cost};
      continue;
    }
    if(def.id==='magic_strings'){
      if(supportAllies(s,c,c,def.radius).some(v=>mayPlayMagicStrings(v,rank,false)))return {id,def,rank,cost};
      continue;
    }
    if(def.id==='marionette_control'){
      if(supportAllies(s,c,c,def.radius).some(v=>mayLendMarionetteDex(v,c,rank,false)))return {id,def,rank,cost};
      continue;
    }
    if(def.id==='devotion'){
      if(devotionTarget(s,c,def,manual))return {id,def,rank,cost};
      continue;
    }
    if(def.id==='epiclesis'){
      if(supportAllies(s,c,c,def.radius,{fallen:true}).some(v=>v.hp<stats(v).hp*.72||v.sp<stats(v).sp*.4))return {id,def,rank,cost};
      continue;
    }
    if(def.id==='duple_light'&&!manual&&supportTimed(c,'duple_light'))continue;
    if(id==='cart_boost'||id==='mado_repair'&&c.hp<st.hp)return {id,def,rank,cost};
    if(id==='mado_repair')continue;
    if(SELF_SWEEPS.has(id)){
      if(selfSweepTarget(s,c,def,target))return {id,def,rank,cost};
      continue;
    }
    if (def.shape === 'revive') {
      if (resurrectionTarget(s, c, def)) return { id, def, rank, cost };
      continue;
    }
    if (def.shape === 'heal') {
      const allies = (!canHealAllies(c) || def.id === 'first_aid' ? [c] : partyMembers(s, c))
        .filter(v => active(v) && v.mapId === c.mapId && distance(v, c) <= (def.radius || 6) && sameFloorRoom(c.mapId,c,v));
      const gate=catalogHealThreshold(c,st,id,manual);
      if (allies.some(v => v.hp < stats(v).hp*gate)) return { id, def, rank, cost };
      continue;
    }
    if (def.shape === 'buff' || def.shape === 'summon') {
      const allies = (combatJob(c.job) === 'novice' ? [c] : partyMembers(s, c))
        .filter(v => active(v) && v.mapId === c.mapId && distance(v, c) <= (def.radius || 4) && sameFloorRoom(c.mapId,c,v));
      if (allies.length && (manual || !allies.every(v => hasSkillBuffActive(v, id, s.time)))) return { id, def, rank, cost };
      continue;
    }
    if (!target && def.shape !== 'area') continue;
    if (!target || target.mapId !== c.mapId || target.hp <= 0) continue;
    if (autoSkillWouldMove(c,def,target,manual) || distance(c,target)>skillReach(st,def,c)) continue;
    return { id, def, rank, cost };
  }
  return null;
}
function tryRotation(s, c, target, manual = false) {
  const st = stats(c), rotation=rotationSkills(c);
  for (const id of rotation) {
    const def = SKILLS[id], rank = learnedRank(c, id);
    if (!def || rank <= 0 || wouldSpendAsuraReserve(c,st,def,rank,target,manual,rotation)) continue;
    if(!manual&&id==='gen_blood_sucker'&&(!target||c.hp>=st.hp*.86||!ordinaryCombatTarget(target)))continue;
    if (def.id==='epiclesis'||def.id==='cultivate_plant'||def.shape === 'buff' || def.shape === 'heal' || def.shape === 'revive' || def.shape === 'summon') {
      if (castSkillDef(s, c, st, def, rank, target, manual)) return true;
      continue;
    }
    if (!target && def.shape !== 'area') continue;
    if (castSkillDef(s, c, st, def, rank, target, manual)) return true;
  }
  return false;
}
function resolveSkill(s, c, target, manual = false) {
  const st = stats(c), job = combatJob(c.job);
  // 1. Learned skills with real trees take priority, unless the caster explicitly
  //    prepared a spellbook element (`c.element`).
  if (!c.element && rotationSkills(c).length && tryRotation(s, c, target, manual)) {
    if (c.sp < 0) c.sp = 0;
    return true;
  }
  // These learned rotations must not borrow the old class fallback (which
  // can use the first slotted spell's title while ignoring its own timer).
  if(c.job==='novice'||!c.element && rotationSkills(c).length)return false;
  // These explicit builds use their real learned actions, not the generic fallback buff/strike.
  if(!c.element&&st.build?.rotation==='ro-support')return false;
  if(!st.element&&SHOP_SKILLS.has(activeSkillId(c)))return false;
  if(c.job==='ranger'&&!c.element&&rotationSkills(c).some(id=>
    id==='warg_mastery'||id==='unlimit'||id==='cluster_bomb'||id==='aimed_bolt'||wargSkill(id)))return false;
  if (!manual && st.castTime > 0 && c.sp < st.cost) return false;
  if (c.sp < st.cost) return false;
  if (c.cooldown > 0 && !manual) return false;
  // 2. Class-level rotation (the pre-catalog behaviour, still used for the
  //    elemental spellbook and builds that have no trained casts).
  const def = activeSkill(c), rank = st.skillRank || 1;
  if (!st.element && def && rotationSkills(c).length === 0 && castSkillDef(s, c, st, def, rank, target, manual)) {
    return true;
  }
  if (roleOf(c) === 'support' && !st.element) {
    const allies = !canHealAllies(c) ? [c] : partyMembers(s, c).filter(v => active(v) && v.mapId === c.mapId && distance(v, c) <= 8 && sameFloorRoom(c.mapId,c,v));
    const healAt = effectiveTactics(c).healAt;
    const preferred = supportedAlly(s, c);
    const injured = allies.filter(v => v.hp < stats(v).hp * (manual ? 1 : healAt)).sort((a, b) => Number(b === preferred) - Number(a === preferred) || a.hp / stats(a).hp - b.hp / stats(b).hp)[0];
    if (!injured) {
      if (st.build?.style !== 'support') return false;
      for (const ally of allies) { ally.buffTimer = Math.max(ally.buffTimer || 0, 12); ally.buffAtk = Math.max(ally.buffAtk || 0, 0.15); recordSupport(s,c,ally); effect(s, c.mapId, ally.x, ally.y, '+ATK', 'skill'); }
    } else {
      const recipients = job === 'priest' || st.build?.style === 'support' ? allies.filter(a => a.hp < stats(a).hp) : [injured];
      for (const ally of recipients) {
        const amount = Math.min(stats(ally).hp - ally.hp, stats(ally).healingReceivedMultiplier * life(ally,(45 + c.level * 5 + st.healStatBonus) * st.healingMultiplier));
        if (['highPriest', 'archBishop'].includes(c.job)) ally.sp = Math.min(stats(ally).sp, allysSpCap(ally));
        ally.hp += amount; if (amount > 0) recordSupport(s,c,ally); effect(s, c.mapId, ally.x, ally.y, '+' + Math.round(amount), 'heal');
      }
    }
  } else {
    if (!target || target.mapId !== c.mapId || distance(c, target) > st.range) return false;
    const rotation = st.build?.rotation;
    let multiplier = job === 'assassin' ? (target.hp < monsterMaxHp(target) / 2 ? (c.job === 'assassinCross' ? 5 : 4) : 2.8) : st.build?.style === 'tank' ? 1.8 : roleOf(c) === 'ranged' && c.job !== 'archer' ? 2.4 : 2;
    if (rotation === 'rapid-crit' || rotation === 'falcon-proc' || rotation === 'warg-focus') multiplier += 0.45;
    if (rotation === 'spirit-finisher' || rotation === 'hp-burst') multiplier += 1.25;
    if (rotation === 'copied-spell') multiplier += 0.2;
    const rotationRadius = { 'trap-zone':3.8, 'freeze-control':3.4, 'debuff-control':3.2, 'elemental-aoe':4, 'arrow-volley':3.5, 'ranged-volley':3.2, 'falcon-proc':3.8, 'warg-focus':2.8, 'smith-cleave':2.7, 'holy-cleave':3.4, 'mech-artillery':3.8, 'cart-artillery':3.5, 'explosive-volley':3.5, 'animal-combo':2.8 };
    const splash = rotationRadius[rotation] || st.splash || (job === 'mage' || (job === 'priest' && st.element === 'holy') ? 3 : 0);
    const centre = job === 'knight' || job === 'blacksmith' ? c : target;
    const secondary = splash ? s.maps[c.mapId].monsters.filter(m => m !== target && m.hp > 0 && distance(m, centre) < splash) : [];
    if (!damage(s, c, target, (st.atk * multiplier + st.skillBonus) * affinityMultiplier(st.element,target.kind), st.range, 'skill-hit')) return false;
    applyBuildStatus(s, c, target, rotation, st.element);
    if (affinityMultiplier(st.element,target.kind) > 1) effect(s,c.mapId,target.x,target.y,'Weakness!', 'skill');
    const staggerTime = c.job === 'whitesmith' ? 3 : 2;
    const stagger = job === 'blacksmith' || job === 'wizard';
    if (stagger && target.hp > 0) target.timer = Math.max(target.timer, staggerTime);
    const secondaryLimit = rotation === 'falcon-proc' ? 4 : rotation === 'warg-focus' ? 2 : job === 'hunter' ? (c.job === 'sniper' ? 4 : 2) : secondary.length;
    for (const m of secondary.slice(0, secondaryLimit)) {
      const bonus = rotation === 'trap-zone' ? 1.15 : rotation === 'elemental-aoe' || rotation === 'arrow-volley' ? 1.3 : 1.4;
      if (damage(s, c, m, (st.atk * bonus + st.skillBonus) * affinityMultiplier(st.element,m.kind), st.range + splash, 'skill-hit')) {
        applyBuildStatus(s, c, m, rotation, st.element);
        if (m.hp > 0 && (stagger || st.build?.style === 'control')) m.timer = Math.max(m.timer, rotation === 'trap-zone' || rotation === 'freeze-control' ? 3 : staggerTime);
      }
    }
    if (job === 'swordsman' || st.build?.style === 'tank') for (const m of s.maps[c.mapId].monsters) if (m.hp > 0 && fieldMvpAllows(m, c) && sameFloorRoom(c.mapId,c,m) && distance(m, c) < 5) m.targetId = c.id;
  }
  c.sp -= st.cost; c.cooldown = st.cooldown; c.attackFlash = 0.5; c.stance = 'attack';
  committedCast(s,c,st.skill,def?.fx||null,c,def?.id,target??c); return true;
}
const allysSpCap = ally => stats(ally).sp;
// Summons tick: the falcon/warg/homunculus adds chip damage while it is out.
function tickSummon(s, c, target) {
  if (!c.summon) return;
  c.summon.remaining -= 1;
  if (c.summon.remaining <= 0) { c.summon = null; return; }
  if (!target || target.hp <= 0) return;
  if (!damage(s, c, target, stats(c).atk * c.summon.power, stats(c).range + 1, 'skill-hit', {playerTempo:false,skillCrit:false,magicPower:false})) return;
  effect(s, c.mapId, target.x, target.y, 'Summon', 'skill', 'falconAssault', QUIET_SKILL_FX);
}

function useSkill(s, c, target, manual = false) {
  if(target && !sameFloorRoom(c.mapId,c,target))target=null;
  const st = stats(c);
  if (c.cast || c.cooldown > 0) return false;
  const hasRotation = !c.element && rotationSkills(c).length > 0;
  let ready = hasRotation ? nextReadyRotationSkill(s, c, st, target, manual) : null;
  // A skill can be off cooldown yet still out of reach from where the unit
  // stands; the engine would accept the cast and then silently drop the hit.
  // Treat that as "nothing ready" so the caller keeps closing instead of
  // burning the rotation slot on a cast that cannot land.
  if (ready && target) {
    const reach = skillReach(st, ready.def, c);
    if (reach != null && distance(c, target) > reach + 1e-6) ready = null;
  }
  if(ready?.id==='aimed_bolt'&&target){
    if(!clearFloorLine(c.mapId,c,target))return false;
    c.cast={kind:'ranger-aimed-bolt',skill:ready.def.name,targetId:target.id,remaining:1,total:1};
    c.stance='idle';effect(s,c.mapId,c.x,c.y,'Aiming','cast');return true;
  }
  if (!ready && (c.sp < st.cost||(!c.element&&st.build?.rotation==='ro-support'))) return false;
  if (!manual && st.castTime > 0) {
    if (ready) {
      c.cast = { remaining: st.castTime, total: st.castTime, targetId: target?.id || null, skill: ready.def.name };
      c.status = 'fighting'; c.stance = 'idle';
      effect(s, c.mapId, c.x, c.y, 'Casting ' + ready.def.name, 'cast', ready.def.fx,castingCue(c,ready.def,st.castTime));
      return true;
    }
    const supportCast = roleOf(c) === 'support' && !st.element;
    if (hasRotation && !(supportCast && st.build?.style === 'support')) return false;
    if (!supportCast && (!target || distance(c, target) > st.range)) return false;
    c.cast = { remaining: st.castTime, total: st.castTime, targetId: target?.id || null, skill: st.skill };
    c.status = 'fighting'; c.stance = 'idle';
    effect(s, c.mapId, c.x, c.y, 'Casting ' + st.skill, 'cast', st.skillFx,{pendingCast:c.id});
    return true;
  }
  return resolveSkill(s, c, target, manual);
}
function interruptCast(s, c, force = false) {
  if (!c.cast || (c.cast.kind === 'retreat' && !force)) return;
  if (c.cast.kind === 'retreat') { c.order = 'hold'; c.status = 'holding'; c.home = {x:c.x, y:c.y}; }
  c.cast = null; c.cooldown = Math.max(c.cooldown, 1);
  effect(s, c.mapId, c.x, c.y, 'Interrupted!', 'danger');
}
const offlinePotionUse=new WeakMap();
function drinkFieldPotion(s,c,st,type,p,unit=1){
  c[type]=Math.min(st[type],c[type]+p.amount*unit);
  setCarriedSupply(c,p.id,carriedSupply(c,p.id)-1);
  const counts=offlinePotionUse.get(s)?.get(c.id);
  if(counts) counts[type]++;
  effect(s,c.mapId,c.x,c.y,type==='hp'?'+HP Potion':'+SP Potion','heal');
}
// Only the bound, successful cast can debit emergency stock. This short-lived
// context exists during a synchronous resolution; a windup stores just its
// skill and target, not a paid potion or an inventory reservation.
const emergencySpCommit=new WeakMap();
function plannedSpAttack(s,c,st,target,{opener=false,stationary=false,only=null,canDrink=true}={}){
  const tactics=effectiveTactics(c);
  if(!tactics.autoSkill || tactics.spPotionAt<=0 || c.cast || c.cooldown>0 || c.element ||
     !target || target.hp<=0 || target.mapId!==c.mapId ||
     !sameFloorRoom(c.mapId,c,target) || !clearFloorLine(c.mapId,c,target))return null;
  const eligible=def=>isRoutineSpDamageSkill(def)&&(!opener||isRangedOpener(def,stationary));
  const filter=only ? def=>def.id===only&&eligible(def) : eligible;
  if(only && !rotationSkills(c).includes(only))return null;
  // If enough SP naturally returns during a windup, execute the bound skill
  // normally. At selection time, never drink to skip an affordable attack.
  const affordable=nextReadyRotationSkill(s,c,st,target,false,{filter});
  if(affordable)return only?{...affordable,potion:null}:null;
  if(!canDrink || c.sp>=st.sp)return null;
  const potion=selectCarriedPotion(c,'sp',st.sp-c.sp,st.sp);
  if(!potion)return null;
  const availableSp=Math.min(st.sp,c.sp+potion.amount);
  const ready=nextReadyRotationSkill(s,c,st,target,false,{availableSp,filter});
  return ready&&ready.cost>c.sp?{...ready,potion}:null;
}
function commitSpAttack(s,c,st,target,ready){
  if(ready.potion)emergencySpCommit.set(c,{id:ready.id,potion:ready.potion,st});
  try{
    return castSkillDef(s,c,st,ready.def,ready.rank,target);
  }finally{
    emergencySpCommit.delete(c);
  }
}
function startSpAttack(s,c,st,target,options){
  const ready=plannedSpAttack(s,c,st,target,options);
  if(!ready)return false;
  const aim=ready.id==='aimed_bolt', windup=aim?1:st.castTime;
  if(windup>0){
    c.cast={...(aim?{kind:'ranger-aimed-bolt'}:{}),
      spAssistSkillId:ready.id,remaining:windup,total:windup,targetId:target.id,skill:ready.def.name};
    c.status='fighting';c.stance='idle';
    if(aim)effect(s,c.mapId,c.x,c.y,'Aiming','cast');
    else effect(s,c.mapId,c.x,c.y,'Casting '+ready.def.name,'cast',ready.def.fx,castingCue(c,ready.def,windup));
    return true;
  }
  return commitSpAttack(s,c,st,target,ready);
}

function tickCharacter(s, c, dt) {
  tickSupplyBuffs(c,dt);
  const renewalStateOnEntry=RENEWAL_BATTLE_STATE.get(c);
  if(renewalStateOnEntry && renewalStateOnEntry.mapId!==c.mapId)RENEWAL_BATTLE_STATE.delete(c);
  else if(renewalStateOnEntry?.soul?.until>s.time && c.hp>0 && c.mapId && renewalStateOnEntry.soul.next<=s.time){
    const pool=renewalStateOnEntry.soul;
    pool.count=Math.min(pool.cap,pool.count+1);
    pool.next=s.time+pool.interval;
  }
  // A 0.16s swing due between 0.10s steps used to round up to 0.20s
  // each time. Keep just that step's fractional overshoot when the next
  // basic attack actually lands its turn against the same uninterrupted target.
  const priorBasicTimer = c.attackTimer;
  const continuousBasic = priorBasicTimer > 1e-6 && c.status === 'fighting' &&
    !c.cast && c.hp > 0 && c.order !== 'move' && c.order !== 'retreat';
  if (!continuousBasic && c.basicCadenceTargetId !== undefined) delete c.basicCadenceTargetId;
  const basicOvershoot = continuousBasic && dt <= STEP + 1e-6 ? Math.max(0,dt - priorBasicTimer) : 0;
  c.attackFlash = Math.max(0, c.attackFlash - dt); c.cooldown = Math.max(0, c.cooldown - dt);
  c.attackTimer = priorBasicTimer > dt + 1e-6 ? priorBasicTimer - dt : 0;
  // Catalog and legacy techniques have separate cooldowns. Count down only
  // while simulation time advances; never clear a timer on a click or reload.
  if (c.skillTimers) for (const id of Object.keys(c.skillTimers)) {
    const remaining=c.skillTimers[id]-dt;
    if (Number.isFinite(remaining) && remaining>1e-6) c.skillTimers[id]=remaining;
    else delete c.skillTimers[id];
  }
  if (c.techniques) for (const id of Object.keys(c.techniques.timers)) c.techniques.timers[id] = Math.max(0,c.techniques.timers[id] - dt);
  c.buffTimer = Math.max(0, (c.buffTimer || 0) - dt); if (c.buffTimer <= 0) c.buffAtk = 0;
  tickSupportTimed(c,dt);
  if(c.rangerUnlimit!==undefined){
    c.rangerUnlimit-=dt;
    if(c.rangerUnlimit<=1e-6||c.hp<=0||!c.mapId||c.job!=='ranger')delete c.rangerUnlimit;
  }
  const st = stats(c), tactics = effectiveTactics(c);
  if (tickFieldRevive(s,c)) return;
  if (!c.mapId) { c.stance = 'idle'; if (c.status !== 'down') { c.hp = Math.min(st.hp, c.hp + life(c,12) * dt); c.sp = Math.min(st.sp, c.sp + 8 * dt); } return; }
  pulseEpiclesis(s,c,dt);
  pulseRecoveryPad(s,c,dt);
  pulseRenovatio(s,c,dt);
  c.sp = Math.min(st.sp, c.sp + st.regen * dt);
  // No recovery past 90%: a character that is winning comfortably should not be
  // pinned at full, or every fight becomes free. Below that, HP rebuilds slowly.
  const regenCeiling = st.hp * FIELD_HP_REGEN_CEILING;
  if (c.hp < regenCeiling) c.hp = Math.min(regenCeiling, c.hp + st.hpRegen * dt);
  // Auto-use consumes only the selected adventurer's actual field loadout.
  // Choose the lowest recovery that fills the gap; otherwise use the strongest carried.
  let spPotionUsed=false;
  for(const [type,threshold] of [['hp',tactics.potionAt],['sp',tactics.spPotionAt]]) {
    if(c[type]>=st[type]*threshold)continue;
    const factor=id=>type==='hp'?(1+.02*learnedRank(c,'special_pharmacy'))*normalHealItemFactor(st.ordinary,SUPPLY_CATALOG[id].roId):1;
    const unit=type==='hp'?vitalityScale(c):1;
    const p=selectCarriedPotion(c,type,(st[type]-c[type])/unit,st[type]/unit,factor);
    if(!p)continue;
    drinkFieldPotion(s,c,st,type,p,unit);
    if(type==='sp')spPotionUsed=true;
  }
  // Field boosts are opt-in, using the storage mode selected at configuration.
  for (const [effect, id] of Object.entries(c.autoSupply || {})) {
    const product = SUPPLY_CATALOG[id];
    const shared = c.autoSupplyMode?.[effect] === 'shared';
    const count = shared ? supplyStock(s.inventory,id) : carriedSupply(c,id);
    if (!product?.seconds || product.effect !== effect || supplyBuff(c,effect) || !count) continue;
    if (shared) setSupplyStock(s.inventory,id,count-1);
    else setCarriedSupply(c,id,count-1,{expanded:true});
    (c.supplyBuffs ??= {})[effect] = {item:id,remaining:product.seconds};
  }
  // Manual and safety retreats use the same visible, deterministic return cast.
  // A Tower run only ends through its explicit Leave or wipe path; the
  // ordinary field safety retreat must not silently remove combat crew.
  if (c.order === 'retreat' || (!MAPS[c.mapId]?.towerInstance && c.hp / st.hp < tactics.retreatAt && c.order !== 'move')) {
    if (c.cast?.kind !== 'retreat') beginRetreat(s, c, SAFETY_RETREAT_CAST_SECONDS);
    c.cast.remaining = Math.max(0, c.cast.remaining - dt);
    if (c.cast.remaining <= 1e-6) returnToCamp(s, c);
    return;
  }
  // Deliberate spell windup suspends an existing Move without changing its
  // destination. A new explicit order can still interrupt it.
  if(c.cast?.spAssistSkillId){
    c.cast.remaining=Math.max(0,c.cast.remaining-dt);
    if(c.cast.remaining>1e-6)return;
    const {targetId,spAssistSkillId}=c.cast;
    c.cast=null;
    const target=s.maps[c.mapId].monsters.find(m=>m.id===targetId&&m.hp>0);
    const ready=plannedSpAttack(s,c,st,target,{only:spAssistSkillId,canDrink:!spPotionUsed});
    if(ready)commitSpAttack(s,c,st,target,ready);
    return;
  }
  if(c.cast?.kind==='ranger-aimed-bolt'){
    c.cast.remaining=Math.max(0,c.cast.remaining-dt);
    if(c.cast.remaining>1e-6)return;
    const {targetId}=c.cast;c.cast=null;
    const target=s.maps[c.mapId].monsters.find(m=>m.id===targetId&&m.hp>0);
    if(target&&clearFloorLine(c.mapId,c,target))castSkillDef(s,c,st,SKILLS.aimed_bolt,learnedRank(c,'aimed_bolt'),target,false,null,{});
    return;
  }
  if(c.cast?.kind==='manual-skill'){
    c.cast.remaining=Math.max(0,c.cast.remaining-dt);
    if(c.cast.remaining>1e-6)return;
    const cast=c.cast;
    c.cast=null;
    const error=resolveManualSkill(s,c,cast,false);
    if(error)effect(s,c.mapId,c.x,c.y,error,'danger');
    return;
  }
  const seal=thanatosByMap.get(s.maps[c.mapId]);
  const occupied=seal?.assignments.get(c.id);
  if(seal?.phase==='shielded'&&occupied&&c.order==='hold'&&distance(c,occupied)<=SEAL_RADIUS){c.status='holding';c.stance='idle';return;}
  const counter = pendingMvpCounter(s,c);
  if (counter && c.order === 'hold') { c.status = 'holding'; c.stance = 'idle'; return; }
  // Manual Move is an explicit short-lived order and always wins over automation.
  if (c.order === 'move') {
    c.attackFlash = 0; // a direct movement order cancels the visual attack motion
    c.status = 'moving';
    if (!c.destination || move(c, c.destination, st.speed, dt, true)) { manualRoutes.delete(c); c.order = 'hold'; c.home = { x: c.x, y: c.y }; c.destination = null; }
    return;
  }
  const map = s.maps[c.mapId], role = roleOf(c), supported = supportedAlly(s,c);
  const auto = c.autoBattle || { enabled:true, target:'all', radius:c.farmRadius || 32, wholeMap:false };
  const stationary = !!auto.standing && c.order !== 'focus';
  if (c.cast) {
    c.cast.remaining = Math.max(0, c.cast.remaining - dt);
    if (c.cast.remaining > 1e-6) return;
    const {targetId}=c.cast;
    c.cast = null;
    const target = map.monsters.find(m => m.id === targetId && m.hp > 0);
    if (resolveSkill(s, c, target)) return;
  }
  // An attack motion must finish before automated movement or another skill.
  if (c.attackFlash > 1e-6) { c.stance = 'attack'; return; }
  if (c.supportId && !supported) delete c.supportId;
  // A valid fallen party member has priority. Once Resurrection is ready,
  // preserve SP for it rather than spending the last points on idle buffs.
  const resurrectionPending = tactics.autoSkill && resurrectionTarget(s, c, SKILLS.resurrection, {ignoreSp:true});
  if (resurrectionPending && castResurrection(s, c, SKILLS.resurrection)) return;
  const leader = supported || leaderAvailable(s,c);
  if (!resurrectionPending && c.autoBuffEnabled !== false && autoBuffSlots(c).length) tryAutoBuffs(s, c);
  if (!resurrectionPending && tactics.autoSkill) useAutoSkill(s, c, null);
  if (c.cast || c.attackFlash > 1e-6) return;
  if (!stationary && supported && distance(c,supported) > (role === 'frontline' ? 4.5 : 6)) {
    c.status = 'moving'; move(c,supported,st.speed,dt); return;
  }
  const manualFocus = c.order === 'focus';
  let target = map.monsters.find(m => m.id === c.targetId && m.hp > 0);
  const pref = tactics.targetPref;
  const area = autoBattleArea(s, c, auto, false, st);
  const leash = supported ? 8 : c.order === 'hold' ? st.range + 2 :
    c.order === 'farm' ? (c.farmCenter ? (c.farmRadius || DEFAULT_HUNT_RADIUS) : Infinity) : 20;
  const anchor = supported || c.home;
  const targetKind = auto.target.startsWith('elite:') ? auto.target.slice(6) : auto.target;
  const inWeaponReach = m => m?.mapId === c.mapId && distance(c,m) <= st.range &&
    sameFloorRoom(c.mapId,c,m) && clearFloorLine(c.mapId,c,m);
  const rangedOpeners = stationary && !resurrectionPending && tactics.autoSkill && !c.element && c.cooldown <= 0
    ? rotationSkills(c).map(id=>SKILLS[id]).filter(def=>isRangedOpener(def,true)) : [];
  const stationarySkillReach = rangedOpeners.reduce((max,def)=>Math.max(max,skillReach(st,def,c)),0);
  const inStationarySkillReach = m => distance(c,m)<=stationarySkillReach &&
    sameFloorRoom(c.mapId,c,m) && clearFloorLine(c.mapId,c,m) &&
    (isRangedOpener(nextReadyRotationSkill(s,c,st,m)?.def,true) ||
     !spPotionUsed&&Boolean(plannedSpAttack(s,c,st,m,{opener:true,stationary:true})));
  const allowed = m => m && m.hp > 0 && !m.isFieldMvp && (targetKind === 'all' || m.kind === targetKind) &&
    (!auto.target.startsWith('elite:') || m.isElite) && distance(m, area) <= area.radius && distance(m, anchor) <= leash &&
    (!stationary || inWeaponReach(m) || inStationarySkillReach(m));
  const bossFocus = manualFocus && ((MAPS[c.mapId].boss && target?.kind === MAPS[c.mapId].monster) || (target?.isFieldMvp && fieldMvpAllows(target,c)));
  if (target?.isFieldMvp && !bossFocus) target = null;
  if (manualFocus) {
    if (target && !bossFocus && distance(target, anchor) > leash) target = null;
  } else {
    if (!auto.enabled || !allowed(target)) target = null;
    const assisted = auto.enabled && c.order === 'farm' && (supported || pref === 'leader') && leader
      ? map.monsters.find(m => m.id === leader.targetId && allowed(m)) : null;
    if (assisted) target = assisted;
    const readyForBasic = c.attackTimer <= 0;
    // During cooldown, only reconsider an independent chase if
    // another eligible enemy is already within weapon reach, or sits clearly
    // closer than the lock with a clear approach. Cheap range checks keep
    // this out of the full path/target scan for distant mobs.
    if (!readyForBasic && target && !assisted && pref !== 'lowest' && !stationary && !inWeaponReach(target)) {
      let bestSquare=st.range*st.range;
      let nearby=null,closer=null,closerSquare=Infinity;
      const switchGap=distance(c,target)-1.25;
      for (const m of map.monsters) {
        if (m===target || m.hp<=0) continue;
        const dx=m.x-c.x,dy=m.y-c.y,square=dx*dx+dy*dy;
        if (square<=bestSquare && allowed(m) && inWeaponReach(m)) {
          if(nearby&&square>=bestSquare)continue;
          nearby=m;bestSquare=square;continue;
        }
        // A clearly closer eligible enemy with a clear approach beats the
        // lock even outside weapon reach. The absolute gap only ever moves
        // the lock nearer, so it cannot flip back and forth.
        if(nearby||switchGap<=0||square>=switchGap*switchGap||square>=closerSquare||
           !allowed(m)||!sameFloorRoom(c.mapId,c,m)||!clearFloorLine(c.mapId,c,m))continue;
        closer=m;closerSquare=square;
      }
      if (nearby) target=nearby;
      else if (closer) target=closer;
    }
    if (auto.enabled && (!target || (readyForBasic && !inWeaponReach(target)))) {
      const candidates = map.monsters.filter(allowed);
      // If we can attack now, don't chase an unshootable lock while an
      // eligible target in this room already offers a clear shot.
      const reachable = readyForBasic ? candidates.filter(inWeaponReach) : [];
      const choices = reachable.length ? reachable : target ? [] : candidates;
      if (pref === 'lowest') choices.sort((a, b) => a.hp - b.hp || distance(c, a) - distance(c, b));
      else choices.sort((a, b) => distance(c, a) - distance(c, b));
      if (!choices.length && target && !assisted && pref !== 'lowest' && !stationary) {
        // While chasing, a clearly closer enemy with a clear approach can
        // beat the old lock. The absolute gap keeps nearly tied targets from
        // flipping and never blocks a legitimate switch just because the lock
        // is far away: a proportional rule made long chases walk past mobs
        // that were only slightly nearer.
        let bestDistance = distance(c, target);
        const switchWithin = bestDistance - 1.25;
        for (const mob of candidates) {
          const d = distance(c, mob);
          if (d >= switchWithin || d >= bestDistance || !sameFloorRoom(c.mapId,c,mob) ||
              !clearFloorLine(c.mapId,c,mob)) continue;
          target = mob;
          bestDistance = d;
        }
      }
      target = choices[0] || target || null;
    }
    // A blocked lock may hide a legal ranged strike on another enemy. Preserve
    // normal basic-attack selection, party orders and manual targeting.
    if (target && (c.job === 'ninja' || c.job === 'kagerou' || c.job === 'oboro') &&
        auto.enabled && c.order === 'farm' && !c.partyId && !stationary && !supported && !assisted &&
        pref !== 'lowest' && pref !== 'leader' && !resurrectionPending && tactics.autoSkill &&
        !c.element && c.cooldown <= 0 &&
        (!sameFloorRoom(c.mapId,c,target) || !clearFloorLine(c.mapId,c,target))) {
      const isDirect = def => def?.shape === 'strike' && isRangedOpener(def,true) &&
        !['self','ground','lane'].includes(def.renewal?.origin || def.areaOrigin);
      const slots=rotationSkills(c).map(id=>SKILLS[id]).filter(isDirect);
      let limit=slots.reduce((n,def)=>Math.max(n,skillReach(st,def,c)),st.range);
      let alternate=null;
      for (const mob of map.monsters) {
        if (mob===target || !allowed(mob)) continue;
        const d=distance(c,mob);
        if (d<=st.range || d>limit || (alternate && d>=limit)) continue;
        const ready=readySkillInRange(s,c,st,mob);
        if (!isDirect(ready?.def) || !expandedWeaponReady(ready.def,expandedWeaponKinds(c,GEAR_ITEMS))) continue;
        alternate=mob; limit=d;
      }
      if (alternate) target=alternate;
    }
  }
  // Supports keep formation when there's no useful enemy nearby; they don't orbit or chase a retreating leader.
  if (!target) {
    c.targetId = null; c.status = c.order === 'hold' ? 'holding' : 'searching'; c.stance = c.attackFlash > 0 ? 'attack' : 'idle';
    if (!stationary && c.order === 'farm' && c.farmRadius && distance(c, c.home) > 1.2) { c.status = 'moving'; move(c, c.home, st.speed, dt); }
    else if (!stationary && c.order === 'farm' && role !== 'frontline' && leader && distance(c, leader) > 5.5) { c.status = 'moving'; move(c, leader, st.speed, dt); }
    return;
  }
  c.targetId = target.id;
  const d = distance(c, target);
  // A ready attack outranks spacing. Otherwise a close opponent can keep
  // a ranged unit kiting every frame without ever firing.
  const attackNow = c.attackTimer <= 0 && inWeaponReach(target);
  let desired = role === 'frontline' ? Math.max(1.25, st.range - 0.25) : Math.min(st.range * 0.78, role === 'support' ? 3.5 : st.range - 0.5);
  if (!stationary && !attackNow && role === 'support' && leader && distance(c, leader) > 8 && d > desired) {
    // Move partway toward the engagement, then reassess next step rather than chase continuously.
    const toward = distance(c, leader) > 5.5 ? leader : target;
    c.status = 'moving'; move(c, toward, st.speed, dt); return;
  }
  // Close only until the unit is inside its actual attack range. Stopping at
  // desired+0.45 can park melee units just outside reach, where both sides
  // stand frozen without ever resolving the attack.
  // Close enough to fight from here. Never less than a step outside melee, so a
  // short-ranged attacker still walks in far enough to connect.
  const closeTo = Math.max(1.4, Math.min(desired + 0.45, st.range - 0.1));
  const los = clearFloorLine(c.mapId,c,target);
  const canCast = !resurrectionPending && tactics.autoSkill && !c.element && c.cooldown <= 0 &&
    c.attackFlash <= 1e-6 && sameFloorRoom(c.mapId,c,target) && los;
  // A ready skill that already reaches the target ends the decision here. This
  // is what makes auto-skill work alongside auto-attack: the character fires
  // from where it stands instead of first walking into weapon range.
  if (canCast && d > st.range - 0.05) {
    const ready = readySkillInRange(s,c,st,target);
    if (ready) {
      face(c,target);
      if (useSkill(s,c,target)) { c.status='fighting'; return; }
    }
    if(tactics.spPotionAt>0&&!spPotionUsed && startSpAttack(s,c,st,target,{opener:true,stationary})){
      face(c,target);c.status='fighting';return;
    }
  }
  // Chase anything that is out of reach, or that has broken the line. Closing
  // distance always wins: a ranged unit that stops to defend an ideal spacing is
  // a unit that is not killing anything, and it is what produced the "hits once,
  // then walks away" report. Movement that reads as purposeful - closing on the
  // target - is worth more than a textbook distance.
  if (!stationary && !attackNow && (d > closeTo || !los) && (bossFocus || distance(target, anchor) <= leash)) { c.status = 'moving'; move(c, target, st.speed, dt); return; }
  // Preserve close-range Blitz Beat rotation priority. The falcon's
  // splash is centred on the enemy, and ranged openers use normal reach.
  if(!resurrectionPending&&tactics.autoSkill&&!c.element&&c.cooldown<=0&&
    d<=SKILLS.blitz_beat.radius&&sameFloorRoom(c.mapId,c,target)&&los&&
    nextReadyRotationSkill(s,c,st,target)?.id==='blitz_beat'){
    face(c,target);
    if(useSkill(s,c,target)){c.status='fighting';return;}
  }
  c.status = 'fighting'; c.stance = c.attackFlash > 0 ? 'attack' : 'idle'; face(c, target);
  if (!resurrectionPending && tactics.autoSkill) {
    const fundAttack=tactics.spPotionAt>0&&!spPotionUsed
      ? ()=>startSpAttack(s,c,st,target,{stationary}) : null;
    useAutoSkill(s,c,target,fundAttack);
  }
  if (c.cast || c.attackFlash > 1e-6) return;
  if (!c.autoBattle?.skillsOnly && target.hp > 0 && c.attackTimer <= 0 && inWeaponReach(target)) {
    const interval = st.interval;
    const carry = c.basicCadenceTargetId === target.id ? basicOvershoot : 0;
    c.attackTimer = interval - carry;
    c.basicCadenceTargetId = target.id;
    c.attackFlash = Math.min(0.3, c.attackTimer); c.stance = 'attack'; swing(c);
    const cardCrit=st.crit+normalCritByRace(st.ordinary,MONSTER_CARD_TRAITS[target.kind]?.race);
    const critical = cardCrit > 0 && random(s) < cardCrit;
    const autoMultiplier = assassinSustain(c,st) * (st.build?.rotation === 'rapid-crit' ? 1.3 : st.build?.rotation === 'trap-zone' || st.build?.rotation === 'debuff-control' ? 0.9 : 1);
    const infusion=imbuedBasicAttack(s,c,st,target);
    const converterFactor=infusion?1:affinityMultiplier(supplyBuff(c,'weapon')?.element,target.kind);
    const baseStrike=st.atk*autoMultiplier*kihopPhysicalFactor(s,c)*(.9+random(s)*.2);
    const rush=1+(supportTimed(c,'windmill_rush')?.bonus||0);
    const thrust=!st.isRangedAtk?supportTimed(c,'maximum_power_thrust'):null;
    const thrustFactor=thrust?.charges>0?1+thrust.power:1;
    const legacyCrit=critical&&!WORLD_DAMAGE_GROWTH_ENABLED?st.criticalHitMultiplier:1;
    const magicPart=(infusion?.amount||0)*st.magicDamageMultiplier;
    const landed=damage(s,c,target,(baseStrike*converterFactor*thrustFactor*rush+magicPart)*legacyCrit,
      st.range,critical?'critical':'hit',infusion?{basicInfusion:magicPart*legacyCrit}:null);
    if(landed&&thrust?.charges>0)thrust.charges--;
    if(landed&&target.hp>0&&ordinaryCombatTarget(target)&&!(target.statuses?.poison?.remaining>0)&&
       ['Dagger','Katar'].includes(expandedWeaponKinds(c,GEAR_ITEMS))){
      const venom=supportTimed(c,'gx_poisoning_weapon');
      if(venom?.charges>0){venom.charges--;applyStatus(s,c,target,'poison',4,venom.potency);}
    }
    const splash=baphometSplashFraction(st.futureMvp);
    if(landed&&splash>0&&c.hp>0){
      const nearby=map.monsters.filter(v=>v!==target&&v.hp>0&&fieldMvpAllows(v,c)&&distance(target,v)<=1.7&&sameFloorRoom(c.mapId,target,v)&&clearFloorLine(c.mapId,target,v)).slice(0,2);
      for(const victim of nearby)damage(s,c,victim,baseStrike*splash*affinityMultiplier(supplyBuff(c,'weapon')?.element,victim.kind),1.7,'skill-hit',{origin:target,magicPower:false,cardSecondary:true,skillCrit:false,suppressKillCards:true});
    }
    if(landed && infusion)infusion.imbue.hits--;
    const echo=landed&&target.hp>0&&expandedWeaponKinds(c,GEAR_ITEMS)==='Dagger'?supportTimed(c,'sc_shadow_spell'):null;
    if(echo?.charges>0&&++echo.chain>=3){
      echo.chain=0;echo.charges--;
      const value=st.matk*echo.factor*affinityMultiplier('ghost',target.kind);
      if(damage(s,c,target,value,st.range,'skill-hit',{skillId:'sc_shadow_spell',element:'ghost',magicPower:true,cardSecondary:true,skillCrit:false,suppressKillCards:true}))
        effect(s,map.id,target.x,target.y,'Shadow Spell','skill','ghostBlast',QUIET_SKILL_FX);
    }
    const astral=RENEWAL_BATTLE_STATE.get(c);
    if(landed&&target.hp>0&&astral?.stance?.name==='stellar'&&astral.fallingStars?.until>s.time&&
      target.statuses?.stellarMark?.sourceId===c.id&&target.statuses.stellarMark.remaining>0&&
      random(s)<.18+.018*astral.fallingStars.rank){
      const victims=map.monsters.filter(m=>m.hp>0&&fieldMvpAllows(m,c)&&distance(target,m)<=2.35&&
        sameFloorRoom(c.mapId,target,m)&&clearFloorLine(c.mapId,target,m)).slice(0,AREA_TARGETS);
      for(const m of victims)damage(s,c,m,st.atk*(.45+astral.fallingStars.rank*.10),2.35,'skill-hit',{origin:target,magic:false});
      effect(s,c.mapId,target.x,target.y,'Falling Stars','skill','starMark',QUIET_SKILL_FX);
    }
    const duple=supportTimed(c,'duple_light');
    if(landed&&duple&&!st.isRangedAtk&&target.hp>0&&random(s)<.13+duple.rank*.025){
      const value=(duple.magic?st.matk:st.atk)*(.44+duple.rank*.045)*affinityMultiplier('holy',target.kind);
      duple.magic=!duple.magic;
      if(damage(s,c,target,value,st.range,'skill-hit',{magic:!duple.magic}))effect(s,c.mapId,target.x,target.y,'Duple Light','skill','aspersio',QUIET_SKILL_FX);
    }
    const chainRank=learnedRank(c,'gun_chain_action');
    if(landed && target.hp>0 && chainRank && expandedWeaponKinds(c,GEAR_ITEMS)==='Revolver' && random(s)<chainRank*.03)
      damage(s,c,target,st.atk*autoMultiplier*.83,st.range,'hit');
  }
}
// Per-monster memo for the roam target; see wanderMonster. Not persisted.
const wanderSnapCache = new WeakMap();
// Deterministic, bounded roaming around a monster's home; no combat RNG draws.
function wanderMonster(s, m, def, dt) {
  const home = m.home || m;
  // A field MVP roams its whole encounter territory rather than a small ring:
  // it walks toward a destination outside the map's hunting zones, which is
  // where a player can see it coming and choose to avoid it. The leash is
  // replaced by that territory, not simply widened, so the boss still cannot be
  // dragged into a farming lane and used as a free AoE magnet.
  const roam = m.isFieldMvp
    ? fieldMvpRoamTarget(m, {
        zones: MAPS[m.mapId]?.zones || [],
        step: fieldMvpRoamPhaseFor(s.time, FIELD_MVP_ROAM_INTERVAL),
      })
    : null;
  const id = Number(m.id.slice(1)) || 0;
  const phase = Math.floor((s.time + (id % 17) * 0.31) / 4);
  if (!roam && phase % 3 === 0) { m.stance = 'idle'; return; }
  if (roam) {
    move(m, snapToFloor(m.mapId, fieldMvpClampToTerritory(roam, m, MAPS[m.mapId]?.zones || [])), def.speed * 0.6, dt);
    return;
  }
  const angle = ((id * 2.399963 + phase * 1.7) % (Math.PI * 2));
  const wanderRadius = isDensityRoamer(m.mapId,m.huntPackSlot) ? 4.5 : 1.8;
  // The target is a pure function of the 4-second phase and the home point, so
  // it repeats for ~40 fixed steps. snapToFloor is a grid search; snapping it
  // once per phase instead of once per step was worth about 3% of a catch-up.
  // Cached in a WeakMap so nothing extra is written into saves.
  let snap = wanderSnapCache.get(m);
  if (!snap || snap.phase !== phase || snap.hx !== home.x || snap.hy !== home.y || snap.radius !== wanderRadius) {
    snap = { phase, hx: home.x, hy: home.y, radius: wanderRadius,
      point: snapToFloor(m.mapId, { x: home.x + Math.cos(angle) * wanderRadius, y: home.y + Math.sin(angle) * wanderRadius }) };
    wanderSnapCache.set(m, snap);
  }
  move(m, snap.point, def.speed * 0.6, dt);
}
// Scope to a synchronous, no-command replay map pass. All candidates stay
// in their original map-array order; stale target ids are still checked.
let replayPackIndex=null;
function createReplayPackIndex(map){
  const source=map.monsters;
  const entry={map,source,length:source.length,positions:new Map(),groups:new Map(),valid:true};
  // Derive every ordinal from this pass, not a slot cached across ticks.
  for(let i=0;i<source.length;i++){
    const m=source[i];
    if(!m.targetId)continue;
    const key=packForMonsterKind(m.kind);
    if(!key)continue;
    let group=entry.groups.get(key);
    if(!group)entry.groups.set(key,group=[]);
    group.push(m);entry.positions.set(m,i);
  }
  return entry;
}
function noteReplayPackTarget(m){
  const x=replayPackIndex;
  if(!x||!x.valid||x.map.id!==m.mapId||!m.targetId||x.positions.has(m))return;
  const key=packForMonsterKind(m.kind);
  if(!key)return;
  const pos=x.source.indexOf(m);
  if(pos<0){x.valid=false;return;}
  x.positions.set(m,pos);
  let group=x.groups.get(key);
  if(!group)x.groups.set(key,group=[]);
  let i=group.length;
  while(i&&x.positions.get(group[i-1])>pos)i--;
  group.splice(i,0,m);
}
function replayPackCandidates(map, pack){
  const x=replayPackIndex;
  return x?.valid&&x.map===map&&x.source===map.monsters&&x.length===map.monsters.length?x.groups.get(pack)||[]:map.monsters;
}
function tickMonster(s, map, m, dt) {
  // A retreat may complete in this same tick. Clear any abandoned attempt
  // before DoTs, targeting or a final hit could run against the old roster.
  if (m.isFieldMvp && m.hp > 0 && m.mvpParticipants?.length) syncLiveFieldMvp(s, map, m);
  if (m.threatLock) m.threatLock = Math.max(0,m.threatLock-dt);
  m.attackFlash = Math.max(0, m.attackFlash - dt);
  if (m.hp <= 0) {
    if (MAPS[map.id].towerInstance) return;
    if (MAPS[map.id].boss) return;
    if (m.isFieldMvp) return; // MVP cooldowns use the active-only clock.
    m.respawn -= dt;
    if (m.respawn <= 0) {
      const r1 = random(s), r2 = random(s);
      // Both branches below only need map bounds, and the elite-slot test only
      // needs the catalog count, so the O(monsters) indexOf and a mapBounds()
      // rebuild are skipped unless this respawn can actually be an elite.
      const bounds = mapBounds(map.id);
      const eliteSlot=(m.isMiniBoss||m.huntPackSlot!==undefined)?false
        :map.monsters.indexOf(m)===roamingEliteSlot(MAPS[map.id]);
      if(m.isMiniBoss||eliteSlot){
        const p=roamingRankedSpawnPoint(map.id,MAPS[map.id].deploy,m.spawnHome??m.home,bounds,r1,r2);
        m.x=p.x;m.y=p.y;m.spawnHome={x:p.x,y:p.y};
        if(m.isMiniBoss)delete m.isElite;else m.isElite=true;
      } else {
        const origin = m.spawnHome || m.home || m;
        ({ x: m.x, y: m.y } = snapToFloor(map.id, {
          x: origin.x + (r1 - 0.5) * 3, y: origin.y + (r2 - 0.5) * 3,
        }));
        // Old checkpoints can still contain extra elites. Finish their
        // current encounters normally; they return as ordinary monsters.
        delete m.isElite;
      }
      m.home = { x: m.x, y: m.y };
      m.hp = monsterMaxHp(m); m.rewarded = false; m.targetId = null; m.statuses = {}; delete m.contributors;
    }
    return;
  }
  const nativeDef = MONSTERS[m.kind];
  const def = isTowerTemplateUnit(m) ? {...nativeDef,def:m.towerMvpDefense,speed:2,range:2.6,interval:2} : nativeDef;
  let hardControlled = false, slowed = false;
  // Read the status map once and keep the liveness count in step with the
  // deletions below, so the field loop never has to re-count it.
  const statuses = m.statuses || (m.statuses = {});
  for (const key in statuses) {
    const activeStatus = statuses[key];
    if (!activeStatus) continue;
    activeStatus.remaining -= dt;
    if (['poison', 'bleeding', 'burning'].includes(key) && activeStatus.potency > 0) {
      const contributor = s.characters.find(c => c.id === activeStatus.sourceId);
      const loss=soulSealLoss(s,m,activeStatus.potency*PLAYER_DAMAGE_SCALE*outgoingFactor(m,contributor)*dt);
      if (contributor&&loss) recordContribution(m, contributor);
      if(loss>0)sleepingEnemies.delete(m);
      m.hp -= loss;
      if (m.hp <= 0) { const source = s.characters.find(c => c.id === activeStatus.sourceId) || s.characters[0]; kill(s, m, source); return; }
    }
    if (['stun', 'freeze', 'stone'].includes(key) && activeStatus.remaining > 0) hardControlled = true;
    if (key === 'slow' && activeStatus.remaining > 0) slowed = true;
    if (activeStatus.remaining <= 0) delete statuses[key];
  }
  m.statusCount = Object.keys(statuses).length;
  const naturalProfile = mobProfile(m, def, MAPS[map.id]);
  const profile = isTowerTemplateUnit(m) ? {...naturalProfile,passive:false,ranged:false,aggroRadius:30,leashRadius:60,pack:null,assistRadius:0} : naturalProfile;
  if (hardControlled||(sleepingEnemies.get(m)??0)>s.time) { m.stance = 'idle'; return; }
  const home = m.home || m;
  let target = s.characters.find(c => c.id === m.targetId && active(c) && c.mapId === map.id && fieldMvpAllows(m,c) && sameFloorRoom(map.id,m,c));
  if (target && !m.threatLock && (distance(target, home) > profile.leashRadius || distance(m, home) > profile.leashRadius)) target = null;
  if (m.isFieldMvp) {
    // Wipe and recovery, wired from fieldMvpWipe/fieldMvpLeave in the pure
    // lifecycle. Everyone engaged is down but still on the field, so the roster
    // stays (a manual revive resumes the same fight and each character keeps its
    // own revive cooldown) while the MVP walks back to its spawn point instead of
    // camping a corpse. It does NOT heal: a half-finished fight stays half
    // finished, so retreating and returning is not a free reset.
    const roster = m.mvpParticipants || [];
    const standing = roster.length
      ? s.characters.some(c => roster.includes(c.id) && active(c) && c.mapId === map.id) : false;
    if (roster.length && !standing) {
      m.mvpPhase = 'reengaging'; m.targetId = null; m.stance = 'idle';
      const home = m.spawnHome || m.home;
      if (distance(m, home) > 0.3) move(m, home, def.speed * 0.8, dt);
      else m.mvpPhase = 'roaming';
      return;
    }
    if (standing && m.mvpPhase !== 'cooldown' && m.mvpPhase !== 'suspended') m.mvpPhase = 'engaged';
  }
  if (m.isFieldMvp && !target) {
    // A participant must be near the boss; nonparticipants are never acquired.
    target = s.characters.filter(c => active(c) && fieldMvpAllows(m,c) && sameFloorRoom(map.id,m,c) && distance(c,m) <= 18)
      .sort((a,b) => distance(a,m) - distance(b,m))[0];
  }
  if (!m.isFieldMvp && !target && !profile.passive && distance(m, home) <= profile.leashRadius) {
    // The stable sort previously chose tank first, then closest, then party order.
    // Most adventurers are out of reach: check range before visiting the room grid.
    let chosenDistance=Infinity,chosenTank=false;
    for(const c of s.characters){
      if(c.mapId!==map.id||!active(c))continue;
      const gap=distance(c,m);
      if(gap>profile.aggroRadius||distance(c,home)>profile.leashRadius||!sameFloorRoom(map.id,m,c))continue;
      const tank=selectedBuild(c.job,c.buildId)?.style==='tank';
      if(!target||(tank!==chosenTank?tank:gap<chosenDistance)){
        target=c;chosenTank=tank;chosenDistance=gap;
      }
    }
  }
  if (!m.isFieldMvp && !target && !profile.passive && distance(m, home) <= profile.leashRadius && profile.pack && profile.assistRadius > 0) {
    for (const packmate of replayPackCandidates(map,profile.pack)) {
      if (packmate === m || packmate.hp <= 0 || !packmate.targetId || distance(packmate, m) > profile.assistRadius || !sameFloorRoom(map.id,m,packmate)) continue;
      const packProfile = mobProfile(packmate, MONSTERS[packmate.kind], MAPS[map.id]);
      if (packProfile.passive || packProfile.pack !== profile.pack) continue;
      const assisted = s.characters.find(c => c.id === packmate.targetId && active(c) && c.mapId === map.id
        && sameFloorRoom(map.id,m,c) && distance(c, home) <= profile.leashRadius);
      if (assisted) { target = assisted; break; }
    }
  }
  const lostTarget = m.targetId && !target;
  const newlyTargeted=!m.targetId&&!!target;
  m.targetId = target?.id || null;
  if(newlyTargeted)noteReplayPackTarget(m);
  m.stance = m.attackFlash > 0 ? 'attack' : 'idle';
  if (!target) {
    if (m.attackFlash > 1e-6) return;
    if (!m.isFieldMvp && ((lostTarget && distance(m, home) > 0.2) || distance(m, home) > (isDensityRoamer(m.mapId,m.huntPackSlot) ? 5 : 2.5))) move(m, home, def.speed * (slowed ? 0.55 : 0.8), dt);
    else wanderMonster(s, m, def, dt);
    return;
  }
  m.timer = Math.max(0, m.timer - dt);
  if (m.attackFlash > 1e-6) return;
  const range = Math.max(0.5, def.range);
  const targetDistance = distance(m, target);
  if (!clearFloorLine(m.mapId, m, target)) { move(m, target, def.speed * (slowed ? 0.55 : 1), dt); return; }
  if (profile.ranged) {
    const preferredDistance = Math.min(range - 0.25, Math.max(2.3, range * 0.68));
    if (targetDistance < preferredDistance - 0.35) {
      let dx = m.x - target.x, dy = m.y - target.y;
      let length = Math.hypot(dx, dy);
      if (length < 0.01) { dx = m.x - home.x; dy = m.y - home.y; length = Math.hypot(dx, dy); }
      if (length < 0.01) { dx = 1; dy = 0; length = 1; }
      const retreatPoint = { x: target.x + dx / length * preferredDistance, y: target.y + dy / length * preferredDistance };
      const before = { x: m.x, y: m.y };
      move(m, retreatPoint, def.speed * (slowed ? 0.55 : 0.8), dt);
      if (distance(before, m) > 0.01) return;
    }
  }
  if (targetDistance > range) { move(m, target, def.speed * (slowed ? 0.55 : 1), dt); return; }
  face(m, target);
  if (m.timer <= 0) {
    m.timer = def.interval*(1+(m.statuses?.gloomyDay?.potency||0));
    const defense=RENEWAL_BATTLE_STATE.get(target);
    const personal=defense?.mapId===map.id && defense?.guard?.until>s.time ? defense.guard : null;
    const guard = (selectedBuild(target.job, target.buildId)?.style === 'tank' ? 0.72 : 1)
      * (personal?.type==='prestige' ? .86-personal.rank*.025 : 1);
    const accuracy = Object.hasOwn(m.statuses || {}, 'blind') || Object.hasOwn(m.statuses || {}, 'fear') ? 0.65 : 1;
    const curse = Object.hasOwn(m.statuses || {}, 'curse') ? 0.8 : 1;
    // A flat 0.55 floor here made dodge a hard wall at 45%: a regular monster's
    // accuracy term is worth about 0.06, so once flee passed 0.45 every further
    // point of AGI was thrown away. The floor now decays as the target gets
    // harder to hit, which keeps low-flee characters exactly where they were
    // while letting a committed FLEE build keep gaining - and it never drops
    // below 0.25, so no build is unhittable. High-ATK monsters still shrug the
    // floor off on their own, which is why an MVP remains dangerous to a dodger.
    const flee = stats(target).flee;
    const hitFloor = Math.max(0.25, 0.55 - Math.max(0, flee - 0.30) * 0.45);
    const hitChance = Math.max(hitFloor, Math.min(0.99, 0.95 + baselineMonsterAtk(m) * 0.001 - flee - (personal?.type==='hallucination' ? .08+personal.rank*.025 : 0))) * accuracy;
    if (random(s) <= hitChance) {
      const dst=stats(target);
      const source=MONSTER_CARD_TRAITS[m.kind]||{}, elem=AFFINITIES[m.kind]||source.element||'neutral';
      const resistance=normalIncomingFactor(dst.ordinary,{...source,element:elem,beats:ELEMENTS[elem]?.beats,ranged:profile.ranged});
      const dodge=Math.max(0,(dst.ordinary.stats.perfectDodge||0)/100);
      if(dodge>0&&random(s)<Math.min(.2,dodge)){effect(s,target.mapId,target.x,target.y,'Perfect dodge!','status');m.stance='attack';m.attackFlash=.4;swing(m);return;}
      const movingWithoutTarget=target.order==='move'&&!target.targetId;
      const cloak=movingWithoutTarget?1-Math.max(Math.min(.30,(dst.ordinary.stats.movingGuardPct||0)/100),ordinaryCombatTarget(m)?eremesMoveGuard(dst.futureMvp):0):1;
      const autoGuard=dst.ordinary.stats.guardChance>0&&random(s)<Math.min(.25,dst.ordinary.stats.guardChance/100);
      // Only resolve attack scaling when a hit will actually use it.
      const atk = monsterAtk(m)*(isThanatos(m)?THANATOS_CONTACT_FACTOR:(mvpTierProfile(m)?.contactScale??1));
      const rawHit=Math.max(1,Math.round(monsterHitDamage(m,atk,dst.def,guard,curse)*resistance*cloak*(autoGuard ? .50 : 1)));
      const coating=profile.ranged?(supportTimed(target,'full_chemical_protection')?.reduction||0):0;
      const parry=!profile.ranged?supportTimed(target,'counter_instinct'):null;
      const counter=parry?.hits>0?parry.reduction:0;
      if(counter){parry.hits--;if(!parry.hits)parry.remaining=0;}
      const weaponBlock=!profile.ranged?supportTimed(target,'gx_weapon_blocking'):null;
      const blocked=weaponBlock&&['Dagger','Katar'].includes(expandedWeaponKinds(target,GEAR_ITEMS))&&random(s)<weaponBlock.chance;
      if(blocked){
        renewalState(target).gxCounter={target:m,until:s.time+5};
        effect(s,target.mapId,target.x,target.y,'Counter opening','status');
      }
      const scaledHit=incomingLife(m,target,Math.max(1,Math.round(rawHit*(1-coating-counter)*(blocked ? .55 : 1))));
      const throughShield=absorbPraefatio(target,scaledHit);
      if(throughShield<scaledHit)effect(s,target.mapId,target.x,target.y,'Shielded','status');
      const hit=redirectDevotionHit(s,target,throughShield);
      if(hit<=0){m.stance='attack';m.attackFlash=.4;swing(m);return;}
      target.hp = Math.max(0, target.hp - hit);
      if(target.hp>0&&personal?.type==='kaahi'&&target.sp>=3){
        const restore=Math.min(stats(target).hp-target.hp,vitalityAmount(target,hit*(.24+personal.rank*.045)*(1+.02*learnedRank(target,'sl_guardian_spirit')),Math.ceil));
        if(restore>0){target.sp-=3;target.hp+=restore;effect(s,target.mapId,target.x,target.y,'+'+restore,'heal','soulLink');}
      }
      recordContribution(m, target);
      effect(s, target.mapId, target.x, target.y, String(hit), 'incoming');
      if(!dst.ordinary.stats.noCastCancel)interruptCast(s, target);
      if(target.hp>0&&m.hp>0&&fieldMvpAllows(m,target)){applyCardOnHit(s,target,m,dst.ordinary,'hit');}
      if(target.hp>0 && m.hp>0 && fieldMvpAllows(m,target)){
        const earthquake=ifritPulseChance(dst.futureMvp);
        if(earthquake>0&&ordinaryCombatTarget(m)&&!onCooldown(target,'@card/ifrit')&&random(s)<earthquake){
          startCooldown(target,'@card/ifrit',10);
          committedCast(s,target,'Earthquake','quake',target);
          const victims=map.monsters.filter(v=>v.hp>0&&ordinaryCombatTarget(v)&&distance(target,v)<=2.25&&sameFloorRoom(m.mapId,target,v)&&clearFloorLine(m.mapId,target,v)).slice(0,3);
          for(const v of victims)damage(s,target,v,dst.atk*.65,2.25,'skill-hit',{origin:target,magicPower:false,cardSecondary:true,skillCrit:false,suppressKillCards:true});
        }
        if(m.hp>0&&dst.cardPlaystyles.orcLordBoss&&!profile.ranged){
          const reflected=soulSealLoss(s,m,Math.floor(hit/incomingVitalityScale(m,target)*.2*dst.cardPlaystyles.orcLordBoss*outgoingFactor(m,target)));
          if(reflected>0){recordContribution(m,target);m.hp-=reflected;effect(s,m.mapId,m.x,m.y,String(reflected),'skill-hit');if(m.hp<=0)kill(s,m,target);}
        }
        if(m.hp>0&&dst.cardPlaystyles.darkLord&&!onCooldown(target,CARD_PROC_TIMER)&&random(s)<.1*dst.cardPlaystyles.darkLord){
          startCooldown(target,CARD_PROC_TIMER,8);
          committedCast(s,target,'Meteor Storm','meteor',m);
          const victims=map.monsters.filter(v=>v.hp>0&&fieldMvpAllows(v,target)&&distance(m,v)<=2.5&&sameFloorRoom(m.mapId,m,v)&&clearFloorLine(m.mapId,m,v)).slice(0,4);
            for(const v of victims)damage(s,target,v,dst.matk*.75,2.5,'skill-hit',{origin:m,magicPower:true,cardSecondary:true,skillCrit:false});
        }
      }
    } else effect(s, target.mapId, target.x, target.y, 'Dodge!', 'status');
    m.stance = 'attack'; m.attackFlash = 0.4; swing(m);
  }
}
function tickPhreeoni(s, dt) {
  const map = s.maps.lair;
  if (map.bossDefeated) return;
  const fighters = s.characters.filter(c => active(c) && c.mapId === map.id);
  if (!fighters.length) { map.telegraph = null; return; }
  const cast = map.telegraph;
  if (cast) {
    const marked = fighters.find(c => c.id === cast.markedId);
    if (cast.markedId && !marked) { map.telegraph = null; return; }
    if (marked) { cast.x = marked.x; cast.y = marked.y; }
    cast.remaining -= dt;
    if (cast.remaining <= 0) {
      const inside = fighters.filter(c => distance(c, cast) < cast.radius);
      const base = monsterAtk({ kind: 'phreeoni', mapId: map.id });
      const scale=mvpTierProfile({mapId:map.id,kind:'phreeoni'})?.patternScale ?? 1;
      const amount = marked ? Math.ceil(base * 1.2 * scale / Math.max(1, inside.length)) : Math.round(base * 0.73 * scale);
      for (const c of inside) {
        c.hp = Math.max(0, c.hp - incomingLife({mapId:map.id,kind:'phreeoni'},c,amount)); interruptCast(s, c); effect(s, map.id, c.x, c.y, String(incomingLife({mapId:map.id,kind:'phreeoni'},c,amount)), 'boss-hit');
      }
      map.telegraph = null;
    }
  }
  map.bossTimer -= dt;
  if (map.bossTimer > 0) return;
  const target = fighters[Math.floor(random(s) * fighters.length)];
  const gather = !map.lastGather;
  map.telegraph = { x: target.x, y: target.y, radius: gather ? 4 : 5, remaining: 3.5, duration: 3.5 };
  if (gather) map.telegraph.markedId = target.id;
  map.lastGather = gather; map.bossTimer = 10;
}
// Field MVP telegraphs.
//
// Measured problem this addresses (docs/balance/MVP-ACTIVATION-DECISION.md): a
// party at an MVP's own level killed every encounter in 30-100s and never fell
// below 45% HP, and multiplying MVP HP by six stretched the fight without ever
// creating danger. The encounters had exactly one damage source - the ordinary
// melee swing shared with every farm species - so there was nothing to react to
// and nothing to get wrong.
//
// Each engaged MVP now winds up a telegraphed area attack on a fixed cadence. It
// rides the same `map.telegraph` channel the dedicated bosses use, which means
// the renderer, the HUD cast warning and the save validator already understand
// it. Two properties matter more than the damage:
//
//   * It is avoidable. The zone is painted for MVP_TELEGRAPH_SECONDS and a
//     player who leaves it takes nothing, so the mechanic rewards paying
//     attention instead of gear.
//   * It only ever touches participants. A bystander farming the same field is
//     never hit, which keeps the "roams but does not attack ordinary farmers"
//     rule intact.
export const MVP_TELEGRAPH_INTERVAL = 9;
export const MVP_TELEGRAPH_SECONDS = 2.6;
export const MVP_TELEGRAPH_RADIUS = 4.2;
// Share of the MVP's ATK the telegraphed hit lands for. The melee swing is
// unchanged; this is the attack that punishes standing in the wrong place.
export const MVP_TELEGRAPH_DAMAGE = 2.4;

function tickFieldMvpTelegraphs(s, dt, isolatedMap) {
  for (const [mapId, encId] of Object.entries(FIELD_MVP_BY_MAP)) {
    const enc = FIELD_MVP_ENCOUNTERS[encId];
    if(mapId===isolatedMap)continue;
    const map = s.maps[mapId];
    if (!enc || !map || map.boss) continue;
    const mvp = map.monsters.find(m => m.isFieldMvp && m.hp > 0);
    if (!mvp) { if (map.telegraph?.mvpId) map.telegraph = null; continue; }
    const fighters = s.characters.filter(c => active(c) && c.mapId === mapId && mvp.mvpParticipants?.includes(c.id) && sameFloorRoom(mapId,mvp,c));
    if (!fighters.length) { if (map.telegraph?.mvpId) map.telegraph = null; mvp.mvpChase = {}; continue; }
    // Movement is what answers the wind-up, so the wind-up has to land where the
    // party has stopped. Accumulate real per-tick displacement (characters do not
    // carry a last-position field) between casts, and reset each time it fires.
    const chase = (mvp.mvpChase ||= {});
    for (const c of fighters) {
      if (c.mvpTrackX === undefined) { c.mvpTrackX = c.x; c.mvpTrackY = c.y; }
      chase[c.id] = (chase[c.id] || 0) + Math.hypot(c.x - c.mvpTrackX, c.y - c.mvpTrackY);
      c.mvpTrackX = c.x; c.mvpTrackY = c.y;
    }
    // Off cooldown a roaming MVP keeps a short fuse so engaging it is not a
    // waiting game; while engaged it settles into a steady cadence.
    const cast = map.telegraph;
    if (cast?.mvpId) {
      const p = fieldMvpTelegraphShape(enc, cast);
      if (p.shape === 'guard') { cast.x = mvp.x; cast.y = mvp.y; }
      if (p.shape === 'spread' && cast.remaining > 1.2 && cast.mvpMarkIds) {
        for (const [i, id] of cast.mvpMarkIds.entries()) {
          const c = fighters.find(v=>v.id===id), zone = i === 0 ? cast : cast.mvpZones?.[i-1];
          if (c && zone) { zone.x = c.x; zone.y = c.y; }
        }
      }
      if (p.interruptible && mvp.statuses?.stun?.remaining > 0) {
        map.telegraph = null;
        mvp.mvpTelegraphTimer = mvpTierProfile(mvp)?.warningCadence??MVP_TELEGRAPH_INTERVAL;
        effect(s, mapId, mvp.x, mvp.y, `${enc.warning} interrupted`, 'skill');
        continue;
      }
      cast.remaining -= dt*(p.shape==='guard'?1:1-(mvp.statuses?.gloomyDay?.potency||0));
      if (cast.remaining <= 0) {
        if (p.shape === 'guard') { map.telegraph = null; continue; }
        const zones = fieldMvpZones(cast);
        const caught = fighters.map(c => ({ c, count: zones.filter(zone =>
          sameFloorRoom(mapId,zone,c) && fieldMvpZoneContains(zone,c) && clearFloorLine(mapId,zone,c)).length
        })).filter(({count}) => count > 0);
        const base = monsterAtk(mvp) * MVP_TELEGRAPH_DAMAGE * (p.punish || 1) / (p.pulses || 1) * (mvpTierProfile(mvp)?.patternScale ?? 1);
        for (const {c,count} of caught) {
          const share = p.shape === 'stack' ? caught.filter(v=>distance(v.c,c)<=3.2 && clearFloorLine(mapId,v.c,c)).length : 1;
          const magical=MAGIC_MVP_PATTERNS.has(enc.id);
          const ward=magical?Math.max(supportTimed(c,'lover_symphony')?.bonus||0,supportTimed(c,'rg_piety')?.bonus||0):0;
          const amount = incomingLife(mvp,c,Math.round(base * count / Math.max(1,share) * mvpGroundFactor(stats(c).cardPlaystyles,magical)*(1-ward)));
          c.hp = Math.max(0, c.hp - amount);
          recordContribution(mvp, c);
          interruptCast(s, c);
          effect(s, mapId, c.x, c.y, String(amount), 'boss-hit');
        }
        if (p.charge && Number.isFinite(cast.mvpAngle)) {
          // Follow the marked lane but stop at the last reachable position.
          for (let d = 0.5; d <= cast.radius; d += 0.5) {
            const next = { x: cast.x + Math.cos(cast.mvpAngle) * d, y: cast.y + Math.sin(cast.mvpAngle) * d };
            if (!clearFloorLine(mapId,mvp,next)) break;
            Object.assign(mvp,next);
          }
        }
        if(mvpTierProfile(mvp)&&mvp.kind==='gloomUnderNight'&&cast.mvpFollowUp){
          // Escaping the circles prevents their large hit. The cavern's
          // embers still cost party HP, so a healer and supplies matter.
          endgameMvpPulse(s,mvp,fighters,ENDGAME_PRESSURE.gloom);
        }
        effect(s, mapId, cast.x, cast.y, caught.length ? `${fieldMvpCastName(enc, cast)} lands` : 'Evaded', 'danger');
        if (p.fx) for (const zone of zones) effect(s,mapId,zone.x,zone.y,'','fx',p.fx);
        if ((cast.mvpBeat || 1) < (p.pulses || 1)) {
          cast.mvpBeat = (cast.mvpBeat || 1) + 1;
          cast.remaining = cast.duration = p.beat;
          if (p.sweep && Number.isFinite(cast.mvpAngle)) {
            const next = cast.mvpAngle + p.sweep;
            cast.mvpAngle = Math.atan2(Math.sin(next),Math.cos(next));
          }
        } else map.telegraph = null;
      }
      continue;
    }
    mvp.mvpTelegraphTimer = Math.max(0, (mvp.mvpTelegraphTimer ?? 4) - dt);
    if (mvp.mvpTelegraphTimer > 0) continue;
    // Target whoever has moved least since the last cast. Ties are broken toward
    // the healthiest participant, so a stationary party is nudged to move rather
    // than finished off: a party at 20% that already lost the exchange should not
    // eat a guaranteed second hit for standing still while healing.
    const target = fighters
      .map(c => ({ c, moved: chase[c.id] || 0, share: c.hp / Math.max(1, stats(c).hp) }))
      .sort((a, b) => (a.moved - b.moved) || (b.share - a.share))[0].c;
    mvp.mvpChase = {};
    const useFollowUp = Boolean(enc.followUp && mvp.mvpUseFollowUp);
    const { shape, radius, seconds, innerRadius, width } = useFollowUp ? enc.followUp : enc.pattern;
    if (enc.followUp) mvp.mvpUseFollowUp = !useFollowUp;
    const anchor = ['burst','spread','meteor'].includes(shape) ? target : mvp;
    const next = { x: anchor.x, y: anchor.y, radius, remaining: seconds, duration: seconds, mvpId: mvp.id };
    if (useFollowUp) next.mvpFollowUp = true;
    if (shape === 'ring') next.innerRadius = innerRadius;
    if (shape === 'guard') {
      next.mvpGuarded = [];
      if (enc.followUp?.fx) effect(s,mapId,anchor.x,anchor.y,'','fx',enc.followUp.fx);
    }
    if (shape === 'cone' || shape === 'lane') next.mvpAngle = Math.atan2(target.y - anchor.y, target.x - anchor.x);
    if (shape === 'lane') next.mvpWidth = width;
    if (shape === 'spread') {
      const others = fighters.filter(c=>c!==target);
      next.mvpMarkIds = [target.id,...others.map(c=>c.id)];
      next.mvpZones = others.map(c=>({x:c.x,y:c.y,radius}));
    }
    if (shape === 'meteor') {
      const phase = Math.atan2(target.y - mvp.y, target.x - mvp.x);
      next.mvpZones = [phase+1.2,phase-1.2].map(a=>({
        ...snapToFloorInRoom(mapId, target, { x: target.x + Math.cos(a)*radius*1.9, y: target.y + Math.sin(a)*radius*1.9 }),
        radius,
      })).filter(z=>distance(z,target)>radius);
    }
    map.telegraph = next;
    mvp.mvpTelegraphTimer = mvpTierProfile(mvp)?.warningCadence??MVP_TELEGRAPH_INTERVAL;
  }
}

// Alternate the safe spot on live Thanatos pulls. This isn't a save field:
// a reloaded fight opens with the same fully telegraphed center cast.
const thanatosRingNext=new WeakMap();
const thanatosTrialCasts=new WeakMap(), thanatosTrialTaunts=new WeakMap();
const THANATOS=THANATOS_MAP_ID;
const thanatosByMap=new WeakMap();
const isThanatos=isThanatosPilot;
function hasInterceptableStrike(boss){
  return isThanatos(boss)||Boolean(mvpTierProfile(boss)&&boss.kind==='eremesMvp');
}
function markThanatosTaunt(s,actor,boss,rank){
  if(!hasInterceptableStrike(boss))return;
  thanatosTrialTaunts.set(boss,{id:actor.id,until:s.time+rank+1});
  const cast=s.maps[boss.mapId].telegraph;
  if(!cast?.cleaveTarget||cast.cleaveIntercepted||cast.remaining<=0||cast.cleaveTarget===actor.id||!active(actor)||actor.order==='retreat')return;
  const marked=s.characters.find(c=>c.id===cast.cleaveTarget);
  if(!marked?.partyId||marked.partyId!==actor.partyId)return;
  cast.cleaveOriginal=marked.id;
  cast.cleaveTarget=actor.id;
  cast.cleaveIntercepted=true;
  effect(s,boss.mapId,actor.x,actor.y,'Strike intercepted','status');
}

function soulSealLoss(s,m,requested) {
  return isThanatos(m)?soulSealDamage(m.hp,monsterMaxHp(m),requested,thanatosByMap.get(s.maps[THANATOS])?.phase==='broken'):requested;
}
export function thanatosSoulSealStatus(s){
  const phase=thanatosByMap.get(s.maps[THANATOS]);
  return phase?{phase:phase.phase,points:phase.points.map(p=>({...p,held:s.characters.some(c=>c.mapId===THANATOS&&active(c)&&c.order!=='retreat'&&c.partyId&&distance(c,p)<=SEAL_RADIUS)})),occupied:phase.occupied,required:REQUIRED_SOUL_SEALS,hold:phase.hold}:null;
}
function assignThanatosSeals(s,cmd){
  const field=s.maps[THANATOS],phase=thanatosByMap.get(field);
  if(phase?.phase!=='shielded')return 'Wait for the Soul Seals to appear.';
  const u=s.characters.find(c=>c.id===cmd.id);
  const team=s.characters.filter(c=>u?.partyId&&c.partyId===u.partyId&&active(c)&&c.mapId===THANATOS&&c.order!=='retreat');
  if(team.length<REQUIRED_SOUL_SEALS)return 'Bring at least four standing members of one party to hold the Soul Seals.';
  const left=new Set(team), orders=[];
  const points=new Set(phase.points);
  while(left.size&&points.size){
    let pair;
    for(const actor of left)for(const point of points){
      const travel=distance(actor,point);
      if(!pair||travel<pair.travel)pair={actor,point,travel};
    }
    left.delete(pair.actor);points.delete(pair.point);orders.push([pair.actor,pair.point]);
  }
  for(const [actor,point] of orders){
    const result=applyCommand(s,{type:'move',ids:[actor.id],individual:true,point});
    if(result)return result;
    phase.assignments.set(actor.id,point);
  }
  return null;
}
function tickThanatosSeals(s,boss,field,fighters,dt){
  let phase=thanatosByMap.get(field);
  if(phase?.phase==='broken'||boss.hp>Math.ceil(monsterMaxHp(boss)/2))return;
  if(!phase){
    const pivot=boss.spawnHome||boss.home||boss;
    const points=placeSoulSeals(pivot,p=>onFloor(THANATOS,p)&&sameFloorRoom(THANATOS,pivot,p)&&clearFloorLine(THANATOS,pivot,p));
    if(!points){log(s,'Soul Seal placement failed. Retreat and re-enter the expedition.');return;}
    phase={phase:'shielded',points,occupied:0,hold:0,assignments:new Map()};
    thanatosByMap.set(field,phase);
    effect(s,THANATOS,boss.x,boss.y,'Soul Shield: hold four seals','danger');
    for(let i=0;i<points.length;i++)effect(s,THANATOS,points[i].x,points[i].y,'Seal '+(i+1),'status');
  }
  phase.occupied=countSoulSeals(phase.points,fighters);
  phase.hold=phase.occupied>=REQUIRED_SOUL_SEALS?Math.min(SEAL_HOLD_SECONDS,phase.hold+dt):0;
  if(phase.hold+1e-6<SEAL_HOLD_SECONDS)return;
  phase.phase='broken';
  effect(s,THANATOS,boss.x,boss.y,'Soul Shield broken','status');
  for(const c of fighters)if(phase.assignments.has(c.id)&&c.order==='hold')applyCommand(s,{type:'focus',ids:[c.id],individual:true,targetId:boss.id});
}

// Internal prototype-only telegraph damage. Reuse normal monster damage,
// vitality, shield and devotion handling; never accept this as a UI command.
export function applyTowerWarning(s,boss,ids,shared=false) {
  if (!MAPS[boss?.mapId]?.towerInstance || boss.hp<=0 || !Array.isArray(ids)) return;
  const field=s.maps[boss.mapId];
  if (!field?.monsters.includes(boss)) return;
  const victims=s.characters.filter(c=>ids.includes(c.id)&&c.mapId===boss.mapId&&c.hp>0);
  for(const c of victims) {
    const raw=monsterHitDamage(boss,monsterAtk(boss)*1.5,stats(c).def);
    const amount=incomingLife(boss,c,raw)/(shared?Math.max(1,victims.length):1);
    const hit=redirectDevotionHit(s,c,absorbPraefatio(c,Math.max(1,Math.round(amount))));
    c.hp=Math.max(0,c.hp-hit);
    if(hit>0)interruptCast(s,c);
    effect(s,c.mapId,c.x,c.y,String(hit),'boss-hit');
  }
}

function tickBoss(s, dt, id='arena') {
  const map=s.maps[id], kind=MAPS[id].monster;
  const regional=Boolean(MAPS[id].bossSpawn);
  if (map.bossDefeated) { thanatosRingNext.delete(map); thanatosByMap.delete(map); return; }
  const fighters = s.characters.filter(c => active(c) && c.mapId === id);
  if (!fighters.length) { map.telegraph = null; thanatosRingNext.delete(map); return; }
  const boss=map.monsters.find(m=>m.kind===kind && m.hp>0);
  if (!boss) return;
  if(isThanatos(boss))tickThanatosSeals(s,boss,map,fighters,dt);
  if (id==='biolabs-3f' && map.telegraph && !map.telegraph.cleaveTarget && boss.statuses?.stun?.remaining>0) {
    map.telegraph=null; map.bossTimer=7;
    effect(s,id,boss.x,boss.y,'Cast interrupted','skill');
  }
  if (map.telegraph) {
    map.telegraph.remaining -= dt;
    if (map.telegraph.remaining <= 0) {
      const t = map.telegraph;
      const hitDamage = Math.round(monsterAtk(boss) * (regional ? 1.45 : t.innerRadius ? 1.5 : 1.1) * (isThanatos(boss)?THANATOS_WARNING_FACTOR:(mvpTierProfile(boss)?.patternScale??1)));
      if(hasInterceptableStrike(boss)&&t.cleaveTarget){
        const defender=fighters.find(c=>c.id===t.cleaveTarget&&c.order!=='retreat')
          ||fighters.find(c=>c.id===t.cleaveOriginal&&c.order!=='retreat');
        if(defender){
          const st=stats(defender);
          const mitigation=selectedBuild(defender.job,defender.buildId)?.style==='tank'?.72:1;
          const raw=monsterHitDamage(boss,monsterAtk(boss)*(isThanatos(boss)?THANATOS_CLEAVE_FACTOR:7.15),st.def,mitigation);
          const loss=redirectDevotionHit(s,defender,absorbPraefatio(defender,incomingLife(boss,defender,raw)));
          defender.hp=Math.max(0,defender.hp-loss);interruptCast(s,defender);
          effect(s,id,defender.x,defender.y,String(loss),'boss-hit');
        }
        endgameMvpPulse(s,boss,fighters,isThanatos(boss)?ENDGAME_PRESSURE.thanatos:ENDGAME_PRESSURE.eremes);
        map.telegraph=null;
      }else{
      for (const c of fighters) {
        const d = distance(c, t);
        if (d < (t.innerRadius || 0) || d >= t.radius) continue;
        const amount=incomingLife(boss,c,hitDamage);
        c.hp = Math.max(0, c.hp - amount); interruptCast(s, c);
        effect(s, id, c.x, c.y, String(amount), 'boss-hit');
      }
      effect(s, id, t.x, t.y, id==='biolabs-3f'?'Containment Burst':id==='thanatos-tower'?(t.innerRadius?'Memory Seal':'Soul Rupture'):t.innerRadius ? 'Sanctuary Ring' : 'Dark Cross', 'danger');
      map.telegraph = null;
      }
    }
  }
  map.bossTimer -= dt;
  if (map.bossTimer <= 0) {
    const target = fighters[Math.floor(random(s) * fighters.length)];
    if(hasInterceptableStrike(boss)){
      const nextCast=(thanatosTrialCasts.get(map)||0)+1;
      thanatosTrialCasts.set(map,nextCast);
      if(nextCast%(isThanatos(boss)?3:2)===0){
        const mark=thanatosTrialTaunts.get(boss);
        const victim=(mark?.until>s.time&&fighters.find(c=>c.id===mark.id))||fighters.find(c=>c.id===boss.targetId)||target;
        map.telegraph={cleaveTarget:victim.id,x:victim.x,y:victim.y,radius:0,remaining:2.9,duration:2.9};
        map.bossTimer=isThanatos(boss)?6.75:(mvpTierProfile(boss)?.warningCadence??8);return;
      }
    }
    if (id==='thanatos-tower') {
      const ring=thanatosRingNext.get(map)===true;
      const phaseTwo=boss.hp<=monsterMaxHp(boss)/2;
      const seconds=phaseTwo?2.9:3.3;
      // The rupture snapshots a fighter's position so the warning remains
      // truthful even when either the boss or the party keeps moving.
      const anchor=ring?boss:target;
      map.telegraph={x:anchor.x,y:anchor.y,radius:ring?8:4.3,
        ...(ring?{innerRadius:3}:{}),remaining:seconds,duration:seconds};
      thanatosRingNext.set(map,!ring);
    } else if (boss.hp <= monsterMaxHp(boss) / 2) {
      map.telegraph = { x: boss.x, y: boss.y, radius: 8, innerRadius: 3, remaining: 3, duration: 3 };
    } else {
      map.telegraph = { x: target.x, y: target.y, radius: 4, remaining: 2.5, duration: 2.5 };
    }
    map.bossTimer = isThanatos(boss)?6.75:(mvpTierProfile(boss)?.warningCadence??(regional?8:10));
    if(regional) return;
    map.monsters = map.monsters.filter(m => m.kind === 'baphomet' || m.hp > 0);
    if (map.monsters.filter(m => m.kind === 'willow').length < 2) spawn(s, 'arena', 'willow', { x: -4, y: -4 });
  }
}
function spacePartyMembers(characters, dt) {
  for (let i = 0; i < characters.length; i++) {
    const a = characters[i];
    if (!active(a) || !a.partyId || a.order !== 'farm' || a.cast) continue;
    for (const b of characters.slice(i + 1)) {
      if (!active(b) || b.partyId !== a.partyId || b.mapId !== a.mapId || b.order !== 'farm' || b.cast) continue;
      const d = distance(a, b);
      if (d >= 1.35) continue;
      const push = Math.min((1.35 - d) / 2, dt);
      const dx = d ? (a.x - b.x) / d : 1;
      const dy = d ? (a.y - b.y) / d : 0;
      for (const [unit, direction] of [[a, 1], [b, -1]]) {
        const b2 = mapBounds(unit.mapId);
        const next = { x:Math.max(-b2.x, Math.min(b2.x, unit.x + dx * push * direction)),
          y:Math.max(-b2.y, Math.min(b2.y, unit.y + dy * push * direction)) };
        if (clearFloorLine(unit.mapId,unit,next)) { unit.x=next.x; unit.y=next.y; }
      }
    }
  }
}
// Prepare before character ticks, including direct offline ticks and hidden-tab
// catch-up. Keep fallen participants engaged for revival; departure,
// offline time or hidden-tab time resets an unfinished encounter.
function suspendFieldMvp(s, map, m) {
  // A live MVP is put down and labelled suspended. A dead one keeps whatever the
  // kill path recorded; its label is driven by the timer, never invented here.
  if (m.hp > 0) { m.hp = monsterMaxHp(m); m.rewarded = false; m.mvpPhase = 'suspended'; }
  else if (m.respawn > 0) m.mvpPhase = 'cooldown';
  m.mvpParticipants = []; m.targetId = null; m.statuses = {}; m.attackFlash = 0; m.stance = 'idle';
  m.mvpContributors = {}; m.mvpChase = {};
  delete m.contributors; delete m.threatLock; delete m.mvpTelegraphTimer; delete m.mvpUseFollowUp;
  if (map.telegraph?.mvpId === m.id) map.telegraph = null;
  for (const c of s.characters) if (c.mapId === map.id) {
    delete c.mvpTrackX; delete c.mvpTrackY;
    mvpCounterOrders.delete(c);
    if (c.cast?.targetId === m.id) c.cast = null;
    if (c.targetId === m.id) { c.targetId = null; if (c.order === 'focus') c.order = 'farm'; }
  }
}
// Retain downed participants who are still here, but a player who leaves
// must explicitly opt in again. Partial departures preserve the encounter's
// damage and actual contribution levels; a full departure abandons the attempt.
function syncLiveFieldMvp(s, map, m) {
  if (m.mvpPhase === 'suspended') m.mvpPhase = 'roaming';
  const roster = m.mvpParticipants || [];
  if (!roster.length) return;
  const present = roster.filter(id => s.characters.some(c => c.id === id && c.mapId === map.id));
  if (present.length === roster.length) return;
  if (!present.length) {
    suspendFieldMvp(s, map, m);
    m.mvpPhase = 'roaming';
    return;
  }
  m.mvpParticipants = present;
  if (m.targetId && !present.includes(m.targetId)) m.targetId = null;
  for (const c of s.characters) if (roster.includes(c.id) && !present.includes(c.id)) {
    delete c.mvpTrackX; delete c.mvpTrackY;
    if (m.mvpChase) delete m.mvpChase[c.id];
  }
}
// The single source of the defeated-MVP respawn window. Kept as a function so
// the value stays in the registry rather than being inlined at call sites.
export const fieldMvpSpawnSeconds = () => FIELD_MVP_RESPAWN_SECONDS;

// Explicit fixture creation places an authentic encounter at a chosen point.
// Ordinary solo play uses the encounter's native anchor on its first active tick.
export function createFieldMvpFixture(s, encounterId, { at } = {}) {
  const enc = FIELD_MVP_ENCOUNTERS[encounterId];
  if (!enc) throw new Error(`Unknown field MVP encounter: ${encounterId}`);
  if (!fieldMvpArtReady(enc)) throw new Error(`Field MVP ${encounterId} has no authentic art yet and cannot be instantiated`);
  const map = s.maps[enc.mapId];
  if (!map) throw new Error(`Field MVP ${encounterId} target map is missing: ${enc.mapId}`);
  if (map.monsters.some(m => m.isFieldMvp)) return map.monsters.find(m => m.isFieldMvp);
  const anchor = at
    || s.characters.find(c => c.mapId === map.id)
    || map.monsters.find(m => m.isMiniBoss)
    || map.monsters[0];
  const pos = snapToFloor(map.id, anchor ? { x: anchor.x, y: anchor.y } : { x: 0, y: 0 });
  return spawnFieldMvp(s, map, enc, pos);
}

// Rollout IDs must not consume the regular item/unit counter: ordinary farming
// in the foreground and offline must produce exactly the same saved item IDs.
const FIELD_MVP_UNIT_IDS = Object.freeze(Object.fromEntries(
  Object.keys(FIELD_MVP_ENCOUNTERS).map((id, index) => [id, 'm0' + (index + 1)]),
));
function spawnFieldMvp(s, map, enc, pos, unitId) {
  const unit = { id: unitId ?? ('m' + s.nextId++), kind: enc.kind, mapId: enc.mapId, x: pos.x, y: pos.y,
    home: { ...pos }, spawnHome: { ...pos }, hp: 1, timer: 1, respawn: 0, targetId: null,
    statuses: {}, stance: 'idle', direction: 0, attackFlash: 0, isFieldMvp: true,
    mvpParticipants: [], mvpContributors: {}, mvpPhase: 'roaming' };
  unit.hp = monsterMaxHp(unit);
  map.monsters.push(unit);
  return unit;
}

// Authored, consent-only encounters are live in solo play.
export const FIELD_MVP_SPAWN_GATE = Object.freeze({
  enabled: Object.freeze([]),
  allArtReady: true,
});

export function fieldMvpSpawnEnabled(enc, gate = FIELD_MVP_SPAWN_GATE) {
  if (!fieldMvpArtReady(enc)) return false;
  return gate?.allArtReady === true || (gate?.enabled || []).includes(enc?.id);
}

// Additive: never removes or rewrites an ordinary monster.
export function populateFieldMvps(s, map, gate = FIELD_MVP_SPAWN_GATE) {
  const field = s.maps[map.id];
  if (!field) return [];
  const enc = fieldMvpForMap(map.id);
  if (!enc || !fieldMvpSpawnEnabled(enc, gate)) return [];
  if (field.monsters.some(m => m.isFieldMvp)) return [];
  // The innermost zone is where a boss belongs and where its roaming territory
  // is centred, so the spawn point is not an arbitrary cell of the field.
  const inner = (map.zones || []).at(-1) || map.bossSpawn || { x: 0, y: 0 };
  const boss = spawnFieldMvp(s, field, enc, snapToFloor(map.id, { x: inner.x, y: inner.y }), FIELD_MVP_UNIT_IDS[enc.id]);
  boss.mvpRolloutManaged = true;
  if (field.mvpWithdrawnCooldown > 0) {
    boss.hp = 0;
    boss.respawn = field.mvpWithdrawnCooldown;
    boss.mvpPhase = 'cooldown';
  }
  delete field.mvpWithdrawnCooldown;
  return [boss];
}

// Run once when loading a validated save. Withdrawing a rollout ends only
// those encounters, not their earned loot, history or remaining dead timer.
// Fixture spawns on research builds are not controlled by the release list.
export function withdrawDisabledFieldMvps(s, gate = FIELD_MVP_SPAWN_GATE) {
  for (const mapId of FIELD_MVP_MAP_IDS) {
    if (fieldMvpSpawnEnabled(fieldMvpForMap(mapId), gate)) continue;
    const map = s.maps[mapId];
    const boss = map?.monsters.find(m => m.isFieldMvp && m.mvpRolloutManaged);
    if (!boss) continue;
    if (boss.hp <= 0 && boss.respawn > 0) map.mvpWithdrawnCooldown = boss.respawn;
    suspendFieldMvp(s, map, boss);
    map.monsters = map.monsters.filter(m => m !== boss);
  }
}

// Existing saves may already be deployed on a field before a rollout. Admit
// new encounters only on a live tick with a standing adventurer present, not
// from the one-time population migration or a background settlement tick.
const releasedMvpStates=new WeakSet();
export function prepareFieldMvpRollout(s, suspended, gate = FIELD_MVP_SPAWN_GATE) {
  if (suspended || (!gate?.allArtReady && !gate?.enabled?.length)) return;
  if (gate===FIELD_MVP_SPAWN_GATE) {
    if (releasedMvpStates.has(s)) return;
    for (const id of FIELD_MVP_MAP_IDS) populateFieldMvps(s,MAPS[id],gate);
    releasedMvpStates.add(s);
    return;
  }
  const visited = new Set();
  for (const c of s.characters) {
    if (!active(c) || !fieldMvpForMap(c.mapId) || visited.has(c.mapId)) continue;
    visited.add(c.mapId);
    populateFieldMvps(s, MAPS[c.mapId], gate);
  }
}

function tickMvpRespawns(s,dt,isolatedMap) {
  let revived=null;
  for (const id of FIELD_MVP_MAP_IDS) {
    if(id===isolatedMap)continue;
    const field=s.maps[id], boss=field?.monsters.find(m=>m.isFieldMvp);
    if (!boss||boss.hp>0||(boss.mvpPhase!=='cooldown'&&!(boss.respawn>0))) continue;
    boss.respawn=Math.max(0,boss.respawn-dt);
    if (boss.respawn>1e-7) continue;
    const spawn=snapToFloor(id,boss.spawnHome||boss.home||boss);
    boss.x=spawn.x; boss.y=spawn.y; boss.home={...spawn};
    boss.hp=monsterMaxHp(boss); boss.rewarded=false; boss.respawn=0; boss.mvpPhase='roaming';
    boss.mvpParticipants=[]; boss.targetId=null; boss.statuses={}; boss.mvpChase={}; boss.mvpContributors={};
    boss.stance='idle'; boss.attackFlash=0;
    delete boss.contributors; delete boss.threatLock; delete boss.mvpTelegraphTimer; delete boss.mvpUseFollowUp;
    (revived??=new Set()).add(boss);
  }
  for (const id of ['arena','lair','thanatos-tower','biolabs-3f']) {
    if(id===isolatedMap)continue;
    const field=s.maps[id];
    if (!field?.bossDefeated) continue;
    // Old cleared saves have no sampled timer to spend. Reopen them upon
    // active entry, then use the regular sampled cooldown for future defeats.
    if (!field.mvpDefeatCount && !s.characters.some(c=>active(c)&&c.mapId===id)) continue;
    field.bossFirstClear=true;
    field.bossRespawnRemaining=Math.max(0,(field.bossRespawnRemaining??0)-dt);
    if (field.bossRespawnRemaining>1e-7) continue;
    populateField(s,MAPS[id]); // Fresh retinue, authored HP, no stale threat/cast.
  }
  return revived;
}

function prepareFieldMvps(s, suspendCombat, isolatedMap) {
  for (const id of FIELD_MVP_MAP_IDS) {
    if(id===isolatedMap)continue;
    const map = s.maps[id];
    if (!map) continue;
    for (const m of map.monsters) if (m.isFieldMvp) {
      // A defeated MVP is not a fight to put down: suspending it would clear the
      // respawn timer and resurrect the boss on the next reload, letting a player
      // farm the same kill by tabbing away at the right moment. Leave the corpse
      // and its cooldown alone; only live time ticks it down.
      if (m.hp <= 0) continue;
      if (suspendCombat) suspendFieldMvp(s, map, m);
      else syncLiveFieldMvp(s, map, m);
    }
  }
}
// Dedicated boss expeditions are active-only. Reset unfinished encounters before
// offline or hidden-tab character actions, and preserve cleared maps and rewards.
function suspendDedicatedBoss(s, mapId) {
  const def = MAPS[mapId], field = s.maps[mapId];
  if (!def?.boss || !field) return;
  thanatosRingNext.delete(field);
  thanatosByMap.delete(field);
  thanatosTrialCasts.delete(field);
  if (!field.bossDefeated) {
    field.telegraph = null;
    field.bossTimer = Math.max(1, Math.min(8, field.bossTimer || 8));
    delete field.lastGather;
    for (const m of field.monsters) {
      m.targetId = null; m.statuses = {}; m.attackFlash = 0; m.stance = 'idle';
      delete m.contributors; delete m.threatLock;
      if (m.kind === def.monster) { m.hp = monsterMaxHp(m); if (m.rewarded) m.rewarded = false; m.respawn = 0; }
    }
  }
  for (const c of s.characters) if (c.mapId === mapId) {
    c.mapId = null; c.status = c.hp > 0 ? 'camp' : 'down'; c.order = 'farm';
    c.targetId = null; c.destination = null; c.cast = null; c.stance = 'idle';
    delete c.supportId;
  }
}
function suspendBossExpeditions(s) {
  for (const [id, map] of Object.entries(MAPS)) if (map.boss) suspendDedicatedBoss(s, id);
}
const BULK_BOSSES_SUSPENDED=Symbol('bulk boss suspension');
const BULK_REPLAY_PACKS=Symbol("bulk replay packs");
export function tick(s, dt = STEP, { offline = false, activeTabCatchup = false, effects = true, idleMaps = null, [BULK_REPLAY_PACKS]:bulkReplayPacks=false, isolatedMap = null, isolatedIds = null, [BULK_BOSSES_SUSPENDED]:bossesSuspended=false } = {}) {
  const held=isolatedMap?s.characters.filter(c=>c.mapId===isolatedMap&&(!isolatedIds||isolatedIds.has(c.id))):[];
  const heldIds=new Set(held.map(c=>c.id));
  for(const c of held)soloLocalHold.add(c);
  try{
  syncCardAlbum(s);
  const suspendCombat = offline || activeTabCatchup;
  prepareFieldMvpRollout(s, suspendCombat);
  // No intervening commands, live MVP ticks, spawns or respawns can restart a
  // suspended boss during a bulk replay. A standalone tick still validates
  // both kinds of encounter before characters can act.
  if (!suspendCombat || !bossesSuspended) prepareFieldMvps(s, suspendCombat, isolatedMap);
  if (suspendCombat && !bossesSuspended) suspendBossExpeditions(s);
  const revived = suspendCombat ? null : tickMvpRespawns(s,dt,isolatedMap);
  s.time += dt;
  if (effects) { for (const e of s.effects) e.life -= dt; s.effects = s.effects.filter(e => e.life > 0); } else s.effects = [];
  ensureLeaders(s);
  for (const c of s.characters) if(!heldIds.has(c.id))tickCharacter(s,c,dt);
  spacePartyMembers(held.length?s.characters.filter(c=>!heldIds.has(c.id)):s.characters,dt);
  tickAlchemicalFields(s,suspendCombat,isolatedMap,id=>heldIds.has(id));
  stepRangerTraps(s,trap=>{
    if(isolatedMap&&trap.mapId===isolatedMap&&heldIds.has(trap.owner))return true;
    const owner=s.characters.find(c=>c.id===trap.owner&&c.mapId===trap.mapId&&c.hp>0&&c.job==='ranger');
    if(!owner||trap.expires<=s.time)return false;
    if(s.time<trap.armed)return true;
    const candidates=clusterBombCandidates(s,owner,trap,suspendCombat);
    if(!candidates.some(m=>distance(trap,m)<=1.35))return true;
    explodeClusterBomb(s,owner,trap,candidates);
    return false;
  });
  for (const map of Object.values(s.maps)) {
    if ((map.id===isolatedMap&&MAPS[map.id].boss) || idleMaps?.has(map.id) || (suspendCombat && MAPS[map.id].boss)) continue;
    // Continue respawns and combat off camera. Empty fields roam without
    // combat RNG; stagger their work over the fixed-step second.
    const players=s.characters.filter(c=>c.mapId===map.id);
    const occupied=players.length>0;
    // Dormant band. A monster that is idle, undamaged, uncontrolled and far
    // outside the reach of every player on its map cannot acquire a target or
    // be acquired this step, so ticking its full AI body is pure cost: on a
    // crowded field roughly 2 of 198 monsters are ever near a player, and
    // skipping the rest is a 10x win on catch-up and on alt-tab returns.
    // The band is deliberately larger than any aggro radius (30) plus a leash
    // (30) plus a step of movement, so nothing that could act is skipped.
    // Far idle monsters also draw no RNG (verified), so the same seed still
    // replays byte-identically. Respawns and status/AI bookkeeping are outside
    // the skipped branch.
    replayPackIndex=bulkReplayPacks&&suspendCombat&&occupied?createReplayPackIndex(map):null;
    for (const m of map.monsters) {
      if (((suspendCombat||map.id===isolatedMap)&&m.isFieldMvp) || revived?.has(m)) continue;
      if (occupied && m.hp>0 && !m.targetId && !m.attackFlash && !m.threatLock && !mobHasStatuses(m) && dormantAt(players,m)) {
        m.stance='idle';
        continue;
      }
      if (occupied || m.hp<=0 || m.targetId || m.attackFlash || m.threatLock || mobHasStatuses(m)) tickMonster(s,map,m,dt);
      // New area crowds stay near their spawn sites on unoccupied maps.
      // Deployed adventurers, not the camera, activate their roaming.
      else if (!m.areaMob && !offline && Math.floor((s.time + (Number(m.id.slice(1)) % 10) * 0.1) + 1e-7) > Math.floor((s.time - dt + (Number(m.id.slice(1)) % 10) * 0.1) + 1e-7)) wanderMonster(s, m, MONSTERS[m.kind], 1);
    }
  }
  replayPackIndex=null;
  if (!suspendCombat) {
    if(s.maps['arena']&&isolatedMap!=='arena')tickBoss(s,dt);
    if(s.maps['lair']&&isolatedMap!=='lair')tickPhreeoni(s,dt);
    if(s.maps['thanatos-tower']&&isolatedMap!=='thanatos-tower')tickBoss(s,dt,'thanatos-tower');
    if(s.maps['biolabs-3f']&&isolatedMap!=='biolabs-3f')tickBoss(s,dt,'biolabs-3f');
    tickFieldMvpTelegraphs(s,dt,isolatedMap);
  }
  if (!effects) s.effects = [];
  advanceExpeditionGoals(s);
  }finally{replayPackIndex=null;for(const c of held)soloLocalHold.delete(c);}
}
function* advanceReplay(s, seconds, options) {
  // Bulk advances have no intervening commands; untouched empty fields cannot
  // affect combat and are skipped instead of visiting thousands of idle mobs.
  {
    const idleMaps = new Set(Object.values(s.maps).filter(map =>
      !s.characters.some(c => c.mapId === map.id) && map.monsters.every(m =>
        m.hp > 0 && !m.targetId && !m.attackFlash && !m.threatLock && !Object.keys(m.statuses || {}).length)).map(map => map.id));
    options = { ...options, idleMaps, [BULK_REPLAY_PACKS]:(options?.activeTabCatchup===true&&options.offline!==true) || (options?.offline===true&&s.characters.filter(c=>c.mapId).length>1) };
  }
  let remaining = seconds, nextProgress = seconds / 20, ticks = 0;
  const progress = options.onProgress;
  while (remaining > 1e-8) {
    const dt=Math.min(STEP,remaining);tick(s,dt,options);remaining-=dt;
    // The first tick suspends roaming MVPs and returns unfinished expeditions
    // to camp. Nothing in this uninterrupted replay can start another.
    if (options.offline||options.activeTabCatchup) options[BULK_BOSSES_SUSPENDED]=true;
    if (progress && remaining > 1e-8 && seconds-remaining >= nextProgress) {
      progress((seconds-remaining)/seconds);
      nextProgress += seconds/20;
    }
    if (++ticks % 8 === 0 && remaining > 1e-8) yield;
  }
  return s;
}
function finishReplay(replay) {
  for (;;) {
    const step=replay.next();
    if(step.done)return step.value;
  }
}
export function advance(s, seconds, options) {
  finishReplay(advanceReplay(s,seconds,options));
  return s;
}
async function finishReplayCooperatively(replay) {
  try {
    let until=performance.now()+12;
    for (;;) {
      const step=replay.next();
      if(step.done)return step.value;
      if(performance.now()>=until){
        await new Promise(resolve=>setTimeout(resolve,0));
        until=performance.now()+12;
      }
    }
  } finally { replay.return(); }
}
export function advanceCooperatively(s,seconds,options){
  return finishReplayCooperatively(advanceReplay(s,seconds,options));
}
function* offlineReplay(s, elapsedSeconds, { onProgress } = {}) {
  const seconds = Math.min(OFFLINE_CAP, Math.max(0, Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0));
  const before = { zeny: s.inventory.zeny, kills: s.milestones.enemiesDefeated ?? 0,
    cards: { ...s.inventory.cards }, materials: { ...s.inventory.materials }, equipment: { ...s.inventory.equipment },
    enchantKills:pendingFieldEnchantKills(s),
    levels: s.characters.map(c => ({ id: c.id, level: c.level, jobLevel: c.jobLevel })) };
  // Even zero-duration settlement must end any in-progress MVP or dedicated
  // boss fight before characters, threats or telegraphs can tick.
  prepareFieldMvps(s, true);
  suspendBossExpeditions(s);
  const skippedBefore=skippedGearDrops.get(s)||0;
  const used=new Map(s.characters.map(c=>[c.id,{hp:0,sp:0}]));
  if(seconds>0) {
    offlinePotionUse.set(s,used);
    try { yield* advanceReplay(s,seconds,{offline:true,effects:false,onProgress}); } finally { offlinePotionUse.delete(s); }
  }
  const equipmentSkipped=(skippedGearDrops.get(s)||0)-skippedBefore;
  const bagPickupLimit=bagPickupLimitReason(s);
  const enchantKills=pendingFieldEnchantKills(s)-before.enchantKills;
  const report = { seconds, ...(enchantKills>0?{enchantKills}:{}), equipmentSkipped, bagPickupLimit, capped: elapsedSeconds > OFFLINE_CAP, zeny: s.inventory.zeny - before.zeny,
    kills: (s.milestones.enemiesDefeated ?? 0) - before.kills,
    // The worker reports new ordinary drops only. Existing pilot inventory is
    // an opaque owned count here: it needs no catalog registration or name
    // lookup. Never present a reserved MVP card as newly earned offline.
    loot: [...Object.entries(s.inventory.cards).flatMap(([id, count]) => {
      const gained=count-(before.cards[id]||0);
      return gained>0 && !isReservedMvpReward(id) && Object.hasOwn(CARDS,id) ? [{name:CARDS[id].name,count:gained}] : [];
    }), ...Object.entries(s.inventory.materials).map(([name, count]) => ({ name, count: count - (before.materials[name] || 0) })),
      ...Object.entries(s.inventory.equipment).map(([id, count]) => ({ name: EQUIPMENT[id].name, count: count - before.equipment[id] }))]
      .filter(drop => drop.count > 0),
    characters: s.characters.map(c => ({ name: c.name, levels: c.level - before.levels.find(v => v.id === c.id).level,
      jobLevels: c.jobLevel - before.levels.find(v => v.id === c.id).jobLevel,
      potions: used.get(c.id)?.hp||0, spPotions: used.get(c.id)?.sp||0, status: c.status })) };
  if (seconds >= 30) log(s, `Away report: ${report.kills} kills, ${report.zeny} Zeny earned.`);
  return report;
}
export function settleOffline(s,elapsedSeconds,options){
  return finishReplay(offlineReplay(s,elapsedSeconds,options));
}
export function settleOfflineCooperatively(s,elapsedSeconds,options){
  return finishReplayCooperatively(offlineReplay(s,elapsedSeconds,options));
}

// Preserve native combat bookkeeping across normalized in-memory solo replay.
const soloPlayerMaps=[manualRoutes,mvpCounterOrders,activeBuffMap];
const soloBossMaps=[thanatosTrialTaunts];
const soloFieldMaps=[thanatosRingNext,thanatosTrialCasts];
export function captureSoloRuntime(s,mapId){
 const f=s.maps[mapId],seals=thanatosByMap.get(f),bosses=f.monsters.filter(m=>m.isFieldMvp||['thanatos','eremesMvp'].includes(m.kind));
 return structuredClone({
  players:s.characters.map(c=>[c.id,...soloPlayerMaps.map(cache=>cache.get(c)??null)]),
  bosses:bosses.map(m=>[m.id,...soloBossMaps.map(cache=>cache.get(m)??null)]),
  field:soloFieldMaps.map(cache=>cache.get(f)??null),
  seals:seals?{...seals,assignments:[...seals.assignments]}:null
 });
}
export function restoreSoloRuntime(s,mapId,runtime){
 const f=s.maps[mapId];
 if(!runtime)return;
 const reconnect=(unit,row,caches,isPlayer=false)=>{
  if(!unit)return;
  for(let i=0;i<caches.length;i++){
   const v=row[i+1];
   caches[i].delete(unit);
   if(v!==null&&v!==undefined)caches[i].set(unit,isPlayer&&i===0?{...v,destination:unit.destination}:v);
  }
 };
 for(const row of runtime.players)reconnect(s.characters.find(c=>c.id===row[0]),row,soloPlayerMaps,true);
 for(const row of runtime.bosses)reconnect(f.monsters.find(m=>m.id===row[0]),row,soloBossMaps);
 reconnect(f,[f.id,...(runtime.field||[])],soloFieldMaps);
 thanatosByMap.delete(f);
 if(runtime.seals)thanatosByMap.set(f,{...runtime.seals,assignments:new Map(runtime.seals.assignments)});
}
