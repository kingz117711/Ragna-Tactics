// iRO Renewal advanced magic reference: see docs/balance/RENEWAL-CLASS-BUILD.md.
import {defineSkill} from './skillcore.js';

const row = (id, job, data) => defineSkill(id, {job, ...data});
const wizard = (id, data) => row(id, 'warlock', data);
const sage = (id, data) => row(id, 'sorcerer', data);
const rune = (id, data) => row(id, 'runeKnight', data);
const orb = (id, name, element, prereq, fx) => wizard(id, {name, shape:'buff', sp:6, cd:4,
  maxRank:2, unlock:[1,6], prereq:[[prereq,1]], fx, icon:'orb',
  renewal:{orb:element}, desc:'Prepare a '+element+' sphere for Tetra Vortex. One sphere of each element is needed.'});
export const RENEWAL_ADVANCED_MAGIC = Object.freeze({
  wl_summon_fire_ball:orb('wl_summon_fire_ball','Summon Fire Ball','fire','meteor_storm','firePillar'),
  wl_summon_water_ball:orb('wl_summon_water_ball','Summon Water Ball','water','storm_gust','iceBolt'),
  wl_summon_lightning_ball:orb('wl_summon_lightning_ball','Summon Lightning Ball','wind','lord_of_vermilion','lightningBolt'),
  wl_summon_stone:orb('wl_summon_stone','Summon Stone','earth','stone_spike','quake'),
  wl_soul_expansion:wizard('wl_soul_expansion',{name:'Soul Expansion', maxRank:10, unlock:[1,8,12,16,20,42,49,56,63,70], sp:15, cd:4.8,
    prereq:[['soul_strike',5]], shape:'area', radius:2.2, element:'ghost', power:1.65, fx:'soulBlast', icon:'soul',
    renewal:{origin:'target', reach:8, scale:'matk'}, desc:'Detonate ghost energy around the chosen enemy.'}),
  wl_crimson_rock:wizard('wl_crimson_rock',{name:'Crimson Rock', maxRank:5, sp:22, cd:8.8, cast:.5,
    prereq:[['wl_summon_fire_ball',1]], shape:'area', radius:3.9, element:'fire', power:2.15, fx:'comet', icon:'meteor',
    status:'stun', statusTime:1.1, renewal:{origin:'target', reach:8, scale:'matk', knockback:1.7},
    desc:'Drop a fiery rock onto a chosen enemy, briefly stunning and knocking back nearby ordinary enemies.'}),
  wl_frost_misty:wizard('wl_frost_misty',{name:'Frost Misty', maxRank:5, sp:16, cd:7.5,
    prereq:[['wl_summon_water_ball',1]], shape:'area', radius:5.5, element:'water', power:1.1, fx:'frostNova', icon:'snow',
    status:'frostbite', statusTime:6, renewal:{origin:'self', reach:5.5, scale:'matk'},
    desc:'Chill nearby enemies. Jack Frost hits chilled targets harder.'}),
  wl_jack_frost:wizard('wl_jack_frost',{name:'Jack Frost', maxRank:5, sp:22, cd:9,
    prereq:[['wl_frost_misty',2]], shape:'area', radius:5.5, element:'water', power:1.65, fx:'stormGust', icon:'ice',
    status:'freeze', statusTime:1.75, renewal:{origin:'self', reach:5.5, scale:'matk', bonusStatus:'frostbite', bonusMultiplier:1.65},
    desc:'Freeze nearby enemies and deal extra damage to enemies already chilled by Frost Misty.'}),
  wl_hell_inferno:wizard('wl_hell_inferno',{name:'Hell Inferno', maxRank:5, sp:23, cd:7,
    prereq:[['wl_crimson_rock',2]], shape:'strike', hits:2, power:2.0, fx:'firePillar', icon:'fire',
    status:'burning', statusTime:4, statusPower:6, renewal:{reach:8, scale:'matk', hitElements:['fire','shadow']},
    desc:'Hit one enemy with fire and shadow magic, then leave a short burn.'}),
  wl_earth_strain:wizard('wl_earth_strain',{name:'Earth Strain', maxRank:5, sp:20, cd:8,
    prereq:[['wl_summon_stone',1]], shape:'area', radius:2.6, element:'earth', power:2.1, fx:'quake', icon:'earth',
    renewal:{origin:'lane', reach:8, scale:'matk', laneWidth:1.6},
    desc:'Send a ground fissure in the target’s direction. Hits enemies standing in its path.'}),
  wl_tetra_vortex:wizard('wl_tetra_vortex',{name:'Tetra Vortex', maxRank:10, sp:38, cd:15, cast:.75,
    prereq:[['wl_jack_frost',5],['chain_lightning',5],['wl_hell_inferno',5],['wl_earth_strain',5],['wl_summon_lightning_ball',1]],
    shape:'area', radius:2.5, hits:4, power:2.8, fx:'comet', icon:'orb',
    renewal:{origin:'target', reach:8, scale:'matk', consumeOrbs:true, splashRank:6, hitElements:['fire','water','wind','earth']},
    desc:'Spend one sphere of each element for four elemental hits. Ranks 6–10 also hit enemies around the target.'}),
  so_earth_grave:sage('so_earth_grave',{name:'Earth Grave', maxRank:10, sp:22, cd:8,
    prereq:[['stone_spike',5]], shape:'ground', radius:3.3, element:'earth', power:1.9, fx:'quake', icon:'earth',
    status:'bleeding', statusTime:4, statusPower:6, renewal:{origin:'target', reach:8, scale:'matk'},
    desc:'Raise stone spikes at the chosen point and leave survivors bleeding.'}),
  so_varetyr_spear:sage('so_varetyr_spear',{name:'Varetyr Spear', maxRank:10, sp:27, cd:9,
    prereq:[['lightning_bolt',5]], shape:'area', radius:3, element:'wind', power:1.75, hits:3, fx:'chainLightning', icon:'bolt',
    status:'stun', statusTime:1.1, renewal:{origin:'target', reach:8, scale:'matk', fixedHits:3},
    desc:'Call down a spear of wind magic with three damage hits and a brief stun.'}),
  so_cloud_kill:sage('so_cloud_kill',{name:'Cloud Kill', maxRank:5, sp:21, cd:9,
    prereq:[['stone_spike',5]], shape:'ground', radius:3.4, element:'poison', power:.9, fx:'venom', icon:'skull',
    status:'poison', statusTime:5, statusPower:8, renewal:{origin:'target', reach:8, scale:'matk'},
    desc:'Fill an area with poison. Tactics applies lingering damage to targets caught in the initial cloud.'}),
  so_poison_buster:sage('so_poison_buster',{name:'Poison Buster', maxRank:5, sp:23, cd:7.5,
    prereq:[['so_cloud_kill',2]], shape:'strike', element:'poison', power:3.2, fx:'venom', icon:'skull',
    renewal:{reach:8, scale:'matk', consumeStatus:'poison'},
    desc:'Detonate an already-poisoned enemy. A landed blast consumes the poison.'}),
  so_warmer:sage('so_warmer',{name:'Warmer',maxRank:5,unlock:[6,13,20,27,34],sp:25,cd:16,cast:.35,
    prereq:[['fire_bolt',4]],shape:'ground',radius:3.4,fx:'sanctuary',icon:'heal',renewal:{reach:7},
    desc:'Place a warm field for manual support. It restores HP to living allies inside every two seconds for ten seconds. It cannot revive.'}),
  so_striking:sage('so_striking',{name:'Striking',maxRank:10,unlock:[8,14,20,26,32,38,44,50,56,62],sp:17,cd:14,
    prereq:[['so_warmer',2]],shape:'buff',radius:6,power:.08,powerPer:.008,fx:'aura',icon:'sword',
    desc:'Temporarily strengthen one nearby party member’s physical attack. Uses the strongest attack buff rather than stacking.'}),
  so_vacuum:sage('so_vacuum',{name:'Vacuum Extreme',maxRank:5,unlock:[12,19,26,33,40],sp:21,cd:13,
    prereq:[['so_earth_grave',2]],shape:'ground',radius:3.4,fx:'quake',icon:'earth',renewal:{reach:7},
    desc:'Manually pin up to three ordinary enemies at an aimed point. Does not damage or control elites or bosses.'}),
  so_spell_fist:sage('so_spell_fist',{name:'Spell Fist', maxRank:10, sp:26, cd:13,
    prereq:[['fire_bolt',4],['cold_bolt',4],['lightning_bolt',4]], shape:'buff', fx:'aura', icon:'bolt',
    renewal:{imbue:'bolt'}, desc:'Turn your strongest learned bolt into an enchantment for a limited number of landed basic attacks.'}),
  rk_enchant_blade:rune('rk_enchant_blade',{name:'Enchant Blade', maxRank:10, sp:18, cd:15,
    prereq:[['rune_mastery',2]], shape:'buff', fx:'runeStrike', icon:'rune',
    renewal:{imbue:'rune'}, desc:'Add INT-scaled magic to your own basic attacks for a short time.'}),
  rk_sonic_wave:rune('rk_sonic_wave',{name:'Sonic Wave', maxRank:10, sp:18, cd:5.2,
    prereq:[['rk_enchant_blade',3]], shape:'strike', power:1.9, fx:'soulBlast', icon:'sword',
    renewal:{reach:8}, desc:'Send a concentrated weapon shockwave to a distant enemy.'}),
  rk_wind_cutter:rune('rk_wind_cutter',{name:'Wind Cutter', maxRank:5, sp:20, cd:7.8,
    prereq:[['rk_enchant_blade',5]], shape:'area', radius:3.6, power:1.7, element:'wind', fx:'slash', icon:'wind',
    status:'fear', statusTime:1.3, renewal:{origin:'self', reach:3.6, knockback:1.1},
    desc:'Sweep nearby enemies aside with a wide cut that briefly frightens ordinary enemies.'}),
});

export const RENEWAL_BATTLE_STATE = new WeakMap();
export const TETRA_ELEMENTS = Object.freeze(['fire','water','wind','earth']);
export function renewalState(c) {
  let state=RENEWAL_BATTLE_STATE.get(c);
  if(!state || state.mapId!==c.mapId) {
    state={mapId:c.mapId,orbs:{},imbue:null};
    RENEWAL_BATTLE_STATE.set(c,state);
  }
  return state;
}
