import test from 'node:test';
import assert from 'node:assert/strict';
import {tavernRoster,unfittedTavernAccessories} from '../src/tavern.js';
test('Tavern reports the actual mismatched items and only forwards fitted accessories',()=>{
  const appearance={accessories:{Head:'classicHat',Face:'blackThunder',Back:'mechanicWings'}};
  const actor={job:'knight',sex:'m',appearance};
  assert.deepEqual(tavernRoster([actor])[0].accessories,['classicHat']);
  assert.deepEqual(unfittedTavernAccessories(actor.job,appearance),['Black Thunder','Mechanical wings']);
  assert.deepEqual(tavernRoster([{...actor,job:'lord_knight'}])[0].accessories,undefined);
  assert.equal(unfittedTavernAccessories('lord_knight',appearance).length,3);
  assert.deepEqual(appearance.accessories,{Head:'classicHat',Face:'blackThunder',Back:'mechanicWings'});
});
