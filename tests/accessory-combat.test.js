import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS,STEP} from '../src/data.js';
import {activeGearSets,command,createGame,stats,tick} from '../src/sim.js';

function campFixture(job,skill,pair,{armor=false}={}) {
  const s=createGame(33),[c]=s.characters;
  const rank=1;
  Object.assign(c,{job,level:140,jobLevel:35,skills:{[skill]:rank},
    activeSkills:[skill],activeSkill:skill,attributes:{dex:70,int:80,luk:60}});
  s.inventory.zeny=200000;
  const keys=[`progression_140_${pair}_ring`,`progression_140_${pair}_pendant`];
  if(armor)for(const slot of ['armor','garment','footwear'])keys.push(`progression_140_critical_${slot}`);
  for(const [i,key] of keys.entries()){
    // Model a previously looted piece; the Merchant no longer sells high-level gear.
    s.inventory.gearItems.push({uid:`g${s.nextId++}`,itemId:key,refine:0,affixes:[],cards:[]});
    // Put the ring in slot II to exercise the interchangeable slots.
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
test('Keenstrike can critically hit with physical skills and MATK spells; the same hits cannot crit with one piece',()=>{
  for(const [job,skill] of [['swordsman','bash'],['mage','fire_bolt']]){
    const equipped=campFixture(job,skill,'keenstrike');
    const partial=without(equipped,'accessory1');
    const c=equipped.characters[0], bare=partial.characters[0];
    assert.equal(stats(c).skillCritChance,.08);
    assert.equal(stats(bare).skillCritChance,0);
    assert.ok(Math.abs(stats(c).crit-stats(bare).crit-.08)<1e-9);
    assert.ok(Math.abs(stats(c).criticalHitMultiplier-1.77)<1e-9);
    let witnessed=false;
    for(let seed=1;seed<=80&&!witnessed;seed++){
      const hit=skillHit(equipped,skill,seed)[0], ordinary=skillHit(partial,skill,seed)[0];
      assert.ok(!ordinary?.skillCrit);
      if(hit?.skillCrit){
        assert.ok(ordinary);
        assert.ok(Number(hit.text)>Number(ordinary.text));
        witnessed=true;
      }
    }
    assert.ok(witnessed,`found a real ${skill} crit across deterministic seeds`);
  }
});
test('Keenstrike stacks with Fangstrike, without requiring helm or weapon',()=>{
  const s=campFixture('mage','fire_bolt','keenstrike',{armor:true}),[c]=s.characters;
  assert.ok(!c.gear.weapon&&!c.gear.head);
  assert.deepEqual(activeGearSets(c).map(set=>set.id).sort(),['progression_140_critical','progression_140_keenstrike']);
  assert.ok(Math.abs(stats(c).criticalHitMultiplier-2.22)<1e-9);
  assert.equal(stats(without(s,'accessory1').characters[0]).skillCritChance,0);
});
test('Spellburst boosts damaging magic, without affecting ATK-based skills or adding crit chance',()=>{
  for(const [job,skill] of [['swordsman','bash'],['mage','fire_bolt']]){
    const equipped=campFixture(job,skill,'spellburst');
    const partial=without(equipped,'accessory1');
    const full=stats(equipped.characters[0]), bare=stats(partial.characters[0]);
    assert.equal(full.magicDamageMultiplier,1.13);
    assert.equal(full.atk,bare.atk);
    assert.equal(full.matk,bare.matk);
    assert.equal(full.skillCritChance,0);
    let tested=false;
    for(let seed=1;seed<=12&&!tested;seed++){
      const hit=skillHit(equipped,skill,seed)[0], normal=skillHit(partial,skill,seed)[0];
      if(!hit||!normal)continue;
      if(job==='mage')assert.ok(Number(hit.text)>Number(normal.text));
      else assert.equal(hit.text,normal.text);
      assert.ok(!hit.skillCrit);
      tested=true;
    }
    assert.ok(tested);
  }
});
test('Quickstep shortens basic swing interval and does not change walk speed',()=>{
  const s=campFixture('swordsman','bash','quickstep');
  const withoutPair=without(s,'accessory1');
  assert.ok(stats(s.characters[0]).interval<stats(withoutPair.characters[0]).interval);
  assert.equal(stats(s.characters[0]).speed,stats(withoutPair.characters[0]).speed);
});
test('Keenstrike both creates extra basic criticals and strengthens already-critical swings',()=>{
  const equipped=campFixture('swordsman','bash','keenstrike'), partial=without(equipped,'accessory1');
  const swing=(source,seed)=>{
    const s=structuredClone(source),[c]=s.characters,[enemy]=s.maps.meadow.monsters;
    Object.assign(c,{mapId:'meadow',order:'focus',x:0,y:0,sp:0,targetId:enemy.id,tactics:{...c.tactics,autoSkill:false}});
    Object.assign(enemy,{x:1.2,y:0,hp:100000,timer:90,home:{x:1.2,y:0}});
    s.maps.meadow.monsters=[enemy];s.seed=Math.imul(seed,2654435761)>>>0;
    tick(s,STEP,{idleMaps:new Set(Object.keys(s.maps).filter(id=>id!=='meadow'))});
    return s.effects.find(e=>e.kind==='critical'||e.kind==='hit');
  };
  let stronger=false, extra=false, unchanged=false;
  for(let seed=1;seed<=90&&!(stronger&&extra&&unchanged);seed++){
    const a=swing(equipped,seed),b=swing(partial,seed);
    if(!a||!b)continue;
    if(b.kind==='critical'){
      assert.equal(a.kind,'critical');
      assert.ok(Number(a.text)>Number(b.text));
      stronger=true;
    }else if(a.kind==='critical')extra=true;
    else {
      assert.equal(a.text,b.text);
      unchanged=true;
    }
  }
  assert.ok(stronger&&extra&&unchanged);
});

test('Mercywell stacks direct healing and SP recovery with Dawnkeeper but does not buff magic damage',()=>{
  const s=campFixture('archBishop','highness_heal','mercywell'),[c]=s.characters;
  for(const slot of ['armor','garment','footwear']){
    const key='progression_140_support_'+slot;
    s.inventory.gearItems.push({uid:`g${s.nextId++}`,itemId:key,refine:0,affixes:[],cards:[]});
    assert.equal(command(s,{type:'gear-equip',item:key,slot,ids:[c.id]}),null);
  }
  const partial=stats(without(s,'accessory1').characters[0]),full=stats(c);
  assert.equal(full.healingMultiplier,1.20);
  assert.equal(partial.healingMultiplier,1.12);
  assert.ok(Math.abs(full.regen-partial.regen-.08)<1e-9);
  assert.equal(full.magicDamageMultiplier,partial.magicDamageMultiplier);
  assert.deepEqual(activeGearSets(c).map(set=>set.id).sort(),['progression_140_mercywell','progression_140_support']);
});

test('Ironward requires its own pieces and adds defense without a damage or ASPD buff',()=>{
  const s=campFixture('royalGuard','bash','ironward'),[c]=s.characters;
  const armor=GEAR_ITEMS.progression_140_ironward_ring, pendant=GEAR_ITEMS.progression_140_ironward_pendant;
  assert.equal(armor.slots,1);
  assert.equal(pendant.slots,1);
  const full=stats(c);
  assert.ok(full.def>Math.round(full.softDef+full.hardDef));
  const partial=stats(without(s,'accessory1').characters[0]);
  assert.equal(partial.def,Math.round(partial.softDef+partial.hardDef));
  assert.ok(full.hp>partial.hp);
  assert.equal(full.atk,partial.atk);
  assert.equal(full.aspd,partial.aspd);
});
