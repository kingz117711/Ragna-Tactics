import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCards,buildsFor} from '../src/skills-ui.js';
import {playerBuildGuide,learnedBuildPreset} from '../src/build-guides.js';
import {createGame,command,stats,tick} from '../src/sim.js';
import {JOBS,MAPS,STEP,canLearnSkill,skillCatalog} from '../src/data.js';

test('Priest has caster, healer, and mace paths with different player guidance',()=>{
  const variants=buildsFor('archBishop');
  const g=id=>playerBuildGuide('archBishop',variants.find(v=>v.id===id));
  assert.match(g('ab-exorcist').gear,/MATK/);
  assert.match(g('ab-covenant').approach,/Praefatio/);
  assert.match(g('ab-duple').gear,/Mace/);
  assert.ok(g('ab-duple').buffs.includes('Duple Light'));
  const html=buildCards('archBishop');
  assert.match(html,/<\/article>\s*<details class="build-guide-details">/);
  assert.match(html,/Attack priority/);
  assert.match(g('ab-exorcist').gearProgression,/Spellweave/);
  assert.match(g('ab-covenant').gearProgression,/Dawnkeeper/);
  assert.match(g('ab-duple').gearProgression,/Ironwind/);
});

test('Tetra training and Auto-Buff advice is built from real skill rows',()=>{
  const v=buildsFor('warlock').find(b=>b.id==='wl-tetra'),g=playerBuildGuide('warlock',v);
  assert.equal(g.buffs.length,4);
  assert.ok(g.rotation.includes('Tetra Vortex'));
  const index=id=>g.training.findIndex(v=>v.id===id);
  assert.ok(index('wl_summon_water_ball')>=0&&index('wl_summon_water_ball')<index('wl_tetra_vortex'));
  assert.ok(index('wl_jack_frost')>=0&&index('wl_jack_frost')<index('wl_tetra_vortex'));
  assert.equal(g.training[index('wl_jack_frost')].rank,5);
});

test('performer guide gives the correct alternate prerequisite for the selected class',()=>{
  const b={id:'performer-demo',skills:['reverberation']};
  const g=playerBuildGuide('wanderer',b);
  assert.ok(g.training.some(x=>x.id==='ugly_dance'&&x.rank===5));
  assert.ok(!g.training.some(x=>x.id==='dissonance'));
});

test('legacy title presets resolve only actual trainable skills of that job',()=>{
  const guide=playerBuildGuide('priest',{id:'priest-support',skills:['Heal','Kyrie Eleison','Coluseo Heal','No Such Skill']});
  assert.ok(guide.rotation.includes('Heal'));
  assert.ok(guide.buffs.includes('Kyrie Eleison'));
  assert.ok(!guide.training.some(x=>x.name==='Coluseo Heal'||x.name==='No Such Skill'));
});
test('guides separate passive investments from actual player slots',()=>{
  const guide=playerBuildGuide('hunter',{id:'hunter-falcon',skills:['blitz_beat','steel_crow']});
  assert.deepEqual(guide.rotation,['Blitz Beat']);
  assert.deepEqual(guide.passives,['Steel Crow']);
  assert.ok(guide.training.some(x=>x.id==='steel_crow'));
  assert.match(buildCards('hunter'),/Passives \(no slot\)/);
});

test('Crusader can train and slot Grand Cross along its own Holy path',()=>{
  const s=createGame(23),[c]=s.characters;
  Object.assign(c,{job:'crusader',jobLevel:30,level:60,skills:{},activeSkills:[],activeSkill:null});
  const guide=playerBuildGuide('crusader',buildsFor('crusader').find(b=>b.id==='crusader-holy'));
  const training=guide.training.map(({id,rank})=>[id,rank]);
  assert.deepEqual(guide.foundation,{job:'Swordsman',ranks:5});
  const holyStart=training.findIndex(([id])=>id==='faith');
  assert.deepEqual(training.slice(holyStart,holyStart+3),[['faith',10],['smite',6],['grand_cross',1]]);
  const action=(type,skillId)=>command(s,{type,ids:[c.id],skillId});
  assert.match(action('skill-learn','grand_cross'),/5 trained Swordsman ranks/);
  for(const [id,rank] of training.slice(0,holyStart))for(let i=0;i<rank;i++)assert.equal(action('skill-learn',id),null,id);
  assert.match(action('skill-learn','grand_cross'),/Faith 10.*Smite 6/);
  for(const [id,rank] of training.slice(holyStart))for(let i=0;i<rank;i++)assert.equal(action('skill-learn',id),null,id);
  assert.equal(action('skill-active','grand_cross'),null);
  assert.equal(c.activeSkill,'grand_cross');
});
test('all live skill trees only require ranks the job line can actually train',()=>{
  for(const job of Object.keys(JOBS))for(const [id,skill] of skillCatalog(job)) {
    for(const [req] of skill.prereq||[])assert.ok(canLearnSkill(job,req),`${job} can train ${req} for ${id}`);
    if(skill.prereqAny?.length)assert.ok(skill.prereqAny.some(([req])=>canLearnSkill(job,req)),`${job} can train an alternative for ${id}`);
  }
});

test('Comet and Chain Lightning hit the locked pack and share no disguised legacy recast',()=>{
  const s=createGame(23), [c]=s.characters, mapId='meadow';
  Object.assign(c,{job:'warlock',level:120,jobLevel:70,skills:{comet:5,chain_lightning:5},
    activeSkills:['comet','chain_lightning'],activeSkill:'comet',tactics:{...c.tactics,autoSkill:true,retreatAt:0,potionAt:0,spPotionAt:0},
    gear:{weapon:'eden_staff_iii_1658'},attributes:{int:80,dex:70}});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
  Object.assign(c,{x:0,y:0,home:{x:0,y:0},hp:stats(c).hp,sp:stats(c).sp});
  const [main,adjacent,nearCaster]=s.maps[mapId].monsters;
  s.maps[mapId].monsters=[main,adjacent,nearCaster];
  for(const [m,x,y] of [[main,4.8,0],[adjacent,6.4,.3],[nearCaster,-1.3,0]]) {
    Object.assign(m,{kind:'poring',x,y,hp:100000,timer:60,stopped:60,home:{x,y}});
    delete m.isElite;delete m.isMiniBoss;
  }
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:main.id}),null);
  const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId)), names=new Set();
  for(let i=0;i<63;i++) {
    tick(s,STEP,{idleMaps});
    for(const e of s.effects)if(e.castName?.casterId===c.id)names.add(e.id+':'+e.castName.label);
  }
  assert.ok(c.skillTimers.comet>0);
  assert.ok(c.skillTimers.chain_lightning>0);
  assert.deepEqual([...names].map(s=>s.split(':')[1]),['Comet','Chain Lightning']);
  assert.ok(main.hp<100000&&adjacent.hp<100000);
  assert.equal(nearCaster.hp,100000);
});

test('actual learned build presets route setup to Auto-Buff and preserve their distinct priorities',()=>{
 const warlock={job:'warlock',skills:Object.fromEntries(['wl_tetra_vortex','wl_crimson_rock','wl_soul_expansion','wl_summon_fire_ball','wl_summon_water_ball','wl_summon_lightning_ball','wl_summon_stone'].map(id=>[id,1]))};
 const tetra=learnedBuildPreset(warlock,buildsFor(warlock.job).find(b=>b.id==='wl-tetra'));
 assert.deepEqual(tetra.active,['wl_tetra_vortex','wl_crimson_rock','wl_soul_expansion']);
 assert.equal(tetra.buffs.length,4);
 const gx={job:'guillotineCross',skills:{edp:1,gc_hallucination_walk:1,gc_dark_claw:1,cross_impact:1}};
 assert.deepEqual(learnedBuildPreset(gx,buildsFor(gx.job).find(b=>b.id==='gc-sustain')),
  {active:['gc_dark_claw','cross_impact'],buffs:['edp','gc_hallucination_walk']});
 const sura={job:'sura',skills:{asura_strike:1,fury:1,sr_knuckle_arrow:1}};
 assert.deepEqual(learnedBuildPreset(sura,buildsFor(sura.job).find(b=>b.id==='sura-asura')),
  {active:['asura_strike','sr_knuckle_arrow'],buffs:['fury']});
});

test('Mage Bolts Train now shows only affordable ranks from the real planner',async()=>{
  const {autoSkillPlan}=await import('../src/skill-training.js');
  const [c]=createGame(23).characters;
  Object.assign(c,{job:'mage',jobLevel:40,level:55,buildId:'mage-bolts',skills:{}});
  const before=structuredClone(c), plan=autoSkillPlan(c);
  const html=buildCards(c.job,c), mage=html.split('data-build="mage-bolts"')[1].split('</section>')[0];
  assert.ok(plan.steps.length>0);
  assert.match(mage,new RegExp('Use '+plan.steps.length+' of '+plan.start+' available points; '+plan.remaining+' remain'));
  for(const row of plan.rows){
    assert.ok(mage.includes(row.name),row.name);
    assert.ok(mage.includes('→ '+row.after),row.name);
  }
  assert.deepEqual(c,before);
  c.skills=Object.fromEntries(plan.rows.map(row=>[row.id,row.after]));
  const exhausted=buildCards(c.job,c).split('data-build="mage-bolts"')[1].split('</section>')[0];
  assert.match(exhausted,/Use 0 of 0 available points/);
  assert.match(exhausted,/No ranks can be added/);
  assert.match(html,/Long-term skill priorities \(not a spending plan\)/);
});
