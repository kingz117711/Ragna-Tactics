// The armory's universal accessory pairs. Either piece fits either accessory
// slot. Individual trinkets have different intrinsic roles, not a set effect.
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

test('either trinket fits either slot and only its own effect applies',()=>{
  for(const [job,skill] of [['swordsman','bash'],['mage','fire_bolt']]){
    const equipped=campFixture(job,skill);
    const single=without(equipped,'accessory1');
    const full=stats(equipped.characters[0]), one=stats(single.characters[0]);
    assert.equal(full.atk,one.atk);
    assert.equal(full.matk,one.matk);
    assert.ok(full.crit>one.crit,'only the second trinket supplies crit');
    assert.deepEqual(activeGearSets(equipped.characters[0]),[]);
    assert.deepEqual(activeGearSets(single.characters[0]),[]);
    // Both slots accept either piece of the same pair.
    const slots=structuredClone(equipped),[wearer]=slots.characters;
    for(const slot of ['accessory1','accessory2'])
      assert.equal(command(slots,{type:'gear-unequip',slot,ids:[wearer.id]}),null);
    const [pieceA,pieceB]=trinketPair(TOP).items;
    assert.equal(command(slots,{type:'gear-equip',item:pieceA,slot:'accessory2',ids:[wearer.id]}),null);
    assert.equal(command(slots,{type:'gear-equip',item:pieceB,slot:'accessory1',ids:[wearer.id]}),null);
    assert.deepEqual(activeGearSets(wearer),[],'either piece fits either slot but does not grant a set effect');
    let witnessed=false;
    for(let seed=1;seed<=20&&!witnessed;seed++){
      const hit=skillHit(equipped,skill,seed)[0], solo=skillHit(single,skill,seed)[0];
      if(!hit||!solo)continue;
      assert.equal(Number(hit.text),Number(solo.text));
      witnessed=true;
    }
    assert.ok(witnessed,`${job} real hits were compared`);
  }
});

test('ordinary trinkets and matching role armor never activate a boss set',()=>{
  const s=campFixture('mage','fire_bolt',{armor:true}),[c]=s.characters;
  assert.ok(!c.gear.weapon&&!c.gear.head);
  assert.deepEqual(activeGearSets(c),[]);
  assert.equal(stats(c).skillCritChance,0);
  assert.deepEqual(activeGearSets(without(s,'accessory1').characters[0]),[]);
});

test('skill damage and critical trinket identities activate independently',()=>{
  const s=campFixture('swordsman','bash'), single=without(s,'accessory1');
  const full=stats(s.characters[0]), one=stats(single.characters[0]);
  assert.equal(full.interval,one.interval);
  assert.ok(full.crit>one.crit);
  assert.equal(full.magicDamageMultiplier,one.magicDamageMultiplier);
  const none=stats(without(single,'accessory2').characters[0]);
  assert.ok(one.skillDamagePct>none.skillDamagePct);
  assert.equal(one.crit,none.crit);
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

test('the Lv. 50 guard trinket adds defense, not attack or crit',()=>{
  const s=campFixture('royalGuard','bash',{tier:50}), single=without(s,'accessory1');
  const full=stats(s.characters[0]), one=stats(single.characters[0]);
  assert.ok(full.def>one.def);
  assert.equal(full.atk,one.atk);
  assert.equal(full.crit,one.crit);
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

test('the trinket pair is order-independent: swapping the two pieces does not activate a set',()=>{
  const s=campFixture('swordsman','bash'),[c]=s.characters;
  const [first,second]=trinketPair(TOP).items;
  assert.equal(command(s,{type:'gear-unequip',slot:'accessory1',ids:[c.id]}),null);
  assert.equal(command(s,{type:'gear-unequip',slot:'accessory2',ids:[c.id]}),null);
  assert.equal(command(s,{type:'gear-equip',item:second,slot:'accessory2',ids:[c.id]}),null);
  assert.equal(command(s,{type:'gear-equip',item:first,slot:'accessory1',ids:[c.id]}),null);
  assert.deepEqual(activeGearSets(c),[]);
});

test('walking, attack interval, and critical accessories are different upgrades',()=>{
  const [c]=createGame(38).characters;
  Object.assign(c,{level:150,job:'guillotineCross',attributes:{agi:45,luk:60,dex:40}});
  const bare=stats(c);
  const wearing=(itemId,level=c.level)=>stats({...c,level,gear:{accessory1:{itemId,uid:'trinket',refine:0,affixes:[],cards:[]}}});
  const trail=wearing('armory_trinket_140_trinket2'),quick=wearing('armory_trinket_140_forge2'),
        crit=wearing('armory_trinket_150_trinket2'),skill=wearing('armory_trinket_150_trinket1');
  assert.equal(trail.accessoryWalkPct,5);
  assert.ok(Math.abs(trail.speed/bare.speed-1.05)<1e-9);
  assert.equal(trail.interval,bare.interval);
  assert.equal(wearing('armory_trinket_140_trinket2',139).accessoryWalkPct,0);
  assert.equal(quick.speed,bare.speed);
  assert.ok(quick.interval<bare.interval);
  assert.equal(crit.interval,bare.interval);
  assert.ok(crit.criticalHitMultiplier>bare.criticalHitMultiplier);
  assert.ok(Math.abs(crit.crit-bare.crit-.02)<1e-9);
  assert.equal(skill.skillDamagePct,4);
  assert.equal(skill.healingMultiplier,bare.healingMultiplier);
});

test('general skill trinket improves physical and magic casts without a matching skill name',()=>{
  for(const [job,k] of [['swordsman','bash'],['mage','fire_bolt']]){
   const fixture=campFixture(job,k),one=without(fixture,'accessory1'),bare=without(one,'accessory2');
   let hit=false;
   for(let seed=1;seed<=16&&!hit;seed++){
    const a=skillHit(bare,k,seed).reduce((n,e)=>n+Number(e.text),0);
    const b=skillHit(one,k,seed).reduce((n,e)=>n+Number(e.text),0);
    if(a>0){assert.ok(b>a,[job,k,a,b]);hit=true;}
   }
   assert.ok(hit,job);
  }
});
