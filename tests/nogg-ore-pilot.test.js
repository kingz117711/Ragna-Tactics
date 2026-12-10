import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, stats, command, advance, settleOffline} from '../src/sim.js';
import {GEAR_ITEMS, refineCost} from '../src/data.js';
import {encodeSave, decodeSave} from '../src/persistence.js';

const now=1000;
const roundTrip=s=>decodeSave(encodeSave(s,now),now).state;
function provision(mapId) {
  const s=createGame(7088), c=s.characters[0];
  Object.assign(c,{level:125,job:'ranger',jobLevel:40,attributes:{dex:110,agi:85,vit:50,int:37},
    skills:{double_strafe:10,arrow_storm:5,warg_strike:5},
    activeSkills:['double_strafe','arrow_storm','warg_strike'],activeSkill:'double_strafe'});
  const slots={weapon:'armory_weapon_bow_120',armor:'armory_set_120_critical_armor',garment:'muffler',footwear:'boots',accessory1:'clip'};
  c.gear=Object.fromEntries(Object.entries(slots).map(([slot,itemId])=>[slot,
    {uid:c.id+'-'+slot,itemId,refine:GEAR_ITEMS[itemId].refineable?7:0,cards:[],affixes:[]}]));
  c.hp=stats(c).hp; c.sp=stats(c).sp; c.potions=45;c.supplies={blue_potion:45};
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
  assert.equal(command(s,{type:'tactic-config',ids:[c.id],key:'autoSkill',value:true}),null);
  return roundTrip(s);
}

test('Nogg 2F battle and offline settlement award usable Oridecon, not a legacy material',()=>{
  const s=provision('magma-2f'), active=roundTrip(s);
  const summary=settleOffline(s,180);
  advance(active,180,{effects:false});
  assert.ok(summary.kills>=20);
  assert.ok(s.inventory.items.oridecon>=3);
  assert.equal(active.inventory.items.oridecon,s.inventory.items.oridecon);
  assert.equal(active.seed,s.seed);
  assert.deepEqual(active.inventory,s.inventory);
  assert.equal(s.inventory.materials.Oridecon||0,0);
  const save=roundTrip(s), c=save.characters[0];
  const ore=save.inventory.items.oridecon;
  assert.equal(ore,s.inventory.items.oridecon);
  const {material,amount,zeny}=refineCost(GEAR_ITEMS[c.gear.weapon.itemId],c.gear.weapon.refine);
  assert.equal(material,'oridecon');
  // Isolate the Forge's camp-only rule, using only the actual earned ore.
  c.mapId=null; c.status='camp';
  save.inventory.zeny=Math.max(zeny,save.inventory.zeny);
  const beforeZeny=save.inventory.zeny;
  assert.equal(command(save,{type:'refine-gear',ids:[c.id],uid:c.gear.weapon.uid}),null);
  assert.equal(save.inventory.zeny,beforeZeny-zeny);
  assert.equal(save.inventory.items.oridecon,ore-amount);
});

test('the neighboring Nogg field does not award new Oridecon',()=>{
  const s=provision('magma-dungeon');
  const summary=settleOffline(s,120);
  assert.ok(summary.kills>20);
  assert.equal(s.inventory.items.oridecon,0);
});

test('saving and reloading keeps the completed-kill count and ore roll sequence',()=>{
  const uninterrupted=provision('magma-2f');
  advance(uninterrupted,90,{effects:false});
  const rejoined=roundTrip(uninterrupted);
  assert.equal(rejoined.inventory.items.oridecon,uninterrupted.inventory.items.oridecon);
  assert.equal(rejoined.milestones.enemiesDefeated,uninterrupted.milestones.enemiesDefeated);
  advance(uninterrupted,90,{effects:false});
  advance(rejoined,90,{effects:false});
  assert.equal(rejoined.seed,uninterrupted.seed);
  assert.deepEqual(rejoined.inventory,uninterrupted.inventory);
});


test('same on-target defeats grant one ore only on ordinary monsters',()=>{
  const kills=(props)=>{
    const s=provision('magma-2f'), c=s.characters[0];
    const m=s.maps[c.mapId].monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
    Object.assign(m,props);
    let singleDrops=0;
    for(let i=0;i<80;i++){
      Object.assign(c,{x:m.x,y:m.y,cooldown:0,skillTimers:{},attackFlash:0,hp:stats(c).hp,sp:stats(c).sp});
      Object.assign(m,{hp:1,rewarded:false,respawn:0,timer:60});
      assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null);
      s.seed=0;
      const ore=s.inventory.items.oridecon;
      assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
      assert.equal(m.rewarded,true);
      const delta=s.inventory.items.oridecon-ore;
      assert.ok(delta===0||delta===1);
      singleDrops+=delta;
    }
    return singleDrops;
  };
  assert.ok(kills({})>0);
  assert.equal(kills({isElite:true}),0);
  assert.equal(kills({isMiniBoss:true}),0);
});
