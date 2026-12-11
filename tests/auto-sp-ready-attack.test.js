import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,stats,tick,settleOffline,canEquipGear} from '../src/sim.js';
import {MAPS,SKILLS,STEP} from '../src/data.js';
import {skillSp} from '../src/skillcore.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {carriedSupply,setCarriedSupply} from '../src/travel-supplies.js';

function scenario({threshold=.05,carry=2,autoSkill=true,ready=true,target=true,job='archer',skill='double_strafe',rank=10,skillPool,above=0,buildId,level=20,order='focus',distance=1.25}={}){
 const s=createGame(12),[c]=s.characters,mapId='meadow';
 Object.assign(c,{job,level,buildId:buildId??c.buildId,jobLevel:50,attributes:{},skills:skillPool??{[skill]:rank},activeSkills:Object.keys(skillPool??{[skill]:rank}),activeSkill:skill,autoBuffs:[],autoBuffEnabled:false,gear:{}});
 if(['archer','ranger'].includes(job)){assert.ok(canEquipGear(job,'bow',20));c.gear.weapon={uid:'auto_sp_bow',itemId:'bow',refine:0,affixes:[]};}
 assert.equal(command(s,{type:'deploy',mapId,ids:[c.id]}),null);
 Object.assign(c,{x:-81,y:-36,home:{x:-81,y:-36},order,attackTimer:0,cooldown:0,
  autoBattle:{...c.autoBattle,enabled:true,standing:true},tactics:{...c.tactics,autoSkill,retreatAt:0,potionAt:0,spPotionAt:threshold}});
 c.hp=stats(c).hp;
 const cost=skillSp(SKILLS[skill],rank,job);
 c.sp=cost-1+above;
 if(threshold>0&&threshold<.1)assert.ok(c.sp>=stats(c).sp*threshold,[c.sp,stats(c).sp,threshold].join(' '));
 if(!ready)c.skillTimers={[skill]:10};
 const m=s.maps[mapId].monsters.find(v=>v.kind==='poring'&&!v.isMiniBoss&&!v.isElite);
 Object.assign(m,{x:-81+distance,y:-36,home:{x:-81+distance,y:-36},hp:1e6,timer:999,statuses:{stun:{remaining:10,potency:0,sourceId:c.id}}});
 s.maps[mapId].monsters=target?[m]:[];c.targetId=target?m.id:null;
 s.inventory.items.blue_potion=77;setCarriedSupply(c,'blue_potion',carry,{expanded:true});
 const step=()=>tick(s,STEP,{idleMaps:new Set(Object.keys(MAPS).filter(id=>id!==mapId))});
 return {s,c,m,step,cost};
}
test('positive low threshold drinks a single carried Blue to fund a ready attack above the slider cutoff',()=>{
 const {s,c,step,cost}=scenario();
 const opening=c.sp;
 step();
 assert.equal(carriedSupply(c,'blue_potion'),1);
 assert.equal(s.inventory.items.blue_potion,77);
 assert.ok(s.effects.some(e=>e.catalogSound==='double_strafe'));
 assert.ok(Math.abs(c.sp-(opening+stats(c).regen*STEP+45-cost))<1e-6);
});
test('0% Off, no legal target, cooldown, Auto Skill off, and shared-only stock do not trigger early SP use',()=>{
 for(const opts of [{threshold:0},{target:false},{ready:false},{autoSkill:false},{carry:0},{above:2}]){
  const {s,c,step}=scenario(opts);
  const before=carriedSupply(c,'blue_potion');step();
  assert.equal(carriedSupply(c,'blue_potion'),before,JSON.stringify(opts));
  assert.equal(s.inventory.items.blue_potion,77);
 }
});
test('a cheaper ready attack prevents an early drink; no extra drink to fund Asura',()=>{
 const alt=scenario({skillPool:{double_strafe:10,arrow_shower:1}});
 alt.step();assert.equal(carriedSupply(alt.c,'blue_potion'),2);
 assert.ok(alt.s.effects.some(e=>e.catalogSound==='arrow_shower'));
 const sura=scenario({job:'sura',skill:'asura_strike',rank:5,threshold:.01});
 sura.step();assert.equal(carriedSupply(sura.c,'blue_potion'),2);
});
test('the ordinary high threshold still takes only one potion per simulation tick',()=>{
 const {s,c,step}=scenario({threshold:.95});step();
 assert.equal(carriedSupply(c,'blue_potion'),1);
 assert.ok(s.effects.some(e=>e.catalogSound==='double_strafe'));
});
test('offline and foreground consume the same single emergency potion',()=>{
 const {s,c,step}=scenario(), copy=structuredClone(s);step();
 const report=settleOffline(copy,STEP);
 assert.equal(carriedSupply(copy.characters[0],'blue_potion'),carriedSupply(c,'blue_potion'));
 assert.equal(report.characters[0].spPotions,1);
});

test('an emergency potion commits its intended attack instead of an earlier newly affordable buff',()=>{
 const {s,c,step}=scenario({skillPool:{improve_concentration:1,double_strafe:10}});
 step();
 assert.equal(carriedSupply(c,'blue_potion'),1);
 assert.ok(s.effects.some(e=>e.catalogSound==='double_strafe'));
 assert.ok(!s.effects.some(e=>e.catalogSound==='improve_concentration'));
});
test('an emergency potion cannot fund a higher-slot Asura instead of Dragon Combo',()=>{
 const {s,c,step}=scenario({job:'sura',buildId:'sura-combo',level:120,skill:'sr_dragon_combo',rank:10,threshold:.005,
  distance:1,skillPool:{asura_strike:1,sr_dragon_combo:10}});
 step();
 assert.equal(carriedSupply(c,'blue_potion'),1);
 assert.ok(s.effects.some(e=>e.catalogSound==='sr_dragon_combo'));
 assert.ok(!s.effects.some(e=>e.catalogSound==='asura_strike'));
});
test('moving and Stand Still can actually fire a funded ranged opener beyond weapon reach',()=>{
 for(const standing of [true,false]){
  const {s,c,m,step}=scenario({order:'farm',distance:11.25,skillPool:{improve_concentration:1,double_strafe:10}});
  c.autoBattle.standing=standing;
  const hp=m.hp;
  assert.ok(stats(c).range<11.25);
  step();
  assert.equal(carriedSupply(c,'blue_potion'),1);
  assert.ok(m.hp<hp);
  assert.ok(s.effects.some(e=>e.catalogSound==='double_strafe'));
  assert.ok(!s.effects.some(e=>e.catalogSound==='improve_concentration'));
 }
});
test('Aimed Bolt reserves no potion during aim and commits only if the original enemy is still valid',()=>{
 for(const abort of [false,true]){
  const {s,c,m,step}=scenario({job:'ranger',skill:'aimed_bolt',rank:5,above:-2});
  step();
  assert.equal(carriedSupply(c,'blue_potion'),2,'wait until actual resolution');
  assert.ok(c.cast);
  const hp=m.hp;
  if(abort)s.maps[c.mapId].monsters=[];
  for(let frame=0;frame<10;frame++)step();
  if(abort){
   assert.equal(carriedSupply(c,'blue_potion'),2);
   assert.equal(m.hp,hp);
  }else{
   assert.equal(carriedSupply(c,'blue_potion'),1);
   assert.ok(m.hp<hp);
   assert.ok(s.effects.some(e=>e.catalogSound==='aimed_bolt'));
  }
 }
});

test('an assisted Aimed Bolt has no spend in the snapshot and commits exactly once after reload',()=>{
 const {s,c,m,step}=scenario({job:'ranger',skill:'aimed_bolt',rank:5,above:-2});
 Object.assign(m,{hp:8000,timer:80});
 step();
 assert.ok(c.cast);
 const loaded=decodeSave(encodeSave(s,1234),1234).state;
 const after=loaded.characters[0],map=loaded.maps[after.mapId],target=map.monsters.find(m=>m.id===after.cast?.targetId);
 assert.ok(target);
 assert.equal(carriedSupply(after,'blue_potion'),2);
 const savedTargetHp=target.hp;
 const options={idleMaps:new Set(Object.keys(MAPS).filter(id=>id!==after.mapId))};
 for(let frame=0;frame<11;frame++)tick(loaded,STEP,options);
 assert.equal(carriedSupply(after,'blue_potion'),1);
 assert.ok(target.hp<savedTargetHp);
 assert.equal(loaded.inventory.items.blue_potion,77);
});

test('an all-miss assisted Aimed Bolt does not debit a carried potion',()=>{
 let tested=false;
 for(let seed=0;seed<64&&!tested;seed++){
  const {s,c,m,step}=scenario({job:'ranger',level:100,skill:'aimed_bolt',rank:5,threshold:.01,above:-2});
  step();
  assert.equal(c.cast?.spAssistSkillId,'aimed_bolt');
  c.cast.remaining=STEP;s.seed=seed;
  step();
  if(m.hp===1e6&&s.effects.some(e=>e.kind==='miss')){
   assert.equal(carriedSupply(c,'blue_potion'),2);
   assert.equal(s.inventory.items.blue_potion,77);
   tested=true;
  }
 }
 assert.ok(tested,'exercise at least one actual all-miss volley');
});
