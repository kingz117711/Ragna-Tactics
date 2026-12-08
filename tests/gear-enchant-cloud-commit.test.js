import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {GEAR_ENCHANT_ROW_PREFIX,commitGearEnchant} from '../cloudflare/gear-enchant-commit.js';
import {ENCHANT_MATERIAL as DUST} from '../src/gear-enchant-rules.js';

function store(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec('CREATE TABLE saves(user_id TEXT, slot INTEGER, envelope TEXT, saved_at INTEGER, updated_at INTEGER, PRIMARY KEY(user_id, slot))');
  const itemId='jormungand_2020';
  const plain={format:'ragna-tactics',savedAt:1,state:{characters:[],inventory:{materials:{[DUST]:10},gearItems:['a','b'].map(uid=>({uid,itemId,affixes:[],refine:10}))}}};
  sql.prepare('INSERT INTO saves VALUES (?,1,?,1,10)').run('owner',JSON.stringify(plain));
  const db={prepare:query=>({bind:(...args)=>({first:async()=>sql.prepare(query).get(...args)})})};
  const readEnvelope=raw=>JSON.parse(raw.startsWith(GEAR_ENCHANT_ROW_PREFIX)?raw.slice(GEAR_ENCHANT_ROW_PREFIX.length):raw);
  const row=()=>sql.prepare("SELECT * FROM saves WHERE user_id='owner' AND slot=1").get();
  const draws={normalIds:['force','focus','reserve'],normalDraws:[0,.4,.9],gateDraw:.01,pickDraw:.99,rankDraw:.99};
  const roll=(uid,extra={})=>commitGearEnchant(db,{ownerId:'owner',slot:1,now:10,checkpoint:10,readEnvelope,quoteRoll:()=>({cost:3,draws}),
    command:{action:'roll',uid,itemId,expectedSequence:0},...extra});
  return {db,itemId,readEnvelope,row,roll};
}

test('competing rolls on different copies can only spend the shared Dust once',async t=>{
  const {row,roll,readEnvelope}=store(t);
  const results=await Promise.all([roll('a'),roll('b')]);
  assert.equal(results.filter(r=>r.ok).length,1);
  assert.deepEqual(results.find(r=>!r.ok),{ok:false,status:409});
  const stored=row();
  assert.equal(stored.updated_at,11);
  assert.match(stored.envelope,/^rt-card-v7:/);
  const saved=readEnvelope(stored.envelope);
  assert.equal(saved.state.inventory.materials[DUST],7);
  const offers=saved.state.inventory.gearItems.flatMap(g=>g.enchant?[g.enchant.pending]:[]);
  assert.equal(offers.length,1);
  assert.deepEqual(offers[0].result.special,{id:'aether_surge',rank:4});
  assert.deepEqual(await roll('a'),{ok:false,status:409});
  assert.equal(row().envelope,stored.envelope);
});

test('settling the saved roll spends no more Dust; stale checkpoint and other owner cannot write',async t=>{
  const {db,readEnvelope,row,roll,itemId}=store(t);
  assert.deepEqual(await roll('a',{ownerId:'other'}),{ok:false,status:409});
  const first=await roll('a');
  const options={ownerId:'owner',slot:1,checkpoint:first.checkpoint,readEnvelope,now:11,
    command:{action:'settle',uid:'a',itemId,expectedSequence:1,accept:true}};
  const res=await commitGearEnchant(db,options);
  assert.equal(res.checkpoint,12);
  assert.equal(res.envelope.state.inventory.materials[DUST],7);
  assert.equal(res.envelope.state.inventory.gearItems[0].enchant.applied.special.rank,4);
  assert.deepEqual(await commitGearEnchant(db,options),{ok:false,status:409});
  assert.equal(row().updated_at,12);
});
