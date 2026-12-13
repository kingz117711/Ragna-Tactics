import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,stats,tick} from '../src/sim.js';
import {MAPS,STEP,MONSTERS,GEAR_SETS} from '../src/data.js';

const mapId='forest-ridge';
const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
const gear=(itemId,affixes=[],cards=[])=>({uid:itemId,itemId,refine:17,affixes,cards});
const max=1e8;
function attack({boss=false,def=0,speed=1,crit=false,skill=false,seed=1,card=false,offhand=false,guarded=false,converter=null}={}) {
 const s=createGame(41),c=s.characters[0],skillId='cross_impact';
 Object.assign(c,{job:'guillotineCross',level:150,jobLevel:70,status:'camp',attributes:{str:105,int:45,dex:37,...(crit&&!skill?{luk:1000}:{})},
  buildId:'gc-sustain',skills:skill?{[skillId]:5}:{},activeSkills:skill?[skillId]:[],
  activeSkill:skill?skillId:null,manualHotbar:Array(8).fill(null),
  gear:{weapon:gear('armory_weapon_dagger_150',[],card?['abysmalKnight']:[])}});
 if(offhand) {c.gear.offhand={...gear('armory_weapon_dagger_150'),uid:'second'};}
 if(skill && crit){
  // Use a real active combo with an injected skill-crit bonus. Ordinary
  // Armory trinkets no longer grant the retired paired-set bonus.
  c.gear.footwear=gear('black_leather_boots_2425');
  c.gear.garment=gear('rider_insignia_2529');
  assert.ok(stats(c).skillCritChance>=.08);
 }
 c.hp=stats(c).hp;c.sp=stats(c).sp;
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
 c.tactics.autoSkill=false;
 if(converter){
  (s.inventory.supplyStock??={})[converter]=1;
  assert.equal(command(s,{type:'supply-use',ids:[c.id],item:converter}),null);
 }
 const map=s.maps[mapId],m=map.monsters[0];
 Object.assign(m,{kind:'poring',hp:max,timer:99,home:{x:m.x,y:m.y},spawnHome:{x:m.x,y:m.y}});
 delete m.isElite;delete m.isMiniBoss;delete m.isFieldMvp;
 if(boss){m.isFieldMvp=true;m.mvpPhase='engaged';m.mvpParticipants=[c.id];m.mvpTelegraphTimer=99;}
 map.monsters=[m];
 if(guarded)map.telegraph={mvpId:m.id,mvpGuarded:[],radius:10,remaining:10,duration:10,x:m.x,y:m.y};
 Object.assign(c,{x:m.x,y:m.y,home:{x:m.x,y:m.y},order:'hold',cooldown:0});
 const old=MONSTERS.poring;
 MONSTERS.poring={...old,def,speed};
 try{
  s.seed=seed;
  if(skill) {
   assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId}),null);
   assert.equal(command(s,{type:'manual-skill',ids:[c.id],skillId,mapId,targetId:m.id}),null);
   for(let i=0;i<100&&c.cast;i++)tick(s,STEP,{idleMaps});
  } else {
   assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null);
   c.attackTimer=0; c.attackFlash=0;
   tick(s,STEP,{idleMaps});
  }
  return {damage:max-m.hp,crit:s.effects.filter(e=>e.kind==='critical'||e.skillCrit).length,miss:s.effects.some(e=>e.kind==='miss'),guarded:s.effects.some(e=>e.text==='Shielded')};
 }finally{MONSTERS.poring=old;}
}

test('basic crit ignores otherwise-missed accuracy + DEF, with field/MVP parity and one dual-dagger crit',()=>{
 const base={seed:7,offhand:true};
 const normal=attack({...base,def:7500,speed:100});
 assert.equal(normal.miss,true);
 const field=attack({...base,crit:true});
 assert.equal(field.crit,1); assert.ok(field.damage>0);
 assert.deepEqual(attack({...base,crit:true,def:7500,speed:100}),field);
 assert.deepEqual(attack({...base,crit:true,def:7500,speed:100,boss:true}),field);
 assert.ok(attack({...base,crit:true,def:7500,speed:100,boss:true,card:true}).damage>field.damage);
 assert.ok(attack({...base,crit:true,offhand:false}).damage<field.damage);
});
test('noncritical damage still checks armor and does not crit simply because the target is an MVP',()=>{
 const base={seed:1,crit:false};
 const field=attack(base);
 const armoured=attack({...base,def:400});
 assert.ok(!field.crit&&field.damage>armoured.damage&&armoured.damage>0);
 assert.deepEqual(attack({...base,def:400,boss:true}),armoured);
});
test('a set-enabled skill crit ignores a failed accuracy roll and DEF on either target type',()=>{
 const base={skill:true,seed:3348627454,def:7000,speed:100};
 assert.equal(attack(base).miss,true);
 const bonus=GEAR_SETS.find(p=>p.id==='2425+2529').bonus;
 const old=bonus.skillCritPct; bonus.skillCritPct=100;
 try {
   const field=attack({...base,crit:true});
   assert.ok(field.crit&&field.damage>0&&!field.miss,JSON.stringify(field));
   assert.deepEqual(attack({...base,crit:true,def:0,speed:1}),field);
   assert.deepEqual(attack({...base,crit:true,boss:true}),field);
 } finally { if(old===undefined)delete bonus.skillCritPct;else bonus.skillCritPct=old; }
});

test('critical hit still cannot bypass an MVP shield',()=>{
 const res=attack({boss:true,crit:true,seed:7,guarded:true});
 assert.equal(res.damage,0);
 assert.equal(res.guarded,true);
});

test('crit keeps the actual element converter bonus and penalty on field and MVP targets',()=>{
 const base={crit:true,seed:7};
 const raw=attack(base).damage;
 const wind=attack({...base,converter:'wind_converter'}).damage;
 const water=attack({...base,converter:'water_converter'}).damage;
 assert.ok(Math.abs(wind-raw*1.5)<=20,JSON.stringify({raw,wind}));
 assert.ok(Math.abs(water-raw*.75)<=20,JSON.stringify({raw,water}));
 assert.equal(attack({...base,converter:'wind_converter',boss:true}).damage,wind);
});
