import test from 'node:test';
import assert from 'node:assert/strict';
import {INSTANT_CAST_DEX,INSTANT_CAST_SCORE,variableCastProgress,variableCastReadout} from '../src/cast-threshold.js';
import {MAPS,STEP,SKILLS,classBuilds} from '../src/data.js';
import {availablePoints,command,stats,tick,manualSkillAim,advance,createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {makeProbe} from '../scripts/combat-tuning-fixtures.mjs';
const selected=(j,id)=>classBuilds(j).find(b=>b.id===id);
const duel=(job='warlock', build='wizard-storm',auto=false)=>makeProbe(job,selected(job,build),150,9,auto);
const roll=(g,int,dex)=>g.enchant={version:1,sequence:1,misses:1,pending:null,applied:{
 normal:[{id:'int',value:int},{id:'dex',value:dex},{id:'vit',value:6}],special:null}};
const setup=(p,k,enchanted,mode)=>{
 const {c,m}=p;
 c.attributes={int:119,dex:119};
 assert.ok(availablePoints(c)>=0);
 if(enchanted)roll(c.gear.weapon,7,7);
 c.skills[k]=Math.max(1,c.skills[k]||0);
 c.activeSkill=k;c.activeSkills=[k];c.autoBuffEnabled=false;c.autoBuffs=[];c.sp=stats(c).sp;
 c.attackTimer=mode==='manual'?999:0;
 return m.hp;
};
const spell=(p,k)=>{
 const {s,c,m,map}=p;
 assert.equal(command(s,{type:'manual-hotbar-slot',skillId:k,slot:0,ids:[c.id]}),null);
 const aim=manualSkillAim(c,k);
 assert.equal(command(s,{type:'manual-skill',skillId:k,ids:[c.id],mapId:map,...(aim==='ground'?{point:{x:m.x,y:m.y}}:aim==='enemy'?{targetId:m.id}:{})}),null);
};
const idle=map=>new Set(Object.keys(MAPS).filter(k=>k!==map));

test('both cast paths hit their exact total-stat boundaries',()=>{
 assert.equal(INSTANT_CAST_DEX,155);assert.equal(INSTANT_CAST_SCORE,380);
 for(const [d,i,expected] of [[154,1,false],[155,1,true],[130,119,false],[130,120,true],[120,120,false],[127,127,true],[126,127,false],[145,90,true]]){
  assert.equal(variableCastProgress(d,i)>=1,expected,[d,i]);
 }
});

test('legal unenchanted Lv150 Warlock still has one short windup; one +7/+7 roll removes it',()=>{
 for(const enchanted of [false,true]){
  const p=duel(),hp=setup(p,'storm_gust',enchanted,'manual');
  const st=stats(p.c);
  assert.equal(st.instantCast,enchanted);
  assert.ok(st.castTime===0.05||st.castTime===0);
  const readout=variableCastReadout(st);assert.match(readout.detail,/\/155.*\/380/u);
  assert.equal(readout.instant,enchanted);
  if(!enchanted)assert.ok(st.castReductionPct<100);
  spell(p,'storm_gust');
  assert.equal(Boolean(p.c.cast),!enchanted);
  if(!enchanted)tick(p.s,STEP,{idleMaps:idle(p.map)});
  assert.ok(p.m.hp<hp);
 }
});

test('auto Storm Gust first damage differs by only one tick around the target',()=>{
 for(const enchanted of [false,true]){
  const p=duel('warlock','wizard-storm',true),hp=setup(p,'storm_gust',enchanted,'auto');
  tick(p.s,STEP,{idleMaps:idle(p.map)});
  assert.equal(p.m.hp<hp,enchanted);
  if(!enchanted){tick(p.s,STEP,{idleMaps:idle(p.map)});assert.ok(p.m.hp<hp);}
 }
});

test('authored cast remains on manual Adoramus while its build lacks a variable cast',()=>{
 const p=duel('archBishop','priest-exorcist');
 const hp=setup(p,'adoramus',true,'manual');
 const st=stats(p.c);
 assert.equal(st.baseCastTime,0);
 assert.equal(variableCastReadout(st).badge,'No variable cast');
 spell(p,'adoramus');
 assert.ok(p.c.cast.total>0.55&&p.c.cast.total<=SKILLS.adoramus.cast);
 assert.equal(p.m.hp,hp);
});

test('save/load and a cooperative-style auto replay retain the selected caster setup',()=>{
 const p=duel('warlock','wizard-storm',true);setup(p,'storm_gust',true,'auto');
 const save=createGame(9);
 p.c.manualHotbar=Array(8).fill(null);
 save.characters[0]=p.c;
 const a=decodeSave(encodeSave(save,1000),1000).state,b=structuredClone(a);
 assert.equal(stats(a.characters[0]).instantCast,true);
 advance(a,5,{activeTabCatchup:true,effects:false});
 advance(b,2,{activeTabCatchup:true,effects:false});advance(b,3,{activeTabCatchup:true,effects:false});
 assert.ok(Math.abs(a.time-b.time)<1e-7);
 assert.deepEqual([a.seed,a.inventory.zeny,a.characters[0].sp],[b.seed,b.inventory.zeny,b.characters[0].sp]);
});
