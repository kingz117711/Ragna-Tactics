import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EQUIPMENT, FORGE, MAPS, MONSTERS, STEP} from '../src/data.js';
import {createGame, command, stats, tick} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {insigniaBonusTags,insigniaSkillFactor,insigniaStrikeFactor} from '../src/insignia-effects.js';
import {setCarriedSupply,carriedSupply} from '../src/travel-supplies.js';

test('Forge progression preserves item IDs and sources its new tier ingredients from real hunting maps',()=>{
  const starter=FORGE.frontier_emblem;
  assert.equal(starter.tier,'starter');
  assert.equal(starter.materials['Rotten Bandage'],undefined);
  assert.ok(Object.keys(starter.materials).every(mat=>
    ['meadow','forest'].some(map=>MAPS[map].species.some(kind=>MONSTERS[kind].material===mat))));
  assert.equal(Object.entries(FORGE).filter(([_,recipe])=>recipe.tier==='mastery').length,6);
  const ids=Object.keys(FORGE).filter(id=>id.endsWith('_emblem'));
  assert.equal(ids.length,22);
  for(const id of ids){
    const recipe=FORGE[id];
    assert.ok(EQUIPMENT[id]);
    assert.match(recipe.tier,/^(starter|regional|mastery)$/);
    assert.ok(insigniaBonusTags(EQUIPMENT[id]).length>0);
    assert.ok(Object.values(recipe.materials).every(qty=>Number.isInteger(qty)&&qty>0&&qty<10000));
    if(recipe.sourceMap)assert.ok(Object.keys(recipe.materials).every(mat=>
      MAPS[recipe.sourceMap].species.some(kind=>MONSTERS[kind].material===mat)));
    for(const mat of Object.keys(recipe.materials)){
      assert.ok(Object.values(MAPS).some(map=>!map.boss&&map.species.some(kind=>MONSTERS[kind].material===mat)), mat);
    }
  }
});

test('a returning character keeps its earned insignia and refinement and gets only its chosen build benefit',()=>{
  const save=createGame(13),c=save.characters[0];
  c.equipment='volcanic_emblem'; c.refine=3;
  save.inventory.equipment.glacial_emblem=2;
  const {state}=decodeSave(encodeSave(save)), player=state.characters[0];
  assert.equal(player.equipment,'volcanic_emblem');
  assert.equal(player.refine,3);
  assert.equal(state.inventory.equipment.glacial_emblem,2);
  assert.equal(stats(player).insigniaPhysicalFactor,1.12);
  assert.equal(stats(player).insigniaBasicFactor,1);
  const ordinary=stats({...player,equipment:'training'});
  assert.equal(stats(player).magicDamageMultiplier,ordinary.magicDamageMultiplier);
  assert.equal(stats({...player,equipment:'woodland_emblem'}).insigniaBasicFactor,1.08);
  assert.ok(Math.abs(stats({...player,equipment:'laboratory_emblem'}).magicDamageMultiplier-ordinary.magicDamageMultiplier-.12)<1e-9);
  const onField=stats({...player,equipment:'glacial_emblem',mapId:'meadow'});
  const inCamp=stats({...player,equipment:'glacial_emblem'});
  assert.ok(Math.abs(onField.hpRegen/inCamp.hpRegen-1.35)<1e-9);
  assert.ok(Math.abs(onField.regen/inCamp.regen-1.25)<1e-9);
});

test('an unaffordable starter craft changes neither gear, Zeny nor materials',()=>{
  const s=createGame(),item='frontier_emblem';
  const recipe=FORGE[item];
  Object.assign(s.inventory.materials,recipe.materials);
  s.inventory.zeny=recipe.zeny-1;
  const before=structuredClone(s.inventory);
  assert.match(command(s,{type:'forge',item}),/required/);
  assert.deepEqual(s.inventory,before);
  s.inventory.zeny++;
  assert.equal(command(s,{type:'forge',item}),null);
  assert.equal(s.inventory.zeny,0);
  assert.equal(s.inventory.equipment[item],1);
  assert.deepEqual(Object.values(s.inventory.materials),[0,0,0]);
});

test('specialties affect only the appropriate build, resource, hit or target',()=>{
  const c=createGame().characters[0], wearing=(id,extra={})=>stats({...c,equipment:id+'_emblem',...extra});
  const normal=stats(c);
  assert.equal(wearing('desert').hp,Math.round(normal.hp*1.10));
  assert.equal(wearing('pharaoh').sp,Math.round(normal.sp*1.08));
  assert.ok(Math.abs(wearing('coastal').speed/normal.speed-1.15)<1e-9);
  assert.ok(Math.abs(wearing('palace').healingMultiplier/normal.healingMultiplier-1.16)<1e-9);
  assert.ok(Math.abs(wearing('corsair').criticalHitMultiplier/normal.criticalHitMultiplier-1.16)<1e-9);
  assert.equal(wearing('abyssal').insigniaBasicFactor,1);
  assert.equal(wearing('abyssal',{job:'archer'}).insigniaBasicFactor,1.11);
  assert.ok(Math.abs(wearing('spirit',{mapId:'meadow'}).regen/wearing('spirit').regen-1.30)<1e-9);
  assert.ok(Math.abs(wearing('skyward').interval/normal.interval-.92)<1e-9);
  for(const [level,cap] of [[98,190],[99,192]])assert.ok(wearing('skyward',{level,job:'thief',attributes:{agi:119,dex:119},gear:{weapon:{itemId:'knife',refine:0,affixes:[{id:'swift',value:80}]}}}).aspdExact<=cap);
  const skill=(name,x)=>Math.round(insigniaSkillFactor(EQUIPMENT[name+'_emblem'],x)*100)/100;
  assert.equal(skill('scholar',{magic:true}),1.08);
  assert.equal(skill('orc',{magic:true}),1);
  assert.equal(skill('orc',{magic:false}),1.14);
  assert.equal(skill('scaraba',{areaCount:1}),1);
  assert.equal(skill('scaraba',{areaCount:2}),1.13);
  assert.equal(skill('dragon',{mvp:false}),1);
  assert.equal(skill('dragon',{mvp:true}),1.18);
  const take=(name,x)=>insigniaStrikeFactor(EQUIPMENT[name+'_emblem'],x);
  assert.equal(take('highland',{ordinary:true}),.88);
  assert.equal(take('highland',{ordinary:false}),1);
  assert.equal(take('chivalry',{ordinary:false}),.85);
  assert.equal(take('chivalry',{ordinary:true}),1);
  assert.equal(take('sanctuary',{ordinary:false,element:'neutral'}),1);
  assert.equal(take('sanctuary',{ordinary:false,element:'fire'}),.85);
});

test('Clockwork casting and Scholar skill damage work when the player uses the field hotbar',()=>{
  function cast(id){
    const s=createGame(41),c=s.characters[0];
    Object.assign(c,{job:'mage',level:35,jobLevel:24,skills:{fire_bolt:1},activeSkills:['fire_bolt'],activeSkill:'fire_bolt',equipment:id});
    assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
    Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',autoBattle:{...c.autoBattle,enabled:false},autoBuffEnabled:false});
    c.tactics={...c.tactics,autoSkill:false,potionAt:0,spPotionAt:0};
    const map=s.maps.meadow,m=map.monsters.find(m=>m.kind==='poring');
    map.monsters=[m];Object.assign(m,{x:c.x+1,y:c.y,hp:1e6,timer:9999});
    const initial=m.hp;
    assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId:'fire_bolt'}),null);
    s.seed=41;
    assert.equal(command(s,{type:'manual-skill',ids:[c.id],mapId:'meadow',skillId:'fire_bolt',targetId:m.id}),null);
    const duration=c.cast.total;
    for(let i=0;i<Math.ceil(duration/STEP)+2;i++)tick(s,STEP,{idleMaps:new Set(Object.keys(MAPS).filter(k=>k!=='meadow')),effects:false});
    return {duration,damage:initial-m.hp};
  }
  const base=cast('training'),clock=cast('clockwork_emblem'),scholar=cast('scholar_emblem');
  assert.ok(base.damage>0);
  assert.ok(Math.abs(clock.duration/base.duration-.88)<1e-9);
  assert.ok(scholar.damage>base.damage);
});

test('Turtle and Pharaoh restore more from the same carried potion without consuming extra stock',()=>{
  function drink(id,type,item){
    const s=createGame(41),c=s.characters[0];
    c.equipment=id;
    assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
    s.maps.meadow.monsters=[];
    c.level=35; c.hp=c.sp=5;c.order='hold';c.autoBuffEnabled=false;
    c.autoBattle={...c.autoBattle,enabled:false};
    c.tactics={...c.tactics,autoSkill:false,retreatAt:0,potionAt:type==='hp'?.9:0,spPotionAt:type==='sp'?.9:0};
    c.potions=0;setCarriedSupply(c,item,1);
    tick(s,STEP,{idleMaps:new Set(Object.keys(MAPS).filter(k=>k!=='meadow')),effects:false});
    assert.equal(carriedSupply(c,item),0);
    return c[type];
  }
  assert.ok(drink('turtle_emblem','hp','red_potion')>drink('training','hp','red_potion'));
  assert.ok(drink('pharaoh_emblem','sp','blue_potion')>drink('training','sp','blue_potion'));
});

test('Chivalry reduces actual elite strikes without reducing an ordinary strike',()=>{
  function takeHit(equipment,isElite){
    const s=createGame(41),c=s.characters[0];
    c.level=30;c.equipment=equipment;
    assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'orc-village'}),null);
    const field=s.maps['orc-village'];
    const m=field.monsters.find(m=>m.kind==='orcWarrior'&&!m.isElite);
    field.monsters=[m];
    Object.assign(m,{x:c.x+.3,y:c.y,hp:5000,timer:0,targetId:c.id,isElite});
    c.order='hold';c.autoBuffEnabled=false;c.tactics={...c.tactics,autoSkill:false,potionAt:0};
    c.autoBattle={...c.autoBattle,enabled:false};
    const hp=stats(c).hp;c.hp=hp;
    s.seed=41;
    tick(s,STEP,{idleMaps:new Set(Object.keys(MAPS).filter(k=>k!=='orc-village')),effects:false});
    return hp-c.hp;
  }
  const regular=takeHit('desert_emblem',false),elite=takeHit('desert_emblem',true);
  assert.ok(regular>0&&elite>0);
  assert.equal(takeHit('chivalry_emblem',false),regular);
  assert.ok(takeHit('chivalry_emblem',true)<elite);
});

test('Scaraba only increases actual Fireball damage when a second monster is targeted',()=>{
  function cast(equipment,twoTargets){
    const s=createGame(41),c=s.characters[0];
    Object.assign(c,{job:'mage',level:35,jobLevel:24,skills:{fire_ball:1},activeSkills:['fire_ball'],activeSkill:'fire_ball',equipment});
    assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
    Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',autoBattle:{...c.autoBattle,enabled:false},autoBuffEnabled:false});
    c.tactics={...c.tactics,autoSkill:false,potionAt:0,spPotionAt:0};
    const map=s.maps.meadow, mobs=map.monsters.filter(m=>m.kind==='poring'&&!m.isElite).slice(0,twoTargets?2:1);
    map.monsters=mobs;
    for(const [index,m] of mobs.entries())Object.assign(m,{x:c.x+1+index*.5,y:c.y,hp:1e6,timer:9999});
    assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId:'fire_ball'}),null);
    s.seed=41;
    assert.equal(command(s,{type:'manual-skill',ids:[c.id],mapId:'meadow',skillId:'fire_ball',targetId:mobs[0].id}),null);
    for(let i=0, n=Math.ceil((c.cast?.total||0)/STEP)+1;i<n;i++)tick(s,STEP,{idleMaps:new Set(Object.keys(MAPS).filter(k=>k!=='meadow')),effects:false});
    return 1e6-mobs[0].hp;
  }
  assert.ok(cast('desert_emblem',false)>0);
  assert.equal(cast('scaraba_emblem',false),cast('desert_emblem',false));
  assert.ok(cast('scaraba_emblem',true)>cast('desert_emblem',true));
});
