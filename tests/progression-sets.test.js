import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import { PROGRESSION_SETS, PROGRESSION_ARMOR_ITEMS, PROGRESSION_ACCESSORY_SETS } from '../src/progression-sets.js';
import { ALL_GEAR_SETS, GEAR_ITEMS, GEAR_SHOP, JOBS, GEAR_SLOTS, gearFitsSlot, gearIconPath, gearSetsFor, STEP } from '../src/data.js';
import { activeGearSets, addGearToBag, canEquipGear, command, createGame, shopPrice, stats, tick } from '../src/sim.js';
import { decodeSave, encodeSave } from '../src/persistence.js';

test('all roles have distinct, affordable and obtainable full sets, without using weapon slots', () => {
  assert.equal(PROGRESSION_SETS.filter(set=>!set.accessoryPair).length,18);
  for (const set of PROGRESSION_SETS.filter(set=>!set.accessoryPair)) {
    const [{equipLevel}] = set.items.map(id=>GEAR_ITEMS[id]);
    assert.ok([90,115,140].includes(equipLevel));
    assert.ok(set.items.reduce((cost,id)=>cost+shopPrice(id),0)<=63000);
    assert.deepEqual(set.slots,['armor','garment','footwear']);
    const sourceSet=ALL_GEAR_SETS.find(entry=>entry.id===set.id);assert.ok(sourceSet.sources.length);
    for (const key of set.items) {
      const item=GEAR_ITEMS[key];
      assert.equal(item.equipLevel,equipLevel);
      assert.ok(!GEAR_SHOP.includes(key));
      assert.equal(item.setPieceId,key);
      assert.equal(item.roId,undefined,'new classes of item do not impersonate a Ragnarok item ID');
      assert.deepEqual(gearSetsFor(key).map(({sources,...identity})=>identity),[set]);
      assert.ok(existsSync(new URL(`../public${gearIconPath(item)}`,import.meta.url)),item.name);
      for (const job of Object.keys(JOBS)) {
        assert.equal(canEquipGear(job,key,equipLevel-1),false);
        assert.equal(canEquipGear(job,key,equipLevel),true);
      }
    }
  }
  for (const slot of Object.keys(GEAR_SLOTS).filter(slot=>slot!=='weapon')) {
    for (const level of [90,115,140]) {
      assert.ok(Object.values(PROGRESSION_ARMOR_ITEMS).some(item=>item.equipLevel===level&&gearFitsSlot(item,slot)), `${slot} at ${level}`);
    }
  }
});

const equip = (s,c,key) => {
  assert.ok(addGearToBag(s,key));
  const uid=s.inventory.gearItems.find(item=>item.itemId===key).uid;
  assert.equal(command(s,{type:'gear-equip',item:key,uid,slot:GEAR_ITEMS[key].slot,ids:[c.id]}),null);
};

test('non-lead adventurer equips previously earned gear; full set survives reload and breaks when mixed',()=>{
  const s=createGame(37), [,c]=s.characters;
  Object.assign(c,{job:'royalGuard',level:140});
  s.inventory.zeny=200000;
  const set=PROGRESSION_SETS.find(set=>set.id==='progression_140_guard');
  for (const item of set.items.slice(0,2)) equip(s,c,item);
  const plain=stats(c);
  assert.deepEqual(activeGearSets(c),[]);
  equip(s,c,'progression_115_guard_footwear');
  assert.deepEqual(activeGearSets(c),[]);
  equip(s,c,set.items[2]);
  assert.deepEqual(activeGearSets(c).map(v=>v.id),[set.id]);
  assert.ok(stats(c).hp>plain.hp*1.07);
  assert.ok(stats(c).def>plain.def);
  const loaded=decodeSave(encodeSave(s)).state;
  const worn=loaded.characters.find(v=>v.id===c.id);
  assert.deepEqual(activeGearSets(worn).map(v=>v.id),[set.id]);
  assert.equal(command(loaded,{type:'gear-unequip',slot:'armor',ids:[worn.id]}),null);
  assert.deepEqual(activeGearSets(worn),[]);
  assert.equal(loaded.inventory.zeny,200000);
});

test('Dawnkeeper buffs actual direct healing only for a complete set',()=>{
  const healing = complete => {
    const s=createGame(38), [c,ally]=s.characters;
    Object.assign(c,{job:'archBishop',level:140,jobLevel:55,skills:{highness_heal:3},activeSkills:['highness_heal'],activeSkill:'highness_heal',attributes:{dex:35,int:35}});
    Object.assign(ally,{job:'royalGuard',level:140});
    s.inventory.zeny=200000;
    const set=PROGRESSION_SETS.find(v=>v.id==='progression_140_support');
    for (const key of set.items.slice(0,complete?3:2)) equip(s,c,key);
    assert.equal(command(s,{type:'party',ids:[c.id,ally.id]}),null);
    assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
    s.maps.meadow.monsters=[];
    for(const v of [c,ally]) Object.assign(v,{hp:v===ally?200:stats(v).hp,sp:stats(v).sp,
      order:'hold',home:{x:v.x,y:v.y},tactics:{...v.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0},
      autoBattle:{...v.autoBattle,enabled:false},autoBuffEnabled:false});
    assert.equal(command(s,{type:'manual-skill',ids:[c.id],skillId:'highness_heal',allyId:ally.id,mapId:'meadow'}),null);
    const idleMaps=new Set(Object.keys(s.maps).filter(id=>id!=='meadow'));
    for(let n=0;c.cast&&n<100;n++) tick(s,STEP,{idleMaps});
    assert.equal(Boolean(c.cast),false);
    return {heal:Math.round(ally.hp-200),mult:stats(c).healingMultiplier, regen:stats(c).regen};
  };
  const base=healing(false), full=healing(true);
  assert.equal(base.mult,1); assert.equal(full.mult,1.55);
  assert.ok(full.heal>base.heal*1.1,`${full.heal} vs ${base.heal}`);
  assert.ok(full.regen>base.regen);
});

test('Ironwind applies the larger ATK and crit bonuses only after all three matching pieces are equipped', () => {
  for (const [level,atkPct,crit] of [[90,22,10],[115,24,10],[140,22,12]]) {
    const game=createGame(level), [c]=game.characters;
    Object.assign(c,{job:'knight',level});
    game.inventory.zeny=200000;
    const set=PROGRESSION_SETS.find(set=>set.id===`progression_${level}_strike`);
    for (const key of set.items.slice(0,2)) equip(game,c,key);
    assert.deepEqual(activeGearSets(c),[]);
    const partial=stats(c);
    assert.equal(partial.atk,Math.round(partial.statusAtk+partial.equipAtk));
    equip(game,c,set.items[2]);
    assert.deepEqual(activeGearSets(c).map(set=>set.bonus),[{atkPct,crit}]);
    const full=stats(c);
    assert.equal(full.atk,Math.round((full.statusAtk+full.equipAtk)*(1+atkPct/100)));
    assert.ok(Math.abs(full.crit-partial.crit-crit/100)<1e-9);
  }
});


test('Fangstrike alone increases basic critical damage without granting crit chance', () => {
  for (const [level, bonus] of [[90,55],[115,55],[140,60]]) {
    const state=createGame(level), [c]=state.characters;
    Object.assign(c,{job:'novice',level,attributes:{luk:99}});
    state.inventory.zeny=200000;
    const set=PROGRESSION_SETS.find(set=>set.id===`progression_${level}_critical`);
    for (const key of set.items) equip(state,c,key);
    const fullStats=stats(c);
    assert.equal(fullStats.criticalHitMultiplier,1.5*(1+bonus/100));

    const partial=structuredClone(state);
    const bare=partial.characters[0];
    assert.equal(command(partial,{type:'gear-unequip',slot:'footwear',ids:[bare.id]}),null);
    assert.deepEqual(activeGearSets(bare),[]);
    assert.equal(stats(bare).criticalHitMultiplier,1.5);
    assert.equal(stats(bare).crit,fullStats.crit);
    assert.equal(stats(bare).atk,fullStats.atk);

    const swing=(fixture,seed)=>{
      const sim=structuredClone(fixture), [hero]=sim.characters, [target]=sim.maps.meadow.monsters;
      sim.seed=Math.imul(seed,2654435761) >>> 0;
      Object.assign(hero,{mapId:'meadow',order:'focus',x:0,y:0,targetId:target.id,sp:0,
        tactics:{...hero.tactics,autoSkill:false}});
      Object.assign(target,{x:1.5,y:0,hp:100000,timer:5});
      tick(sim,STEP,{idleMaps:new Set(Object.keys(sim.maps).filter(id=>id!=='meadow'))});
      const hit=sim.effects.find(e=>e.kind==='critical'||e.kind==='hit');
      if(hit) assert.equal(Number(hit.text),100000-target.hp);
      return hit;
    };
    const seen=new Set();
    for(let seed=1;seed<=40&&seen.size<2;seed++){
      const upgraded=swing(state,seed), plain=swing(partial,seed);
      assert.equal(upgraded?.kind,plain?.kind);
      if(!plain)continue;
      seen.add(plain.kind);
      if(plain.kind==='critical') assert.ok(Number(upgraded.text)>Number(plain.text));
      else assert.equal(upgraded.text,plain.text);
    }
    assert.deepEqual(seen,new Set(['critical','hit']));
  }
});


test('all fifteen matching-tier accessory pairs are loot-only, legal and recognized in either slot',()=>{
  const expected=new Map([
    ['quickstep', i=>({speed:[6,9,12][i]})],
    ['keenstrike', i=>({crit:[6,9,12][i],skillCritPct:[6,9,12][i],critDamagePct:[2,3,4][i]})],
    ['spellburst', i=>({magicDamagePct:[8,11,15][i]})],
    ['ironward', i=>({hpPct:[5,8,11][i],defPct:[5,8,11][i]})],
    ['mercywell', i=>({healPct:[5,8,10][i],spRegen:[3,4,5][i]})],
  ]);
  assert.equal(PROGRESSION_ACCESSORY_SETS.length,15);
  for(const [i,level] of [90,115,140].entries())for(const [family,bonus] of expected){
    const set=PROGRESSION_ACCESSORY_SETS.find(s=>s.id===`progression_${level}_${family}`);
    assert.deepEqual(set.bonus,bonus(i));
    const g=createGame(level),[c]=g.characters;
    Object.assign(c,{job:'warlock',level});g.inventory.zeny=70000;
    const [ring,pendant]=set.items;
    assert.notEqual(gearIconPath(GEAR_ITEMS[ring]),gearIconPath(GEAR_ITEMS[pendant]),set.id);
    for(const item of set.items){
      assert.ok(!GEAR_SHOP.includes(item));
      assert.match(gearIconPath(GEAR_ITEMS[item]),/^\/assets\/equipment-icons\/\d+\.png$/);
      assert.ok(existsSync(new URL(`../public${gearIconPath(GEAR_ITEMS[item])}`,import.meta.url)));
      assert.deepEqual(gearSetsFor(item).map(({sources,...identity})=>identity),[set]);
      assert.ok(gearFitsSlot(GEAR_ITEMS[item],'accessory1'));
      assert.ok(gearFitsSlot(GEAR_ITEMS[item],'accessory2'));
      c.level=level-1;
      assert.notEqual(command(g,{type:'gear-buy',item,id:c.id}),null);
      assert.equal(g.inventory.zeny,70000);
      c.level=level;
      assert.match(command(g,{type:'gear-buy',item,id:c.id}),/drops in combat/);
      assert.ok(addGearToBag(g,item));
    }
    assert.equal(g.inventory.zeny,70000);
    for(const [item,slot] of [[ring,'accessory2'],[pendant,'accessory1']]){
      assert.equal(command(g,{type:'gear-equip',item,slot,ids:[c.id]}),null);
      assert.deepEqual(activeGearSets(c).map(({sources,...identity})=>identity),item===ring?[]:[set]);
    }
    const loaded=decodeSave(encodeSave(g)).state;
    assert.deepEqual(activeGearSets(loaded.characters[0]).map(({sources,...identity})=>identity),[set]);
  }
});

test('duplicate pieces and mixed accessory tiers do not consume or replace an active armor set',()=>{
  const g=createGame(45),[c]=g.characters;Object.assign(c,{level:140});g.inventory.zeny=200000;
  const armor=PROGRESSION_SETS.find(s=>s.id==='progression_140_critical');
  for(const key of armor.items)equip(g,c,key);
  const pair=PROGRESSION_ACCESSORY_SETS.find(s=>s.id==='progression_140_keenstrike');
  const [ring,pendant]=pair.items, mixed='progression_115_keenstrike_pendant';
  for(const item of [ring,ring,pendant,mixed])assert.ok(addGearToBag(g,item));
  const wear=(item,slot)=>assert.equal(command(g,{type:'gear-equip',item,slot,ids:[c.id]}),null);
  wear(ring,'accessory1');wear(ring,'accessory2');
  assert.deepEqual(activeGearSets(c).map(({sources,...identity})=>identity),[armor]);
  wear(mixed,'accessory2');
  assert.deepEqual(activeGearSets(c).map(({sources,...identity})=>identity),[armor]);
  wear(pendant,'accessory2');
  assert.deepEqual(activeGearSets(c).map(({sources,...identity})=>identity),[armor,pair]);
  assert.equal(command(g,{type:'gear-unequip',ids:[c.id],slot:'accessory1'}),null);
  assert.deepEqual(activeGearSets(c).map(({sources,...identity})=>identity),[armor]);
});
