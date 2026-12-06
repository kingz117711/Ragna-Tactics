import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tavernRoster,unfittedTavernAppearance} from '../src/tavern.js';

test('fit notice uses the same actual in-room filter as roster and preserves saved looks',()=>{
 const appearance={hairStyle:42,hairDye:18,accessories:{Head:'classicHat'}};
 const src={id:'same',job:'assassinCross',sex:'m',appearance};
 const clone=structuredClone(src);
 assert.deepEqual(unfittedTavernAppearance(src.job,appearance,src.sex),['Custom hair','Classic hat']);
 assert.equal(tavernRoster([src])[0].accessories,undefined);
 assert.equal(tavernRoster([src])[0].hairStyle,undefined);
 assert.deepEqual(src,clone);
 const supported={...src,job:'assassin'};
 const [guest]=tavernRoster([supported]);
 assert.deepEqual(guest.accessories,['classicHat']);
 assert.equal(guest.hairStyle,42);
 assert.equal(guest.hairDye,18);
 assert.deepEqual(unfittedTavernAppearance(supported.job,appearance,src.sex),[]);
 assert.deepEqual(unfittedTavernAppearance(src.job,{},src.sex),[]);
});
