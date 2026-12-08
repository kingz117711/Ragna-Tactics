import test from 'node:test';
import assert from 'node:assert/strict';
import {bagPickupLimitReason,canAcquireGear,EQUIPMENT_COUNT_LIMIT,BAG_SAVE_SOFT_BYTES} from '../src/bag-budget.js';
import {saveEnvelopeBytes} from '../src/save-envelope.js';
import {VERSION,GEAR_SHOP} from '../src/data.js';
import {createGame,command,stats,tick,settleOffline,advance,receiveRegularFieldGear,sellPrice,areaMobDefaults,canEquipGear} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
const limits={version:VERSION,areaMobDefaults};
const pad=(s,n)=>{s.inventory.gearItems=Array.from({length:n},(_,i)=>({uid:'budget-'+i,itemId:'knife',refine:0,affixes:[]}));s.inventory.gear={knife:n};return s;};
const fill=(s,n=EQUIPMENT_COUNT_LIMIT)=>pad(s,n);
const fighting=(n)=>{
  const s=createGame(51),c=s.characters[0];
  Object.assign(c,{job:'runeKnight',jobLevel:60,level:120,skills:{bash:5},activeSkills:['bash'],activeSkill:'bash'});
  assert.equal(command(s,{type:'deploy',mapId:'meadow',ids:[c.id]}),null);
  s.maps={meadow:s.maps.meadow};
  const m=s.maps.meadow.monsters.find(m=>!m.isMiniBoss&&!m.isFieldMvp);
  Object.assign(c,{x:m.x,y:m.y,cooldown:0,skillTimers:{},attackFlash:0,hp:stats(c).hp,sp:stats(c).sp});
  Object.assign(m,{hp:1,rewarded:false,respawn:0,timer:60});
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null);
  return {s:fill(s,n),c,m};
};
test('legacy over-cap gear survives load and sale; buy and promotion do not mutate when blocked',()=>{
  const s=fill(createGame(17),EQUIPMENT_COUNT_LIMIT+1);
  s.inventory.zeny=1e6;
  const c=s.characters[0];c.jobLevel=10;c.level=50;
  const before=JSON.stringify(s.inventory);
  const shopItem=GEAR_SHOP.find(id=>canEquipGear(c.job,id,c.level));assert.ok(shopItem);
  assert.match(command(s,{type:'gear-buy',id:c.id,item:shopItem}),/needs space/);
  assert.match(command(s,{type:'promote',ids:[c.id],job:'thief'}),/needs space/);
  assert.equal(c.job,'novice');assert.equal(JSON.stringify(s.inventory),before);
  const restored=decodeSave(encodeSave(s)).state;
  assert.equal(restored.inventory.gearItems.length,EQUIPMENT_COUNT_LIMIT+1);
  const ids=restored.inventory.gearItems.slice(0,5).map(g=>g.uid);
  assert.equal(command(restored,{type:'gear-sell-bulk',uids:ids,expectedZeny:ids.length*sellPrice('knife')}),null);
  assert.equal(bagPickupLimitReason(restored),null);
  assert.equal(command(restored,{type:'gear-buy',id:c.id,item:shopItem}),null);
});
test('full gear bag skips pickup but preserves live, AFK and background combat rewards',()=>{
  for(const mode of ['live','offline','hidden']){
    const {s,c,m}=fighting(EQUIPMENT_COUNT_LIMIT);
    Object.assign(c,{level:3,job:'swordsman',hp:stats({...c,level:3,job:'swordsman'}).hp});
    m.statuses={poison:{remaining:4,potency:3000,sourceId:c.id}};
    const gear=structuredClone(s.inventory.gearItems),zeny=s.inventory.zeny;
    assert.deepEqual(receiveRegularFieldGear(s,'knife',[]),{item:null,zeny:0});
    let report;
    if(mode==='live')assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
    else if(mode==='offline')report=settleOffline(s,3);
    else advance(s,3,{activeTabCatchup:true,effects:false});
    assert.equal(m.rewarded,true,mode);
    assert.ok(s.inventory.zeny>zeny,mode);
    assert.ok(c.exp>0||c.level>3,mode);
    assert.ok(Object.values(s.inventory.materials).some(n=>n>0),mode);
    assert.deepEqual(s.inventory.gearItems,gear,mode);
    if(report){assert.equal(report.seconds,3);assert.ok(report.kills>0);assert.equal(report.bagPickupLimit,'count');}
  }
});
test('count includes worn gear and exact UTF-8 bytes can block low equipment count',()=>{
  const s=fill(createGame(17),EQUIPMENT_COUNT_LIMIT-1);
  assert.equal(bagPickupLimitReason(s),null);
  s.characters[0].gear.weapon={uid:'worn-extra',itemId:'knife'};
  assert.equal(bagPickupLimitReason(s),'count');
  const small=createGame(18);small.maps={meadow:small.maps.meadow};
  small.capacityProbe='界'.repeat(Math.ceil(BAG_SAVE_SOFT_BYTES/3));
  assert.ok(saveEnvelopeBytes(small,Date.now(),VERSION,areaMobDefaults)>BAG_SAVE_SOFT_BYTES);
  assert.equal(canAcquireGear(small,{...limits,exact:true}),false);
  assert.equal(bagPickupLimitReason(small),'bytes');
  delete small.capacityProbe;
  assert.equal(canAcquireGear(small,{...limits,exact:true}),true);
  assert.equal(bagPickupLimitReason(small),null);
});
test('byte-near lethal status and Orc Lord reflection reward kills but skip a new drop',()=>{
  const make=()=>{
    const {s,c,m}=fighting(3);
    Object.assign(c,{job:'swordsman',level:12,equipment:'frontier_emblem',card:'orcLordBoss',order:'hold',attackTimer:100,autoBuffEnabled:false});
    c.autoBattle.enabled=false; c.hp=stats(c).hp;c.sp=stats(c).sp;
    s.maps.meadow.monsters=[m];
    Object.assign(m,{x:c.x,y:c.y,home:{x:c.x,y:c.y},targetId:c.id,kind:'abysmalKnight',isElite:true,hp:1,timer:0,attackFlash:0});
    s.seed=1;
    return {s,c,m};
  };
  const control=make();tick(control.s,.1,{offline:true});assert.equal(control.m.rewarded,true);
  for(const kind of ['reflection','poison']){
    const {s,c,m}=make();
    s.capacityProbe='界'.repeat(Math.ceil(BAG_SAVE_SOFT_BYTES/3));
    if(kind==='poison')m.statuses={poison:{remaining:4,potency:3000,sourceId:c.id}};
    const before=s.inventory.zeny;
    const gear=structuredClone(s.inventory.gearItems);
    assert.equal(bagPickupLimitReason(s),null);
    assert.equal(receiveRegularFieldGear(s,'knife',[]).item,null);
    tick(s,.1,{offline:true});
    assert.equal(bagPickupLimitReason(s),'bytes',kind);
    assert.equal(m.hp,0,kind);assert.equal(m.rewarded,true,kind);assert.ok(s.inventory.zeny>before,kind);
    assert.deepEqual(s.inventory.gearItems,gear,kind);
  }
});
test('rolls the same ordinary treasure at capacity except equipment, and reports skipped drops',()=>{
  const run=(n, seed)=>{
    const {s,c,m}=fighting(n);
    s.seed=seed;
    m.statuses={poison:{remaining:4,potency:3000,sourceId:c.id}};
    const report=settleOffline(s,.2);
    return {s,report};
  };
  let found=false;
  for(let seed=1;seed<=150&&!found;seed++){
    const control=run(3,seed);
    if(control.s.inventory.gearItems.length===3)continue;
    const full=run(EQUIPMENT_COUNT_LIMIT,seed);
    assert.equal(full.s.inventory.gearItems.length,EQUIPMENT_COUNT_LIMIT);
    assert.equal(full.report.equipmentSkipped,control.s.inventory.gearItems.length-3);
    for(const key of ['cards','materials','eggs','zeny'])assert.deepEqual(full.s.inventory[key],control.s.inventory[key],key);
    assert.equal(full.s.seed,control.s.seed);
    found=true;
  }
  assert.ok(found,'fixture found a real equipment drop');
});
test('the current compact wire envelope preserves native monsters and re-encodes canonically',()=>{
  const s=createGame(22),stamp=12345,raw=encodeSave(s,stamp),wire=JSON.parse(raw);
  assert.equal(wire.format,'ragna-tactics');
  assert.equal(wire.version,VERSION);
  assert.equal(wire.savedAt,stamp);
  assert.deepEqual(wire.state.effects,[]);
  const original=s.maps.meadow.monsters;
  const slot=original.findIndex(m=>m.areaMob===true);
  assert.ok(slot>=0,'the fixture exercises a packed area mob');
  const packed=wire.state.maps.meadow.monsters[slot];
  assert.ok(Array.isArray(packed));
  assert.deepEqual(packed.slice(0,2),[Number(original[slot].id.slice(1)),original[slot].huntPackSlot]);
  const restored=decodeSave(raw,stamp).state;
  assert.deepEqual(restored.maps.meadow.monsters.map(m=>[m.id,m.kind,m.hp]),original.map(m=>[m.id,m.kind,m.hp]));
  assert.equal(encodeSave(restored,stamp),raw);
});
