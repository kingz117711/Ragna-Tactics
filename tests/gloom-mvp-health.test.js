import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PLAYER_DAMAGE_SCALE,COMBAT_NUMBER_REVISION,monsterMaxHp,baselineMonsterMaxHp} from '../src/data.js';
import {createGame,stats} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

test('Gloom gains encounter-only HP and keeps wounded and defeated state through rollback', async t=>{
 const previousPath=process.env.PREVIOUS_GAME_URL;
 if(!previousPath)return t.skip('Set PREVIOUS_GAME_URL to an exact production checkout URL');
 const oldData=await import(new URL('src/data.js',previousPath));
 const old=await import(new URL('src/persistence.js',previousPath));
 const {populateFieldMvps}=await import('../src/sim.js');
 const {MAPS}=await import('../src/data.js');
 const mapId='rachel-inner', s=createGame(67);
 const [gloom]=populateFieldMvps(s,MAPS[mapId]);
 assert.equal(gloom.hp,Math.round(baselineMonsterMaxHp(gloom)*PLAYER_DAMAGE_SCALE*1.8));
 const normal={...gloom,isFieldMvp:false};
 assert.equal(monsterMaxHp(normal),baselineMonsterMaxHp(normal)*PLAYER_DAMAGE_SCALE);
 const find=state=>state.maps[mapId].monsters.find(e=>e.id===gloom.id);
 const c=s.characters[0];Object.assign(c,{job:'thief',jobLevel:21,jobExp:2700});
 const owner=s.characters[1];
 const weapon={uid:'late-katar',itemId:'armory_weapon_katar_150',refine:14,affixes:[{id:'mighty',value:3}],cards:['poring'],cardStars:[2],saleLocked:true};
 Object.assign(owner,{job:'guillotineCross',level:150,jobLevel:50,gear:{weapon}});
 s.inventory.zeny=195432;s.inventory.items.oridecon=17;
 const atk=stats(owner).atk;
 for(const fraction of [1,.47,0]){
   gloom.hp=monsterMaxHp(gloom)*fraction;
   if(!fraction){gloom.mvpPhase='cooldown';gloom.respawn=1000;}
   const raw=encodeSave(s,1000);
   const rollback=old.decodeSave(raw,1000).state;
   assert.ok(rollback,'Previous production decoder rejected the candidate save');
   assert.ok(Math.abs(find(rollback).hp/oldData.monsterMaxHp(gloom)-fraction)<1e-9);
   const roundTrip=decodeSave(old.encodeSave(rollback,1000),1000).state;
   assert.ok(roundTrip);
   assert.ok(Math.abs(find(roundTrip).hp/monsterMaxHp(gloom)-fraction)<1e-9);
   assert.equal(find(roundTrip).respawn,gloom.respawn);
   assert.equal(find(roundTrip).mvpPhase,gloom.mvpPhase);
   assert.deepEqual(rollback.characters[1].gear.weapon,weapon);
   assert.deepEqual(roundTrip.characters[1].gear.weapon,weapon);
   assert.equal(roundTrip.inventory.zeny,s.inventory.zeny);
   assert.equal(roundTrip.inventory.items.oridecon,s.inventory.items.oridecon);
   assert.equal(stats(roundTrip.characters[1]).atk,atk);
   assert.equal(roundTrip.characters[0].jobLevel,c.jobLevel);
   assert.ok(Math.abs(roundTrip.characters[0].jobExp-c.jobExp)<1e-8);
 }
});

test('ordinary and other MVP damage units remain revision-2 units',()=>{
 assert.equal(PLAYER_DAMAGE_SCALE,3);assert.equal(COMBAT_NUMBER_REVISION,2);
 for(const enemy of [{kind:'mummy',mapId:'sphinx-hall'},{kind:'eremesMvp',mapId:'biolabs-3f'},
   {kind:'gloomUnderNight',mapId:'rachel-inner'},{kind:'gloomUnderNight',mapId:'meadow',isFieldMvp:true}]){
   assert.equal(monsterMaxHp(enemy),baselineMonsterMaxHp(enemy)*3);
 }
 const s=createGame(44);
 s.characters[0].attributes={luk:80};
 assert.equal(stats(s.characters[0]).skillCritChance,0);
 assert.equal(JSON.parse(encodeSave(s,1000)).state.combatNumberRevision,2);
});
