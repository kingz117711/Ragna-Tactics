import test from 'node:test';
import assert from 'node:assert/strict';
import {COSTUME_COLLECTION as list,costumeById as pick,costumeReference,costumeSlotText,accessoryPose} from '../src/costume-collection.js';
import {FREE_ACCESSORIES} from '../src/wardrobe.js';
import {wardrobeMarkup} from '../src/wardrobe-ui.js';
test('all 49 approved wearable costumes are unique and have one legal slot',()=>{
 assert.equal(list.length,49);
 assert.equal(new Set(list.map(x=>x.id)).size,49);
 assert.ok(list.every(x=>x.slots.length===1&&x.slots[0] in FREE_ACCESSORIES));
});
test('multi-position source costumes use one primary Tactics slot',()=>{
 assert.equal(costumeSlotText(pick(31205)),'Head');
 assert.deepEqual(pick(31118).slots,['Face']);
 assert.deepEqual(pick(410201).slots,['Back']);
 assert.deepEqual(pick(31978).slots,['Head']);
 assert.deepEqual(pick(440018).slots,['Head']);
 assert.deepEqual(pick(19598).slots,['Head']);
 assert.deepEqual(pick(420152).slots,['Mouth']);
 assert.deepEqual(pick(480469).slots,['Mouth']);
});
test('all reference links use the source, not a dummy sprite',()=>{
 assert.equal(new URL(costumeReference(pick(410201),7,'f')).searchParams.get('garment'),'410201');
 assert.equal(new URL(costumeReference(pick(31978),7,'m')).searchParams.get('top'),'31978');
 assert.match(costumeReference(pick(400149),7,'m'),/\/database\/item\/400149$/);
 assert.equal(costumeReference({},7,'m'),'');
});
test('all 49 selections are wearable and the three unavailable originals are removed',()=>{
 for (const id of [480205,410363,410686]) assert.equal(pick(id),null);
 assert.ok(list.every(x=>Object.hasOwn(FREE_ACCESSORIES[x.slots[0]],x.equippedKey)));
 assert.ok(FREE_ACCESSORIES.Back[pick(20541).equippedKey]);
 assert.ok(FREE_ACCESSORIES.Face[pick(400149).equippedKey]);
 const markup=wardrobeMarkup([{id:1,name:'Novice'}]);
 assert.doesNotMatch(markup,/data-costume-grid|data-piece-reference/);
});

test('independent cosmetic effects continue while the actor pose is still',()=>{
 const a={delay:20,frames:[9,11,14]};
 assert.equal(accessoryPose({clock:'independent'},a,0,25),11);
 assert.equal(accessoryPose({clock:'independent'},a,0,125),9);
 assert.equal(accessoryPose({},a,1,125),11);
 assert.equal(accessoryPose({},a,8,25),14);
 assert.equal(accessoryPose({clock:'independent'},null,0,20),null);
});
