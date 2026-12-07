import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/data.js';
import {populateFieldMvps,tick,stats} from '../src/sim.js';
import {soloMvpView,soloMvpIntent} from '../src/solo-mvp-controls.js';
import {soloSources} from '../cloudflare/solo-mvp/sources.js';
import {soloTestPartySave} from './fixtures/mvp-native-replay.mjs';

test('solo view never mutates the save and other deployed characters still farm',()=>{
 const s=soloTestPartySave('drake'),map='sunken-captain';
 populateFieldMvps(s,MAPS[map]);
 const c=s.characters[0],other=s.characters[4],boss=s.maps[map].monsters.find(m=>m.kind==='drake');
 assert.ok(boss);
 assert.equal(soloMvpIntent(s,{type:'focus',targetId:boss.id},map,[c.id]).kind,'drake');
 const otherMap='forest',mob=s.maps[otherMap].monsters[0];
 Object.assign(other,{mapId:otherMap,status:'fighting',x:mob.x,y:mob.y,home:{x:mob.x,y:mob.y},partyId:null,attack:0,nextAttack:0,order:'farm',targetId:mob.id,hp:stats(other).hp});
 const before=structuredClone(c),oldBoss=structuredClone(boss),zeny=s.inventory.zeny;
 const view=soloMvpView(s,map,{boss:{id:s.maps[map].monsters[0].id,kind:'drake',x:boss.x,y:boss.y,hp:1,stance:'attack'},party:[{id:c.id,x:c.x+1,y:c.y,hp:1}],telegraph:{mvpId:"remote-id",x:boss.x,y:boss.y},effects:[{mapId:map,id:9,kind:"cast"}]},boss.id);
 assert.equal(view.maps[map].monsters.find(m=>m.id===boss.id).hp,1);
 assert.equal(view.characters.find(v=>v.id===c.id).hp,1);
 assert.equal(view.maps[map].monsters[0].hp,s.maps[map].monsters[0].hp);
 assert.equal(view.maps[map].telegraph.mvpId,boss.id);
 assert.equal(view.maps[map].monsters.find(m=>m.id===boss.id).stance,'attack');
 assert.equal(view.effects.at(-1).kind,'cast');
 for(let i=0;i<150;i++)tick(s,.1,{isolatedMap:map,effects:false});
 assert.deepEqual(c,before);
 assert.deepEqual(boss,oldBoss);
 assert.ok(s.inventory.zeny>zeny,'off-map farming must produce ordinary rewards');
});

test('a second group on the same field still earns ordinary loot',()=>{
 const s=soloTestPartySave('drake'),map='sunken-captain';
 populateFieldMvps(s,MAPS[map]);
 const crew=new Set(s.characters.slice(0,4).map(c=>c.id)),other=s.characters[4];
 const m=s.maps[map].monsters.find(m=>!m.isFieldMvp&&!m.isElite);
 Object.assign(other,{x:m.x,y:m.y,home:{x:m.x,y:m.y},partyId:null,status:'fighting',order:'farm',targetId:m.id,hp:stats(other).hp});
 const boss=structuredClone(s.maps[map].monsters.find(v=>v.kind==='drake')),zeny=s.inventory.zeny;
 for(let i=0;i<150;i++)tick(s,.1,{isolatedMap:map,isolatedIds:crew,effects:false});
 assert.deepEqual(s.maps[map].monsters.find(v=>v.kind==='drake'),boss);
 assert.ok(s.inventory.zeny>zeny,'the nonparticipating adventurer can farm this field');
});

test('all fourteen existing locations select their precise native boss',()=>{
 for(const [kind,source] of Object.entries(soloSources)){
  const s=soloTestPartySave(kind);
  if(source.field)populateFieldMvps(s,MAPS[source.mapId]);
  const boss=s.maps[source.mapId].monsters.find(m=>m.kind===source.kind&&Boolean(m.isFieldMvp)===source.field);
  const cmd=source.field?{type:'focus',targetId:boss.id}:{type:'deploy'};
  const intent=soloMvpIntent(s,cmd,source.mapId,['c1']);
  assert.equal(intent?.kind,kind);
  assert.equal(intent?.targetId,boss.id);
 }
});
