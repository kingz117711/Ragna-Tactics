import test from 'node:test';
import assert from 'node:assert/strict';
import {CARDS} from '../src/data.js';
import {rankedCardDescription} from '../src/card-description.js';
test('card text rounds substantial percentages but keeps tiny chances legible',()=>{
  assert.equal(rankedCardDescription({description:'1.72% ATK · 0.025% chance · -1.5% damage'},'unknown',0),
    '≈2% ATK · 0.025% chance · ≈-2% damage');
  assert.match(rankedCardDescription(CARDS.skeletonWorker,'skeletonWorker',0),/≈\+13% physical damage vs\. Medium-sized monsters/);
});
