import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MAPS,STEP,monsterMaxHp} from '../src/data.js';
import {FIELD_MVP_ENCOUNTERS,FIELD_MVP_RESPAWN_SECONDS,MVP_RESPAWN_MAX_SECONDS,sampleMvpRespawn} from '../src/field-mvp.js';
import {achievementState,command,createGame,character,stats,tick,thanatosSoulSealStatus} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

const dedicated=['arena','lair','thanatos-tower','biolabs-3f'];
const fieldEncounters=Object.values(FIELD_MVP_ENCOUNTERS);
function ready(s,id) {
  const c=s.characters[0];
  Object.assign(c,{job:'swordsman',jobLevel:20,level:150,skills:{bash:5},activeSkills:['bash'],activeSkill:'bash'});
  c.hp=stats(c).hp; c.sp=stats(c).sp;
  if(id==='thanatos-tower'&&s.characters.length<4){
    s.milestones.legacyRosterLimit=5;
    for(let i=s.characters.length;i<4;i++)s.characters.push(character('c'+(i+1),'Seal '+i));
    assert.equal(command(s,{type:'party',ids:s.characters.map(a=>a.id),leaderId:c.id}),null);
  }
  if(!c.mapId) {
    const ids=MAPS[id].boss?s.characters.map(other=>{
      if(other===c)return c.id;
      Object.assign(other,{job:'swordsman',jobLevel:20,level:150});
      other.hp=stats(other).hp; return other.id;
    }):[c.id];
    assert.equal(command(s,{type:'deploy',ids,mapId:id}),null,id);
  }
  return c;
}
function defeat(s,id,m) {
  const c=ready(s,id);
  Object.assign(c,{x:m.x,y:m.y,cooldown:0,cast:null}); c.skillTimers={};
  if(id==='thanatos-tower'){
    s.maps[id].bossTimer=100;
    Object.assign(m,{hp:monsterMaxHp(m)/2,timer:99});
    for(const a of s.characters)Object.assign(a,{x:m.x,y:m.y,home:{x:m.x,y:m.y},order:'hold',attackTimer:99,cooldown:99});
    const idleMaps=new Set(Object.keys(MAPS).filter(map=>map!==id));
    tick(s,STEP,{idleMaps});
    assert.equal(command(s,{type:'thanatos-assign-seals',id:c.id}),null);
    for(let i=0;i<110&&thanatosSoulSealStatus(s).phase!=='broken';i++)tick(s,STEP,{idleMaps});
    assert.equal(thanatosSoulSealStatus(s).phase,'broken');
    Object.assign(c,{x:m.x,y:m.y,cooldown:0,cast:null});
  }
  Object.assign(m,{hp:1,timer:99});
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null,id);
  s.seed=0; // Deterministic first hit; no direct reward injection.
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null,id);
  assert.equal(m.hp<=0,true,id);
  assert.equal(m.rewarded,true,id);
}
test('live Field MVP activation does not spend ordinary unit or loot IDs',()=>{
  const s=createGame(1);
  const before=s.nextId;
  tick(s);
  assert.equal(s.nextId,before);
  const ids=fieldEncounters.map(enc=>s.maps[enc.mapId].monsters.find(m=>m.isFieldMvp).id);
  assert.equal(new Set(ids).size,10);
  assert.deepEqual(decodeSave(encodeSave(s)).state.maps[fieldEncounters[0].mapId].monsters.filter(m=>m.isFieldMvp).map(m=>m.id),ids.slice(0,1));
});
test('all ten production field MVPs have a distinct, persistent active-only timer on real defeats',()=>{
  const delays=[];
  for(const [index,enc] of fieldEncounters.entries()){
    const s=createGame(220+index);
    tick(s);
    const m=s.maps[enc.mapId].monsters.find(m=>m.isFieldMvp);
    assert.equal(m.kind,enc.kind);
    assert.deepEqual(m.mvpParticipants,[]);
    defeat(s,enc.mapId,m);
    assert.equal(m.mvpPhase,'cooldown');
    assert.equal(s.collection.monsters[m.kind],1,'the defeated boss is recorded in the bestiary');
    assert.equal(s.maps[enc.mapId].mvpDefeatCount,1);
    assert.ok(m.respawn>=FIELD_MVP_RESPAWN_SECONDS && m.respawn<=MVP_RESPAWN_MAX_SECONDS);
    delays.push(m.respawn);
    const restored=decodeSave(encodeSave(s)).state;
    const back=restored.maps[enc.mapId].monsters.find(b=>b.id===m.id);
    assert.equal(back.respawn,m.respawn);
    assert.equal(restored.collection.monsters[m.kind],1);
    tick(restored,1,{offline:true});tick(restored,1,{activeTabCatchup:true});
    assert.equal(back.respawn,m.respawn);
    tick(restored);
    assert.ok(Math.abs(back.respawn-(m.respawn-STEP))<1e-7);
    restored.characters[0].mapId=null;
    back.respawn=STEP;
    tick(restored);
    assert.equal(back.hp,monsterMaxHp(back));
    assert.deepEqual(back.mvpParticipants,[]);
    assert.equal(back.rewarded,false);
    assert.equal(restored.collection.monsters[m.kind],1,'respawning does not record a defeat');
    defeat(restored,enc.mapId,back);
    assert.equal(restored.collection.monsters[m.kind],2);
  }
  assert.ok(new Set(delays).size>8,'same gameplay seed and timestamp still give independent boss delays');
});

for(const id of dedicated)test(id+' saves its active-only cooldown, comes back with a fresh retinue, and never pays first clear twice',()=>{
  const s=createGame(117), c=ready(s,id), encounter=s.maps[id], boss=encounter.monsters[0];
  defeat(s,id,boss);
  const delay=encounter.bossRespawnRemaining,firstRelics=s.inventory.equipment.sanctuary, milestones=s.milestones.bossKills;
  const firstElunium=s.inventory.materials.Elunium??0;
  assert.ok(delay>=FIELD_MVP_RESPAWN_SECONDS && delay<=MVP_RESPAWN_MAX_SECONDS);
  assert.equal(encounter.bossFirstClear,true); assert.equal(encounter.telegraph,null);
  assert.ok(encounter.monsters.every(m=>m.hp<=0));
  const progress=decodeSave(encodeSave(s),Date.now()+100000000).state;
  tick(progress,2,{offline:true});tick(progress,2,{activeTabCatchup:true});
  assert.equal(progress.maps[id].bossRespawnRemaining,delay);
  assert.equal(progress.characters[0].mapId,null);
  const next=ready(progress,id);
  assert.equal(progress.maps[id].bossRespawnRemaining,delay,'redeploy is not a shortcut');
  assert.equal(progress.maps[id].monsters[0].hp<=0,true);
  progress.maps[id].bossRespawnRemaining=STEP;
  for(const a of progress.characters)Object.assign(a,{order:'hold',autoBattle:{...a.autoBattle,enabled:false},attackTimer:100});

  tick(progress);
  const again=progress.maps[id];
  assert.equal(again.bossDefeated,false);
  assert.equal(again.bossFirstClear,true);
  assert.equal(again.mvpDefeatCount,1);
  assert.equal(again.telegraph,null);
  assert.equal(again.monsters.length,MAPS[id].count);
  assert.ok(again.monsters.every(m=>m.hp>0));
  assert.equal(again.monsters[0].hp,monsterMaxHp(again.monsters[0]));
  if(id==='lair')assert.equal(achievementState(progress).find(v=>v.id==='mvp-slayer').complete,true);
  const zeny=progress.inventory.zeny;
  defeat(progress,id,again.monsters[0]);
  assert.equal(again.mvpDefeatCount,2);
  assert.equal(progress.inventory.equipment.sanctuary,firstRelics);
  assert.equal(progress.milestones.bossKills,milestones);
  assert.equal(progress.inventory.materials.Elunium??0,firstElunium);
  assert.ok(progress.inventory.zeny>zeny);
});
test('legacy clears keep first-clear credit, rewards and inventory through offline load and reopen on next active entry',()=>{
  const s=createGame(7801);
  for(const id of dedicated){const field=s.maps[id];field.bossDefeated=true;field.monsters.forEach(m=>{m.hp=0;m.rewarded=true;});}
  s.inventory.equipment.sanctuary=2;s.milestones.bossKills=3;s.inventory.cards.phreeoni=1;
  const inventory=structuredClone(s.inventory);
  const back=decodeSave(encodeSave(s)).state;
  tick(back,5,{offline:true});
  for(const id of dedicated)assert.equal(back.maps[id].bossDefeated,true);
  tick(back);
  for(const id of dedicated) assert.equal(back.maps[id].bossDefeated,true);
  for(const id of dedicated) {
    ready(back,id);tick(back);
    assert.equal(back.maps[id].bossDefeated,false);
    assert.equal(back.maps[id].bossFirstClear,true);
    tick(back,0,{offline:true});
  }
  assert.deepEqual(back.inventory,inventory);
  assert.equal(back.milestones.bossKills,3);
  assert.equal(achievementState(back).find(v=>v.id==='mvp-slayer').complete,true);
});

test('MVP sampling is bounded, deterministic and domain-separated from the game RNG',()=>{
  const samples=new Set();
  for(let i=0;i<1000;i++){
    const a=sampleMvpRespawn(i,'arena:baphomet',481);
    assert.equal(a,sampleMvpRespawn(i,'arena:baphomet',481));
    assert.ok(a>=900&&a<=2700);
    samples.add(a);
  }
  assert.ok(samples.size>700);
});
