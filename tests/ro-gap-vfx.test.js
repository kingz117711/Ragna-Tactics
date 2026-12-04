import test from 'node:test';
import assert from 'node:assert/strict';
import {SKILLS} from '../src/data.js';
import {command,createGame,stats} from '../src/sim.js';
import {nativeSkill} from '../src/ro-skill-vfx.js';
import {GAP_VISUALS} from '../src/ro-gap-vfx.js';
import {customSkillFx,drawCustomSkillFx} from '../src/custom-skill-fx.js';
import {reviewSkill} from '../src/skill-review-data.js';

test('all gap cues draw in normal and reduced motion and are labeled Custom',()=>{
  for(const [id,route] of Object.entries(GAP_VISUALS)){
    assert.ok(SKILLS[id]&&SKILLS[id].shape!=='passive',id);
    assert.equal(nativeSkill(id),null,id);
    assert.equal(customSkillFx(id),route,id);
    assert.equal(reviewSkill(id).visual,'custom',id);
    for(const reduced of [true,false]){
      let shapes=0;
      const ctx={save(){},restore(){},translate(){},scale(){},beginPath(){},
        moveTo(...n){assert.ok(n.every(Number.isFinite),id);},lineTo(...n){assert.ok(n.every(Number.isFinite),id);},
        ellipse(...n){assert.ok(n.every(Number.isFinite),id);},arc(...n){assert.ok(n.every(Number.isFinite),id);},
        closePath(){},stroke(){shapes++;},fill(){shapes++;}};
      assert.equal(drawCustomSkillFx(ctx,id,{x:310,y:184,from:{x:155,y:180},elapsed:.35,camera:.7,reduced}),true,id);
      assert.ok(shapes>0,id);
      assert.equal(drawCustomSkillFx(ctx,id,{x:310,y:184,elapsed:3,reduced}),false,id);
    }
  }
});
test('all added samples also route through the actual game skill command',()=>{
  for(const [id,route] of Object.entries(GAP_VISUALS)){
    const def=SKILLS[id],s=createGame(11),c=s.characters[0], mapId='meadow';
    Object.assign(c,{job:def.job,level:70,jobLevel:45,skills:{[id]:def.maxRank},activeSkills:[id],activeSkill:id,attackTimer:50});
    c.hp=def.shape==='heal'?Math.round(stats(c).hp*.6):stats(c).hp;c.sp=stats(c).sp;
    assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null,id);
    const m=s.maps[mapId].monsters.find(m=>!m.areaMob&&!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
    Object.assign(c,{x:-81,y:-36,home:{x:-81,y:-36}});
    Object.assign(m,{x:-80,y:-36,home:{x:-80,y:-36},hp:10000,timer:50});
    if(id==='dark_illusion')c.x=-84.3;
    c.order='hold';c.targetId=m.id;
    if(def.shape==='heal')c.hp=Math.round(stats(c).hp*.6);
    s.maps[mapId].monsters=[m];s.effects=[];s.seed=0;
    assert.equal(command(s,{type:'skill',ids:[c.id]}),null,id);
    const effect=s.effects.find(e=>e.sound===id);
    assert.equal(effect?.customFx?.id,id,id);
    assert.equal(effect.customFx.duration,route.duration,id);
    assert.equal(effect.customFx.x,route.anchor==='caster'||def.shape==='heal'?c.x:m.x,id);
  }
});
test('existing paths on companion, actor and reused-source actions are not counted as newly sourced',()=>{
  for(const id of ['blitz_beat','falcon_assault','warg_strike'])assert.equal(reviewSkill(id).visual,'companion');
  assert.equal(reviewSkill('cross_ripper_slasher').visual,'reuse');
  assert.equal(reviewSkill('edp').visual,'state');
  assert.equal(reviewSkill('swing_dance').visual,'adapted');
  assert.equal(GAP_VISUALS.tk_counter,undefined);
});
