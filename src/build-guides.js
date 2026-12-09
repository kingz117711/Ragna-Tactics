import {stageBuildRoute} from './class-stage-routes.js';
// Player-facing recommendations for the real trainable kit. Skill names,
// prerequisite ranks, and unlocks come from the gameplay catalog every time.
import {classBuilds,SKILLS,canLearnSkill,isActiveSkill,isBuffSkill,skillUnlockLevel,skillCatalog,learnedRank,withBuildTrainingFallback,ACTIVE_SLOTS,BUFF_SLOTS} from './data.js';
import { ARMORY, ARMORY_SETS, ARMORY_ACCESSORY_SETS, ARMORY_TIER_LEVELS, armoryFamilyFor } from './armory.js';
import { katarHandlingPercent } from './katar-handling.js';
import {firstJobTraining,firstJobTrainingGate} from './skill-training.js';

const advice={
  'novice-swing':['Knife or Sword you can equip','STR and VIT','Use basic attacks on your current target. Train Basic Skill and keep First Aid ready to recover your own HP.'],
  'mage-bolts':['MATK rod','INT, then DEX','Train bolts of different elements. Put the bolt that matches the current monster’s weakness first; use a cheaper bolt while your bigger spells recover.'],
  'swordsman-vanguard':['Sword and a shield if your weapon allows one','STR and VIT','Use Bash for direct damage. Provoke helps protect an ally but is not another damage button.'],
  'rk-breath':['Durable melee weapon and armor','VIT first, then STR','Use Dragon Breath on a pack; reserve Ignition Break for enemies that close in. Move out of warnings even with high HP.'],
  'wl-comet':['MATK rod or staff','INT then DEX','Open on a tightly grouped pack with Comet. Use Chain Lightning between big casts; carry a cheaper spell for longer hunts.'],
  'sorc-ice':['MATK book or rod','INT and DEX','Slow groups with Diamond Dust, then place Psychic Wave where they will stay. Save SP by not opening with both against lone weak enemies.'],
  'hunter-falcon':['Bow','DEX and LUK','Use Blitz Beat on the mob or pack you are focusing. Steel Crow is passive and does not use a cast slot.'],
  'minstrel-echo':['A compatible ranged weapon','INT and DEX','Use Metallic Sound for a priority enemy; place Great Echo on a pack. A nearby Minstrel or Wanderer strengthens Great Echo.'],
  'wanderer-swing':['A compatible ranged weapon','AGI and INT','Keep Swing Dance active for allies; use Reverberation or Great Echo against clustered targets. Party support is part of the build, not a solo DPS loss to correct.'],
  'genetic-support':['A compatible weapon; prioritize survivability','INT and VIT','Use Potion Pitcher on an injured teammate. Use Cart Cannon when nobody needs healing, and stay near the group.'],
  'gun-rifle':['Rifle, not a revolver','DEX and AGI','Place the piercing shot first for armored targets. Keep Tracking in rotation for fights that give you time to aim.'],
  'gun-shotgun':['Shotgun','DEX and VIT','Keep Dust handy when enemies close in. Use Full Buster against a durable priority target.'],
  'se-burst':['Compatible melee kit','STR and VIT','Enter Solar Stance. Land Blaze Kick before using Solar Explosion on the pack.'],
  'se-stellar':['Compatible melee kit','AGI and STR, with LUK for basics','Enter Stellar Stance and keep Falling Stars active. Mark the target with Flash Kick, then basic attack it.'],
  'sl-link':['MATK rod or suitable melee weapon','INT and VIT','Use Soul Link to help the team, and Kaahi to convert your own SP into HP when ordinary hits land.'],
  'sl-strike':['MATK rod','INT and DEX','Land Estun first, then spend the brief opening on Esma.'],
  'sr-curse':['MATK rod','INT and VIT','Stay behind a frontline ally. Gather Soul Energy to feed them SP through Kaute, but stop casting it when your own HP is low.'],
  'sr-drain':['MATK rod','INT and DEX','Gather Soul Energy, use Espa to open the chain, then spend souls on Eswhoo.'],

  'priest-healer':['Rod or mace; shield if your equipment permits it','INT first, then DEX and VIT','Heal and protect the party between attacks. Trade solo kill speed for safer group farming.'],
  'priest-exorcist':['MATK rod','INT first, then DEX and VIT','Stay behind the front line. Pair Magnus Exorcismus with an ally who keeps enemies in the area.'],
  'priest-mace-battle':['An appropriate mace, with a shield when available','AGI and STR; add INT for healing and LUK for crit','Stay close and let basic swings carry your damage. Use Aspersio for Holy and reserve Heal for emergencies.'],
  'ab-exorcist':['MATK rod or staff','INT first, then DEX and a little VIT','Use Adoramus on clusters and Judex between casts; train Meditatio to sustain the rotation.'],
  'ab-covenant':['Rod and a shield, or your best healing weapon','INT, DEX, then VIT','Protect allies with Praefatio, save Highness Heal for one hurt target, and place Epiclesis where the party can stand.'],
  'ab-duple':['Mace, not a ranged weapon','AGI and STR first; add INT for the magic half of Duple','Maintain Duple Light and swing up close. Keep Aspersio and an emergency heal, without treating the hybrid as a full healer.'],
  'wl-tetra':['MATK staff or rod','INT, DEX and enough SP for the full setup','Put all four elemental summons on Auto-Buffs. Tetra Vortex waits until Fire, Water, Lightning and Stone are all active, then consumes them. Once trained, select this build again to put Tetra Vortex on your rotation and keep the four summon slots. Use Soul Expansion between bursts. Train its prerequisites before promotion to free more Warlock points for higher Tetra ranks. This build is stronger against a single high-level MVP; splash damage does not get that bonus.'],
  'wl-frost-pair':['MATK staff or rod','INT and VIT; add DEX for casting','Use Frost Misty before Jack Frost. This handles tight groups more comfortably than spending four preparatory slots on Tetra.'],
  'sorc-poison':['MATK book or rod','INT and DEX','Start with Cloud Kill; spend poison with Poison Buster on a priority target. Earth Grave is a second area option.'],
  'sorc-fist':['Dagger or another suitable melee weapon','INT for bolt damage, AGI for frequent swings','Train the elemental bolts, cast Spell Fist, then close to basic attack range. More sustained than repeated casting, but you have to stand near enemies.'],
  'rk-blade':['Sword','STR and AGI, then INT to improve Enchant Blade','Keep Enchant Blade active when basic-attacking. Wind Cutter handles crowds and Sonic Wave reaches enemies outside melee range.'],
  'rg-bastion':['Shield and a one-handed weapon','VIT and STR','Keep Prestige for sustained ordinary damage and Shield Press for interruptions. Do not stand in MVP warnings.'],
  'rg-lancer':['Spear','STR and DEX','Line up Cannon Spear to hit multiple enemies; Overbrand covers enemies around you. More damage than Shield, but spends more SP.'],
  'gc-sustain':['Main-hand dagger + optional off-hand dagger (no shield), or a single katar','AGI and STR first, then LUK','Let basic attacks carry steady damage. Slot Enchant Deadly Poison and Hallucination Walk in Auto-Buffs; use Dark Claw before Cross Impact to open a physical damage window for the party. The off-hand dagger contributes half its weapon ATK, including refine and flat ATK rolls, to one combined attack. It does not add a second hit.'],
  'sura-asura':['Mace or knuckle','STR for attack, INT for an SP pool, and VIT for survival','Open on an MVP with high SP: Asura Strike gains more boss damage when your SP bar is fuller. It does not consume the whole bar or require Fury or spirit spheres. Fury is an optional Auto-Buff; use Knuckle Arrow to close distance, not as a substitute for Asura’s burst. With Asura slotted against an MVP, Auto Skills skips other attacks that would spend its SP reserve. Manual casts can still spend that SP.'],
  'gc-ripper':['Katar required for the charge-and-release combo','STR and AGI with LUK for crit','Keep Cross Ripper Slasher first in Auto Skills. It waits for a charge, so Rolling Cutter opens the combo. Only landed Rolling Cutter casts with a katar build charges; Cross Ripper Slasher spends all stored charges in one ranged cut. A dagger cannot run this combo.'],
  'gc-wound':['Dagger or katar','STR and AGI','Open with Dark Claw when in range to expose the target to party physical damage, then Cross Impact. Use Dark Illusion when you need to close a gap. Hallucination Walk evades ordinary attacks; it does not replace moving out of MVP warnings.'],
  'sc-bow':['Bow','DEX and AGI','Use a ranged rotation led by Triangle Shot. Prefer targets you can keep at distance.'],
  'sc-dagger-menace':['Dagger','STR and AGI','Fight up close to get Fatal Menace’s double strike. Use Manhole for control and Feint Bomb around packs.'],
  'sura-tank':['Mace or knuckle','VIT and STR','Keep Rising Dragon in Auto-Buffs. Use Gate of Hell on a pack and Tiger Knuckle Fist up close. Select this build again after training to load its attacks and buff.'],
  'sura-dragon':['Mace or knuckle','STR and VIT','Build spheres with Rising Dragon, then choose Tiger Cannon for a targeted pack or Rampage Blaster around you. Watch Tiger Cannon’s HP cost.'],
  'sura-rush':['Mace or knuckle','STR and AGI','Use Knuckle Arrow to close gaps and rely more on basic attacks between bursts than the sphere spender.'],
  'mech-mado':['Equipment that fits Madogear play','STR and VIT','Train the license and activate Mado Gear before using Arm Cannon. Strong ranged pressure, but budget SP.'],
  'mech-axe':['Axe','STR and AGI','Spin through close packs and use Axe Boomerang at range. The axe path is cheaper to sustain than Madogear.'],
  'genetic-plant':['A weapon that fits Geneticist','STR and INT','Root ordinary enemies with Thorn Trap and time Spore Explosion when targets regroup. Safer spacing than a pure Cart build.'],
  'genetic-cannon':['A weapon that fits Geneticist','STR and DEX','Train Cart Remodeling, use Cart Boost for movement, and line up Cart Cannon to hit tight packs.'],
  'ranger-arrowstorm':['Bow','DEX and AGI','Use Arrow Storm for packs and Aimed Bolt for priority targets. Save No Limits for fights worth the SP.'],
  'ranger-warg':['Bow, with Warg Mastery trained','DEX and LUK','Call your Warg before the fight. Use Warg Bite to hold targets and Warg Strike for added pressure.'],
  'ranger-trapper':['Bow or compatible ranged kit','DEX and INT','Improve Trap Research and place Cluster Bomb on routes enemies will cross. Allow a moment for traps to arm.'],
  'reb-desperado':['Revolver','DEX and LUK','Use Desperado and Fire Dance against close packs. Use basics between volleys if SP is low.'],
  'reb-rifle':['Rifle','DEX and AGI','Use Mass Spiral and Anti-Material Blast on priority targets. More isolated target pressure than the revolver build.'],
  'oboro-blade':['Huuma shuriken','DEX and AGI','Use Swirling Petal for a close group and Kunai Explosion for a ranged pack.'],
  'kagerou-blade':['Dagger or Huuma shuriken, subject to skill requirements','DEX and AGI','Use explosive kunai at range and Kunai Splash close by.'],
};
function recommendOrder(job,ids){
  const order=new Map(),visiting=new Set();
  const firstJobSkills=skillCatalog(job);
  const draft=()=>({job,skills:Object.fromEntries(order)});
  let foundation=null;
  const meetFirstJobGate=id=>{
    const gate=firstJobTrainingGate(draft(),id);
    if(!gate)return;
    const eligible=firstJobSkills.filter(([,def])=>def.job===gate.job||def.sharedJobs?.includes(gate.job));
    while(firstJobTraining(draft())<gate.need){
      const before=firstJobTraining(draft());
      const choices=eligible
        .map(([key,def])=>({key,rank:(order.get(key)||0)+1,max:def.maxRank}))
        .filter(({key,rank,max})=>rank<=max&&!visiting.has(key))
        .sort((a,b)=>skillUnlockLevel(a.key,a.rank)-skillUnlockLevel(b.key,b.rank));
      for(const {key,rank} of choices){
        add(key,rank);
        if(firstJobTraining(draft())>before)break;
      }
      if(firstJobTraining(draft())===before)break;
    }
    foundation={job:gate.label,ranks:gate.need};
  };
  const add=(id,rank)=>{
    if(visiting.has(id)||!SKILLS[id]||!canLearnSkill(job,id))return;
    if((order.get(id)||0)>=rank)return;
    visiting.add(id);
    const def=SKILLS[id];
    for(const [key,need] of def.prereq||[])add(key,need);
    const option=def.prereqAny?.find(([key])=>canLearnSkill(job,key));
    if(option)add(...option);
    meetFirstJobGate(id);
    visiting.delete(id);order.set(id,Math.min(rank,def.maxRank));
  };
  for(const entry of ids){const [id,rank]=Array.isArray(entry)?entry:[entry,1];add(id,rank);}
  return {foundation,training:[...order].map(([id,rank])=>({id,rank,name:SKILLS[id].name,unlock:skillUnlockLevel(id,rank)}))};
}
function gearProgression(build) {
  const family=armoryFamilyFor(build);
  if(!family) return null;
  const topTier=ARMORY_TIER_LEVELS[ARMORY_TIER_LEVELS.length-1];
  const weapon=ARMORY[`armory_weapon_${family}_${topTier}`];
  const role=build.gearRole==='Magic'?'arcane':build.gearRole==='Support'||!build.gearRole&&build.style==='support'?'support':build.gearRole==='Tank'||!build.gearRole&&build.style==='tank'?'guard'
    :family==='hybridmace'?'strike':(weapon?.matk||0)>(weapon?.atk||0)?'arcane':weapon?.range>=4?'ranged':'strike';
  const set=ARMORY_SETS.find(v=>v.id===`armory_${topTier}_${role}`);
  const katarAlternative=['gc-sustain','gc-wound'].includes(build.id) && ARMORY[`armory_weapon_katar_${topTier}`]?.name;
  const equipment=[weapon?.name||'Unarmed',katarAlternative].filter(Boolean).join(' or ');
  let note='';
  if(['gc-sustain','gc-ripper','gc-wound'].includes(build.id)){
    const pair=ARMORY_ACCESSORY_SETS.find(v=>v.id===`armory_${topTier}_trinkets`);
    const katar=ARMORY[`armory_weapon_katar_${topTier}`];
    if(pair) note=` Wear both pieces of the same-tier ${pair.name}: they add ${pair.bonus.crit} basic CRIT, ${pair.bonus.skillCritPct}% skill crit and ${pair.bonus.atkPct}% ATK. ${set?.name||'The body set'} alone gives basic CRIT, not skill crit. Katar Handling adds ${katarHandlingPercent(katar,10)}% physical ATK through +10, rising to ${katarHandlingPercent(katar,20)}% at +20; it does not apply to daggers.`;
  }
  return `${equipment} + ${set.name} (three pieces). Bosses and elites are the main source; normal mobs rarely drop pieces. Farm the field whose recommended maximum matches the tier you need: Lv. 5+, 25+, 45+, 75+, 95+, 115+, 130+, then the Lv. 145+ endgame fields.${note}`;
}
function buildPlan(job,build) {
  const runtime=classBuilds(job).find(x=>x.id===build.id);
  // Older preparation presets list titles rather than IDs. Resolve titles
  // through this job's actual catalog, not an unscoped global name match.
  const catalog=skillCatalog(job);
  const resolve=value=>SKILLS[value]?value:catalog.find(([,def])=>def.name===value)?.[0];
  const stage=stageBuildRoute(job,build.id);
  const core=[...new Set((stage?stage.goals.map(([id])=>id):build.skills?.length?build.skills:runtime?.skillIds||[])
    .map(resolve).filter(id=>id&&canLearnSkill(job,id)))];
  const setup=(runtime?.setup||[]).filter(id=>SKILLS[id]&&canLearnSkill(job,id));
  const rotationPriority=[...new Set([...(stage?.rotationSkills??[]),...(stage?.exactRotation?[]:core)])];
  const reserve=stage?.exactRotation?core.filter(id=>!rotationPriority.includes(id)&&isActiveSkill(id)):[];
  const manualOnly=rotationPriority.filter(id=>['deep_sleep_lullaby','sc_dimensional_door','gx_poison_smoke','so_warmer','so_vacuum','gen_illusion_doping','ranger_warg_dash','ranger_detonator','rg_piety','ab_oratio','performer_encore'].includes(id));
  return {runtime,stage,core,setup,manualOnly,reserve,active:rotationPriority.filter(id=>isActiveSkill(id)&&!isBuffSkill(id)&&!manualOnly.includes(id)),
    buffSkills:[...new Set([...setup,...rotationPriority.filter(isBuffSkill)])]};
}
export function learnedBuildPreset(c,build) {
  const {active,buffSkills,runtime}=buildPlan(c.job,build);
  const learned=id=>learnedRank(c,id)>0;
  const activeWithFallback=withBuildTrainingFallback(c,runtime,active);
  const learnedBuffs=buffSkills.filter(learned);
  // Match Prepare Build when a fresh Champion has no learned preset buff.
  const preserveBuffs=c.job==='champion'&&activeWithFallback!==active&&!learnedBuffs.length;
  return {active:activeWithFallback.filter(learned).slice(0,ACTIVE_SLOTS),buffs:learnedBuffs.slice(0,BUFF_SLOTS),
    ...(preserveBuffs?{preserveBuffs:true}:{})};
}
export function playerBuildGuide(job,build) {
  const {runtime,stage,core,setup,active,buffSkills,manualOnly,reserve}=buildPlan(job,build);
  if(!core.length)return null;
  const [gear,stats,approach]=advice[build.id]||[];
  const weapons=[...new Set(core.flatMap(id=>SKILLS[id].renewal?.weapon||SKILLS[id].weapons||[]))];
  const titles=ids=>ids.map(id=>SKILLS[id].name);
  return {
    gear:stage?.gear||gear||(weapons.length?weapons.join(' / '):'Any compatible weapon that suits this job.'),
    gearProgression:gearProgression(runtime||build),
    stats:stage?.stats||stats||build.lean||null,trainingPriorities:stage?.fullBudget===true,approach:stage?.approach||approach||build.blurb||null,
    rotation:titles(active.slice(0,ACTIVE_SLOTS)),
    buffs:titles(buffSkills.slice(0,BUFF_SLOTS)),
    manual:titles(manualOnly),
    alternate:titles([...active.slice(ACTIVE_SLOTS),...buffSkills.slice(BUFF_SLOTS),...reserve]),
    passives:titles(core.filter(id=>!isActiveSkill(id))),
    ...recommendOrder(job,[...setup,...(stage?.goals??core)])
  };
}
