import assert from 'node:assert/strict';
import test from 'node:test';
import {STEP} from '../src/data.js';
import {command,createGame,rollDroppedGearAffixes,rollGearAffixes,settleOffline,stats,tick} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {claimFieldEnchantDust,eligibleFieldEnchantKill,fieldEnchantLedger,preservesFieldEnchantLedger,setFieldEnchantAdmission,setPlainEnchantDropsAdmission} from '../src/field-enchant-dust.js';

function field(){
  const s=createGame(76),[c]=s.characters;
  Object.assign(c,{job:'knight',level:25,jobLevel:35,skills:{},attributes:{str:20,agi:10,dex:10,vit:10}});
  assert.equal(command(s,{type:'deploy',mapId:'meadow',ids:[c.id]}),null);
  Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,tactics:{...c.tactics,autoSkill:false,retreatAt:0}});
  c.autoBattle.wholeMap=true;
  return s;
}

test('real field deaths are counted through active play and offline settlement, never mint Dust locally',()=>{
  setFieldEnchantAdmission(true);
  try{
    const before=field(),active=structuredClone(before);
    const offline=structuredClone(before);
    for(let i=0;i<180/STEP;i++)tick(active,STEP);
    const away=settleOffline(offline,180);
    assert.equal(away.enchantKills,Object.values(fieldEnchantLedger(offline).pending).reduce((n,k)=>n+k,0));
    for(const state of [active,offline]){
      assert.ok(fieldEnchantLedger(state).pending.normal>0);
      assert.ok(preservesFieldEnchantLedger(before,state,{allowProgress:true}));
      assert.equal(state.inventory.materials['Enchanting Dust'],undefined);
      const restored=decodeSave(encodeSave(state,7000),7000).state;
      assert.deepEqual(fieldEnchantLedger(restored),fieldEnchantLedger(state));
    }
    assert.deepEqual(fieldEnchantLedger(active),fieldEnchantLedger(offline));
  }finally{setFieldEnchantAdmission(false);}
});

test('committed counters give separate rates and are consumed even when no Dust rolls',()=>{
  const s=createGame(7);
  Object.assign(s.milestones,{enemiesDefeated:8,miniBossKills:2,miniBossMaps:{meadow:2},fieldEnchantKills:{normal:3,elite:3,miniboss:2}});
  const result=claimFieldEnchantDust(s,()=>.05);
  assert.equal(result.dust,14);
  assert.equal(result.processed,8);
  assert.equal(claimFieldEnchantDust(result.state,()=>0),null);
  assert.equal(s.inventory.materials['Enchanting Dust'],undefined);
  const normal=createGame(7);
  Object.assign(normal.milestones,{enemiesDefeated:3,fieldEnchantKills:{normal:3,elite:0,miniboss:0}});
  const missed=claimFieldEnchantDust(normal,()=>.9);
  assert.equal(missed.dust,0);
  assert.equal(claimFieldEnchantDust(missed.state,()=>0),null);
});

test('plain drops preserve the legacy RNG stream and never erase existing rolls',()=>{
  const legacy=createGame(59), before=structuredClone(legacy), admitted=structuredClone(legacy);
  for(const state of [legacy,before,admitted])state.inventory.gearItems[0].affixes=[{id:'mighty',value:7}];
  assert.ok(rollGearAffixes(legacy,'knife').length);
  assert.deepEqual(rollDroppedGearAffixes(before,'knife'),[]);
  setPlainEnchantDropsAdmission(true);
  try{
    assert.deepEqual(rollDroppedGearAffixes(admitted,'knife'),[]);
    assert.equal(before.seed,legacy.seed);assert.equal(admitted.seed,legacy.seed);
    for(const state of [before,admitted]){
      const saved=decodeSave(encodeSave(state,7000),7000).state;
      assert.deepEqual(saved.inventory.gearItems[0].affixes,[{id:'mighty',value:7}]);
    }
  }finally{setPlainEnchantDropsAdmission(false);}
});

test('older fields still give capped Dust credit without changing ordinary loot',()=>{
  assert.equal(eligibleFieldEnchantKill(34,4,.95),true);
  assert.equal(eligibleFieldEnchantKill(35,4,.2499),true);
  assert.equal(eligibleFieldEnchantKill(35,4,.25),false);
  assert.equal(eligibleFieldEnchantKill(145,144,.99),true);
});

test('a long backlog retains trials beyond the bounded claim instead of losing or rerolling them',()=>{
  const s=createGame(10);
  Object.assign(s.milestones,{enemiesDefeated:21_001,miniBossKills:1,miniBossMaps:{meadow:1},
    fieldEnchantKills:{normal:19_000,elite:2_000,miniboss:1}});
  const first=claimFieldEnchantDust(s,()=>.9);
  assert.equal(first.processed,20_000);
  assert.equal(first.dust,4);
  assert.deepEqual(fieldEnchantLedger(first.state).pending,{normal:1001,elite:0,miniboss:0});
  const second=claimFieldEnchantDust(first.state,()=>0);
  assert.equal(second.processed,1001);
  assert.equal(second.state.inventory.materials['Enchanting Dust'],1005);
  assert.equal(claimFieldEnchantDust(second.state,()=>0),null);
});
