import {test} from 'node:test';
import assert from 'node:assert/strict';
import { BASE_TEMPO_REVISION, MAX_BASE_LEVEL, previousTempoBaseNeed, baseNeed, jobNeed } from '../src/data.js';
import {createGame, gainExp} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

test('the late XP adjustment is monotonic and levels through 79 keep their exact thresholds',()=>{
  for(let l=1;l<MAX_BASE_LEVEL;l++) {
    if(l<=79) assert.equal(baseNeed(l),previousTempoBaseNeed(l),`level ${l}`);
    else assert.ok(baseNeed(l)<previousTempoBaseNeed(l),`level ${l}`);
    if(l>1) assert.ok(baseNeed(l)>baseNeed(l-1),`level ${l} grows`);
  }
  assert.equal(baseNeed(149),Math.round(previousTempoBaseNeed(149)*.764));
});

test('a previous released checkpoint preserves its level and progress fraction, only once',()=>{
  const original=createGame(284);
  delete original.baseTempoRevision;
  const [a,b]=original.characters;
  b.level=MAX_BASE_LEVEL; b.exp=789123;
  a.level=118; a.exp=previousTempoBaseNeed(a.level)*.37; a.jobExp=31;
  const p=decodeSave(encodeSave(original)).state;
  assert.equal(p.baseTempoRevision,BASE_TEMPO_REVISION);
  assert.equal(p.characters[0].level,118);
  assert.ok(Math.abs(p.characters[0].exp/baseNeed(118)-.37)<1e-10);
  assert.equal(p.characters[0].jobExp,31);
  assert.equal(p.characters[1].level,MAX_BASE_LEVEL);
  assert.equal(p.characters[1].exp,789123);
  assert.deepEqual(p.inventory,original.inventory);
  assert.deepEqual(decodeSave(encodeSave(p)).state.characters,p.characters);
});

test('the same earned Base XP can cross the new threshold without changing a Job threshold',()=>{
  const s=createGame(285),c=s.characters[0];
  c.level=118; c.exp=baseNeed(118)-1; c.jobExp=jobNeed(c.jobLevel,c.job)-2;
  gainExp(s,c,1,1);
  assert.equal(c.level,119);
  assert.equal(c.exp,0);
  assert.equal(c.jobLevel,1);
  assert.equal(c.jobExp,jobNeed(1,c.job)-1);
});
