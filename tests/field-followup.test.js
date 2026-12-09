import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,settleOffline} from '../src/sim.js';
import {wholeDamageText} from '../src/damage-floats.js';
test('catch-up progress is monotonic and does not change the settled result',()=>{
 const baseline=createGame(305);
 assert.equal(command(baseline,{type:'deploy',ids:[baseline.characters[0].id],mapId:'meadow'}),null);
 const tracked=structuredClone(baseline),progress=[];
 const r=settleOffline(baseline,6),r2=settleOffline(tracked,6,{onProgress:x=>progress.push(x)});
 assert.deepEqual(r,r2);assert.deepEqual(baseline,tracked);
 assert.ok(progress.length>5 && progress.every((x,i)=>x>0&&x<1&&(!i||x>progress[i-1])));
});
test('damage display rounds fragments without rewriting event data or status text',()=>{
 const incoming={text:'128.02564102'};
 assert.equal(wholeDamageText(incoming.text),'128');
 assert.equal(incoming.text,'128.02564102');
 assert.equal(wholeDamageText('0.25'),'1');
 assert.equal(wholeDamageText('3182'),'3182');
 assert.equal(wholeDamageText('Poison'),'Poison');
});
