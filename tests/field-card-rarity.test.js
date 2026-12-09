import test from 'node:test';
import assert from 'node:assert/strict';
import {CARD_DROP_CHANCE,FIELD_CARD_RARITY,FIELD_CARD_RATES,cardForMonster,encounterCardRate,fieldCardDropOdds,fieldCardDropRoll} from '../src/field-card-expansion.js';
import {CARDS, MAPS, MONSTERS} from '../src/data.js';
import {createGame,command,random,tick} from '../src/sim.js';
test('every tuned card really drops from an ordinary field species',()=>{
 const s=createGame(41);
 const field = new Set(Object.entries(s.maps).filter(([id])=>!MAPS[id].boss).flatMap(([,map])=>map.monsters
   .filter(v=>!v.isElite&&!v.isMiniBoss&&!v.isFieldMvp).map(v=>cardForMonster(v.kind))));
 assert.equal(Object.values(FIELD_CARD_RARITY).filter(x=>x==='chase').length,8);
 assert.equal(Object.values(FIELD_CARD_RARITY).filter(x=>x==='build').length,8);
 for(const cardId of Object.keys(FIELD_CARD_RARITY)){
   assert.ok(Object.hasOwn(CARDS,cardId),cardId);
   assert.ok(field.has(cardId),cardId);
 }
});
test('only selected normal and elite card opportunities become rarer',()=>{
 assert.equal(FIELD_CARD_RATES.chase.normal,.00004);
 assert.equal(FIELD_CARD_RATES.chase.elite,.0005);
 assert.equal(CARD_DROP_CHANCE.mvp,.01);
 for (const [cardId,tier] of Object.entries(FIELD_CARD_RARITY)) {
   assert.equal(encounterCardRate({cardId}),FIELD_CARD_RATES[tier].normal);
   assert.equal(encounterCardRate({cardId,isElite:true}),FIELD_CARD_RATES[tier].elite);
   assert.ok(encounterCardRate({cardId})<CARD_DROP_CHANCE.normal);
   assert.ok(encounterCardRate({cardId,isElite:true})<CARD_DROP_CHANCE.elite);
   assert.equal(encounterCardRate({cardId,isMiniBoss:true,isElite:true}),CARD_DROP_CHANCE.miniboss);
   assert.equal(encounterCardRate({cardId,isFieldMvp:true,isElite:true}),CARD_DROP_CHANCE.mvp);
   assert.equal(encounterCardRate({cardId,isDedicatedBoss:true}),CARD_DROP_CHANCE.mvp);
 }
 for(const cardId of ['poring','clock','mystCase','__proto__',undefined]){
   assert.equal(encounterCardRate({cardId}),CARD_DROP_CHANCE.normal);
   assert.equal(encounterCardRate({cardId,isElite:true}),CARD_DROP_CHANCE.elite);
 }
});
test('the field guide preserves small odds and names only the relevant tier',()=>{
 assert.equal(fieldCardDropOdds({cardId:'cecil',hasElite:true}),'0.004% per normal defeat · 0.05% per elite defeat');
 assert.equal(fieldCardDropOdds({cardId:'abysmalKnight'}),'0.004% per normal defeat');
 assert.equal(fieldCardDropOdds({cardId:'sohee',hasElite:true}),'0.05% per normal defeat · 0.6% per elite defeat');
 assert.equal(fieldCardDropOdds({cardId:'poring'}),'0.1% per normal defeat');
 assert.equal(fieldCardDropOdds({cardId:'phreeoni',isMvp:true}),'1% on eligible defeats');
});

const beforeReward=1;
const idForRoll=(min,max)=>{
 const fixture={seed:beforeReward};
 random(fixture); // respawn
 assert.ok(random(fixture)>.035*3,'fixture skips extra relic RNG');
 for(let index=100000;index<750000;index++){
  const id='m'+index,roll=fieldCardDropRoll(fixture.seed,id);
  if(roll>=min&&roll<max)return id;
 }
 assert.fail('No deterministic fixture');
};
const cases=[
 ['raydric','ordinary',.00004,.001,false],
 ['raydric','ordinary',0,.00004,true],
 ['raydric','elite',.0005,.015,false],
 ['raydric','elite',0,.0005,true],
 ['fireImp','ordinary',.0005,.001,false],
 ['fireImp','ordinary',0,.0005,true],
 ['poring','ordinary',.0005,.001,true],
 ['raydric','miniboss',.003,.01,true],
];
for(const [kind,rank,min,max,expected] of cases)test(`${kind} ${rank} real field defeat resolves a roll in [${min}, ${max})`,()=>{
 const s=createGame(beforeReward),[c]=s.characters;
 const map=Object.values(s.maps).find(map=>map.id!=='payon'&&!MAPS[map.id].boss&&map.monsters.some(m=>m.kind===kind&&!m.isFieldMvp&&!m.isMiniBoss));
 assert.ok(map,kind);
 const monster=map.monsters.find(m=>m.kind===kind&&!m.isFieldMvp&&!m.isMiniBoss);
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:map.id}),null);
 Object.assign(c,{level:100,order:'hold',attackTimer:200,autoBuffEnabled:false,
  x:monster.x,y:monster.y,home:{x:monster.x,y:monster.y},
  autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
 Object.assign(monster,{id:idForRoll(min,max),hp:1,rewarded:false,isElite:rank==='elite',isMiniBoss:rank==='miniboss',
  statuses:{poison:{remaining:3,potency:1000,sourceId:c.id}}});
 map.monsters=[monster];
 s.seed=beforeReward;
 const idleMaps=new Set(Object.keys(s.maps).filter(id=>id!==map.id));
 tick(s,.1,{offline:true,idleMaps});
 assert.equal(monster.rewarded,true,'the actual DoT settlement ran');
 const cardId=cardForMonster(kind);
 assert.equal(s.inventory.cards[cardId]||0,expected?1:0,'the runtime uses the same tier as the field guide');
 const materials=s.inventory.materials[MONSTERS[kind].material];
 assert.ok(materials>0,'ordinary material settlement is unchanged');
});
