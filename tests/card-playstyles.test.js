import test from 'node:test';
import assert from 'node:assert/strict';
import {CARDS,MAPS,STEP} from '../src/data.js';
import {cardBattleEffects,cardAttackFactor,cardPhysicalEvasionFactor,cardHealFactor,cardIncomingFactor,cardSpCost,CARD_PLAYSTYLES} from '../src/card-playstyles.js';
import {command,createGame,stats,tick} from '../src/sim.js';

test('seven existing MVP cards each have a distinct visible signature with authentic card IDs preserved',()=>{
 const boss=Object.entries(CARD_PLAYSTYLES).filter(([,x])=>x.mvp);
 assert.equal(boss.length,7);
 assert.equal(new Set(boss.map(([,x])=>x.role)).size,7);
 for(const [id,p] of boss){assert.ok(CARDS[id].mvp&&CARDS[id].art&&CARDS[id].roId);assert.ok(CARDS[id].description.includes(p.effect));}
});
test('conditional effects cannot be multiplied by repeated copies, do not buff basic attacks, and respect caps',()=>{
 const p=cardBattleEffects(['phreeoni','phreeoni','osirisBoss','orcLordBoss','skeletonWorker','pharaohBoss','detaleBoss','obeaune','goldenThiefBugBoss']);
 const crit={magic:false,enemyHp:20,maxEnemyHp:100,actorHp:40,maxActorHp:100,statuses:{}};
 assert.equal(cardAttackFactor(p,{...crit,skill:false}),1);
 assert.equal(cardAttackFactor(p,{...crit,skill:true}),1.22);
 assert.equal(cardPhysicalEvasionFactor(p,true,false),.4);
 assert.equal(cardPhysicalEvasionFactor(p,true,true),1);
 assert.equal(cardHealFactor(p,false,34,100),1.24);
 assert.equal(cardHealFactor(p,true,34,100),1);
 assert.equal(cardIncomingFactor(p,{remaining:1,kind:'retreat'}),1);
 assert.equal(cardIncomingFactor(p,{remaining:1,kind:'manual-skill'}),.82);
 assert.equal(cardSpCost(p,20),17);
 assert.equal(cardSpCost(p,0),0);
});
function castWith(card){
 const s=createGame(42),[c]=s.characters, mapId='meadow',skillId='fire_bolt';
 Object.assign(c,{job:'mage',level:35,jobLevel:24,skills:{[skillId]:1},activeSkills:[skillId],activeSkill:skillId,
   attributes:{dex:35,int:20},card});
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
 c.hp=stats(c).hp;c.sp=stats(c).sp;c.order='hold';c.home={x:c.x,y:c.y};
 c.tactics={...c.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0};
 c.autoBattle={...c.autoBattle,enabled:false};c.autoBuffEnabled=false;
 const m=s.maps[mapId].monsters.find(v=>!v.isMiniBoss&&!v.isFieldMvp);
 s.maps[mapId].monsters=[m];Object.assign(m,{hp:3000,timer:80,x:c.x+2,y:c.y});
 assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId}),null);
 assert.equal(command(s,{type:'manual-skill',ids:[c.id],mapId,skillId,targetId:m.id}),null);
 const initial=c.sp,idleMaps=new Set(Object.keys(MAPS).filter(x=>x!==mapId));
 for(let i=0;i<150&&c.cast?.kind==='manual-skill';i++)tick(s,STEP,{idleMaps});
 assert.ok(!c.cast&&m.hp<3000);
 return {used:initial-c.sp,damage:3000-m.hp};
}
test('real manual casts use Pharaoh SP discount and Elder Willow raises mage damage',()=>{
 const base=castWith(null),pharaoh=castWith('pharaohBoss'),willow=castWith('elderWillow');
 assert.ok(pharaoh.used<base.used);
 assert.ok(willow.damage>base.damage);
});
