import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, command, rosterLimit, stats} from '../src/sim.js';
import {encodeSave, decodeSave} from '../src/persistence.js';
import {MAPS,GEAR_SHOP,gearKey,jobNeed,checkpointJobNeed} from '../src/data.js';
import {ownedEquipmentCount, EQUIPMENT_COUNT_LIMIT} from '../src/bag-budget.js';
import {SUPPLY_STOCK_LIMIT,supplyStock,setSupplyStock} from '../src/travel-supplies.js';
import {equippedGearIds} from '../src/trade-in.js';
import {
  TAVERN_ROW_PREFIX, TAVERN_STATE_VERSION, TAVERN_GUEST_LIMIT, TAVERN_RELOAD,
  hasTavernPrefix, hasTavernState, validTavernState,
} from '../src/tavern-save-protocol.js';

const stamp = 123456;
const roundtrip = s => decodeSave(encodeSave(s, stamp), stamp).state;
// Unlock all five roster slots the same way players do: three field milestones.
function unlocked(s) {
  s.milestones.forestKills = 35;
  s.milestones.miniBossKills = 15;
  const maps = Object.keys(MAPS).filter(id => !MAPS[id].boss).slice(0, 3);
  s.milestones.miniBossMaps = Object.fromEntries(maps.map(id => [id, 5]));
  return s;
}
// A full five-hero active roster (three recruits on top of the starters).
function roster5(s) {
  unlocked(s);
  s.inventory.zeny = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(command(s, {type: 'recruit', name: `Rookie${i}`}), null);
  assert.equal(s.characters.length, 5);
  return s;
}
const progressOf = c => ({id: c.id, name: c.name, level: c.level, exp: c.exp, job: c.job,
  jobLevel: c.jobLevel, skills: c.skills, gear: c.gear, attributes: c.attributes});

test('storing an adventurer keeps every progress field and detaches live state', () => {
  const s = createGame(7);
  const a = s.characters[0];
  Object.assign(a, {level: 42, exp: 12345});
  a.skills.first_aid = 1;
  const before = structuredClone(progressOf(a));
  assert.equal(command(s, {type: 'tavern-store', id: a.id}), null);
  assert.equal(s.characters.length, 1);
  assert.equal(s.tavern.guests.length, 1);
  assert.equal(s.version, TAVERN_STATE_VERSION);
  const g = s.tavern.guests[0];
  assert.deepEqual(progressOf(g), before);
  assert.equal(g.mapId, null);
  assert.equal(g.status, 'camp');
  assert.equal(g.order, 'farm');
  assert.equal(g.targetId, null);
  assert.equal(g.destination, null);
  assert.equal(g.cast, null);
  assert.equal(g.stance, 'idle');
  assert.equal(g.partyId, null);
  assert.equal(g.supportId, undefined);
  assert.deepEqual(g.home, {x: 0, y: 0});
  const back = roundtrip(s);
  assert.equal(back.version, TAVERN_STATE_VERSION);
  assert.deepEqual(progressOf(back.tavern.guests[0]), before);
  assert.equal(back.characters.length, 1);
});

test('state version and Tavern shape stay consistent in both directions', () => {
  // v2 without a Tavern is as invalid as v1 with guests: either shape alone
  // would let an older reader load the save and silently drop stored heroes.
  const good = createGame(8);
  assert.equal(command(good, {type: 'tavern-store', id: 'c1'}), null);
  const raw = encodeSave(good, stamp);
  assert.doesNotThrow(() => decodeSave(raw, stamp));
  const env = JSON.parse(raw);
  const v1 = structuredClone(env);
  v1.state.version = 1;
  assert.throws(() => decodeSave(JSON.stringify(v1), stamp), /save is invalid/);
  const v2 = structuredClone(env);
  delete v2.state.tavern;
  assert.throws(() => decodeSave(JSON.stringify(v2), stamp), /save is invalid/);
  const oversize = structuredClone(env);
  oversize.state.tavern.guests = Array.from({length: TAVERN_GUEST_LIMIT + 1}, (_, i) =>
    ({...oversize.state.tavern.guests[0], id: 'c' + (100 + i)}));
  assert.throws(() => decodeSave(JSON.stringify(oversize), stamp), /save is invalid/);
  // A single-hero save is legal now (store down to one).
  const solo = createGame(9);
  assert.equal(command(solo, {type: 'tavern-store', id: 'c1'}), null);
  assert.equal(solo.characters.length, 1);
  assert.equal(roundtrip(solo).characters.length, 1);
});

test('store refuses unknown, downed, full-Tavern and last-active requests', () => {
  const s = createGame(10);
  assert.match(command(s, {type: 'tavern-store', id: 'c9'}), /Choose an adventurer/);
  const a = s.characters[0];
  a.hp = 0; a.status = 'down';
  assert.match(command(s, {type: 'tavern-store', id: a.id}), /Revive this adventurer/);
  a.hp = 100; a.status = 'camp';
  // Two active heroes, Tavern full: the cap fires before anything else.
  s.tavern ||= {version: 1, guests: []};
  while (s.tavern.guests.length < TAVERN_GUEST_LIMIT) {
    s.tavern.guests.push({...a, id: 'c' + (100 + s.tavern.guests.length)});
  }
  assert.match(command(s, {type: 'tavern-store', id: a.id}), /Tavern is full/);
  s.tavern.guests.length = 0;
  assert.equal(command(s, {type: 'tavern-store', id: 'c1'}), null);
  assert.match(command(s, {type: 'tavern-store', id: 'c2'}), /At least one adventurer/);
});

test('recall restores the hero into an open slot with progress intact; dismiss removes for good', () => {
  const s = roster5(createGame(11));
  const a = s.characters[0];
  Object.assign(a, {level: 30, job: 'archer'});
  const before = structuredClone(progressOf(a));
  assert.equal(command(s, {type: 'tavern-store', id: a.id}), null);
  assert.match(command(s, {type: 'tavern-recall', id: 'c9'}), /not resting/);
  assert.equal(command(s, {type: 'tavern-recall', id: a.id}), null);
  assert.equal(s.characters.length, 5);
  assert.equal(s.tavern.guests.length, 0);
  assert.deepEqual(progressOf(s.characters.at(-1)), before);
  assert.equal(s.characters.at(-1).partyId, null);
  // With the roster at its limit, a stored hero cannot come back until a
  // slot opens (defense-in-depth: the store command keeps one active anyway).
  s.tavern.guests.push({...a, id: 'c60'});
  assert.match(command(s, {type: 'tavern-recall', id: 'c60'}), /No roster slot/);
  assert.match(command(s, {type: 'tavern-dismiss', id: 'c9'}), /not resting/);
  assert.equal(command(s, {type: 'tavern-dismiss', id: 'c60'}), null);
  assert.equal(s.tavern.guests.some(g => g.id === 'c60'), false);
});

test('storing a party leader reassigns the party and round-trips', () => {
  const s = roster5(createGame(12));
  assert.equal(command(s, {type: 'party', ids: ['c1', 'c2'], leaderId: 'c1', name: 'Duo'}), null);
  assert.equal(command(s, {type: 'tavern-store', id: 'c1'}), null);
  const party = s.parties.find(p => p.name === 'Duo');
  assert.equal(party.leaderId, 'c2');
  assert.equal(s.characters.find(c => c.id === 'c2').partyId, party.id);
  const back = roundtrip(s);
  assert.equal(back.parties[0].leaderId, 'c2');
  assert.equal(back.tavern.guests[0].partyId, null);
  // Storing the second member empties the party: it keeps its name and waits.
  assert.equal(command(s, {type: 'tavern-store', id: 'c2'}), null);
  assert.equal(s.parties[0].leaderId, null);
  assert.equal(roundtrip(s).parties[0].leaderId, null);
});

test('hiring retains the live free cost from either route and honours roster limits',()=>{
  const s=unlocked(createGame(13));s.inventory.zeny=0;
  for(const name of ['Alpha','Bravo','Charlie']) assert.equal(command(s,{type:'recruit',name}),null);
  assert.equal(s.inventory.zeny,0);
  assert.equal(s.characters.length,5);
  assert.match(command(s,{type:'recruit',name:'Full'}), /Complete milestones/);
});

test('legacy and restored guests cannot recycle a dismissed adventurer ID',()=>{
  const s=createGame(708);
  assert.equal(command(s,{type:'tavern-store',id:'c1'}),null);
  assert.equal(command(s,{type:'recruit',name:'New'}),null);
  assert.equal(command(s,{type:'tavern-store',id:'c3'}),null);
  // Earlier v2 preview rows did not have the high-water field.
  delete s.tavern.lastAdventurerNumber;
  const stored=roundtrip(s);
  assert.equal(command(stored,{type:'tavern-dismiss',id:'c3'}),null);
  const back=roundtrip(stored);
  assert.equal(command(back,{type:'recruit',name:'Replacement'}),null);
  assert.equal(back.characters.at(-1).id,'c4');
  assert.equal(back.tavern.lastAdventurerNumber,4);
});

test('rest is camp-only and never cancels a deployed adventurer into safety',()=>{
  const s=createGame(706),[c]=s.characters;
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  assert.match(command(s,{type:'tavern-store',id:c.id}),/Return to camp/);
  assert.equal(c.mapId,'meadow');assert.equal(s.tavern,undefined);
});

test('gear on resting adventurers still counts and cannot open space for a purchase',()=>{
  const s=createGame(707),[c]=s.characters;
  s.milestones.expeditionStep=3;
  s.inventory.gearItems=Array.from({length:EQUIPMENT_COUNT_LIMIT},(_,i)=>({uid:'budget-'+i,itemId:'knife',refine:0,affixes:[],cards:[]}));
  s.inventory.gear={knife:EQUIPMENT_COUNT_LIMIT};s.inventory.zeny=1e6;
  assert.equal(command(s,{type:'gear-equip',ids:[c.id],item:'knife',slot:'weapon'}),null);
  const purchase=()=>command(s,{type:'gear-buy',id:'c2',item:GEAR_SHOP[0]});
  assert.match(purchase(),/needs space/);
  assert.equal(command(s,{type:'tavern-store',id:c.id}),null);
  assert.equal(ownedEquipmentCount(s),EQUIPMENT_COUNT_LIMIT);
  assert.ok(equippedGearIds(s).has(c.gear.weapon.uid));
  assert.match(purchase(),/needs space/);
  assert.equal(command(s,{type:'tavern-recall',id:c.id}),null);
  assert.equal(ownedEquipmentCount(s),EQUIPMENT_COUNT_LIMIT);
});

test('dismiss returns locked refined gear, legacy gear, cards and unused supplies exactly once',()=>{
  const s=createGame(707),[c]=s.characters;
  s.milestones.expeditionStep=3;
  c.gear.weapon={uid:'return-gear',itemId:'knife',refine:10,saleLocked:true,affixes:[],cards:['poring'],cardStars:[2]};
  c.equipment='frontier_emblem';c.card='fabre';c.refine=3;c.cardStars=1;
  c.potions=11;c.supplies={blue_potion:9};c.travelPack={red_potion:14,windstep:6};
  const modern=structuredClone(c.gear.weapon),legacyKey=gearKey(c.equipment,c.card,c.refine,c.cardStars);
  const stock=Object.fromEntries(['red_potion','blue_potion','windstep'].map(id=>[id,supplyStock(s.inventory,id)]));
  assert.equal(command(s,{type:'tavern-store',id:c.id}),null);
  const before=ownedEquipmentCount(s);
  assert.equal(command(s,{type:'tavern-dismiss',id:c.id}),null);
  assert.equal(ownedEquipmentCount(s),before);
  assert.deepEqual(s.inventory.gearItems.find(i=>i.uid===modern.uid),modern);
  assert.equal(s.inventory.rankedSocketed[legacyKey],1);
  assert.equal(supplyStock(s.inventory,'red_potion'),stock.red_potion+25);
  assert.equal(supplyStock(s.inventory,'blue_potion'),stock.blue_potion+9);
  assert.equal(supplyStock(s.inventory,'windstep'),stock.windstep+6);
  assert.match(command(s,{type:'tavern-dismiss',id:c.id}),/not resting/);
  assert.deepEqual(s.inventory.gearItems.filter(i=>i.uid===modern.uid),[modern]);
  assert.deepEqual(roundtrip(s).inventory.gearItems.find(i=>i.uid===modern.uid),modern);
});

test('dismiss checks every shared supply before making any change',()=>{
  const s=createGame(707),[c]=s.characters;
  s.milestones.expeditionStep=3;
  c.gear.weapon={uid:'kept-gear',itemId:'knife',refine:10,saleLocked:true,affixes:[],cards:[]};
  c.travelPack={red_potion:1,blue_potion:4};
  setSupplyStock(s.inventory,'blue_potion',SUPPLY_STOCK_LIMIT-1);
  assert.equal(command(s,{type:'tavern-store',id:c.id}),null);
  const before=structuredClone(s);
  assert.match(command(s,{type:'tavern-dismiss',id:c.id}),/Make room in shared stock/);
  assert.deepEqual(s,before);
});

test('character IDs stay unique across the active roster and Tavern guests', () => {
  const s = roster5(createGame(14));
  assert.equal(command(s, {type: 'tavern-store', id: 'c1'}), null);
  assert.equal(command(s, {type: 'tavern-store', id: 'c2'}), null);
  assert.equal(command(s, {type: 'recruit', name: 'Sixth'}), null);
  assert.equal(s.characters.at(-1).id, 'c6');
  assert.equal(command(s, {type: 'tavern-store', id: 'c3'}), null);
  assert.equal(command(s, {type: 'recruit', name: 'Seventh'}), null);
  assert.equal(s.characters.at(-1).id, 'c7');
  const ids = [...s.characters, ...s.tavern.guests].map(c => c.id);
  assert.equal(new Set(ids).size, ids.length);
  const back = roundtrip(s);
  const backIds = [...back.characters, ...back.tavern.guests].map(c => c.id);
  assert.equal(new Set(backIds).size, backIds.length);
  assert.ok(backIds.includes('c7'));
  assert.ok(backIds.includes('c1')); // stored hero survives the round trip
});

test('protocol vocabulary matches the wire contract', () => {
  assert.equal(TAVERN_ROW_PREFIX, 'rt-card-vT:');
  assert.equal(TAVERN_ROW_PREFIX.length, 11); // fixed width keeps envelope slicing aligned
  assert.equal(TAVERN_STATE_VERSION, 2);
  assert.equal(TAVERN_GUEST_LIMIT, 10);
  assert.ok(hasTavernPrefix(TAVERN_ROW_PREFIX + '{}'));
  assert.equal(hasTavernPrefix('rt-card-v6:{}'), false);
  assert.equal(hasTavernState({tavern: {version: 1, guests: []}}), true);
  assert.equal(hasTavernState({}), false);
  assert.equal(hasTavernState({tavern: null}), false);
  assert.equal(validTavernState({version: 1, guests: []}), true);
  assert.equal(validTavernState({version: 2, guests: []}), false);
  assert.equal(validTavernState({version: 1, guests: {}}), false);
  assert.equal(validTavernState(null), false);
  assert.ok(TAVERN_RELOAD.startsWith('Reload'));
});

test('GM roster fill does not duplicate the IDs of guests',()=>{
  const s=createGame(704);
  assert.equal(command(s,{type:'tavern-store',id:'c1'}),null);
  assert.equal(command(s,{type:'gm',action:'roster',authorized:true}),null);
  assert.equal(s.characters.length,5);
  const restored=roundtrip(s);
  assert.equal(new Set([...restored.characters,...restored.tavern.guests].map(c=>c.id)).size,6);
});

test('a grandfathered full bag cannot lose a guest or make the next save unreadable',()=>{
  const s=createGame(715),[c]=s.characters;
  s.milestones.expeditionStep=3;
  c.gear.weapon={uid:'locked-veteran-gear',itemId:'knife',refine:10,saleLocked:true,affixes:[],cards:[]};
  s.inventory.gearItems=Array.from({length:10000},(_,i)=>({uid:'bag-old-'+i,itemId:'knife',refine:0,affixes:[]}));
  s.inventory.gear={knife:10000};
  assert.equal(command(s,{type:'tavern-store',id:c.id}),null);
  const loaded=roundtrip(s), before=structuredClone(loaded);
  assert.match(command(loaded,{type:'tavern-dismiss',id:c.id}),/Make room in the equipment bag/);
  assert.deepEqual(loaded,before);
  assert.equal(roundtrip(loaded).tavern.guests[0].gear.weapon.uid,c.gear.weapon.uid);
});

test('the two starters can rest, but early Dismiss cannot permanently block the expedition',()=>{
  for(const id of ['c1','c2']){
    const s=createGame(414);
    assert.equal(command(s,{type:'tavern-store',id}),null);
    const resting=roundtrip(s);
    assert.match(command(resting,{type:'tavern-dismiss',id}),/both starting adventurers/);
    assert.equal(command(resting,{type:'tavern-recall',id}),null);
    assert.equal(command(resting,{type:'tavern-store',id}),null);
    resting.milestones.expeditionStep=3;
    assert.equal(command(resting,{type:'tavern-dismiss',id}),null);
  }
});

test('rested endgame heroes use the same HP, SP and Job EXP wire units on every reload',()=>{
  for(const fill of [1,.37]){
    const s=createGame(3245),c=s.characters[0];
    Object.assign(c,{level:150,job:'thief',jobLevel:30});
    const threshold=jobNeed(c.jobLevel,c.job),historic=checkpointJobNeed(c.jobLevel,c.job);
    assert.notEqual(threshold,historic);
    c.jobExp=threshold/2;c.hp=stats(c).hp*fill;c.sp=stats(c).sp*fill;
    const same=loaded=>{
      assert.ok(Math.abs(loaded.hp-c.hp)<1e-6);
      assert.ok(Math.abs(loaded.sp-c.sp)<1e-6);
      assert.ok(Math.abs(loaded.jobExp-c.jobExp)<1e-6);
    };
    same(roundtrip(s).characters.find(x=>x.id===c.id));
    assert.equal(command(s,{type:'tavern-store',id:c.id}),null);
    let restored=s;
    for(let i=0;i<3;i++){
      const envelope=JSON.parse(encodeSave(restored,stamp));
      assert.ok(Math.abs(envelope.state.tavern.guests[0].jobExp-historic/2)<1e-6);
      restored=roundtrip(restored);
      same(restored.tavern.guests[0]);
    }
    assert.equal(command(restored,{type:'tavern-recall',id:c.id}),null);
    same(roundtrip(restored).characters.find(x=>x.id===c.id));
  }
});

test('five active adventurers deploy while all ten resting guests stay in the Hall',()=>{
 const state=roster5(createGame(925));
 for(let i=0;i<10;i++){
  const hero=state.characters.at(-1);
  assert.equal(command(state,{type:'tavern-store',id:hero.id}),null);
  assert.equal(command(state,{type:'recruit',name:'Replacement '+i}),null);
 }
 const copy=roundtrip(state);
 const active=copy.characters.map(c=>c.id), guests=copy.tavern.guests.map(c=>c.id);
 assert.equal(new Set([...active,...guests]).size,15);
 assert.notEqual(command(copy,{type:'deploy',ids:guests,mapId:'meadow'}),null);
 assert.equal(command(copy,{type:'deploy',ids:active,mapId:'meadow'}),null);
 assert.ok(copy.characters.every(c=>c.mapId==='meadow'));
 assert.ok(copy.tavern.guests.every(c=>c.mapId===null&&c.partyId===null));
});
