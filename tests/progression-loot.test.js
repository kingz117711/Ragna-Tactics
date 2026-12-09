import {existsSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_SHOP,GEAR_ITEMS,MAPS,mapLevels} from '../src/data.js';
import {PROGRESSION_ARMOR_ITEMS} from '../src/progression-sets.js';
import {PROGRESSION_WEAPONS} from '../src/progression-weapons.js';
import {PROGRESSION_DROP_CHANCE,fieldTierForChallenge,progressionLootPool,progressionLootItem} from '../src/progression-loot.js';
import {fieldTierForMap} from '../src/field-loot-policy.js';
import {SET_LOOT_PIECES,SET_LOOT_SETS,setLootWeight} from '../src/gear-set-loot.js';
import {obtainableGearItemIds} from '../src/codex-index.js';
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
  assert.ok(GEAR_SHOP.every(id=>[1,10,30,50,80].includes(GEAR_ITEMS[id].equipLevel||1)));
  const late=Object.entries({...PROGRESSION_ARMOR_ITEMS,...PROGRESSION_WEAPONS}).filter(([,v])=>v.equipLevel>80);
  assert.ok(late.length>100);
  for(const [item,v] of late) {
    const tier=v.tier||(v.equipLevel===90?100:v.equipLevel===115?120:v.equipLevel);
    assert.ok(progressionLootPool(tier).includes(item),item);
    assert.match(command(s,{type:'gear-buy',id:c.id,item}),/drops in combat/);
  }
  assert.equal(s.inventory.zeny,500000);
  assert.deepEqual(progressionLootPool(84),progressionLootPool(80));
  assert.equal(fieldTierForChallenge(149),140);
  assert.equal(fieldTierForChallenge(150),150);
  assert.equal(fieldTierForMap('biolabs-crucible'),150);
  assert.equal(fieldTierForMap('biolabs-arcane'),140);
  for(const tier of [10,30,50,80,100,120,140,150])assert.ok(Object.keys(MAPS).some(id=>!MAPS[id].boss&&fieldTierForMap(id)===tier&&progressionLootPool(tier).length),`ordinary source for tier ${tier}`);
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
    for(let i=0;i<100;i++)assert.ok(progressionLootItem({rank:'boss',first:true,challenge:140,key:'first'+i,compatible:()=>true,owned:()=>new Set()}));
});
test('real late elite defeats award equippable tier gear and preserve it on reload',()=>{
  const s=createGame(123),mapId='biolabs-crucible',c=striker(s,mapId);
  const m=s.maps[mapId].monsters.find(m=>!m.isMiniBoss&&!m.isFieldMvp);
  m.isElite=true;
  for(let i=0;i<600&&!dropItems(s).length;i++)defeat(s,c,m);
  assert.equal(dropItems(s).length,1);
  const id=dropItems(s)[0].itemId;
  assert.equal(GEAR_ITEMS[id].equipLevel,150);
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
  assert.deepEqual(dropItems(s).map(g=>GEAR_ITEMS[g.itemId].equipLevel).sort(),[150,150]);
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

test('generated progression metadata is explicit, icon-backed and inside its socket policy',()=>{
 const generated=Object.entries({...PROGRESSION_ARMOR_ITEMS,...PROGRESSION_WEAPONS}).filter(([,item])=>item.tier);
 assert.equal(generated.length,1000);
 for(const [id,item] of generated){
   assert.equal(item.equipLevel,item.tier,id);
   assert.ok(['standard','field','elite'].includes(item.grade),id);
   assert.ok(item.sources.length&&item.recommendedMaps.length,id);
   assert.ok(item.recommendedMaps.every(map=>fieldTierForMap(map)===item.tier),id);
   assert.ok(item.sources.includes(item.grade==='standard'?'merchant':'field'),id);
   const icon=item.iconRoId||item.roId;
   assert.ok(existsSync(new URL(`../public/assets/equipment-icons/${icon}.png`,import.meta.url)),`${id}: icon ${icon}`);
   const max=item.slot==='weapon'?4:item.slot==='accessory1'?2:item.slot==='head'||item.slot==='footwear'?2:1;
   const min=item.slot==='accessory1'?1:0;
   assert.ok(Number.isInteger(item.slots)&&item.slots>=min&&item.slots<=max,`${id}: sockets`);
 }
});

test('three-piece role sets beat equivalent Elite loadouts by the approved effective-performance band',()=>{
 const roles={strike:['knight','greatsword'],critical:['assassin','dagger'],ranged:['sniper','bow'],arcane:['wizard','staff'],guard:['royalGuard','sword'],support:['archBishop','mace']};
 const loadout=(job,ids)=>{
   const c=createGame(1).characters[0];
   Object.assign(c,{job,level:150,jobLevel:60,attributes:{str:90,agi:90,vit:90,int:90,dex:90,luk:90},skills:{},gear:{}});
   for(const id of ids){const item=GEAR_ITEMS[id];c.gear[item.slot]={uid:id,itemId:id,refine:0,affixes:[],cards:[]};}
   return c;
 };
 const performance=(c,role)=>{
   const s=stats(c),crit=s.crit||0,multiplier=s.criticalHitMultiplier||1.5,aspd=s.aspdExact||s.aspd||150;
   const strike=s.atk*(1+crit*(multiplier-1))*(1+Math.max(0,aspd-150)*.008);
   return {strike,critical:strike,ranged:strike*Math.max(1,s.range),
     arcane:s.matk*s.magicDamageMultiplier*(1+(s.skillCritChance||0)*(multiplier-1)),
     guard:s.hp+20*s.def+12*s.mdef,
     support:s.healingMultiplier*(100+s.skillBonus)+s.regen*100+s.sp*.2}[role];
 };
 for(const [level,tier] of [[90,100],[115,120],[140,140]])for(const [role,[job,family]] of Object.entries(roles)){
   const set=loadout(job,[`progression_${level}_${role}_armor`,`progression_${level}_${role}_garment`,`progression_${level}_${role}_footwear`,`progression_${family}_90`]);
   const elite=loadout(job,[`progression_${tier}_${role}_armor_elite`,`progression_${tier}_${role}_garment_elite`,`progression_${tier}_${role}_footwear_elite`,`progression_${family}_90`]);
   const advantage=performance(set,role)/performance(elite,role)-1;
   assert.ok(advantage>=.20&&advantage<=.30,`${level} ${role}: ${(advantage*100).toFixed(1)}%`);
 }
});

test('Codex completion uses active acquisition paths while legacy records remain searchable',()=>{
 assert.ok(obtainableGearItemIds.size>1000);
 assert.ok(obtainableGearItemIds.size<Object.keys(GEAR_ITEMS).length);
 for(const id of GEAR_SHOP)assert.ok(obtainableGearItemIds.has(id),id);
 for(const id of Object.keys(SET_LOOT_PIECES))assert.ok(obtainableGearItemIds.has(id),id);
 for(const id of obtainableGearItemIds){
   assert.ok(GEAR_ITEMS[id],id);
   assert.ok(GEAR_ITEMS[id].tier,`${id}: tier`);
   assert.ok(GEAR_ITEMS[id].grade,`${id}: grade`);
   assert.ok(GEAR_ITEMS[id].sources?.length,`${id}: sources`);
   assert.ok(Number.isInteger(GEAR_ITEMS[id].slots),`${id}: sockets`);
 }
});

test('every active set has real same-tier sources, pool reachability and missing-piece weight',()=>{
 assert.equal(Object.keys(SET_LOOT_SETS).length,44);
 assert.equal(Object.keys(SET_LOOT_PIECES).length,100);
 for(const set of Object.values(SET_LOOT_SETS)){
   assert.ok(set.maps.length,set.id);
   for(const mapId of set.maps)assert.equal(fieldTierForMap(mapId),set.tier,`${set.id}: ${mapId}`);
   for(const id of set.items){
     assert.ok(progressionLootPool(set.tier).includes(id),`${set.id}: ${id}`);
     assert.ok(!GEAR_SHOP.includes(id),`${set.id}: ${id} is farm-only`);
     const item=GEAR_ITEMS[id]||Object.values(GEAR_ITEMS).find(entry=>String(entry.roId)===String(id));
     assert.equal(item?.grade,'set',`${set.id}: ${id} grade`);
     assert.equal(item?.tier,set.tier,`${set.id}: ${id} tier`);
     assert.ok(item?.sources.includes('field'),`${set.id}: ${id} source`);
     const owned=new Set(set.items.filter(other=>other!==id));
     assert.equal(setLootWeight(id,new Set()),3,id);
     assert.equal(setLootWeight(id,owned),5,id);
     assert.equal(setLootWeight(id,new Set([...owned,id])),1,id);
   }
 }
 assert.equal(progressionLootPool(140).includes('progression_140_strike_armor_elite'),true);
 assert.equal(GEAR_ITEMS.progression_140_strike_armor_elite.tier,140);
});
