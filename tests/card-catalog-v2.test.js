import test from 'node:test';
import assert from 'node:assert/strict';
import {CARDS,PLACED_CARDS} from '../src/data.js';
import {catalogV2RewardsEnabled,setCatalogV2Rewards,CATALOG_V2_MVP_CARDS} from '../src/card-reward-activation.js';
import {hasNewCatalogCards} from '../src/card-catalog-v2.js';
import {createGame,createFieldMvpFixture,command,stats,random} from '../src/sim.js';
import {fieldCardDropRoll,encounterCardRate} from '../src/field-card-expansion.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {codexIndexPage} from '../src/codex-index.js';
import {mvpCatalogDamageFactor,rankedMvpDescription} from '../src/card-playstyles.js';

test('only six planned native IDs are registered and their sources stay hidden unless the user can obtain or has discovered them',()=>{
 const ids=Object.keys(CATALOG_V2_MVP_CARDS);
 assert.equal(ids.length,6);
 for(const id of ids){
  assert.equal(CARDS[id].roId,CATALOG_V2_MVP_CARDS[id][0]);
  assert.equal(CARDS[id].staged,true);
  assert.equal(PLACED_CARDS.includes(id),false);
  assert.ok(rankedMvpDescription(id,0));assert.ok(rankedMvpDescription(id,3));
  assert.equal(codexIndexPage(CARDS[id].name,'cards').entries.some(e=>e.id===id),false);
  assert.equal(codexIndexPage(CARDS[id].name,'cards',0,{catalogV2:true}).entries.some(e=>e.id===id),true);
  assert.equal(codexIndexPage(CARDS[id].name,'cards',0,{knownCards:{[id]:true}}).entries.some(e=>e.id===id),true);
 }
 assert.equal(CARDS.eremes.roId,4360);
 assert.equal(new Set(Object.values(CARDS).map(c=>c.roId)).size,154);
 assert.equal(encounterCardRate({isFieldMvp:true}),.01);
 assert.deepEqual([encounterCardRate(),encounterCardRate({isElite:true}),encounterCardRate({isMiniBoss:true})],[.001,.015,.01]);
 assert.equal(mvpCatalogDamageFactor({drake:1,gloomUnderNight:1},{magic:false,targetElement:'holy'}),1.3);
 assert.equal(mvpCatalogDamageFactor({drake:1,gloomUnderNight:1},{magic:true,targetElement:'holy'}),1);
});

test('real field MVP defeat awards Drake only to an explicitly bound new-catalog simulation, without changing other RNG',()=>{
 const {mapId}=FIELD_MVP_ENCOUNTERS.drake, s=createGame(53),[c]=s.characters, ids=[c.id];
 Object.assign(c,{job:'swordsman',level:140,jobLevel:20,skills:{bash:5},activeSkills:['bash'],activeSkill:'bash',attackTimer:100});
 c.hp=stats(c).hp;c.sp=stats(c).sp;c.tactics.autoSkill=false;
 assert.equal(command(s,{type:'deploy',ids,mapId}),null);
 const m=createFieldMvpFixture(s,'drake',{at:c});
 Object.assign(m,{x:c.x,y:c.y,hp:1,timer:99});s.maps[mapId].monsters=[m];
 assert.equal(command(s,{type:'focus',ids,targetId:m.id}),null);
 let seeded=false;
 for(let i=0;i<20000;i++){
  const trial={seed:i};
  if(random(trial)<=.6&&fieldCardDropRoll(trial.seed,m.id)<.01){s.seed=i;seeded=true;break;}
 }
 assert.ok(seeded);
 const [off,on]=[structuredClone(s),structuredClone(s)];
 setCatalogV2Rewards(on,true);
 for(const state of [off,on]){
  assert.equal(command(state,{type:'skill',ids}),null);
  assert.equal(state.maps[mapId].monsters[0].hp,0);
 }
 assert.equal(off.inventory.cards.drake,undefined);
 assert.equal(on.inventory.cards.drake,1);
 assert.equal(on.collection.cards.drake,true);
 assert.equal(off.seed,on.seed);
 assert.equal(hasNewCatalogCards(off),false);assert.equal(hasNewCatalogCards(on),true);
 const read=decodeSave(encodeSave(on)).state;
 assert.equal(read.inventory.cards.drake,1);
 assert.equal(catalogV2RewardsEnabled(read),false);
});
