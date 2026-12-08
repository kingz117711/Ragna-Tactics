import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_SHOP,GEAR_ITEMS,MAPS,mapLevels} from '../src/data.js';
import {PROGRESSION_ARMOR_ITEMS} from '../src/progression-sets.js';
import {PROGRESSION_WEAPONS} from '../src/progression-weapons.js';
import {PROGRESSION_DROP_CHANCE,progressionLootPool,progressionLootItem} from '../src/progression-loot.js';
import {command,createGame,createFieldMvpFixture,stats} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

const dropItems=s=>s.inventory.gearItems.filter(g=>(GEAR_ITEMS[g.itemId]?.equipLevel||0)>80&&g.itemId.startsWith('progression_'));
function striker(s,mapId,jobLevel=150){
  for(const c of s.characters)Object.assign(c,{job:'runeKnight',jobLevel:60,level:jobLevel,skills:{bash:5},activeSkills:['bash'],activeSkill:'bash'});
  const c=s.characters[0];
  assert.equal(command(s,{type:'deploy',mapId,ids:s.characters.map(c=>c.id)}),null);
  return c;
}
function defeat(s,c,m) {
  Object.assign(c,{x:m.x,y:m.y,cooldown:0,skillTimers:{},attackFlash:0,hp:stats(c).hp,sp:stats(c).sp});
  Object.assign(m,{hp:1,rewarded:false,respawn:0,timer:60});
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null);
  s.seed=0;
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  assert.equal(m.rewarded,true);
}
test('every late progression item is available at its appropriate tier and absent from Zeny stock',()=>{
  const s=createGame(),c=s.characters[0];c.level=150;s.inventory.zeny=500000;
  assert.ok(GEAR_SHOP.every(id=>(GEAR_ITEMS[id].equipLevel||0)<=80));
  const late=Object.entries({...PROGRESSION_ARMOR_ITEMS,...PROGRESSION_WEAPONS}).filter(([,v])=>v.equipLevel>80);
  assert.ok(late.length>100);
  for(const [item,v] of late) {
    assert.ok(progressionLootPool(v.equipLevel).includes(item),item);
    assert.match(command(s,{type:'gear-buy',id:c.id,item}),/drops in combat/);
  }
  assert.equal(s.inventory.zeny,500000);
  assert.deepEqual(progressionLootPool(84),[]);
  for(const challenge of [85,110,135])assert.ok(Object.keys(MAPS).some(id=>!MAPS[id].boss&&mapLevels(id)?.[1]>=challenge&&progressionLootPool(mapLevels(id)[1])===progressionLootPool(challenge)));
});
test('ordinary independent roll is rare and stronger encounters are the dominant route per defeat',()=>{
  const result={};
  for(const rank of ['normal','elite','miniboss','boss']){
    let count=0;
    for(let i=0;i<20000;i++) if(progressionLootItem({rank,challenge:110,key:'probe'+i,compatible:()=>true,owned:()=>new Set()}))count++;
    result[rank]=count;
  }
  assert.ok(result.normal>0&&result.normal<60,JSON.stringify(result));
  assert.deepEqual(PROGRESSION_DROP_CHANCE,{normal:.001,elite:.05,miniboss:.07,boss:.12});
  assert.ok(result.elite>850&&result.elite<1150,JSON.stringify(result));
  assert.ok(result.miniboss>1240&&result.miniboss<1560,JSON.stringify(result));
  assert.ok(result.boss>2180&&result.boss<2620,JSON.stringify(result));
  for(let i=0;i<100;i++)assert.ok(progressionLootItem({rank:'boss',first:true,challenge:135,key:'first'+i,compatible:()=>true,owned:()=>new Set()}));
});
test('real late elite defeats award equippable tier gear and preserve it on reload',()=>{
  const s=createGame(123),mapId='biolabs-crucible',c=striker(s,mapId);
  const m=s.maps[mapId].monsters.find(m=>!m.isMiniBoss&&!m.isFieldMvp);
  m.isElite=true;
  for(let i=0;i<600&&!dropItems(s).length;i++)defeat(s,c,m);
  assert.equal(dropItems(s).length,1);
  const id=dropItems(s)[0].itemId;
  assert.equal(GEAR_ITEMS[id].equipLevel,140);
  const loaded=decodeSave(encodeSave(s)).state;
  assert.equal(dropItems(loaded)[0].itemId,id);
  assert.equal(command(loaded,{type:'retreat',ids:[c.id]}),null);
});
test('eligible high Field MVP first clear awards one new tier piece; blocked replay adds none',()=>{
  const s=createGame(23),mapId='abyss-lake',c=striker(s,mapId,120);
  const m=createFieldMvpFixture(s,'detardeurus',{at:c});s.maps[mapId].monsters=[m];
  defeat(s,c,m);
  assert.equal(s.mvpRewards.bosses.detardeurus.rewardedKills,1);
  assert.deepEqual(dropItems(s).map(g=>GEAR_ITEMS[g.itemId].equipLevel),[115]);
  m.mvpPhase='roaming';
  defeat(s,c,m);
  assert.equal(s.mvpRewards.bosses.detardeurus.rewardedKills,1);
  assert.equal(dropItems(s).length,1);
});
test('late dedicated expedition boss guarantees one tier item on its first clear',()=>{
  const s=createGame(65),mapId='biolabs-3f',c=striker(s,mapId);
  const boss=s.maps[mapId].monsters.find(m=>m.kind===MAPS[mapId].monster);
  defeat(s,c,boss);
  assert.equal(s.maps[mapId].bossDefeated,true);
  assert.deepEqual(dropItems(s).map(g=>GEAR_ITEMS[g.itemId].equipLevel),[140]);
});
test('merchant sell ceiling is inclusive at exactly Lv. 80 and rejects imported higher gear too',()=>{
  const s=createGame(81),c=s.characters[0],item='staff_of_destruction_2000';
  Object.assign(c,{job:'wizard',level:79});s.inventory.zeny=1e6;
  assert.equal(GEAR_ITEMS[item].equipLevel,80);
  assert.ok(GEAR_SHOP.includes(item));
  assert.match(command(s,{type:'gear-buy',id:c.id,item}),/can equip/);
  assert.equal(s.inventory.zeny,1e6);
  c.level=80;
  assert.equal(command(s,{type:'gear-buy',id:c.id,item}),null);
  const balance=s.inventory.zeny;
  c.level=150;
  const high=Object.keys(GEAR_ITEMS).filter(id=>(GEAR_ITEMS[id].equipLevel||0)>80);
  assert.ok(high.some(id=>!id.startsWith('progression_')));
  for(const item of high){
    assert.ok(!GEAR_SHOP.includes(item),item);
    assert.match(command(s,{type:'gear-buy',id:c.id,item}),/drops in combat/,item);
  }
  assert.equal(s.inventory.zeny,balance);
});

test('retired jobs are not offered for new selections and old characters still load',async()=>{
 const {jobChoices}=await import('../src/data.js');
 const {jobOptions}=await import('../src/gm.js');
 const s=createGame(127), c=s.characters[0];
 assert.ok(!jobChoices('novice').some(([id])=>id==='doram'));
 assert.deepEqual(jobChoices('doram'),[]);
 assert.doesNotMatch(jobOptions('novice'),/value="(?:doram|spiritHandler)"/);
 assert.match(command(s,{type:'gm',action:'change-job',job:'doram',ids:[c.id]}),/Unknown class/);
 const legacy=JSON.parse(encodeSave(s));
 legacy.state.characters[0].job='doram';
 assert.equal(decodeSave(JSON.stringify(legacy)).state.characters[0].job,'acolyte');
 assert.ok(Object.keys(PROGRESSION_WEAPONS).every(id=>!id.includes('healingtail')&&!id.includes('_paw_')));
});
