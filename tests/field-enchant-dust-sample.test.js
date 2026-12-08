import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleFieldEnchantDust,recordSampledFieldEnchantDust} from '../src/field-enchant-dust-sample.js';
import {command,createGame,stats,tick} from '../src/sim.js';
import {STEP} from '../src/data.js';

test('draft normal/elite drops and guaranteed miniboss amounts use their own draw',()=>{
  const s={seed:101},sample=sampleFieldEnchantDust(s);
  for(let n=0;n<30000;n++){
    s.seed=(Math.imul(n+1,0x9e3779b1))>>>0;
    recordSampledFieldEnchantDust(s,{id:'m12'});
    recordSampledFieldEnchantDust(s,{id:'m22',isElite:true});
  }
  recordSampledFieldEnchantDust(s,{id:'m101',isMiniBoss:true});
  assert.ok(sample.normal.dust>=530&&sample.normal.dust<=670);
  assert.ok(sample.elite.dust>=5500&&sample.elite.dust<=6500);
  assert.deepEqual(sample.miniboss,{kills:1,dust:4});
});
test('sampling real field deaths changes neither random stream nor gameplay rewards',()=>{
  const s=createGame(76),[c]=s.characters,mapId='meadow';
  Object.assign(c,{job:'knight',level:45,jobLevel:35,skills:{},attributes:{str:45,agi:30,dex:20,vit:20}});
  assert.equal(command(s,{type:'deploy',mapId,ids:[c.id]}),null);
  Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,tactics:{...c.tactics,autoSkill:false,retreatAt:0}});
  c.autoBattle.wholeMap=true;
  const mirrored=structuredClone(s),sample=sampleFieldEnchantDust(s);
  const idleMaps=new Set(Object.keys(s.maps).filter(id=>id!==mapId));
  for(let n=0;n<600/STEP;n++){tick(s,STEP,{idleMaps});tick(mirrored,STEP,{idleMaps});}
  assert.ok(sample.normal.kills>30);
  assert.deepEqual(s,mirrored);
  assert.equal(s.inventory.materials['Enchanting Dust'],undefined);
});
