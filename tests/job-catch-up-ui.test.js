import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/sim.js';
import {recordEarlyPromotion,selectCatchUp,applyCatchUpExperience} from '../src/job-catch-up.js';
import {catchUpControls} from '../src/job-catch-up-ui.js';
import {skillRow,skillTree} from '../src/skills-ui.js';
import {jobNeed} from '../src/data.js';
import {farmProgressKey,savedProgressKey} from '../src/cloud-save-progress.js';

test('catch-up panel describes XP selection, auto-training and distinct points',()=>{
 const s=createGame(),c=s.characters[0];c.job='rebellion';c.jobLevel=1;c.skills={gunslinger_pistol:1};
 let ledger=recordEarlyPromotion(null,'gunslinger','rebellion',40,{buildId:'gun-pistol',auto:false});
 c.jobCatchUp=selectCatchUp(c.job,ledger,'gunslinger');
 c.jobCatchUp=applyCatchUpExperience(c.job,c.jobCatchUp,jobNeed(40,'gunslinger')).ledger;
 const html=catchUpControls(c);
 assert.match(html,/Gunslinger · Job Lv\. 41\/50/);assert.match(html,/1 Gunslinger point available/);
 assert.match(html,/Pause catch-up/);assert.match(html,/Auto training off/);assert.match(html,/Current job EXP pauses/);
 assert.match(skillRow(c,'gun_coin',{catchUp:true}),/data-catchup-learn="gun_coin"/);
 assert.match(skillTree(c,{train:true,catchUp:true}),/data-catchup-learn="gun_coin"/);
 assert.doesNotMatch(skillRow(c,'gun_coin'),/data-catchup-learn/);
 assert.match(catchUpControls(c,{enabled:false}),/disabled/);
});

test('catch-up selection, XP and point credit count as durable save progress',()=>{
 const a=createGame(),b=structuredClone(a),c=b.characters[0];
 c.job='rebellion';c.jobCatchUp=recordEarlyPromotion(null,'gunslinger','rebellion',40);
 a.characters[0].job='rebellion';
 assert.notEqual(savedProgressKey(a),savedProgressKey(b));
 const before=structuredClone(b);c.jobCatchUp=selectCatchUp(c.job,c.jobCatchUp,'gunslinger');
 assert.notEqual(farmProgressKey(before),farmProgressKey(b));
 const selected=structuredClone(b);c.jobCatchUp=applyCatchUpExperience(c.job,c.jobCatchUp,1).ledger;
 assert.notEqual(farmProgressKey(selected),farmProgressKey(b));
 const credit=structuredClone(b);c.skillPointCarry=5;
 assert.notEqual(savedProgressKey(credit),savedProgressKey(b));
});
