import test from 'node:test';
import assert from 'node:assert/strict';
import {canLearnSkill,GEAR_SHOP,SKILLS} from '../src/data.js';
import {command,createGame,manualSkillAim,manualSkillReadyError,stats} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

function team(job,skills,weapon,seed=42){
  const s=createGame(seed),[c]=s.characters;
  Object.assign(c,{job,level:51,jobLevel:48,skills,buildId:null,activeSkills:[],activeSkill:null,
    attributes:{dex:28},gear:{...(c.gear||{}),weapon:weapon?{uid:'g999',itemId:weapon,refine:0,cards:[],affixes:[]}:null}});
  if (!weapon) delete c.gear.weapon;
  c.sp=stats(c).sp;c.hp=stats(c).hp;
  return {s,c};
}
function field(job,skillId,weapon){
  const {s,c}=team(job,{[skillId]:1},weapon);
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId}),null);
  c.sp=stats(c).sp;c.hp=stats(c).hp;c.order='hold';
  const mobs=s.maps.meadow.monsters.filter(m=>!m.isMiniBoss&&!m.isFieldMvp).slice(0,3);
  s.maps.meadow.monsters=mobs;
  for(let i=0;i<mobs.length;i++) Object.assign(mobs[i],{x:c.x+1+i*.8,y:c.y,hp:2500,timer:70});
  s.seed=42;
  const cast=extra=>command(s,{type:'manual-skill',ids:[c.id],mapId:'meadow',skillId,...extra});
  return {s,c,mobs,cast};
}
test('Desperado is a Gunslinger skill with a reachable Rapid Shower chain; old Rebellion save learns no fake duplicate',()=>{
  const {s,c}=team('gunslinger',{},'novice_revolver_13116');
  const learn=id=>command(s,{type:'skill-learn',ids:[c.id],skillId:id});
  assert.equal(SKILLS.gunslinger_desperado.job,'gunslinger');
  assert.match(learn('gunslinger_desperado'),/Rapid Shower 5/);
  assert.equal(learn('gunslinger_pistol'),null);
  for(let i=0;i<3;i++)assert.equal(learn('gun_chain_action'),null);
  for(let i=0;i<5;i++)assert.equal(learn('gunslinger_rapid'),null);
  assert.equal(learn('gunslinger_desperado'),null);
  const legacy=createGame(42),hero=legacy.characters[0];
  Object.assign(hero,{job:'rebellion',level:50,jobLevel:40,skills:{gunslinger_desperado:5},activeSkills:['gunslinger_desperado'],activeSkill:'gunslinger_desperado',manualHotbar:['gunslinger_desperado',...Array(7).fill(null)],buildId:null});
  const decoded=decodeSave(encodeSave(legacy)).state.characters[0];
  assert.equal(decoded.skills.gunslinger_desperado,5);assert.equal(decoded.manualHotbar[0],'gunslinger_desperado');
});
test('manual weapon qualification rejects an incorrect type without spending SP, then resolves the correct route',()=>{
  const f=field('rebellion','rl_mass_spiral','novice_revolver_13116');
  const before=f.c.sp;
  assert.match(manualSkillReadyError(f.s,f.c,'rl_mass_spiral'),/Equip a Rifle/);
  assert.match(f.cast({targetId:f.mobs[0].id}),/Equip a Rifle/);
  assert.equal(f.c.sp,before);
  f.c.gear.weapon.itemId='novice_rifle_13180';
  assert.equal(f.cast({targetId:f.mobs[0].id}),null);
  assert.ok(f.mobs[0].hp<2500);assert.ok(f.c.sp<before);
  assert.equal(f.mobs[1].hp,2500);
});
test('Fire Dance resolves centered on the player without a dummy selected target',()=>{
  const f=field('rebellion','rl_fire_dance','novice_revolver_13116');
  assert.equal(manualSkillAim(f.c,'rl_fire_dance'),'self');
  f.mobs[2].x=f.c.x+6;
  assert.equal(f.cast({}),null);
  assert.ok(f.mobs[0].hp<2500);assert.ok(f.mobs[1].hp<2500);
  assert.equal(f.mobs[2].hp,2500);
});
test('both promoted Ninja paths share one learned Kunai skill key and preserve ownership boundaries',()=>{
  for(const job of ['kagerou','oboro']){
    const {s,c}=team(job,{ninja_kunai:5},null);
    assert.equal(canLearnSkill(job,'ko_kunai_explosion'),true);
    const learn=id=>command(s,{type:'skill-learn',ids:[c.id],skillId:id});
    assert.match(learn('ko_kunai_splash'),/Kunai Explosion 1/);
    assert.equal(learn('ko_kunai_explosion'),null);
    assert.equal(learn('ko_kunai_splash'),null);
    assert.equal(decodeSave(encodeSave(s)).state.characters[0].skills.ko_kunai_splash,1);
    const f=field(job,'ko_kunai_explosion',null);
    assert.equal(f.cast({targetId:f.mobs[1].id}),null);
    assert.ok(f.mobs[0].hp<2500);assert.ok(f.mobs[1].hp<2500);
  }
  assert.equal(canLearnSkill('ninja','ko_kunai_explosion'),false);
  assert.equal(canLearnSkill('oboro','kagerou_shuriken'),false);
});
test('Huuma routes are equippable and properly restrict the authored swirling skill on both jobs',()=>{
  const huuma='paradise_ninja_punishment_shuriken_650010';
  for(const key of ['progression_10_huuma_standard','progression_10_revolver_standard','progression_10_rifle_standard','progression_10_shotgun_standard'])assert.ok(GEAR_SHOP.includes(key));
 assert.ok(!GEAR_SHOP.includes(huuma));
 for(const key of ['novice_revolver_13116','novice_rifle_13180','novice_shotgun_13181'])assert.ok(GEAR_SHOP.includes(key));
  const f=field('oboro','ko_swirling_petal','knife');
  assert.match(f.cast({targetId:f.mobs[1].id}),/Huuma Shuriken/);
  f.c.gear.weapon.itemId=huuma;
  assert.equal(f.cast({targetId:f.mobs[1].id}),null);
  assert.ok(f.mobs[1].hp<2500);
});
