import test from 'node:test';
import assert from 'node:assert/strict';
import {availablePoints,command,createGame,stats,statResetQuote} from '../src/sim.js';
test('status reset refunds the exact spent point cost and preserves gear and skill choices',()=>{
 const s=createGame(),[c]=s.characters;
 c.level=60;
 assert.equal(command(s,{type:'allocate',ids:[c.id],points:{str:11,vit:14}}),null);
 const spent=availablePoints(c),oldSkills=structuredClone(c.skills), oldGear=structuredClone(c.gear),quote=statResetQuote(c);
 c.hp=stats(c).hp;c.sp=stats(c).sp;
 assert.equal(command(s,{type:'stat-reset',ids:[c.id],expected:quote.key}),null);
 assert.deepEqual(c.attributes,{});
 assert.equal(availablePoints(c),spent+quote.refund);
 assert.deepEqual(c.skills,oldSkills);assert.deepEqual(c.gear,oldGear);
 assert.ok(c.hp<=stats(c).hp&&c.sp<=stats(c).sp);
 assert.equal(statResetQuote(c),null);
});
test('reset refuses stale allocations or a character already on the field',()=>{
 const s=createGame(),[c]=s.characters;c.level=65;c.attributes={str:4};
 const original=statResetQuote(c).key;
 c.attributes.str=5;
 assert.match(command(s,{type:'stat-reset',ids:[c.id],expected:original}),/Review/);
 assert.equal(c.attributes.str,5);
 const current=statResetQuote(c).key;
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
 assert.match(command(s,{type:'stat-reset',ids:[c.id],expected:current}),/camp/);
 assert.equal(c.attributes.str,5);
});
