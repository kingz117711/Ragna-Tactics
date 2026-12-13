import assert from 'node:assert/strict';
import test from 'node:test';
import {createTabAwayClock} from '../src/tab-away-clock.js';
test('visible time spent settling never becomes a new interval',()=>{
 const c=createTabAwayClock(10800000); c.hide(1000); c.show(601000);
 assert.equal(c.next().ms,600000);
 c.complete(c.next()); c.show(610000);
 assert.equal(c.next(),null); assert.equal(c.checkpoint,null);
});
test('second hide during replay retains original checkpoint until success',()=>{
 const c=createTabAwayClock(10800000); c.hide(1000); c.show(13000); const first=c.next();
 c.hide(21000);c.show(41000);
 assert.equal(c.checkpoint,1000);
 assert.equal(c.complete(first),true);assert.equal(c.complete(first),false);
 assert.equal(c.checkpoint,21000);assert.equal(c.next().ms,20000);
 c.complete(c.next());assert.equal(c.checkpoint,null);
});
test('retry does not change payable seconds; still-hidden interval protects its own timestamp',()=>{
 const c=createTabAwayClock(10800000); c.hide(1000);c.show(19000);const first=c.next();
 c.show(25000); assert.deepEqual(c.next(),first);c.hide(27000);
 assert.equal(c.checkpoint,1000); c.complete(first);assert.equal(c.checkpoint,27000);
 c.show(30000);assert.equal(c.next().ms,3000);
});
test('cap shares budget while one return is still settling and resets on next independent hide',()=>{
 const c=createTabAwayClock(10000);
 c.hide(1000);c.show(9000);const b=c.next();
 c.hide(10000);c.show(14000);c.complete(b);
 assert.equal(c.next().ms,2000);c.complete(c.next());
 c.hide(20000);c.show(35000);assert.equal(c.next().ms,10000);
});
test('sub-threshold and backwards timestamps consume no budget',()=>{
 const c=createTabAwayClock(10000);
 c.hide(1000);c.show(1700);assert.equal(c.next().ms,0);
 c.hide(3000);c.show(2200);c.complete(c.next());assert.equal(c.next().ms,0);
 c.reset();assert.equal(c.pending,false);assert.equal(c.checkpoint,null);
});
