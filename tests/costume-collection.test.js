import test from 'node:test';
import assert from 'node:assert/strict';
import {COSTUME_COLLECTION as list,costumeById as pick,costumeReference,costumeSlotText,accessoryPose} from '../src/costume-collection.js';
import {FREE_ACCESSORIES} from '../src/wardrobe.js';
import {wardrobeMarkup} from '../src/wardrobe-ui.js';
test('all 52 explicitly selected references are unique and have legal slots',()=>{
 assert.equal(list.length,52);
 assert.equal(new Set(list.map(x=>x.id)).size,52);
 assert.ok(list.every(x=>x.slots.every(s=>s in FREE_ACCESSORIES)));
});
test('corrected slots include secondary occupancy and separate garment effects',()=>{
 assert.equal(costumeSlotText(pick(31205)),'Head + Face');
 assert.deepEqual(pick(31118).slots,['Face','Mouth']);
 assert.deepEqual(pick(410363).slots,['Face']);
 assert.deepEqual(pick(410201).slots,['Back']);
 assert.deepEqual(pick(31978).slots,['Head']);
 assert.deepEqual(pick(440018).slots,['Head','Face','Mouth']);
 assert.deepEqual(pick(19598).slots,['Head','Face']);
 assert.deepEqual(pick(420152).slots,['Mouth']);
 assert.deepEqual(pick(480469).slots,['Mouth']);
});
test('all reference links use the source, not a dummy sprite',()=>{
 assert.equal(new URL(costumeReference(pick(410201),7,'f')).searchParams.get('garment'),'410201');
 assert.equal(new URL(costumeReference(pick(31978),7,'m')).searchParams.get('top'),'31978');
 assert.match(costumeReference(pick(400149),7,'m'),/\/database\/item\/400149$/);
 assert.equal(costumeReference({},7,'m'),'');
});
test('only exact matched pieces can be applied',()=>{
 assert.equal(list.filter(x=>x.equippedKey).length,2);
 assert.ok(FREE_ACCESSORIES.Back[pick(20541).equippedKey]);
 assert.ok(FREE_ACCESSORIES.Face[pick(400149).equippedKey]);
 const markup=wardrobeMarkup([{id:1,name:'Novice'}]);
 assert.doesNotMatch(markup,/data-costume-grid/);
});

test('independent cosmetic effects continue while the actor pose is still',()=>{
 const a={delay:20,frames:[9,11,14]};
 assert.equal(accessoryPose({clock:'independent'},a,0,25),11);
 assert.equal(accessoryPose({clock:'independent'},a,0,125),9);
 assert.equal(accessoryPose({},a,1,125),11);
 assert.equal(accessoryPose({},a,8,25),14);
 assert.equal(accessoryPose({clock:'independent'},null,0,20),null);
});
