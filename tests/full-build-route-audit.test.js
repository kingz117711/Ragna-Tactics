import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {JOBS,classBuilds,promotionRequirement} from '../src/data.js';

const reports=new Map();
function routeReport(mode){
  if(reports.has(mode))return reports.get(mode);
  const args=['scripts/audit-full-build-routes.mjs',...(mode==='cap'?[]:[`--${mode}`])];
  const report=JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8',maxBuffer:8*1024*1024}));
  reports.set(mode,report);
  return report;
}

for(const mode of ['cap','early','catch-up'])test(`full-route diagnostic runs every preset with ${mode} promotion`,()=>{
  const report=routeReport(mode);
  const expected=Object.keys(JOBS).flatMap(job=>classBuilds(job).map(build=>`${job}/${build.id}`));
  assert.equal(report.mode,mode);
  assert.deepEqual(report.routes.map(r=>`${r.job}/${r.build}`).sort(),expected.sort());
  for(const route of report.routes){
    assert.equal(route.stages[0].job,'novice');
    assert.equal(route.stages.at(-1).job,route.job);
    assert.equal(route.stages.at(-1).build,route.build);
    assert.equal(route.stages.at(-1).matched,true);
    if(mode==='catch-up'){
      const cap=routeReport('cap').routes.find(r=>r.job===route.job&&r.build===route.build);
      assert.deepEqual(route.stages.at(-1).achieved,cap.stages.at(-1).achieved,`${route.job}/${route.build} catch-up goals`);
    }
    if(route.job==='gunslinger'||(route.job==='rebellion'&&!(mode==='early'&&route.build==='reb-desperado'))||
      ['priest','highPriest','champion','ninja','hunter','sniper','archBishop','swordsman','mage','archer','thief','knight','assassin'].includes(route.job)||
      (['kagerou','oboro'].includes(route.job)&&['ninja-physical','kagerou-blade','oboro-blade'].includes(route.build)))
      assert.deepEqual(route.stages.at(-1).missing,[],`${route.job}/${route.build} must meet its reviewed stage goals`);
    const achieved=Object.fromEntries(route.stages.at(-1).achieved.map(g=>[g.id,g.rank]));
    if(route.job==='swordsman')assert.equal(achieved.bash,10);
    if(route.job==='mage'&&route.build==='mage-bolts'){
      assert.equal(achieved.fire_bolt,10);assert.equal(achieved.cold_bolt,10);
    }
    if(route.job==='mage'&&route.build==='mage-control'){
      assert.equal(achieved.frost_diver,10);assert.equal(achieved.fire_wall,10);
    }
    if(route.job==='archer'){
      assert.equal(achieved.double_strafe,10);assert.equal(achieved.improve_concentration,10);
      if(route.build==='archer-volley')assert.equal(achieved.arrow_shower,10);
    }
    if(route.job==='thief'&&route.build==='thief-assassin')assert.equal(achieved.double_attack,10);
    if(route.job==='thief'&&route.build==='thief-trickster'){
      assert.equal(achieved.sand_attack,10);assert.equal(achieved.th_throw_stone,7);
    }
    if(route.job==='knight'&&route.build==='knight-spear'){
      assert.equal(achieved.pierce,10);assert.equal(achieved.brandish_spear,10);
    }
    if(route.job==='knight'&&route.build==='knight-dragon')assert.equal(achieved.bowling_bash,10);
    if(route.job==='assassin'&&route.build==='assassin-katar'){
      assert.equal(achieved.katar_mastery,10);assert.equal(achieved.sonic_blow,10);assert.equal(achieved.grimtooth,10);
    }
    if(route.job==='assassin'&&route.build==='assassin-poison'){
      assert.equal(achieved.enchant_poison,10);assert.equal(achieved.meteor_assault,10);
    }
    if(route.job==='runeKnight'&&route.build==='rk-blade'){
      assert.equal(route.stages.find(s=>s.job==='knight').build,'knight-dragon');
      assert.equal(achieved.bowling_bash,10);
    }
    if(route.job==='rebellion'&&route.build==='reb-desperado'){
      const foundation=route.stages.find(s=>s.job==='gunslinger');
      assert.equal(foundation.build,'gun-pistol');
      const goals=Object.fromEntries(foundation.achieved.map(g=>[g.id,g.rank]));
      assert.equal(goals.gunslinger_rapid,10);
      assert.equal(achieved.gunslinger_desperado,mode==='early'?7:10);
    }
    if(route.job==='rebellion'){
      const foundation=route.stages.at(-2);
      if(route.build==='reb-rifle')assert.equal(foundation.build,'gun-rifle');
      for(const id of {
        'reb-rifle':['rl_mass_spiral','rl_anti_material_blast'],
        'gunslinger-rifle':['rl_mass_spiral','rl_anti_material_blast'],
        'gunslinger-gatling':['rl_round_trip'],
        'gunslinger-grenade':['rl_dragon_tail'],
        'reb-desperado':['rl_fire_dance'],
      }[route.build])assert.equal(achieved[id],10);
    }
    if(route.job==='archBishop'){
      for(const id of ['coluceo_heal','highness_heal','praefatio'])assert.equal(achieved[id],10,`${route.build} ${id}`);
      if(route.build==='ab-duple'){assert.equal(achieved.duple_light,10);assert.equal(achieved.aspen,5);}
      if(['priest-exorcist','ab-exorcist'].includes(route.build)){
        assert.equal(achieved.judex,10);assert.equal(achieved.adoramus,10);
        assert.ok(achieved.magnus_exorcismus>=1);
      }
    }
    if(route.job==='hunter'&&['sniper-falcon','ranger-warg'].includes(route.build)){
      assert.equal(achieved.blitz_beat,10);assert.equal(achieved.steel_crow,10);
    }
    if(route.job==='hunter'&&['sniper-traps','ranger-trapper'].includes(route.build)){
      assert.equal(achieved.ankle_snare,5);assert.equal(achieved.claymore_trap,5);assert.ok(achieved.steel_crow>=3);
    }
    if(route.job==='sniper'&&['sniper-falcon','ranger-warg'].includes(route.build)){
      for(const id of ['falcon_assault','focused_arrow_strike','true_sight','sniper_mark'])assert.equal(achieved[id],10,`${route.build} ${id}`);
    }
    if(route.job==='sniper'&&['sniper-traps','ranger-trapper'].includes(route.build))assert.equal(achieved.sniper_trap_calibration,10);
    if(route.job==='ninja'&&['ninja-magic','ninja-element'].includes(route.build)){
      for(const id of ['nj_ice_spear','nj_wind_blade','ninja_fire','ninja_lightning'])assert.equal(achieved[id],10,`${route.build} ${id}`);
    }
    if(['kagerou','oboro'].includes(route.job)&&['ninja-physical','kagerou-blade','oboro-blade'].includes(route.build)){
      for(const id of ['ko_swirling_petal','ko_kunai_explosion','ko_kunai_splash'])assert.equal(achieved[id],10,`${route.build} ${id}`);
    }
    if(route.job==='priest'&&route.build==='priest-support'){
      for(const id of ['sanctuary','kyrie_eleison','blessing_priest','increase_agi'])
        assert.equal(achieved[id],10,`${route.build} needs ${id}`);
      assert.ok(achieved.resurrection>=1&&achieved.magnus_exorcismus>=1);
    }
    if(route.job==='champion'&&['monk-asura','sura-gates'].includes(route.build)){
      assert.equal(achieved.asura_strike,5);assert.equal(achieved.fury,5);
      assert.equal(achieved.champion_asura_mastery,10);assert.equal(achieved.raging_palm_strike,10);
      assert.ok(achieved.champion_zen>=8&&achieved.chain_crush_combo>=8);
    }
    if(route.job==='champion'&&route.build==='sura-tank'){
      assert.equal(achieved.champion_steel_body,10);assert.equal(achieved.fury,5);
      assert.ok(achieved.champion_zen>=8&&achieved.raging_palm_strike>=8);
    }
    for(const [index,stage] of route.stages.entries()){
      const isFinal=index===route.stages.length-1;
      assert.equal(stage.level,isFinal||mode==='cap'?JOBS[stage.job].jobLevelCap:promotionRequirement(stage.job).jobLevel);
      if(mode==='catch-up'&&stage.level<JOBS[stage.job].jobLevelCap){
        assert.equal(stage.catchUp.start,stage.level);
        assert.equal(stage.catchUp.level,JOBS[stage.job].jobLevelCap);
        assert.equal(stage.catchUp.exp,0);
        assert.equal(stage.catchUp.points,0,`${route.job}/${route.build}: unspent ${stage.job} points`);
      }else assert.equal(stage.catchUp,undefined);
      assert.ok(stage.unspent>=0);
      if(index>0)assert.equal(JOBS[stage.job].parent??'novice',route.stages[index-1].job);
      for(const goal of stage.missing)assert.ok(goal.rank<goal.target);
    }
  }
});

test('incremental training matches the cap preview for every fresh stage preset',()=>{
  const report=JSON.parse(execFileSync(process.execPath,['scripts/audit-build-allocation.mjs'],{encoding:'utf8',maxBuffer:8*1024*1024}));
  assert.equal(report.builds,Object.keys(JOBS).reduce((n,job)=>n+classBuilds(job).length,0));
  assert.deepEqual(report.differences,[],'the cap plan must not be derailed by early auto-spending');
});
