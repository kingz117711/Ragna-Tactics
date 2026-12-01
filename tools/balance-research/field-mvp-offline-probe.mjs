// Four-hour differential smoke probe. This injects a test-only, unrewarded
// field MVP; it does not enable a production encounter or validate balance.
import assert from 'node:assert/strict';
import {createGame,command,settleOffline,stats,autoAllocationPlan} from '../../src/sim.js';
import {defaultSkills,MONSTERS} from '../../src/data.js';
const s=createGame(11),[healer,farmer]=s.characters;
for (const [c,job] of [[healer,'archBishop'],[farmer,'ranger']]) {
  c.job=job;c.level=100;c.jobLevel=50;c.attributes=autoAllocationPlan(c);Object.assign(c,defaultSkills(job));
  c.tactics.autoSkill=true;c.tactics.retreatAt=0;c.potions=10;
  c.gear={weapon:{itemId:job==='ranger'?'glorious_hunter_bow_1743':'rod',refine:4,cards:[],affixes:[]}};
  c.hp=stats(c).hp;c.sp=stats(c).sp;
}
healer.skills={heal:5,resurrection:1,holy_light:1};healer.activeSkill='heal';healer.activeSkills=['heal','holy_light'];
assert.equal(command(s,{type:'party',ids:['c1','c2']}),null);
assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'forest-ridge'}),null);
farmer.x=healer.x;farmer.y=healer.y;farmer.hp=0;farmer.status='down';
const map=s.maps['forest-ridge'],boss=map.monsters.find(m=>m.isMiniBoss);
delete boss.isMiniBoss;Object.assign(boss,{kind:'eddgaBoss',isFieldMvp:true,mvpParticipants:[],hp:MONSTERS.eddgaBoss.hp, targetId:null});
assert.equal(command(s,{type:'focus',ids:['c1'],individual:true,targetId:boss.id}),null);
boss.hp=1;boss.statuses={burning:{remaining:2,potency:50,sourceId:'c1'}};boss.contributors={c1:100};
const control=structuredClone(s),controlMap=control.maps['forest-ridge'];
controlMap.monsters=controlMap.monsters.filter(m=>m.id!==boss.id);
control.characters[0].targetId=null;control.characters[0].order='farm';control.characters[0].cast=null;
const seconds=14400, withMvp=settleOffline(s,seconds), withoutMvp=settleOffline(control,seconds);
assert.deepEqual(s.inventory,control.inventory);
assert.deepEqual(s.characters,control.characters);
assert.equal(s.seed,control.seed);assert.deepEqual(withMvp,withoutMvp);
assert.equal(boss.hp,MONSTERS.eddgaBoss.hp);assert.deepEqual(boss.mvpParticipants,[]);
assert.equal(s.collection.monsters.eddgaBoss,undefined);
console.log(JSON.stringify({seconds,seed:11,scenario:'test-only field MVP suspended vs no MVP; Lv100 Archbishop + Ranger, +4 weapons, one starts down',sameInventory:true,sameCharacters:true,sameRng:true,kills:withMvp.kills,zeny:withMvp.zeny,bossHp:boss.hp,bossRewarded:boss.rewarded||false,survivors:s.characters.filter(c=>c.hp>0).length}));
