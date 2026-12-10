// Armory farming: the ladder drop follows the field's level band, gear is
// farmed rather than bought above Lv.80, and a real kill produces real gear.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_SHOP,GEAR_ITEMS,MAPS,mapLevels} from '../src/data.js';
import {
  ARMORY, ARMORY_DROP_CHANCE, ARMORY_TIER_LEVELS, armoryDraw, armoryLootItem,
  armoryLootPool, armorySetStatus, armoryTierForChallenge, armoryTierForMap,
} from '../src/armory.js';
import {command,createGame,createFieldMvpFixture,stats} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

const TOP=ARMORY_TIER_LEVELS[ARMORY_TIER_LEVELS.length-1];
const dropItems=s=>s.inventory.gearItems.filter(g=>GEAR_ITEMS[g.itemId]?.armoryTier);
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

test('the merchant stops at Lv.80 and every farmed rung is reachable from its field',()=>{
  const s=createGame(),c=s.characters[0];c.level=150;s.inventory.zeny=500000;
  assert.ok(GEAR_SHOP.every(id=>(GEAR_ITEMS[id].equipLevel||0)<=80));
  const late=Object.entries(ARMORY).filter(([,v])=>v.equipLevel>80);
  assert.ok(late.length>150,`${late.length} late rungs`);
  for(const [item,item_] of late) {
    // Forge trinkets are only in the opted-in pool, never the default one.
    assert.ok(armoryLootPool(item_.tier,{forgeGear:!!item_.forgeGear}).includes(item),item);
    assert.match(command(s,{type:'gear-buy',id:c.id,item}),/drops in combat/);
  }
  assert.equal(s.inventory.zeny,500000);
  // Every tier is reachable from at least one field. Tier 150 is the approved
  // endgame override: Crucible Ring's ordinary monsters stop below Lv.150.
  for(const tier of ARMORY_TIER_LEVELS){
    const map=Object.entries(MAPS).find(([id,map])=>!map.boss&&
      armoryTierForMap(id,mapLevels(id)?.[1]||0)===tier);
    assert.ok(map,`tier ${tier} has a farm map`);
  }
});

test('stronger encounters are the reliable route and ordinary kills stay a trickle',()=>{
  const result={};
  for(const rank of ['normal','elite','miniboss','boss']){
    let count=0;
    for(let i=0;i<20000;i++) if(armoryLootItem({tier:100,rank,key:'probe'+i,compatible:()=>true}))count++;
    result[rank]=count;
  }
  assert.deepEqual(ARMORY_DROP_CHANCE,{normal:.012,elite:.16,miniboss:.22,boss:.32});
  assert.ok(result.normal>150&&result.normal<340,JSON.stringify(result));
  assert.ok(result.elite>2800&&result.elite<3600,JSON.stringify(result));
  assert.ok(result.miniboss>3900&&result.miniboss<4900,JSON.stringify(result));
  assert.ok(result.boss>5900&&result.boss<6900,JSON.stringify(result));
  // A first boss clear always pays one piece.
  for(let i=0;i<100;i++)
    assert.ok(armoryLootItem({tier:TOP,rank:'boss',first:true,key:'first'+i,compatible:()=>true}));
});

test('set pieces get luckier while the player still needs the set',()=>{
  const tier=TOP;
  const setPieceIds=Object.keys(armorySetStatus(tier,new Set()));
  assert.ok(setPieceIds.length>=8,`${setPieceIds.length} set pieces at tier ${tier}`);
  let plain=0,hungry=0;
  for(let i=0;i<12000;i++){
    const key='probe'+i;
    if(setPieceIds.includes(armoryLootItem({tier,rank:'boss',first:true,key,compatible:()=>true})))plain++;
    if(setPieceIds.includes(armoryLootItem({tier,rank:'boss',first:true,key,compatible:()=>true,
      owned:()=>new Set(),setPieces:()=>armorySetStatus(tier,new Set())})))hungry++;
  }
  assert.ok(hungry>plain,`needing the set raises its odds (${hungry} vs ${plain})`);
});

test('the same draw is deterministic for the same key, so offline and live agree',()=>{
  for(const key of ['a','b','seed:1:2:3']){
    assert.equal(armoryDraw(key),armoryDraw(key));
    const a=armoryLootItem({tier:120,rank:'boss',first:true,key,compatible:()=>true});
    const b=armoryLootItem({tier:120,rank:'boss',first:true,key,compatible:()=>true});
    assert.equal(a,b);
  }
  assert.notEqual(armoryDraw('seed:1'),armoryDraw('seed:2'));
});

test('a real late elite defeat awards equippable tier gear and preserves it on reload',()=>{
  const s=createGame(123),mapId='biolabs-crucible',c=striker(s,mapId);
  const m=s.maps[mapId].monsters.find(m=>!m.isMiniBoss&&!m.isFieldMvp);
  m.isElite=true;
  for(let i=0;i<400&&!dropItems(s).length;i++)defeat(s,c,m);
  assert.ok(dropItems(s).length>=1,'an elite eventually drops a rung');
  assert.ok(s.inventory.gearItems.every(gear=>gear.affixes.length===0),'all earned Armory and ordinary loot is plain');
  const id=dropItems(s)[0].itemId;
  // Crucible Ring is the approved endgame override: its ordinary monsters sit
  // below Lv.150, but the map drops the Lv.150 rung.
  assert.equal(GEAR_ITEMS[id].tier,150);
  const loaded=decodeSave(encodeSave(s)).state;
  assert.ok(loaded.inventory.gearItems.some(g=>g.itemId===id));
});

test('an elite on a mid-game field pays that field\'s own rung, not the endgame one',()=>{
  const s=createGame(77),mapId='clock-tower',c=striker(s,mapId,85);
  const m=s.maps[mapId].monsters.find(m=>!m.isMiniBoss&&!m.isFieldMvp);
  m.isElite=true;
  for(let i=0;i<400&&!dropItems(s).length;i++)defeat(s,c,m);
  assert.ok(dropItems(s).length>=1);
  assert.equal(GEAR_ITEMS[dropItems(s)[0].itemId].tier,80);
});

test('drops can always be worn by at least one adventurer in the guild',()=>{
  // A guild of one class must still receive usable drops.
  const s=createGame(5),[c]=s.characters;
  Object.assign(c,{job:'gunslinger',level:120,jobLevel:60});
  const usable=armoryLootPool(120).filter(id=>{
    const item=GEAR_ITEMS[id];
    return item.slot!=='weapon'||(item.classes||[]).includes('gunslinger');
  });
  assert.ok(usable.length>=ARMORY_TIER_LEVELS.length);
  for(let i=0;i<200;i++){
    const id=armoryLootItem({tier:120,rank:'boss',first:true,key:'g'+i,
      compatible:gid=>{
        const item=GEAR_ITEMS[gid];
        return item.slot!=='weapon'||(item.classes||[]).includes('gunslinger');
      }});
    assert.ok(id);
    const item=GEAR_ITEMS[id];
    assert.ok(item.slot!=='weapon'||(item.classes||[]).includes('gunslinger'),id);
  }
});
