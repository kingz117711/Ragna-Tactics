import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,SKILLS,STEP} from '../src/data.js';
import {manualHotbarSlots} from '../src/manual-hotbar.js';
import {command,createGame,manualSkillAim,manualSkillCooldown,manualSkillReadyError,stats,tick} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {clearFloorLine,onFloor,sameFloorRoom} from '../src/dungeon-navigation.js';

const noAim={};
function arrange(job,skills,{party=false,mapId='meadow',seed=42}={}){
  const s=createGame(seed),[c,ally]=s.characters;
  Object.assign(c,{job,level:35,jobLevel:24,skills,
    activeSkills:Object.keys(skills),activeSkill:Object.keys(skills)[0],attributes:{dex:35}});
  if(party)assert.equal(command(s,{type:'party',ids:[c.id,ally.id]}),null);
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
  for(const v of (party?[c,ally]:[c])){
    v.hp=stats(v).hp;v.sp=stats(v).sp;v.order='hold';v.home={x:v.x,y:v.y};
    v.tactics={...v.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0};
    v.autoBattle={...v.autoBattle,enabled:false};v.autoBuffEnabled=false;
  }
  const mobs=s.maps[mapId].monsters.filter(v=>!v.isMiniBoss&&!v.isFieldMvp);
  s.maps[mapId].monsters=mobs.slice(0,3);
  for(const [i,m] of s.maps[mapId].monsters.entries()){
    Object.assign(m,{hp:3000,timer:80,x:c.x+1+i,y:c.y});
  }
  s.seed=seed;
  const cast=(skillId,aim=noAim,other={})=>command(s,{type:'manual-skill',ids:[c.id],skillId,mapId,...aim,...other});
  const equip=(slot,skillId)=>command(s,{type:'manual-hotbar-slot',ids:[c.id],slot,skillId});
  const land=(state=s,caster=c)=>{
    for(let i=0;i<150&&caster.cast?.kind==='manual-skill';i++)tick(state,STEP);
    assert.notEqual(caster.cast?.kind,'manual-skill');
  };
  return {s,c,ally,mobs,cast,equip,land,mapId};
}

test('manual hotbar assignment is independent of rotation, validates slots, and relocates duplicates',()=>{
  const {s,c,equip,cast}=arrange('mage',{fire_ball:1,fire_wall:1});
  const rotation=c.activeSkills.slice();
  assert.equal(equip(7,'fire_wall'),null);
  assert.equal(manualHotbarSlots(c)[7],'fire_wall');
  assert.equal(manualHotbarSlots(c).filter(id=>id==='fire_wall').length,1);
  assert.deepEqual(c.activeSkills,rotation);
  assert.match(equip(8,'fire_ball'),/slot/);
  assert.match(equip(0,'cold_bolt'),/learned/);
  assert.match(equip(0,'sword_mastery'),/learned/);
  assert.match(command(s,{type:'manual-hotbar-slot',ids:c.id,slot:0,skillId:null}),/one/);
  assert.equal(equip(7,null),null);
  assert.match(cast('fire_wall',{point:{x:c.x,y:c.y}}),/Equip/);
});

test('manual spell casts the equipped skill at the exact foe without overwriting focus or party state',()=>{
  const {s,c,ally,mobs,cast,equip,land}=arrange('mage',{fire_ball:1,fire_bolt:1},{party:true});
  const [first,chosen]=mobs;
  const allyBefore=JSON.stringify(ally);
  c.targetId=first.id;
  assert.equal(equip(4,'fire_bolt'),null);
  const initial=c.sp;
  assert.equal(cast('fire_bolt',{targetId:chosen.id}),null);
  assert.equal(c.cast?.skillId,'fire_bolt');
  assert.equal(c.cast?.targetId,chosen.id);
  assert.equal(c.sp,initial);
  assert.equal(JSON.stringify(ally),allyBefore);
  assert.equal(chosen.hp,3000);
  land();
  assert.ok(chosen.hp<3000);
  assert.ok(s.effects.some(e=>e.kind==='skill-hit'&&e.attackAudioActorId===c.id));
  assert.ok(s.effects.some(e=>e.castName?.label==='Fire Bolt'&&e.attackAudioActorId===c.id));
  assert.equal(first.hp,3000);
  assert.equal(c.targetId,first.id);
  assert.ok(c.sp<initial);
  assert.ok(manualSkillCooldown(s,c,'fire_bolt')>0);
  assert.match(manualSkillReadyError(s,c,'fire_bolt'),/cooldown/);
  for(let i=0;i<Math.ceil((SKILLS.fire_bolt.cooldown+.2)/STEP);i++)tick(s,STEP);
  assert.equal(manualSkillCooldown(s,c,'fire_bolt'),0);
  assert.notEqual(manualSkillReadyError(s,c,'fire_bolt')?.includes('cooldown'),true);
});

test('manual spells reject bad actor, wrong field, dead/out-of-range targets, invalid aim and insufficient SP',()=>{
  const {c,mobs,cast,equip,s}=arrange('mage',{fire_bolt:1,fire_wall:1},{party:true});
  const m=mobs[0],old=m.x;
  assert.equal(equip(0,'fire_bolt'),null);
  assert.equal(equip(1,'fire_wall'),null);
  assert.match(cast('fire_bolt',{targetId:m.id},{ids:[c.id,s.characters[1].id]}),/living adventurer/);
  assert.match(cast('fire_bolt',{targetId:m.id},{mapId:'forest'}),/this field/);
  assert.match(cast('fire_bolt',{targetId:m.id,point:{x:c.x,y:c.y}}),/one valid target/);
  assert.match(cast('fire_wall',{targetId:m.id}),/walkable ground/);
  assert.match(cast('fire_wall',{point:{x:Infinity,y:0}}),/walkable ground/);
  m.hp=0;
  assert.match(cast('fire_bolt',{targetId:m.id}),/living enemy/);
  m.hp=3000;m.x+=100;
  assert.match(cast('fire_bolt',{targetId:m.id}),/out of range/);
  m.x=old;c.sp=0;
  assert.match(cast('fire_bolt',{targetId:m.id}),/SP/);
  assert.equal(c.cast,null);
  assert.equal(c.cooldown,0);
});

test('click-ground spells hit a mob near the clicked point, not a different mob near the caster',()=>{
  const {c,mobs,cast,equip,land,s}=arrange('mage',{fire_wall:1});
  assert.equal(equip(0,'fire_wall'),null);
  assert.equal(manualSkillAim(c,'fire_wall'),'ground');
  const [near,chosen]=mobs,reach=stats(c).range;
  assert.ok(reach>4);
  near.x=c.x;near.y=c.y+1;
  chosen.x=c.x+reach*.9;chosen.y=c.y;
  mobs[2].y=c.y-14;
  const point={x:chosen.x,y:chosen.y};
  assert.equal(cast('fire_wall',{point}),null);
  land();
  assert.ok(chosen.hp<3000);
  assert.equal(near.hp,3000);
  assert.ok(s.effects.some(e=>e.text==='Fire Wall'&&e.x===point.x&&e.y===point.y));
});

test('an exact ally heal heals the aimed party member and cannot target an outsider or healthy ally',()=>{
  const {c,ally,cast,equip,land}=arrange('priest',{heal:1},{party:true});
  assert.equal(equip(5,'heal'),null);
  assert.equal(manualSkillAim(c,'heal'),'ally');
  assert.match(cast('heal',{allyId:ally.id}),/missing HP/);
  ally.hp=Math.ceil(stats(ally).hp*.65);c.hp=Math.ceil(stats(c).hp*.5);
  const before=[c.hp,ally.hp];
  assert.match(cast('heal',{allyId:'c5'}),/living ally/);
  assert.equal(cast('heal',{allyId:ally.id}),null);
  land();
  assert.ok(ally.hp>before[1]+5);
  assert.ok(c.hp<before[0]+5,'split windup applies only passive regen to caster; heal goes to selected ally');
});

test('windup survives save/reload without re-selecting rotation; a target moving out of range fizzles',()=>{
  const {s,c,mobs,cast,equip,land}=arrange('mage',{fire_bolt:1});
  assert.equal(equip(2,'fire_bolt'),null);
  const target=mobs[0];
  assert.equal(cast('fire_bolt',{targetId:target.id}),null);
  // Persistence accepts only real signatures and the exact serializable aim.
  const saved=decodeSave(encodeSave(s)).state, avatar=saved.characters[0];
  assert.deepEqual(avatar.cast,c.cast);
  const resumedTarget=saved.maps.meadow.monsters.find(m=>m.id===target.id);
  resumedTarget.x=avatar.x-65;
  const before=resumedTarget.hp;
  land(saved,avatar);
  assert.equal(resumedTarget.hp,before);
  assert.equal(manualSkillCooldown(saved,avatar,'fire_bolt'),0);
  assert.ok(saved.effects.some(e=>String(e.text).includes('out of range')));
});

test('timed manual cast pauses an existing manual Move and cancel preserves the destination',()=>{
  const {s,c,mobs,cast,equip}=arrange('mage',{fire_bolt:1});
  assert.equal(equip(2,'fire_bolt'),null);
  const dest={x:c.x+8,y:c.y}, at={x:c.x,y:c.y};
  assert.equal(command(s,{type:'move',ids:[c.id],mapId:c.mapId,point:dest}),null);
  assert.equal(c.order,'move');
  assert.equal(cast('fire_bolt',{targetId:mobs[0].id}),null);
  tick(s,STEP);
  assert.deepEqual({x:c.x,y:c.y},at);
  assert.deepEqual(c.destination,dest);
  assert.equal(command(s,{type:'manual-skill-cancel',ids:[c.id],mapId:c.mapId}),null);
  assert.equal(c.cast,null);
  assert.equal(c.order,'move');
  tick(s,STEP);
  assert.ok(c.x>at.x);
});

test('manual spell rejects a target across a floor wall and a blocked tile',()=>{
  const id='labyrinth-outer', {s,c,mobs,cast,equip}=arrange('mage',{fire_bolt:1,fire_wall:1},{mapId:id});
  assert.equal(equip(0,'fire_bolt'),null);
  assert.equal(equip(1,'fire_wall'),null);
  const {deploy,zones}=MAPS[id], tiles=[];
  for(const center of [deploy,...zones])for(let dx=-6;dx<=6;dx++)for(let dy=-6;dy<=6;dy++)
    tiles.push({x:center.x+dx,y:center.y+dy});
  const floors=tiles.filter(p=>onFloor(id,p)),reach=stats(c).range;
  let pair;
  for(const a of floors){
    const b=floors.find(v=>Math.hypot(a.x-v.x,a.y-v.y)<reach&&sameFloorRoom(id,a,v)&&!clearFloorLine(id,a,v));
    if(b){pair=[a,b];break;}
  }
  assert.ok(pair,'fixture actually crosses a blocked floor segment within range');
  const [a,b]=pair;
  Object.assign(c,a);Object.assign(mobs[0],b);
  assert.match(cast('fire_bolt',{targetId:mobs[0].id}),/no clear line/);
  assert.match(cast('fire_wall',{point:tiles.find(p=>!onFloor(id,p))}),/walkable ground/);
  assert.equal(s.effects.filter(e=>e.kind==='cast').length,0);
});

test('Dimensional Door cannot cross a blocked floor segment or change the caller’s position',()=>{
  const id='labyrinth-outer', {s,c,cast,equip}=arrange('shadowChaser',{sc_dimensional_door:10},{mapId:id});
  assert.equal(equip(0,'sc_dimensional_door'),null);
  const {deploy,zones}=MAPS[id], points=[];
  for(const center of [deploy,...zones])for(let x=-6;x<=6;x++)for(let y=-6;y<=6;y++){
    const p={x:center.x+x,y:center.y+y};if(onFloor(id,p))points.push(p);
  }
  let pair;
  for(const a of points){
    const b=points.find(v=>Math.hypot(a.x-v.x,a.y-v.y)<6.5&&sameFloorRoom(id,a,v)&&!clearFloorLine(id,a,v));
    if(b){pair=[a,b];break;}
  }
  assert.ok(pair,'a blocked in-range segment exists');
  Object.assign(c,pair[0]);const sp=c.sp;
  assert.match(cast('sc_dimensional_door',{point:pair[1]}),/no clear line/);
  assert.deepEqual({x:c.x,y:c.y},pair[0]);assert.equal(c.sp,sp);
  assert.equal(s.effects.filter(e=>e.kind==='cast').length,0);
});

test('manual Resurrection uses the exact selected corpse, not the automatic nearest fallback',()=>{
  const {s,c,ally,cast,equip,land}=arrange('priest',{heal:1,resurrection:1},{party:true});
  s.maps.meadow.monsters=[];
  assert.equal(equip(1,'resurrection'),null);
  assert.match(cast('resurrection',{allyId:ally.id}),/fallen party/);
  ally.hp=0;ally.status='down';
  assert.equal(cast('resurrection',{allyId:ally.id}),null);
  land();
  assert.ok(ally.hp>0);
  assert.ok(manualSkillCooldown(s,c,'resurrection')>44);
});

test('overlapping legacy-technique IDs receive and expire cooldowns for manual casts',()=>{
  const {s,c,mobs,cast,equip,land}=arrange('mage',{fire_ball:1});
  assert.equal(equip(3,'fire_ball'),null);
  c.techniques={ranks:{},slots:[null,null],timers:{fire_ball:1}};
  assert.match(cast('fire_ball',{targetId:mobs[0].id}),/cooldown/);
  c.techniques.timers.fire_ball=0;
  assert.equal(cast('fire_ball',{targetId:mobs[0].id}),null);
  land();
  const cooldown = manualSkillCooldown(s,c,'fire_ball');
  assert.equal(cooldown,4.3,'the landed manual hit uses the same regular-mob modifier');
  for(let i=0;i<Math.floor((cooldown-.1)/STEP);i++)tick(s,STEP);
  assert.ok(manualSkillCooldown(s,c,'fire_ball')>0,'the catalog timer must not decrement twice');
  for(let i=0;i<2;i++)tick(s,STEP);
  assert.equal(manualSkillCooldown(s,c,'fire_ball'),0);
});


test('empty manual ground casts keep the normal skill timer rather than gaining free field tempo',()=>{
  const {s,c,cast,equip,land}=arrange('mage',{fire_wall:1});
  s.maps.meadow.monsters=[];
  assert.equal(equip(0,'fire_wall'),null);
  assert.equal(cast('fire_wall',{point:{x:c.x,y:c.y}}),null);
  land();
  assert.equal(manualSkillCooldown(s,c,'fire_wall'),SKILLS.fire_wall.cooldown);
  assert.equal(c.cooldown,.8);
});
