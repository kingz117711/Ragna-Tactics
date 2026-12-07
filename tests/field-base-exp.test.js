import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldBaseExpFactor} from '../src/field-base-exp.js';
import {createGame,command,stats,tick,settleOffline} from '../src/sim.js';
import {MAPS,MONSTERS,monsterLevel,monsterExpModifier,STEP,baseNeed} from '../src/data.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

const fixture=(level,mini=false,party=false)=>{
  const s=createGame(41), mapId='forest-ridge';
  const crew=s.characters.slice(0,party?2:1);
  for(const c of crew){
    Object.assign(c,{job:'knight',level,jobLevel:35,attributes:{str:70,dex:45},exp:500,jobExp:3,
      gear:{weapon:{uid:c.id+'-blade',itemId:'sword',refine:0,affixes:[]}}});
    c.hp=stats(c).hp;c.sp=stats(c).sp;
  }
  const ids=crew.map(c=>c.id);
  if(party)assert.equal(command(s,{type:'party',ids}),null);
  assert.equal(command(s,{type:'deploy',ids,mapId}),null);
  const field=s.maps[mapId],m=field.monsters.find(c=>!c.isElite&&!c.isFieldMvp&&!c.isMiniBoss);
  field.monsters=[m];
  if(mini){m.isMiniBoss=true;m.miniBossId='fixture';}
  if(party)crew[0].assignment='experience';
  Object.assign(m,{hp:1,timer:100});
  for(const c of crew) Object.assign(c,{x:m.x,y:m.y,home:{x:m.x,y:m.y},attackTimer:0,attackFlash:0});
  assert.equal(command(s,{type:'focus',ids,targetId:m.id}),null);
  return {s,crew,m,mapId};
};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
function oneKill({s,m,mapId},away){
  const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
  if(away)assert.equal(settleOffline(s,1.2).kills,1);
  else for(let k=0;k<12&&m.hp>0;k++)tick(s,STEP,{idleMaps});
  assert.ok(m.hp<=0);
}
test('late field Base EXP ramps gradually; existing early thresholds are retained',()=>{
 for(let l=1;l<=149;l++){
   const factor=fieldBaseExpFactor(l);
   assert.ok(factor>0&&factor<=1);
   if(l<=60)assert.equal(factor,1);
   assert.ok(Math.abs(factor-fieldBaseExpFactor(l-1))<.02);
 }
 assert.ok(baseNeed(149)>baseNeed(100));
});
test('field Base EXP pacing keeps party share, training and Job EXP intact in both active and away combat',()=>{
 for(const away of [false,true]){
   const f=fixture(120,false,true),{crew,m}=f,def=MONSTERS[m.kind];
   const mod=monsterExpModifier(monsterLevel(m),crew[0].level);
   oneKill(f,away);
   crew.forEach((c,i)=>{
     near(c.exp,500+def.exp*.6*mod*(i===0?1.15:1)*fieldBaseExpFactor(c.level));
     near(c.jobExp,3+def.jobExp*.6*mod);
   });
 }
});
test('mini-boss Base XP is not reduced and existing saved progress is preserved',()=>{
 const f=fixture(120,true),{s,crew,m}=f;
 const def=MONSTERS[m.kind],mod=monsterExpModifier(monsterLevel(m),crew[0].level);
 oneKill(f,false);
 near(crew[0].exp,500+def.exp*mod);
 const roundTrip=decodeSave(encodeSave(s,1000),1000).state;
 near(roundTrip.characters[0].exp,crew[0].exp);
 near(roundTrip.characters[0].jobExp,crew[0].jobExp);
 assert.equal(roundTrip.characters[0].level,120);
});
