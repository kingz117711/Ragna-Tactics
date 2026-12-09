import assert from 'node:assert/strict';
import test from 'node:test';
import {HunterCompanions} from '../src/hunter-companion.js';

const frame=(args)=>[args[1]/240,args[2]/136];
test('the field Warg draws native idle, walk and attack rows using the existing pose clock',()=>{
  const frames=[],scope=[];
  class Loaded{complete=true;naturalWidth=1920;}
  const c=new HunterCompanions(Loaded);
  const ctx={save(){scope.push('save');},restore(){scope.push('restore');},drawImage(...args){frames.push(args);}};
  assert.ok(c.drawFieldWarg(ctx,{stance:'idle'},1,0,false));
  assert.ok(c.drawFieldWarg(ctx,{stance:'walk'},4,.4,false));
  assert.ok(c.drawFieldWarg(ctx,{stance:'attack',elapsed:.09},3,4,false));
  assert.ok(c.drawFieldWarg(ctx,{stance:'attack',elapsed:0},3,4,true));
  assert.deepEqual(frames.map(frame),[[1,0],[4,8],[3,16],[3,17]]);
  assert.ok(frames.every(args=>args[0].src.endsWith('/ranger-warg.webp')));
  assert.deepEqual(scope,['save','restore','save','restore','save','restore','save','restore']);
});
test('until the native Warg loads, the caller can use the existing fallback and no blank sprite is drawn',()=>{
  class Missing{complete=false;naturalWidth=0;}
  const c=new HunterCompanions(Missing);
  assert.equal(c.drawFieldWarg({drawImage(){assert.fail('tried to draw absent sprite');}},{stance:'idle'},0,0,false),false);
});
