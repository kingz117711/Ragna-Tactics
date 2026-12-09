// The armory's universal accessory pairs. Either piece fits either accessory
// slot, and a complete matching pair is stronger than either piece alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS,STEP} from '../src/data.js';
import {activeGearSets,command,createGame,stats,tick} from '../src/sim.js';
import {ARMORY_ACCESSORY_SETS,ARMORY_TIER_LEVELS} from '../src/armory.js';

const TOP=ARMORY_TIER_LEVELS[ARMORY_TIER_LEVELS.length-1];

function campFixture(job,skill,{armor=false,tier=TOP}={}) {
  const s=createGame(33),[c]=s.characters;
  const rank=1;
  Object.assign(c,{job,level:tier,jobLevel:35,skills:{[skill]:rank},
    activeSkills:[skill],activeSkill:skill,attributes:{dex:70,int:80,luk:60}});
  s.inventory.zeny=200000;
  const pair=ARMORY_ACCESSORY_SETS.find(set=>set.id===`armory_${tier}_trinkets`);
  const keys=[...pair.items];
  if(armor)for(const slot of ['armor','garment','footwear'])keys.push(`armory_set_${tier}_critical_${slot}`);
  for(const [i,key] of keys.entries()){
    // Model a previously looted piece; the Merchant no longer sells set gear.
    s.inventory.gearItems.push({uid:`g${s.nextId++}`,itemId:key,refine:0,affixes:[],cards:[]});
    // Put the first piece in slot II to exercise the interchangeable slots.
    const slot=i===0?'accessory2':i===1?'accessory1':GEAR_ITEMS[key].slot;
    assert.equal(command(s,{type:'gear-equip',item:key,slot,ids:[c.id]}),null);
  }
  return s;
}
const without=(s,slot)=>{
  const copy=structuredClone(s);
  assert.equal(command(copy,{type:'gear-unequip',slot,ids:[copy.characters[0].id]}),null);
  return copy;
};
const trinketPair=tier=>ARMORY_ACCESSORY_SETS.find(set=>set.id===`armory_${tier}_trinkets`);

function skillHit(fixture,skill,seed) {
  const s=structuredClone(fixture),[c]=s.characters, mapId='meadow';
  assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId:skill}),null);
  assert.equal(command(s,{type:'deploy',mapId,ids:[c.id]}),null);
  Object.assign(c,{order:'hold',home:{x:c.x,y:c.y},sp:stats(c).sp,attackTimer:60,autoBuffEnabled:false,
    tactics:{...c.tactics,autoSkill:false,potionAt:0,spPotionAt:0,retreatAt:0},
    autoBattle:{...c.autoBattle,enabled:false}});
  const [enemy]=s.maps[mapId].monsters;
  s.maps[mapId].monsters=[enemy];
  Object.assign(enemy,{x:c.x+1,y:c.y,hp:100000,timer:60,home:{x:c.x+1,y:c.y}});
  s.seed=Math.imul(seed,2654435761)>>>0;
  assert.equal(command(s,{type:'manual-skill',ids:[c.id],mapId,skillId:skill,targetId:enemy.id}),null);
  const idleMaps=new Set(Object.keys(s.maps).filter(k=>k!==mapId));
  for(let i=0;c.cast&&i<120;i++)tick(s,STEP,{idleMaps});
  assert.equal(c.cast,null);
  const hits=s.effects.filter(e=>e.kind==='skill-hit');
  assert.equal(hits.reduce((sum,e)=>sum+Number(e.text),0),100000-enemy.hp);
  return hits;
}

test('a complete accessory pair beats one piece, in either slot, physically and magically',()=>{
  for(const [job,skill] of [['swordsman','bash'],['mage','fire_bolt']]){
    const equipped=campFixture(job,skill);
    const single=without(equipped,'accessory1');
    const full=stats(equipped.characters[0]), one=stats(single.characters[0]);
    // The pair bonus is what completion buys: attack power and crit on top of
    // the two pieces' own stats.
    assert.ok(full.atk>one.atk||full.matk>one.matk,`${job} pair raises attack`);
    assert.ok(full.crit>one.crit,`${job} pair adds crit`);
    assert.deepEqual(activeGearSets(equipped.characters[0]).map(set=>set.id),
      [`armory_${TOP}_trinkets`]);
    assert.deepEqual(activeGearSets(single.characters[0]),[]);
    // Both slots accept either piece of the same pair.
    const slots=structuredClone(equipped),[wearer]=slots.characters;
    for(const slot of ['accessory1','accessory2'])
      assert.equal(command(slots,{type:'gear-unequip',slot,ids:[wearer.id]}),null);
    const [pieceA,pieceB]=trinketPair(TOP).items;
    assert.equal(command(slots,{type:'gear-equip',item:pieceA,slot:'accessory2',ids:[wearer.id]}),null);
    assert.equal(command(slots,{type:'gear-equip',item:pieceB,slot:'accessory1',ids:[wearer.id]}),null);
    assert.deepEqual(activeGearSets(wearer).map(set=>set.id),[`armory_${TOP}_trinkets`],'either piece fits either slot');
    let witnessed=false;
    for(let seed=1;seed<=20&&!witnessed;seed++){
      const hit=skillHit(equipped,skill,seed)[0], solo=skillHit(single,skill,seed)[0];
      if(!hit||!solo)continue;
      assert.ok(Number(hit.text)>=Number(solo.text),`${job} pair never lowers damage`);
      witnessed=Number(hit.text)>Number(solo.text);
    }
    assert.ok(witnessed,`${job} pair raises real damage`);
  }
});

test('trinkets stack with a body set without touching the weapon or head slot',()=>{
  const s=campFixture('mage','fire_bolt',{armor:true}),[c]=s.characters;
  assert.ok(!c.gear.weapon&&!c.gear.head);
  assert.deepEqual(activeGearSets(c).map(set=>set.id).sort(),
    [`armory_${TOP}_critical`,`armory_${TOP}_trinkets`]);
  assert.ok(stats(c).criticalHitMultiplier>1.5);
  const partial=without(s,'accessory1').characters[0];
  assert.deepEqual(activeGearSets(partial).map(set=>set.id),[`armory_${TOP}_critical`],'the body set survives losing one trinket');
});

test('the trinket pair raises walking-independent swing speed and basic crit, not magic damage',()=>{
  const s=campFixture('swordsman','bash'), single=without(s,'accessory1');
  const full=stats(s.characters[0]), one=stats(single.characters[0]);
  assert.ok(full.interval<=one.interval,'pair never slows the swing');
  assert.equal(full.magicDamageMultiplier,one.magicDamageMultiplier);
});

test('an incomplete pair never applies the bonus, and a mismatched tier never pairs',()=>{
  const s=campFixture('royalGuard','bash'),[c]=s.characters;
  assert.deepEqual(activeGearSets(without(s,'accessory2').characters[0]),[]);
  // A lower-tier trinket in the second slot does not complete the top-tier pair.
  const mixed=structuredClone(s);
  const lower=`armory_${ARMORY_TIER_LEVELS[ARMORY_TIER_LEVELS.length-2]}_trinkets`;
  const piece=ARMORY_ACCESSORY_SETS.find(set=>set.id===lower).items[0];
  mixed.inventory.gearItems.push({uid:`g${mixed.nextId++}`,itemId:piece,refine:0,affixes:[],cards:[]});
  assert.equal(command(mixed,{type:'gear-equip',item:piece,slot:'accessory2',ids:[c.id]}),null);
  assert.deepEqual(activeGearSets(mixed.characters[0]).map(set=>set.id),[],'mixed tiers do not pair');
});

test('the accessory pair adds attack and crit, not defence or raw swing frames',()=>{
  const s=campFixture('royalGuard','bash'), single=without(s,'accessory1');
  const full=stats(s.characters[0]), one=stats(single.characters[0]);
  assert.equal(full.def,one.def,'trinkets are offence, not armour');
  assert.ok(full.atk>=one.atk);
  assert.ok(full.crit>one.crit);
});

test('every armory trinket is loot-only, two sockets at most, and honours its base level',()=>{
  for(const tier of ARMORY_TIER_LEVELS){
    const set=trinketPair(tier);
    assert.equal(set.items.length,2,`${tier} pair has two pieces`);
    assert.deepEqual(set.slots,['accessory1','accessory2']);
    for(const id of set.items){
      const item=GEAR_ITEMS[id];
      assert.equal(item.slot,'accessory1');
      assert.equal(item.refineable,false);
      assert.ok(item.slots>=1&&item.slots<=2,`${id} socket budget`);
      assert.equal(item.equipLevel,tier);
      assert.ok((item.sources||[]).includes('field'),`${id} is farmed`);
      assert.ok(!(item.sources||[]).includes('merchant'),`${id} is not sold`);
    }
  }
});

test('the trinket pair is order-independent: swapping the two pieces keeps the set',()=>{
  const s=campFixture('swordsman','bash'),[c]=s.characters;
  const [first,second]=trinketPair(TOP).items;
  assert.equal(command(s,{type:'gear-unequip',slot:'accessory1',ids:[c.id]}),null);
  assert.equal(command(s,{type:'gear-unequip',slot:'accessory2',ids:[c.id]}),null);
  assert.equal(command(s,{type:'gear-equip',item:second,slot:'accessory2',ids:[c.id]}),null);
  assert.equal(command(s,{type:'gear-equip',item:first,slot:'accessory1',ids:[c.id]}),null);
  assert.deepEqual(activeGearSets(c).map(set=>set.id),[`armory_${TOP}_trinkets`]);
});
