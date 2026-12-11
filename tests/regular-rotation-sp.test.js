import test from 'node:test';
import assert from 'node:assert/strict';
import {SKILLS,JOBS,jobIsSelectable,canLearnSkill} from '../src/data.js';
import {skillSp,rankValue,isRoutineSpDamageSkill} from '../src/skillcore.js';
import {skillDamageRole} from '../src/combat-tuning.js';

test('all 57 jobs retain legal positive monotone skill costs at every reachable rank',()=>{
 const jobs=Object.keys(JOBS).filter(jobIsSelectable);
 assert.equal(jobs.length,57);
 let checked=0,discounted=0;
 for(const job of jobs)for(const def of Object.values(SKILLS))if(canLearnSkill(job,def.id)){
   let previous=0;
   for(let rank=1;rank<=def.maxRank;rank++){
     const base=Math.round(rankValue(def.sp,def.spPer,rank)),cost=skillSp(def,rank,job);
     assert.ok(Number.isInteger(cost)&&cost>=previous&&cost<=base,job+'/'+def.id+'/'+rank);
     if(base>0)assert.ok(cost>0);
     if(['revive','summon','buff'].includes(def.shape)||skillDamageRole(def)==='burst'||def.renewal?.allySp||def.renewal?.hpCost)assert.equal(cost,base,def.id);
     if(base>cost)discounted++;
     checked++;previous=cost;
   }
 }
 assert.equal(checked,9531);assert.ok(discounted>0);
});

test('representative routine damage and healing cost less, but special resource payments do not',()=>{
 for(const [id,job,rank] of [['double_strafe','archer',1],['fire_bolt','mage',1],['bash','swordsman',1],['arrow_storm','ranger',5],['meteor_assault_cross','assassinCross',5],['heal','priest',3],['highness_heal','archBishop',3]]){
   assert.ok(skillSp(SKILLS[id],rank,job)<Math.round(rankValue(SKILLS[id].sp,SKILLS[id].spPer,rank)),id);
 }
 for(const [id,job] of [['asura_strike','sura'],['professor_spirit_transfer','professor'],['blessing','acolyte'],['first_aid','novice']])assert.equal(skillSp(SKILLS[id],1,job),SKILLS[id].sp,id);
});

test('non-damaging action shapes, special setup consumption and Soul Energy costs stay authored',()=>{
 for(const id of ['ab_oratio','cultivate_plant','so_warmer','so_vacuum','gen_illusion_doping','sc_dimensional_door','deep_sleep_lullaby','ranger_warg_dash','ranger_detonator','gx_poison_smoke','sc_deadly_infection','so_poison_buster','sre_espa','sre_esha','sre_soul_curse','sre_curse_explosion','ac_venom_splasher','dagger_ambush','gx_counter_slash','sr_fallen_empire','chain_crush_combo','rl_dragon_tail','asura_strike','gate_of_hell','sr_tiger_cannon','professor_spirit_transfer']){
   const def=SKILLS[id];
   assert.ok(def,id);
   assert.equal(isRoutineSpDamageSkill(def),false,id);
   for(let rank=1;rank<=def.maxRank;rank++)assert.equal(skillSp(def,rank,def.job),Math.round(rankValue(def.sp,def.spPer,rank)),id+'/'+rank);
 }
 for(const id of ['double_strafe','aimed_bolt','arrow_storm','sr_dragon_combo','sonic_blow','fire_bolt','spore_explosion','wl_hell_inferno','cluster_bomb'])
   assert.equal(isRoutineSpDamageSkill(SKILLS[id]),true,id);
});
