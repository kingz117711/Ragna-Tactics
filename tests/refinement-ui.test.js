import test from 'node:test';
import assert from 'node:assert/strict';
import {refinementResult,playForgeCue} from '../src/refinement-ui.js';
test('refinement presentation distinguishes actual success, downgrade, break and no change',()=>{
  assert.equal(refinementResult('Knife',0,1).outcome,'success');
  assert.match(refinementResult('Knife',10,7).message,/fell from \+10 to \+7/);
  assert.match(refinementResult('Knife',7,null).message,/broke.*returned/);
  assert.equal(refinementResult('Knife',6,6).outcome,'unchanged');
});
test('a successful presentation has a short strike and ascending chime',()=>{
  const pitches=[],times=[],param={setValueAtTime(){},exponentialRampToValueAtTime(){}};
  class FakeAudio{
    constructor(){this.currentTime=4;this.destination={};}
    resume(){return Promise.resolve();}
    createGain(){return {gain:param,connect(){},disconnect(){}};}
    createOscillator(){return {frequency:{setValueAtTime(p){pitches.push(p);}},connect(){},disconnect(){},start(t){times.push(t);},stop(){}};}
  }
  playForgeCue('success',{AudioContext:FakeAudio});
  assert.deepEqual(pitches,[190,135,554,740,1109]);
  assert.ok(times.every((t,i)=>i===0||t>times[i-1]));
});
