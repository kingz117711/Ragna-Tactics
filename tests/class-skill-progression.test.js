import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,SKILLS,jobChoices,jobLineage,promotionRequirement,SKILL_BUILDS,canLearnSkill,skillCatalog,skillPointsFor,defaultSkills} from '../src/data.js';
import {command,createGame,advance,stats} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {reviewSkillsForJob} from '../src/skill-review-data.js';
import {createCombatReplay} from '../src/skill-review-combat.js';

test('every job displays its actual class-line skills, with trainable ranks and valid preset entries',()=>{
  const state=createGame(2),[c]=state.characters;
  for(const [job,info] of Object.entries(JOBS)){
    const catalog=skillCatalog(job);
    const review=reviewSkillsForJob(job,true);
    assert.deepEqual(new Set(review.map(r=>r.id)),new Set(catalog.map(([id])=>id)),job);
    for(const chosen of SKILL_BUILDS[job]||[])for(const id of chosen.skills)assert.ok(canLearnSkill(job,id),job+' preset '+id);
    for(const [id,def] of catalog){
      if(def.job!==job)continue;
      assert.equal(def.unlock.length,def.maxRank,id);
      assert.ok(def.unlock.every((n,i)=>Number.isInteger(n)&&n>=1&&n<=info.jobLevelCap&&(!i||n>=def.unlock[i-1])),id);
      const prereqPath=new Set();
      Object.assign(c,{job,jobLevel:info.jobLevelCap,skills:{},activeSkill:null,activeSkills:[],skillPointCarry:0});
      function train(skill,level){
        if((c.skills[skill]||0)>=level)return;
        assert.ok(canLearnSkill(job,skill),job+' cannot train '+skill+' for '+id);
        assert.ok(!prereqPath.has(skill),'circular '+skill);prereqPath.add(skill);
        for(const [parent,rank] of SKILLS[skill].prereq)train(parent,rank);
        while((c.skills[skill]||0)<level){
          assert.equal(command(state,{type:'skill-learn',ids:[c.id],skillId:skill}),null,job+' '+skill+' rank '+((c.skills[skill]||0)+1));
        }
        prereqPath.delete(skill);
      }
      train(id,def.maxRank);
      assert.equal(c.skills[id],def.maxRank,id);
    }
    const starter=defaultSkills(job).activeSkill;
    if(starter){assert.equal(SKILLS[starter].unlock[0],1,job);assert.equal(SKILLS[starter].prereq.length,0,job);}
  }
});

test('promotion preserves training without charging the new job for old ranks',()=>{
  const s=createGame(21),[c]=s.characters;
  Object.assign(c,{job:'swordsman',level:40,jobLevel:40,skills:{bash:10,magnum_break:10,provoke:10,endure:10},activeSkill:'bash',activeSkills:['bash'],buildId:null});
  assert.equal(command(s,{type:'promote',ids:[c.id],job:'knight'}),null);
  assert.equal(c.skillPointCarry,40);
  assert.equal(c.skills.bash,10);
  c.jobLevel=2;
  const before=skillPointsFor(c);
  assert.ok(before>=1);
  assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:'sword_mastery'}),null);
  assert.equal(skillPointsFor(c),before-1,'new ancestor ranks spend new points');
  const restored=decodeSave(encodeSave(s),Date.now()).state.characters[0];
  assert.equal(skillPointsFor(restored),before-1);
  assert.equal(defaultSkills('lordKnight').skills.spiral_pierce,undefined);
});

test('catalog-only moves cannot take the alternate technique route or poison a save',()=>{
  const s=createGame(17),[c]=s.characters;
  Object.assign(c,{job:'crusader',jobLevel:50,buildId:null,skills:{faith:10,smite:6},activeSkills:['smite'],activeSkill:'smite'});
  assert.match(command(s,{type:'technique-train',ids:[c.id],skillId:'grand_cross'}),/class skill tree/);
  c.techniques={ranks:{grand_cross:1},slots:[{id:'grand_cross',auto:true},null],timers:{grand_cross:2}};
  const fixed=decodeSave(encodeSave(s),Date.now()).state.characters[0];
  assert.deepEqual(fixed.techniques,{ranks:{},slots:[null,null],timers:{}});
  assert.equal(fixed.skills.grand_cross,undefined);
  assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:'grand_cross'}),null);
});

test("Owl's Eye contributes real DEX and the Sniper move is distinct",()=>{
  const [c]=createGame(6).characters;
  Object.assign(c,{job:'archer',skills:{},attributes:{dex:5}});
  const before=stats(c);
  c.skills.owls_eye=3;
  const after=stats(c);
  assert.equal(after.roAttributes.dex.total-before.roAttributes.dex.total,3);
  assert.ok(after.statusAtk>before.statusAtk);
  assert.equal(canLearnSkill('archer','focused_arrow_strike'),false);
  assert.notEqual(SKILLS.ac_owl.name,'Sharp Shooting');
});

test('Cross Ripper cannot spend nothing, gains damage from charges, and consumes the whole stack',()=>{
  const damageFor=charges=>{
    const s=createGame(4),[c]=s.characters;
    Object.assign(c,{job:'guillotineCross',jobLevel:35,level:82,skills:{rolling_cutter:1,cross_ripper_slasher:1},
      activeSkills:['cross_ripper_slasher'],activeSkill:'cross_ripper_slasher',gear:{weapon:{itemId:'infiltrator_1267',refine:0,cards:[]}},attackTimer:500});
    c.hp=stats(c).hp;c.sp=stats(c).sp;c.tactics.autoSkill=false;
    assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
    const field=s.maps.meadow,m=field.monsters.find(x=>!x.isElite&&!x.isMiniBoss&&!x.areaMob);
    Object.assign(m,{x:c.x+1,y:c.y,home:{x:c.x+1,y:c.y},hp:50000,timer:500,statuses:{immobilize:{remaining:180,potency:0,sourceId:c.id}}});
    field.monsters=[m];c.targetId=m.id;c.order='hold';
    const skill=()=>command(s,{type:'skill',ids:[c.id]});
    const hp=m.hp,sp=c.sp;
    assert.ok(skill());assert.equal(m.hp,hp);assert.equal(c.sp,sp);
    c.activeSkills=['rolling_cutter'];c.activeSkill='rolling_cutter';
    for(let i=0;i<charges;i++){
      s.seed=0;
      assert.equal(skill(),null);
      advance(s,9.05,{effects:false,idleMaps:new Set(Object.keys(s.maps).filter(k=>k!=='meadow'))});
    }
    c.activeSkills=['cross_ripper_slasher'];c.activeSkill='cross_ripper_slasher';
    m.x=c.x+4;
    s.seed=0;
    const before=m.hp;
    assert.equal(skill(),null);assert.ok(m.hp<before);
    const dealt=before-m.hp;
    advance(s,5.05,{effects:false,idleMaps:new Set(Object.keys(s.maps).filter(k=>k!=='meadow'))});
    assert.ok(skill(),'all charges were consumed');
    return dealt;
  };
  assert.ok(damageFor(2)>damageFor(1));
  const replay=createCombatReplay('cross_ripper_slasher');
  assert.ok(replay.damage>0);
  assert.equal(replay.events.find(x=>x.sound==='cross_ripper_slasher').nativeFx.id,'soul_destroyer');
  assert.ok(createCombatReplay('aimed_bolt').damage>0);
});

test('both performer branches keep the same learnable Rainstorm, and preview its real cast',()=>{
  for(const [job,existing,rank] of [['minstrel','clown_arrow',3],['wanderer','sorrow_dance',0]]){
    const s=createGame(41),[c]=s.characters;
    Object.assign(c,{job,jobLevel:45,skills:{[existing]:2,...(rank?{severe_rainstorm:rank}:{})},
      activeSkill:existing,activeSkills:[existing]});
    assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:'severe_rainstorm'}),null);
    c.activeSkill='severe_rainstorm';c.activeSkills=['severe_rainstorm',existing];
    const r=decodeSave(encodeSave(s),Date.now()).state.characters[0];
    assert.deepEqual(r.skills,{[existing]:2,severe_rainstorm:rank+1});
    assert.deepEqual(r.activeSkills,['severe_rainstorm',existing]);
    assert.ok(reviewSkillsForJob(job).some(row=>row.id==='severe_rainstorm'));
    const replay=createCombatReplay('severe_rainstorm',job);
    assert.ok(replay.damage>0);
    assert.equal(replay.events.find(e=>e.sound==='severe_rainstorm').nativeFx.id,'severe_rainstorm');
  }
  assert.equal(defaultSkills('wanderer').activeSkill,'sorrow_dance');
  assert.equal(canLearnSkill('gypsy','severe_rainstorm'),false);
});

test('Echo reduces incoming pressure through DEF, Swing speeds real intervals and movement; neither adds ATK',()=>{
  const s=createGame(41),[minstrel,wanderer]=s.characters,mapId='meadow';
  assert.equal(command(s,{type:'party',ids:[minstrel.id,wanderer.id],name:'Showtime'}),null);
  for(const [c,job,skill] of [[minstrel,'minstrel','echo_song'],[wanderer,'wanderer','swing_dance']]){
    Object.assign(c,{job,level:70,jobLevel:45,skills:{[skill]:5},activeSkills:[skill],activeSkill:skill,
      autoBuffEnabled:false,tactics:{...c.tactics,autoSkill:false},attackTimer:60});
    c.hp=stats(c).hp;c.sp=stats(c).sp;
  }
  assert.equal(command(s,{type:'deploy',ids:[minstrel.id,wanderer.id],mapId}),null);
  Object.assign(minstrel,{x:-81,y:-36});Object.assign(wanderer,{x:-80,y:-36});
  const originals=s.characters.map(stats);
  assert.equal(command(s,{type:'skill',ids:[minstrel.id]}),null);
  assert.equal(stats(wanderer).interval,originals[1].interval);
  assert.equal(command(s,{type:'skill',ids:[wanderer.id]}),null);
  for(const [i,c] of s.characters.entries()){
    assert.ok(stats(c).def>originals[i].def);
    assert.ok(stats(c).interval<originals[i].interval);
    assert.ok(stats(c).speed>originals[i].speed);
    assert.equal(stats(c).atk,originals[i].atk);
  }
  const loaded=decodeSave(encodeSave(s),Date.now()).state;
  assert.ok(loaded.characters.every(c=>c.performances.echo_song&&c.performances.swing_dance));
  assert.ok(s.effects.some(e=>e.text==='+DEF'));
  assert.ok(!s.effects.some(e=>e.text==='+ATK'));
  assert.equal(s.effects.filter(e=>e.fx==='swingDance').length,1);
  assert.equal(s.effects.find(e=>e.fx==='swingDance').life0,1.5);
  for(const c of loaded.characters){c.mapId=null;c.status='camp';c.order='idle';}
  advance(loaded,24,{effects:false,idleMaps:new Set(Object.keys(s.maps))});
  assert.ok(loaded.characters.every(c=>c.performances===undefined));
  assert.equal(createCombatReplay('swing_dance').summary,'Swing Dance applied.');
});

test('procedural Swing Dance emits staggered pink and white rises and honors reduced motion',async()=>{
  const {drawSwingDance}=await import('../src/performer-fx.js');
  const frames=[];
  const ctx={save(){},restore(){},translate(){},scale(){},beginPath(){},moveTo(){},
    lineTo(){},closePath(){},fill(){frames.push(this.fillStyle);}};
  assert.equal(drawSwingDance(ctx,{x:1,y:2},.1,.42),true);
  assert.deepEqual([...new Set(frames)],['#fdf8ff']);
  frames.length=0;drawSwingDance(ctx,{x:1,y:2},.61,.42);
  assert.ok(frames.includes('#ff4c9b')&&frames.includes('#fff8fc'));
  frames.length=0;drawSwingDance(ctx,{x:1,y:2},.61,.42,true);
  assert.deepEqual(frames,Array(5).fill('#ffd6ec'));
  assert.equal(drawSwingDance(ctx,{x:1,y:2},1.5,.42),false);
});

test('retired Doram choices are unavailable without invalidating existing skill lineage and saves', () => {
  const s = createGame(38), [c] = s.characters;
  const promote = job => command(s, { type: 'promote', ids: [c.id], job });
  c.jobLevel = 10;
  assert.ok(!jobChoices('novice').some(([id]) => id === 'doram' || id === 'spiritHandler'));
  assert.deepEqual(jobChoices('doram'), []);
  assert.match(promote('doram'), /available job path/);
  assert.match(promote('spiritHandler'), /available job path/);
  assert.equal(c.job, 'novice');
  for (const job of ['doram', 'spiritHandler']) {
    assert.equal(promotionRequirement(job).jobLevel, Infinity);
    const skills = job === 'doram' ? { doram_bite: 2 } : { doram_bite: 2, sh_mend: 1 };
    Object.assign(c, { job, level: 60, jobLevel: 45, skills, activeSkill: 'doram_bite', activeSkills: ['doram_bite'] });
    assert.match(promote('spiritHandler'), /available job path/);
    const restored = decodeSave(encodeSave(s), Date.now()).state;
    const saved = restored.characters[0];
    assert.equal(saved.job, job);
    assert.equal(saved.level, 60);
    assert.equal(saved.jobLevel, 45);
    assert.equal(saved.activeSkill, 'doram_bite');
    assert.deepEqual(saved.skills, skills);
    assert.equal(command(restored, { type: 'skill-learn', ids: [saved.id], skillId: 'doram_bite' }), null);
    assert.equal(saved.skills.doram_bite, 3);
    if (job === 'spiritHandler') {
      assert.equal(command(restored, { type: 'skill-learn', ids: [saved.id], skillId: 'sh_mend' }), null);
      assert.equal(saved.skills.sh_mend, 2);
    }
  }
});

test('Rebellion remains a Gunslinger-only promotion at the existing game gate', () => {
  const s = createGame(39), [c] = s.characters;
  const promote = job => command(s, { type: 'promote', ids: [c.id], job });
  assert.deepEqual(jobLineage('rebellion'), ['Novice', 'Gunslinger', 'Rebellion']);
  assert.deepEqual(jobChoices('gunslinger').map(([id]) => id), ['rebellion']);
  c.jobLevel = 10;
  assert.match(promote('rebellion'), /available job path/);
  assert.equal(promote('gunslinger'), null);
  c.jobLevel = 39;
  assert.match(promote('rebellion'), /Job Lv. 40/);
  c.jobLevel = 40;
  assert.equal(promote('rebellion'), null);
  assert.equal(c.job, 'rebellion');
});
