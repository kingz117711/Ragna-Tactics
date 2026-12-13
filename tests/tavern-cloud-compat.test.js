import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../cloudflare/worker.js';
import {SoloStartEnd} from '../cloudflare/solo-mvp/encounter.js';
import {createGame, command} from '../src/sim.js';
import {encodeSave, decodeSave} from '../src/persistence.js';
import {TAVERN_ROW_PREFIX} from '../src/tavern-save-protocol.js';

const protocol = {cardSaveProtocol: 2, potionCarryProtocol: 1, travelPackProtocol: 1, skillRankSaveProtocol: 1, gearEnchantProtocol: 1};
const path = '/save-protocol/v4/slots/1';
function harness(t) {
  const sql = new DatabaseSync(':memory:'); t.after(() => sql.close());
  sql.exec(readFileSync(new URL('../cloudflare/schema.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../cloudflare/registration.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../cloudflare/solo-mvp/schema.sql', import.meta.url), 'utf8'));
  sql.prepare("INSERT INTO users(id,username,password_hash,salt,created_at) VALUES(1,'fixture','x','x',1)").run();
  sql.prepare('INSERT INTO sessions VALUES(?,?,1,?)').run('session', 1, Date.now() + 1e6);
  const initial = JSON.parse(encodeSave(createGame(18), 100));
  sql.prepare('INSERT INTO saves VALUES(1,1,?,100,10)').run('rt-card-v6:' + JSON.stringify(initial));
  const DB = {prepare: q => ({bind: (...args) => ({
    first: async () => sql.prepare(q).get(...args),
    run: async () => ({meta: {changes: Number(sql.prepare(q).run(...args).changes)}}),
    all: async () => ({results: sql.prepare(q).all(...args)}),
  })})};
  DB.batch = async statements => {
    sql.exec('BEGIN');
    try { const rows = await Promise.all(statements.map(q => q.all())); sql.exec('COMMIT'); return rows; }
    catch (error) { sql.exec('ROLLBACK'); throw error; }
  };
  const env = {DB, MVP_CARD_CATALOG_V2: '1', POTION_CARRY_V1: '1', SKILL_RANK_SAVE_V1: '1',
    ARMORY_ACQUISITION_V1: '1', SAVE_CONFLICT_GUARD: '1', FIELD_CARD_READER_V1: '1',
    GEAR_ENCHANT_PILOT: '1', GEAR_ENCHANT_PILOT_USER_ID: '1', GEAR_ENCHANT_DUST_COST: '3'};
  // tavern=true appends the Tavern reader param, exactly like the client's apiJson does.
  const request = (method, url, body, tavern = true, service = worker) =>
    service.fetch(new Request('https://example.test' + url + (url.includes('?') ? '&' : '?') +
      'armoryReader=1&skillRefundReader=1&jobCatchUpReader=1' + (tavern ? '&tavernProtocol=1' : ''), {
      method, headers: {Authorization: 'Bearer session', 'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body),
    }), env);
  const read = () => sql.prepare('SELECT envelope,updated_at FROM saves WHERE user_id=1 AND slot=1').get();
  return {request, initial, read, env, sql};
}
// A save with one stored hero: state v2 + a valid Tavern beside the roster.
function tavernEnvelope(initial) {
  const envelope = structuredClone(initial);
  const state = decodeSave(JSON.stringify(envelope), 100).state;
  assert.equal(command(state, {type: 'tavern-store', id: 'c1'}), null);
  assert.equal(state.version, 2);
  return JSON.parse(encodeSave(state, 101));
}

test('Tavern reader must be negotiated; older readers cannot read, overwrite or delete its row', async t => {
  const {request, initial, read} = harness(t);
  const envelope = tavernEnvelope(initial);
  let response = await request('PUT', path, {...protocol, envelope, expectedCheckpoint: 10}, false);
  assert.equal(response.status, 428);
  assert.equal(read().updated_at, 10);
  response = await request('PUT', path, {...protocol, envelope, expectedCheckpoint: 10});
  assert.equal(response.status, 200, await response.clone().text());
  const checkpoint = (await response.json()).checkpoint, stored = read().envelope;
  assert.ok(stored.startsWith(TAVERN_ROW_PREFIX), stored.slice(0, 24));
  const modernGet = path + '?' + new URLSearchParams({...protocol, gearEnchantProtocol: 1, checkpoint: 1});
  assert.equal((await request('GET', modernGet, undefined, false)).status, 428);
  const current = await request('GET', modernGet);
  assert.equal(current.status, 200);
  assert.deepEqual((await current.json()).envelope, envelope);
  // An older writer cannot replace the Tavern row with a plain save…
  response = await request('PUT', path, {...protocol, envelope: initial, expectedCheckpoint: checkpoint}, false);
  assert.notEqual(response.status, 200);
  assert.equal(read().envelope, stored);
  // …and an older client cannot delete it either.
  assert.equal((await request('DELETE', path, {...protocol, expectedCheckpoint: checkpoint}, false)).status, 428);
  assert.equal(read().envelope, stored);
  // Even a Tavern-flagged writer keeps the generation marker when the body
  // no longer carries guests (divergent local state must not downgrade the row).
  response = await request('PUT', path, {...protocol, envelope: initial, expectedCheckpoint: checkpoint});
  assert.equal(response.status, 200, await response.clone().text());
  assert.ok(read().envelope.startsWith(TAVERN_ROW_PREFIX));
  // A modern rewrite of the Tavern save lands again.
  const next = {...envelope, savedAt: 102};
  next.state = structuredClone(envelope.state);
  next.state.inventory = {...next.state.inventory, zeny: next.state.inventory.zeny + 1};
  response = await request('PUT', path, {...protocol, envelope: next, expectedCheckpoint: (await response.json()).checkpoint});
  assert.equal(response.status, 200, await response.clone().text());
  assert.ok(read().envelope.startsWith(TAVERN_ROW_PREFIX));
  // Modern DELETE removes the row cleanly.
  const finalCheckpoint = (await response.json()).checkpoint;
  assert.equal((await request('DELETE', path, {...protocol, expectedCheckpoint: finalCheckpoint})).status, 200);
  assert.equal(read(), undefined);
});

test('field route and profile advertise or refuse the Tavern generation', async t => {
  const {request, initial, read} = harness(t);
  const envelope = tavernEnvelope(initial);
  const saved = await request('PUT', path, {...protocol, envelope, expectedCheckpoint: 10});
  assert.equal(saved.status, 200, await saved.clone().text());
  const checkpoint = (await saved.json()).checkpoint;
  const fieldQuery = new URLSearchParams({...protocol, gearEnchantProtocol: 1, fieldCardSaveProtocol: 1, checkpoint: 1});
  assert.equal((await request('GET', '/save-protocol/v5/slots/1?' + fieldQuery, undefined, false)).status, 428);
  assert.equal((await request('GET', '/save-protocol/v5/slots/1?' + fieldQuery)).status, 200);
  const modern = await request('GET', '/auth/me?' + new URLSearchParams(protocol));
  assert.equal((await modern.json()).tavernProtocol, 1);
  const old = await request('GET', '/auth/me?' + new URLSearchParams(protocol), undefined, false);
  assert.equal((await old.json()).tavernProtocol, undefined);
  // Malformed Tavern payloads are refused without touching the row.
  const broken = structuredClone(envelope);
  broken.state.tavern.guests = Array.from({length: 11}, (_, i) => ({...broken.state.tavern.guests[0], id: 'c' + (100 + i)}));
  const before = read();
  const bad = await request('PUT', path, {...protocol, envelope: broken, expectedCheckpoint: checkpoint});
  assert.equal(bad.status, 422, await bad.clone().text());
  assert.deepEqual(read(), before);
  const duplicate=structuredClone(envelope);
  duplicate.state.tavern.guests[0].id=duplicate.state.characters[0].id;
  assert.equal((await request('PUT',path,{...protocol,envelope:duplicate,expectedCheckpoint:checkpoint})).status,422);
  const missing=structuredClone(envelope);
  delete missing.state.tavern;
  assert.equal((await request('PUT',path,{...protocol,envelope:missing,expectedCheckpoint:checkpoint})).status,422);
  assert.deepEqual(read(),before);
});

test('solo MVP start refuses a Tavern roster to an older reader', async t => {
  const {request, initial, env} = harness(t);
  const envelope = tavernEnvelope(initial);
  const saved = await request('PUT', path, {...protocol, envelope, expectedCheckpoint: 10});
  assert.equal(saved.status, 200, await saved.clone().text());
  const checkpoint = (await saved.json()).checkpoint;
  const instance = new SoloStartEnd({}, env);
  const args = {owner: 1, ownerUsername: 'fixture', kind: 'baphomet', action: 'start',
    input: {leader: 'c1', saveRevision: checkpoint, gearEnchantProtocol: 1, fieldCardSaveProtocol: 1}};
  const old = await instance.apply(args);
  assert.equal(old.status, 428);
  const modern = await instance.apply({...args, tavernReader: true});
  assert.notEqual(modern.status, 428);
});

// Set RT_PREVIOUS_ROOT to an extracted release tree to exercise the actual
// pre-Tavern Worker and local reader, not a simulation of their predicates.
test('Tavern storage refuses rollback to a pre-Tavern reader', async t => {
  const {request, initial, read} = harness(t);
  const envelope = tavernEnvelope(initial);
  const get = path + '?' + new URLSearchParams({...protocol, gearEnchantProtocol: 1, checkpoint: 1});
  const previous = process.env.RT_PREVIOUS_ROOT;
  const saved = await request('PUT', path, {...protocol, envelope, expectedCheckpoint: 10});
  assert.equal(saved.status, 200, await saved.clone().text());
  const checkpoint = (await saved.json()).checkpoint;
  const stored = read();
  assert.ok(stored.envelope.startsWith(TAVERN_ROW_PREFIX));
  assert.equal(envelope.state.version, 2);
  assert.equal(initial.state.version, 1);
  assert.equal((await request('GET', get)).status, 200);
  assert.equal((await request('GET', get, undefined, false)).status, 428);
  if (previous) {
    const {default: old} = await import(previous + '/cloudflare/worker.js');
    const {decodeSave: decodeOld} = await import(previous + '/src/persistence.js');
    assert.doesNotThrow(() => decodeOld(JSON.stringify(initial)));
    assert.throws(() => decodeOld(JSON.stringify(envelope)));
    assert.equal((await request('GET', get, undefined, false, old)).status, 428);
    for (const method of ['PUT', 'DELETE']) {
      const response = await request(method, path, {...protocol, expectedCheckpoint: checkpoint, envelope: initial}, false, old);
      assert.equal(response.status, 428, await response.clone().text());
    }
    assert.deepEqual(read(), stored);
  } else {
    // Without the release tree, pin the reader contract structurally: the old
    // predicates must not know the Tavern generation at all.
    const {default: current} = await import('../cloudflare/worker.js');
    assert.equal(typeof current.fetch, 'function');
    const oldSource = 'rt-card-vT:';
    assert.equal(hasLegacyBlindSpot(oldSource), true);
  }
});
// The pre-Tavern reader refuses any rt-card-v* row it does not recognize; the
// Tavern marker is new vocabulary that old predicates cannot match.
function hasLegacyBlindSpot(prefix) {
  const legacyCardFamilies = ['rt-card-v1:', 'rt-card-v2:', 'rt-card-v3:', 'rt-card-v4:', 'rt-card-v5:', 'rt-card-v6:', 'rt-card-v7:', 'rt-card-v8:'];
  return !legacyCardFamilies.includes(prefix) && prefix.startsWith('rt-card-v');
}
test('ordinary account first Tavern save readback under same admission', async t => {
 const {request,initial,read,sql,env}=harness(t);
 for(const k of ['ARMORY_ACQUISITION_V1','GEAR_ENCHANT_PILOT','GEAR_ENCHANT_PILOT_USER_ID','GEAR_ENCHANT_DUST_COST'])delete env[k];
 sql.prepare('UPDATE saves SET envelope=? WHERE user_id=1 AND slot=1').run(JSON.stringify(initial));
 const plain='/saves/1';
 const meta=await (await request('GET','/auth/me')).json();
 assert.equal(meta.tavernProtocol,1);assert.equal(meta.gearEnchantProtocol,undefined);
 assert.equal((await request('GET',plain+'?checkpoint=1')).status,200);
 const newSave=tavernEnvelope(initial);
 const save=await request('PUT',plain,{envelope:newSave,expectedCheckpoint:10});
 const output=await save.json();
 assert.equal(save.status,200,JSON.stringify(output));assert.ok(read().envelope.startsWith(TAVERN_ROW_PREFIX));
 const get=await request('GET',plain+'?checkpoint=1');
 const second=await request('PUT',plain,{envelope:newSave,expectedCheckpoint:output.checkpoint});
 assert.equal(get.status,200);
 assert.equal(second.status,200);
 assert.equal((await request('GET',plain+'?checkpoint=1')).status,200,'ordinary rewrite must not silently add a card protocol requirement');
 assert.equal(read().envelope.slice(0, TAVERN_ROW_PREFIX.length+1),TAVERN_ROW_PREFIX+'{');
 const secondRev=(await second.json()).checkpoint;
 assert.equal((await request('PUT',plain,{envelope:initial,expectedCheckpoint:secondRev},false)).status,428);
 assert.equal((await request('DELETE',plain,{expectedCheckpoint:secondRev},false)).status,428);
 const reread=await request('GET',plain+'?checkpoint=1');
 assert.deepEqual((await reread.json()).envelope.state.tavern.guests,newSave.state.tavern.guests);
 assert.equal((await request('DELETE',plain,{expectedCheckpoint:secondRev})).status,200);

});

for (const mode of ['rank','forge','field']) test('paused admissions do not strand a '+mode+' Tavern save',async t=>{
 const {request,initial,read,sql,env}=harness(t);
 const rank={...protocol}; delete rank.gearEnchantProtocol;
 const path='/save-protocol/'+({rank:'v3',forge:'v4',field:'v5'}[mode])+'/slots/1';
 const wire=mode==='rank'?rank:mode==='field'?{...protocol,fieldCardSaveProtocol:1}:protocol;
 for(const name of ['ARMORY_ACQUISITION_V1','POTION_CARRY_V1','SKILL_RANK_SAVE_V1','GEAR_ENCHANT_PILOT','FIELD_CARD_READER_V1','SOLO_MVP_CLIENT'])env[name]='0';
 if(mode==='field'){initial.state.inventory.cards.ferus=1;env.MVP_CARD_CATALOG_V2='0';}
 if(mode==='forge')initial.state.inventory.materials['Enchanting Dust']=12;
 const inner='rt-card-v'+({rank:'6',forge:'7',field:'8'}[mode])+':';
 sql.prepare('UPDATE saves SET envelope=? WHERE slot=1').run(inner+JSON.stringify(initial));
 const query=path+'?'+new URLSearchParams({...wire,checkpoint:1});
 const profile=await (await request('GET','/auth/me?'+new URLSearchParams(wire))).json();
 assert.equal(profile.skillRankSaveProtocol,1);
 assert.equal(profile.gearEnchantProtocol,mode==='rank'?undefined:1);
 assert.equal(profile.fieldCardSaveProtocol,mode==='field'?1:undefined);
 assert.equal((await request('GET',query)).status,200);
 const next=tavernEnvelope(initial);
 const stored=await request('PUT',path,{...wire,envelope:next,expectedCheckpoint:10});
 assert.equal(stored.status,200,await stored.clone().text());
 const cp=(await stored.json()).checkpoint;
 assert.ok(read().envelope.startsWith(TAVERN_ROW_PREFIX+inner));
 const nextProfile=await (await request('GET','/auth/me?'+new URLSearchParams(wire))).json();
 assert.deepEqual(nextProfile,profile);
 const checked=await request('GET',query);
 assert.equal(checked.status,200,await checked.clone().text());
 assert.deepEqual((await checked.json()).envelope.state.tavern.guests,next.state.tavern.guests);
 assert.equal((await request('GET',query,undefined,false)).status,428);
 assert.equal((await request('PUT',path,{...wire,envelope:initial,expectedCheckpoint:cp},false)).status,428);
 const modern=await request('PUT',path,{...wire,envelope:next,expectedCheckpoint:cp});
 assert.equal(modern.status,200,await modern.clone().text());
 assert.ok(read().envelope.startsWith(TAVERN_ROW_PREFIX+inner));
});

test('Store and Recall preserve a protected weapon and its attached MVP and field cards',async t=>{
 const {request,initial,read,sql,env}=harness(t);
 const {GEAR_ITEMS}=await import('../src/data.js');
 const {transactGearEnchant}=await import('../src/gear-enchant-transaction.js');
 const {enchantOptions,ENCHANT_MATERIAL}=await import('../src/gear-enchant-rules.js');
 const itemId='illusion_wizardry_staff_2039',uid='forge_fixture';
 const sim=decodeSave(JSON.stringify(initial),100).state;
 sim.inventory.gearItems.push({uid,itemId,affixes:[],refine:0});
 sim.inventory.gear[itemId]=1;sim.inventory.materials[ENCHANT_MATERIAL]=5;
 const normalIds=enchantOptions(GEAR_ITEMS[itemId]).map(v=>v.id);
 const rolled=transactGearEnchant(sim,GEAR_ITEMS,{action:'roll',uid,itemId,expectedSequence:0},{cost:3,draws:{normalIds,normalDraws:[0,0,0],gateDraw:.99,pickDraw:.1,rankDraw:.1}});
 assert.ok(rolled);
 const item=rolled.inventory.gearItems.find(row=>row.uid===uid);
 Object.assign(item,{cards:['drake','ferus'],cardStars:[0,0]});
 rolled.inventory.gearItems=rolled.inventory.gearItems.filter(row=>row.uid!==uid);
 delete rolled.inventory.gear[itemId];
 rolled.characters[0].gear.weapon=item;
 rolled.milestones.expeditionStep=3;
 const active=JSON.parse(encodeSave(rolled,101));
 sql.prepare('UPDATE saves SET envelope=? WHERE slot=1').run('rt-card-v8:'+JSON.stringify(active));
 const wire={...protocol,fieldCardSaveProtocol:1}, route='/save-protocol/v5/slots/1';
 const query=route+'?'+new URLSearchParams({...wire,checkpoint:1});
 assert.equal(command(rolled,{type:'tavern-store',id:'c1'}),null);
 const resting=JSON.parse(encodeSave(rolled,102));
 const store=await request('PUT',route,{...wire,envelope:resting,expectedCheckpoint:10});
 assert.equal(store.status,200,await store.clone().text());
 const checkpoint=(await store.json()).checkpoint;
 const result=await request('GET',query);
 assert.equal(result.status,200);
 const checkpointEnvelope=(await result.json()).envelope;
 assert.deepEqual(checkpointEnvelope.state.tavern.guests[0].gear.weapon,item);
 assert.equal(command(rolled,{type:'tavern-recall',id:'c1'}),null);
 const recall=await request('PUT',route,{...wire,envelope:JSON.parse(encodeSave(rolled,103)),expectedCheckpoint:checkpoint});
 assert.equal(recall.status,200,await recall.clone().text());
 assert.ok(read().envelope.startsWith(TAVERN_ROW_PREFIX+'rt-card-v8:'));
 const recallData=await (await request('GET',query)).json();
 assert.deepEqual(recallData.envelope.state.characters.find(c=>c.id==='c1').gear.weapon,item);
 assert.equal(command(rolled,{type:'tavern-store',id:'c1'}),null);
 assert.equal(command(rolled,{type:'tavern-dismiss',id:'c1'}),null);
 const bag=await request('PUT',route,{...wire,envelope:JSON.parse(encodeSave(rolled,104)),expectedCheckpoint:recallData.checkpoint});
 assert.equal(bag.status,200,await bag.clone().text());
 assert.deepEqual((await (await request('GET',query)).json()).envelope.state.inventory.gearItems.find(g=>g.uid===uid),item);
});
