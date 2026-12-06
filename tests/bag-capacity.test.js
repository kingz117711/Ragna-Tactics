import test from 'node:test';
import assert from 'node:assert/strict';
import {bagPauseReason,canAcquireGear,MAX_GEAR_PER_KILL,EQUIPMENT_COUNT_LIMIT,BAG_SAVE_SOFT_BYTES} from '../src/bag-budget.js';
import {saveEnvelopeBytes} from '../src/save-envelope.js';
import {VERSION,GEAR_SHOP} from '../src/data.js';
import {createGame,command,stats,tick,settleOffline,sellPrice,areaMobDefaults,canEquipGear} from '../src/sim.js';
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
  assert.equal(bagPauseReason(restored),null);
  assert.equal(command(restored,{type:'gear-buy',id:c.id,item:shopItem}),null);
});
test('at cap direct, sustained poison, and away steps do not pay, kill, alter gear or deplete monster HP',()=>{
  const {s,c,m}=fighting(EQUIPMENT_COUNT_LIMIT);
  m.statuses={poison:{remaining:4,potency:3000,sourceId:c.id}};
  const pay=s.inventory.zeny,rng=s.seed,n=s.inventory.gearItems.length;
  assert.match(command(s,{type:'skill',ids:[c.id]}),/needs space/);
  assert.equal(m.hp,1);assert.equal(m.rewarded,false);
  tick(s,.2);
  assert.equal(m.hp,1);assert.equal(m.statuses.poison.remaining,4);
  const report=settleOffline(s,120);
  assert.equal(report.kills,0);assert.equal(report.seconds,0);assert.equal(report.bagPaused,'count');
  assert.equal(s.inventory.zeny,pay);assert.equal(s.inventory.gearItems.length,n);
  assert.equal(s.seed,rng);
  assert.equal(command(s,{type:'retreat',ids:[c.id]}),null);
  for(let i=0;i<100&&c.mapId;i++)tick(s,.1);
  assert.equal(c.mapId,null);
});
test('count includes worn gear and exact UTF-8 bytes can block low equipment count',()=>{
  const s=fill(createGame(17),EQUIPMENT_COUNT_LIMIT-MAX_GEAR_PER_KILL);
  assert.equal(bagPauseReason(s),null);
  s.characters[0].gear.weapon={uid:'worn-extra',itemId:'knife'};
  assert.equal(bagPauseReason(s),'count');
  const small=createGame(18);small.maps={meadow:small.maps.meadow};
  small.capacityProbe='界'.repeat(Math.ceil(BAG_SAVE_SOFT_BYTES/3));
  assert.ok(saveEnvelopeBytes(small,Date.now(),VERSION,areaMobDefaults)>BAG_SAVE_SOFT_BYTES);
  assert.equal(canAcquireGear(small,{...limits,exact:true}),false);
  assert.equal(bagPauseReason(small),'bytes');
  delete small.capacityProbe;
  assert.equal(canAcquireGear(small,{...limits,exact:true}),true);
  assert.equal(bagPauseReason(small),null);
});
test('byte-near lethal status and Orc Lord reflection both stop before the reward when not yet latched',()=>{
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
    assert.equal(bagPauseReason(s),null);
    tick(s,.1,{offline:true});
    assert.equal(bagPauseReason(s),'bytes',kind);
    assert.equal(m.hp,1,kind);assert.equal(m.rewarded,false,kind);assert.equal(s.inventory.zeny,before,kind);
  }
});
test('refactored live save encoder is byte-identical to old envelope packing',()=>{
  const s=createGame(22),stamp=12345;
  const old=JSON.stringify({format:'ragna-tactics',version:VERSION,savedAt:stamp,state:{...s,
    maps:Object.fromEntries(Object.entries(s.maps).map(([id,field])=>[id,{...field,monsters:field.monsters.map(mob=>{
      if(mob.areaMob!==true)return mob;
      const defs=areaMobDefaults(mob.mapId,mob.huntPackSlot,mob.id);
      if(!defs)return mob;
      const delta=Object.fromEntries(Object.entries(mob).filter(([k,v])=>v!==defs[k]&&(typeof v!=='object'||JSON.stringify(v)!==JSON.stringify(defs[k]))));
      const item=[Number(mob.id.slice(1)),mob.huntPackSlot];
      return Object.keys(delta).length?[...item,delta]:item;
    })}])),
    effects:[]}});
  assert.equal(encodeSave(s,stamp),old);
});
