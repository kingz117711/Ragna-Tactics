import {STEP} from '../src/data.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,tick,stats,settleOffline} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {SUPPLY_CATALOG,CARRY_LIMIT,setCarriedSupply,carriedCount,carriedSupply,supplyStock,selectCarriedPotion,supplyBuff} from '../src/travel-supplies.js';

const send=(s,type,item,quantity,ids)=>command(s,{type,item,quantity,ids});
const buy=(s,id,q)=>send(s,'supply-buy',id,q);
const pack=(s,id,q,who='c1')=>send(s,'supply-transfer',id,q,[who]);
const use=(s,id)=>send(s,'supply-use',id,null,['c1']);
function setup(){
  const s=createGame(133); s.inventory.zeny=1_000_000; return s;
}
test('bulk buying adds shared stock and assigns exactly 100 across HP/SP types, with no duplication',()=>{
  const s=setup(), [a,b]=s.characters;
  assert.equal(buy(s,'orange_potion',500),null);
  assert.equal(buy(s,'concentrated_sp',100),null);
  assert.equal(s.inventory.zeny,1_000_000-500*SUPPLY_CATALOG.orange_potion.price-100*SUPPLY_CATALOG.concentrated_sp.price);
  assert.equal(pack(s,'orange_potion',70),null);
  assert.equal(pack(s,'concentrated_sp',20),null);
  assert.equal(carriedCount(a),CARRY_LIMIT);
  assert.match(pack(s,'orange_potion',1),/100-potion/);
  assert.equal(pack(s,'orange_potion',90,'c2'),null);
  assert.equal(supplyStock(s.inventory,'orange_potion'),340);
  assert.equal(carriedCount(b),100);
  assert.equal(pack(s,'orange_potion',-5),null);
  assert.equal(supplyStock(s.inventory,'orange_potion'),345);
  assert.equal(carriedSupply(a,'orange_potion'),65);
  assert.match(pack(s,'orange_potion',-66),/Not enough/);
  assert.match(buy(s,'toString',1),/Choose/);
  assert.match(buy(s,'orange_potion',1.5),/Buy between/);
  assert.equal(decodeSave(encodeSave(s)).state.characters[1].supplies.orange_potion,90);
});
test('old Red/Blue counts survive the new reader and shared SP cannot leak into field carry',()=>{
  const legacy=setup(), c=legacy.characters[0];
  c.potions=8;
  legacy.inventory.items.blue_potion=500;
  const s=decodeSave(encodeSave(legacy)).state;
  assert.equal(s.characters[0].potions,8);
  assert.equal(supplyStock(s.inventory,'blue_potion'),500);
  assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  const a=s.characters[0];
  Object.assign(a,{sp:0});
  Object.assign(a.tactics,{autoSkill:false,spPotionAt:.8});
  tick(s);
  assert.ok(a.sp<10);
  assert.equal(supplyStock(s.inventory,'blue_potion'),500);
  assert.match(pack(s,'blue_potion',1),/at camp/);
});
test('field and offline consume personal HP and SP, choosing the smallest adequate strength',()=>{
  const s=setup(),a=s.characters[0];
  assert.equal(buy(s,'greater_sp',5),null);
  assert.equal(buy(s,'blue_potion',5),null);
  assert.equal(buy(s,'white_potion',5),null);
  assert.equal(pack(s,'greater_sp',2),null);
  assert.equal(pack(s,'blue_potion',2),null);
  assert.equal(pack(s,'white_potion',2),null);
  a.level=70;
  const st=stats(a);
  assert.equal(selectCarriedPotion(a,'sp',40,st.sp).id,'blue_potion');
  assert.equal(selectCarriedPotion(a,'sp',100,st.sp).id,'greater_sp');
  assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  Object.assign(a,{hp:30,sp:0});
  Object.assign(a.tactics,{potionAt:.7,spPotionAt:.7,autoSkill:false,retreatAt:0});
  const away=structuredClone(s);
  tick(s,.1);
  const report=settleOffline(away,.1);
  assert.equal(carriedSupply(a,'white_potion'),1);
  assert.equal(carriedSupply(a,'greater_sp'),1);
  assert.deepEqual(away.characters[0].supplies,a.supplies);
  assert.equal(report.characters[0].potions,1);
  assert.equal(report.characters[0].spPotions,1);
  assert.equal(supplyStock(away.inventory,'greater_sp'),3);
});
test('timed items are nonstacking, persist through save/load and never exceed the ASPD cap',()=>{
  const s=setup(),a=s.characters[0];
  for(const id of ['windstep','quickstrike','fire_converter','water_converter'])assert.equal(buy(s,id,2),null);
  assert.match(use(s,'windstep'),/active adventurer/);
  assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  const st=stats(a);
  assert.equal(use(s,'windstep'),null);
  assert.ok(stats(a).speed>st.speed);
  assert.equal(use(s,'quickstrike'),null);
  assert.ok(stats(a).interval<st.interval);
  assert.ok(stats(a).aspdExact<=stats(a).maxAspd);
  assert.equal(use(s,'fire_converter'),null);
  assert.match(use(s,'water_converter'),/Wait/);
  assert.equal(supplyStock(s.inventory,'water_converter'),2);
  const copy=decodeSave(encodeSave(s)).state;
  assert.equal(supplyBuff(copy.characters[0],'weapon').element,'fire');
  copy.characters[0].supplyBuffs.weapon.remaining=.1;
  tick(copy,.2);
  assert.equal(supplyBuff(copy.characters[0],'weapon'),null);
  assert.equal(use(copy,'water_converter'),null);
});
test('element converter changes neutral hit damage and not the adventurer spell element',()=>{
  const plain=setup(),c=plain.characters[0];
  Object.assign(c,{job:'mage',level:20});
  c.tactics.autoSkill=false;
  assert.equal(command(plain,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  const target=plain.maps.meadow.monsters.find(m=>m.kind==='poring');
  Object.assign(c,{x:target.x,y:target.y});target.hp=10000;target.timer=1000;
  plain.maps.meadow.monsters=[target];
  assert.equal(command(plain,{type:'focus',ids:['c1'],targetId:target.id}),null);
  const boosted=structuredClone(plain),a=boosted.characters[0];
  assert.equal(buy(boosted,'wind_converter',1),null);
  assert.equal(use(boosted,'wind_converter'),null);
  assert.equal(stats(a).element,stats(c).element);
  for(let i=0;i<28;i++){tick(plain,.1);tick(boosted,.1);}
  assert.ok(10000-target.hp>0,'unmodified neutral hit must land');
  assert.ok(boosted.maps.meadow.monsters[0].hp<target.hp,'wind hits harder against water');
});

test('each new provision uses a distinct original 24px client icon without changing its storage namespace',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {createHash}=await import('node:crypto');
  const directory=new URL('../public/assets/provision-icons/',import.meta.url);
  const manifest=JSON.parse(await readFile(new URL('provenance.json',directory),'utf8')).icons;
  const work=Object.entries(SUPPLY_CATALOG).filter(([,item])=>item.roIconId);
  assert.equal(work.length,10);
  assert.deepEqual(Object.keys(manifest).sort(),work.map(([id])=>id).sort());
  assert.equal(new Set(work.map(([,item])=>item.roIconId)).size,10);
  assert.equal(new Set(Object.values(manifest).map(item=>item.sha256)).size,10);
  for(const [id,item] of work) {
    const rec=manifest[id], data=await readFile(new URL(rec.file,directory));
    assert.equal(item.roId,undefined);
    assert.equal(rec.roIconId,item.roIconId);
    assert.equal(rec.file,`${item.roIconId}.png`);
    assert.equal(data.readUInt32BE(16),24);
    assert.equal(data.readUInt32BE(20),24);
    assert.equal(createHash('sha256').update(data).digest('hex'),rec.sha256);
  }
});


test('an older Red total and newer packed items are retained without allowing an oversized transfer',()=>{
 const state=createGame(19),c=state.characters[0];
 c.potions=100;c.supplies={blue_potion:20};state.inventory.items.blue_potion=10;
 const restored=decodeSave(encodeSave(state,1001),1001).state;
 const adventurer=restored.characters[0];
 assert.equal(adventurer.potions,100);
 assert.equal(adventurer.supplies.blue_potion,20);
 assert.match(command(restored,{type:'supply-transfer',ids:[adventurer.id],item:'blue_potion',quantity:1}),/100-potion/);
 assert.equal(command(restored,{type:'supply-transfer',ids:[adventurer.id],item:'blue_potion',quantity:-5}),null);
 assert.equal(adventurer.supplies.blue_potion,15);
});

test('expanded camp packs enforce the 500 / 50 / 100 cap per item and survive saves',()=>{
  const s=setup(), a=s.characters[0];
  const caps={red_potion:500,orange_potion:500,white_potion:500,blue_potion:500,concentrated_sp:500,greater_sp:500,windstep:50,quickstrike:50,fire_converter:100,water_converter:100,wind_converter:100,earth_converter:100};
  const transfer=(item,quantity)=>command(s,{type:'supply-transfer',ids:[a.id],item,quantity,travelPackProtocol:1});
  for(const [item,cap] of Object.entries(caps)){
    const initial=carriedSupply(a,item);
    assert.equal(buy(s,item,cap+1),null);
    assert.equal(transfer(item,cap-initial),null,item);
    const stock=supplyStock(s.inventory,item);
    assert.match(transfer(item,1),new RegExp(String(cap)));
    assert.equal(supplyStock(s.inventory,item),stock);
    assert.equal(carriedSupply(a,item),cap);
  }
  const loaded=decodeSave(encodeSave(s)).state.characters[0];
  for(const [item,cap] of Object.entries(caps))assert.equal(carriedSupply(loaded,item),cap);
  assert.equal(loaded.potions,10,'legacy Red remains in compatible storage');
  assert.equal(transfer('windstep',-1),null);
  const stock=supplyStock(s.inventory,'windstep');
  assert.equal(command(s,{type:'deploy',ids:[a.id],mapId:'meadow'}),null);
  const activate=item=>command(s,{type:'supply-use',ids:[a.id],item,travelPackProtocol:1});
  assert.equal(activate('windstep'),null);
  assert.equal(carriedSupply(a,'windstep'),48);
  assert.equal(supplyStock(s.inventory,'windstep'),stock);
  assert.equal(activate('fire_converter'),null);
  assert.match(activate('water_converter'),/Wait/);
  assert.equal(carriedSupply(a,'water_converter'),100);
  assert.equal(activate('quickstrike'),null);
});

test('opted-in packed field boosts activate once and renew after expiry', () => {
  const s=createGame(), c=s.characters[0];
  assert.equal(command(s,{type:'auto-supply',ids:[c.id],item:'windstep',enabled:true,travelPackProtocol:1}),null);
  setCarriedSupply(c,'windstep',2,{expanded:true});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  tick(s,STEP);
  assert.equal(carriedSupply(c,'windstep'),1);
  assert.equal(c.supplyBuffs.move.item,'windstep');
  tick(s,STEP);
  assert.equal(carriedSupply(c,'windstep'),1);
  c.supplyBuffs.move.remaining=0.01;
  tick(s,STEP);
  assert.equal(carriedSupply(c,'windstep'),0);
});

test('legacy auto boosts consume shared stock, refresh independently and select one converter',()=>{
  const s=setup(), c=s.characters[0];
  for(const id of ['windstep','quickstrike','fire_converter','water_converter']) assert.equal(buy(s,id,2),null);
  for(const id of ['windstep','quickstrike','fire_converter'])
    assert.equal(command(s,{type:'auto-supply',ids:[c.id],item:id,enabled:true}),null);
  assert.equal(command(s,{type:'auto-supply',ids:[c.id],item:'water_converter',enabled:true}),null);
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  tick(s,STEP);
  for(const id of ['windstep','quickstrike','water_converter']) assert.equal(supplyStock(s.inventory,id),1);
  assert.equal(supplyStock(s.inventory,'fire_converter'),2);
  assert.equal(c.supplyBuffs.weapon.item,'water_converter');
  tick(s,STEP);
  assert.equal(supplyStock(s.inventory,'windstep'),1);
  c.supplyBuffs.haste.remaining=.01;
  tick(s,STEP);
  assert.equal(supplyStock(s.inventory,'quickstrike'),0);
  assert.equal(supplyStock(s.inventory,'windstep'),1);
});

for(const id of ['fire_converter','water_converter','wind_converter','earth_converter']){
  test(`packed ${id} auto-activates and refreshes only after expiry`,()=>{
    const s=createGame(),c=s.characters[0];
    setCarriedSupply(c,id,2,{expanded:true});
    assert.equal(command(s,{type:'auto-supply',ids:[c.id],item:id,enabled:true,travelPackProtocol:1}),null);
    assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
    tick(s,STEP);
    assert.equal(c.supplyBuffs.weapon.item,id);
    assert.equal(carriedSupply(c,id),1);
    tick(s,STEP);
    assert.equal(carriedSupply(c,id),1);
    c.supplyBuffs.weapon.remaining=.01;
    tick(s,STEP);
    assert.equal(carriedSupply(c,id),0);
    assert.equal(c.supplyBuffs.weapon.item,id);
  });
}
