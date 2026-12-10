import assert from 'node:assert/strict';
import test from 'node:test';
import {command,createGame,manualSkillAim,stats,tick,random} from '../src/sim.js';
import {GEAR_ITEMS,SKILLS,STEP} from '../src/data.js';
import {volleyDamageFloats,recordVolleyDamage,damageVolleyCue} from '../src/multi-hit-presentation.js';
import {damageFloatPose} from '../src/damage-floats.js';
import {RoCombatAudio} from '../src/ro-combat-audio.js';
import {DOUBLE_STRAFE_TRAVEL,DOUBLE_STRAFE_HIT_GAP} from '../src/double-strafe-timing.js';

function cast(id,{rank=SKILLS[id].maxRank,hp=1000000,seed=0,extraTarget=false}={}){
  const s=createGame(1),[c]=s.characters,def=SKILLS[id],mapId='meadow';
  Object.assign(c,{job:def.job,level:90,jobLevel:60,skills:{[id]:rank},activeSkills:[],activeSkill:null,
    attributes:{dex:85,int:75,str:60},autoBuffEnabled:false,attackTimer:60});
  if(id.includes('double_strafe'))c.gear.weapon={itemId:'bow',uid:'test-bow',refine:0,affixes:[]};
  const desired=id==='cart_tornado'?/Axe$/:id==='gunslinger_rapid'?/^Revolver$/:null;
  if(desired)c.gear.weapon={itemId:Object.keys(GEAR_ITEMS).find(k=>desired.test(GEAR_ITEMS[k].kind)),uid:'test-weapon',refine:0,affixes:[]};
  const dispatch=(type,args={})=>assert.equal(command(s,{type,ids:[c.id],...args}),null,id);
  dispatch('deploy',{mapId});
  Object.assign(c,{x:-81,y:-36,home:{x:-81,y:-36},hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:60,
    tactics:{...c.tactics,autoSkill:false},autoBattle:{...c.autoBattle,enabled:false}});
  const monsters=s.maps[mapId].monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&!m.areaMob).slice(0,extraTarget?2:1);
  monsters.forEach((m,i)=>Object.assign(m,{x:-80+i*.45,y:-36,home:{x:-80+i*.45,y:-36},hp,timer:90,stopped:90}));
  s.maps[mapId].monsters=monsters;s.effects=[];s.seed=seed;
  dispatch('manual-hotbar-slot',{slot:0,skillId:id});
  const aim=manualSkillAim(c,id),target=monsters[0];
  dispatch('manual-skill',{mapId,skillId:id,...(aim==='enemy'?{targetId:target.id}:aim==='ground'?{point:target}:{})});
  const idleMaps=new Set(Object.keys(s.maps).filter(v=>v!==mapId));
  for(let i=0;i<150&&(c.cast?.kind==='manual-skill'||id==='spore_explosion'&&!s.effects.some(e=>e.damageVolley));i++)tick(s,STEP,{idleMaps});
  const cue=s.effects.find(e=>e.damageVolley)??s.effects.find(e=>e.catalogSound===id);
  return {s,c,cue,monsters,hp};
}

for(const rank of [1,10])test('Double Strafe rank '+rank+' has two native-timed numbers and one exact total',()=>{
  const r=cast('double_strafe',{rank}), floats=volleyDamageFloats(r.cue), [first,second,total]=floats;
  assert.deepEqual(floats.map(f=>f.kind),['skill-slice','skill-slice','skill-total']);
  assert.equal(first.delay,DOUBLE_STRAFE_TRAVEL);
  assert.equal(second.delay,DOUBLE_STRAFE_TRAVEL+DOUBLE_STRAFE_HIT_GAP);
  assert.ok(total.delay>second.delay);
  assert.equal(+first.text+ +second.text,+total.text);
  assert.equal(+total.text,Math.round(r.hp-r.monsters[0].hp));
  assert.equal(r.cue.fieldNativeFx.id,'double_strafe');
  assert.equal(r.cue.fieldNativeFx.hits,2);
  assert.equal(r.s.effects.filter(e=>e.kind==='skill-hit'&&e.suppressText).length,rank===1?1:2);
});

test('Rogue double strafe uses original projectile and audio, while lethal and missed attacks do not invent hit contacts',()=>{
  const rogue=cast('rogue_double_strafe');assert.equal(volleyDamageFloats(rogue.cue).length,3);
  assert.equal(rogue.cue.fieldNativeFx.id,'double_strafe');
  const kill=cast('double_strafe',{hp:15});
  assert.deepEqual(volleyDamageFloats(kill.cue).map(f=>f.text),['15','15']);
  assert.equal(kill.s.milestones.enemiesDefeated,1);
  let seed=0;while(random({seed})<.99)seed++;
  const miss=cast('double_strafe',{seed});
  assert.equal(miss.monsters[0].hp,miss.hp);
  assert.deepEqual(volleyDamageFloats(miss.cue),[]);
  assert.equal(miss.cue.fieldNativeFx.hits,0);
  const audio=new RoCombatAudio(), seen=[];
  audio.play=(id,options)=>seen.push([id,options.hits]);
  for(const r of [rogue,kill,miss]){
    const s={nextId:r.cue.id,effects:[]};audio.observe(s,'meadow');s.effects.push(r.cue);audio.observe(s,'meadow');
  }
  assert.deepEqual(seen,[['double_strafe',2],['double_strafe',1],['double_strafe',0]]);
});

test('rank-scaled spell, three-hit skill and delayed area hits use real per-target HP receipts',()=>{
  for(const id of ['fire_bolt','gunslinger_rapid','cart_tornado','spore_explosion']){
    const r=cast(id,{extraTarget:['cart_tornado','spore_explosion'].includes(id)}),group=r.cue?.damageVolley?.targets;
    assert.ok(group?.length,id);
    assert.ok(group.some(x=>x.packets.length>=2),id);
    assert.equal(group.length,r.monsters.length,id);
    r.monsters.forEach((m,i)=>assert.equal(group[i].packets.reduce((n,p)=>n+p.damage,0),Math.round(r.hp-m.hp),id));
  }
});

test('later landed packets keep the attempted strike beat and critical styling',()=>{
  const volley=new Map(), m={id:'m1',x:3,y:4,hp:100};
  recordVolleyDamage(volley,m,10,false,0);
  recordVolleyDamage(volley,m,11,true,2);
  const [first,third,total]=volleyDamageFloats({id:1,mapId:'meadow',life:2,life0:2,damageVolley:damageVolleyCue(volley,'metallic_sound')});
  assert.ok(third.delay-first.delay>.23);
  assert.equal(total.text,'21');
  assert.equal(damageFloatPose(third,{x:0,y:0},.1,.31,1).critical,true);
});
