import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tavernRoster,unfittedTavernAppearance} from '../src/tavern.js';

test('fit notice uses the same actual in-room filter as roster and preserves saved looks',()=>{
 const appearance={hairStyle:42,hairDye:18,accessories:{Head:'classicHat',Face:'blackThunder'}};
 const src={id:'same',job:'assassinCross',sex:'m',appearance};
 const clone=structuredClone(src);
 assert.deepEqual(unfittedTavernAppearance(src.job,appearance,src.sex),['Black Thunder']);
 const [guest]=tavernRoster([src]);
 assert.deepEqual(src,clone);
 const supported={...src,appearance:{...appearance,accessories:{Head:'classicHat'}}};
 assert.deepEqual(guest.accessories,['classicHat']);
 assert.equal(guest.hairStyle,42);
 assert.equal(guest.hairDye,18);
 assert.deepEqual(unfittedTavernAppearance(supported.job,supported.appearance,src.sex),[]);
 assert.deepEqual(unfittedTavernAppearance(src.job,{},src.sex),[]);
});
