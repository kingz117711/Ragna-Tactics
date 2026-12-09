import test from 'node:test';
import assert from 'node:assert/strict';
import {BOSS_GEAR_SETS} from '../src/boss-gear-sets.js';
import {GEAR_ITEMS,gearSetPieceId,gearSetsFor} from '../src/data.js';
import {FIELD_MVP_GEAR_POOLS} from '../src/field-loot-policy.js';
import {activeGearSets,addGearToBag,command,createGame,stats} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

test('boss pairs activate only from matching equipped drops and survive clean save/reload',()=>{
  for(const set of BOSS_GEAR_SETS){
    const game=createGame(252),[c]=game.characters;
    Object.assign(c,{job:set.boss==='detardeurus'?'warlock':'royalGuard',level:100});
    const keys=set.items.map(piece=>FIELD_MVP_GEAR_POOLS[set.boss].find(id=>gearSetPieceId(GEAR_ITEMS[id])===piece));
    assert.ok(keys.every(Boolean),set.id);
    assert.ok(gearSetsFor(set.items[0]).some(entry=>entry.id===set.id));
    for(const [i,key] of keys.entries()){
      addGearToBag(game,key);
      const uid=game.inventory.gearItems.find(x=>x.itemId===key).uid;
      assert.ok(!activeGearSets(c).includes(set),'bag items do not count');
      assert.equal(command(game,{type:'gear-equip',item:key,uid,slot:set.slots[i],ids:[c.id]}),null);
    }
    assert.deepEqual(activeGearSets(c).map(entry=>entry.id),[set.id]);
    const below={...c,level:1};
    assert.ok(!activeGearSets(below).includes(set));
    const loaded=decodeSave(encodeSave(game)).state;
    assert.deepEqual(activeGearSets(loaded.characters[0]).map(entry=>entry.id),[set.id]);
    const before=stats(c);
    if(set.boss==='detardeurus'){
      assert.equal(before.magicDamageMultiplier,1.38);
      assert.equal(GEAR_ITEMS[keys[0]].matk,310);
      assert.equal(GEAR_ITEMS[keys[0]].slots,1);
      assert.ok(before.matk>before.statusMatk+before.equipMatk);
    }else{
      assert.ok(before.def>before.softDef+before.hardDef);
    }
    assert.equal(command(game,{type:'gear-unequip',slot:set.slots[1],ids:[c.id]}),null);
    assert.ok(!activeGearSets(c).includes(set));
    if(set.boss==='detardeurus')assert.equal(stats(c).magicDamageMultiplier,1);
    else assert.ok(before.hp>stats(c).hp);
  }
});
