import assert from 'node:assert/strict';
import test from 'node:test';
import {BOUNTIES,EQUIPMENT,FORGE,GEAR_ITEMS,SKILLS} from '../src/data.js';
import {codexIndexPage} from '../src/codex-index.js';
import {tokenExchangeBoard} from '../src/miniboss-tokens.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {command,createGame} from '../src/sim.js';

test('an old v1 checkpoint retires only two relics and returns every embedded card exactly once',()=>{
  const raw=JSON.parse(encodeSave(createGame(83),1000)), s=raw.state, inv=s.inventory;
  const [a,b]=s.characters;
  Object.assign(inv.equipment,{iron:4,guard:2,dune:9,reliquary:7});
  Object.assign(inv,{cards:{peco:3,skeleton:2},rankedCards:{pupa:{'2':1}},socketed:{'iron/peco/4':3,'guard/skeleton':2,'guard//3':1,'dune/peco/5':2},rankedSocketed:{'guard/pupa/2/2':5,'reliquary/pupa/2/2':1}});
  Object.assign(a,{equipment:'guard',refine:4,card:'pupa',cardStars:2,level:39,jobLevel:8,exp:20});
  Object.assign(b,{equipment:'reliquary',refine:4,card:'peco',level:25});
  const shields=inv.gearItems.filter(g=>g.itemId==='guard');
  assert.equal(shields.length,2);
  a.gear.shield={...shields[0],refine:3};
  inv.gearItems=inv.gearItems.filter(g=>g.uid!==shields[0].uid);
  inv.gear.guard=1;
  inv.minibossTokens.meadow=21;
  s.bounties=[{id:'harvest',kills:9}];
  for(const message of ['Poring dropped Iron armament.','Bounty paid: 70 Zeny and Guard insignia.','Fabre dropped Guard.'])
    s.journal.unshift({id:s.nextId++,time:1,message});
  const loaded=decodeSave(JSON.stringify(raw),1000).state;
  assert.deepEqual(loaded.bounties,s.bounties);
  assert.ok(!loaded.journal.some(e=>/Iron armament|Guard insignia/.test(e.message)));
  assert.ok(loaded.journal.some(e=>e.message==='Fabre dropped Guard.'));
  assert.equal(loaded.inventory.minibossTokens.meadow,21);
  assert.ok(!Object.hasOwn(loaded.inventory.equipment,'guard')&&!Object.hasOwn(loaded.inventory.equipment,'iron'));
  assert.equal(loaded.inventory.equipment.reliquary,7); assert.equal(loaded.inventory.equipment.dune,9);
  assert.deepEqual(loaded.inventory.cards,{peco:6,skeleton:4});
  assert.deepEqual(loaded.inventory.rankedCards,{pupa:{'2':7}});
  assert.deepEqual(loaded.inventory.socketed,{'dune/peco/5':2});
  assert.deepEqual(loaded.inventory.rankedSocketed,{'reliquary/pupa/2/2':1});
  const [one,two]=loaded.characters;
  assert.deepEqual([one.equipment,one.refine,one.card,one.cardStars,one.level,one.jobLevel,one.exp],['training',0,null,undefined,39,8,20]);
  assert.deepEqual([two.equipment,two.refine,two.card],['reliquary',4,'peco']);
  assert.deepEqual(one.gear.shield,a.gear.shield);
  assert.equal(loaded.inventory.gearItems.find(g=>g.itemId==='guard').uid,shields[1].uid);
  assert.deepEqual(decodeSave(encodeSave(loaded,1000),1000).state.inventory,loaded.inventory);
  const wire=JSON.parse(encodeSave(loaded,1000)).state;
  assert.equal(wire.inventory.equipment.iron,0); assert.equal(wire.inventory.equipment.guard,0);
});

test('retired forge, equip, exchange and Codex routes are closed, while bounties and the Guard shield/skill remain',()=>{
  const s=createGame(),c=s.characters[0];
  for(const id of ['iron','guard']){
    assert.ok(!EQUIPMENT[id]&&!FORGE[id]);
    assert.ok(command(s,{type:'equip',ids:[c.id],item:id}));
    assert.ok(command(s,{type:'forge',item:id}));
    assert.ok(command(s,{type:'miniboss-exchange',mapId:'meadow',item:id}));
  }
  assert.equal(GEAR_ITEMS.guard.slot,'shield');
  assert.equal(SKILLS.lk_iron_guard.name,'Iron Guard');
  assert.ok(!codexIndexPage('Guard insignia','items').entries.length);
  assert.ok(!codexIndexPage('Iron armament','items').entries.length);
  const reward=BOUNTIES.harvest, before=s.inventory.zeny;
  assert.equal(command(s,{type:'bounty-accept',id:'harvest'}),null);
  s.bounties[0].kills=reward.count;
  assert.equal(command(s,{type:'bounty-claim',id:'harvest'}),null);
  assert.equal(s.inventory.zeny,before+reward.zeny);
  assert.equal(s.milestones.bountiesClaimed,1);
  assert.ok(!('item' in reward));
  assert.equal(tokenExchangeBoard('meadow',20).missing,null);
});
