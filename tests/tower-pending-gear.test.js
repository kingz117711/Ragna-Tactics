import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Miniflare} from 'miniflare';
import {createGame} from '../src/sim.js';
import {admitTowerReceiptAttempt,settleTowerClear} from '../cloudflare/tower/receipt.js';
import {claimTowerPendingGear,grantPendingTowerGear} from '../cloudflare/tower/pending-gear.js';
import {towerWeek} from '../src/challenger-tower/plan.js';

test('a Tower pending drop keeps exact affixes, survives retries, and credits only the owner once',async()=>{
  const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("test only")}}',d1Databases:{DB:'tower-pending'}});
  try{
    const db=await mf.getD1Database('DB');
    const ddl=['../cloudflare/schema.sql','../cloudflare/tower/schema.sql','../cloudflare/tower/pending-gear.sql']
      .flatMap(f=>readFileSync(new URL(f,import.meta.url),'utf8').replace(/^--[^\n]*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean));
    await db.batch(ddl.map(x=>db.prepare(x)));
    const source=createGame(7),owner=10,attemptId='pending',floor=1,at=Date.parse('2026-12-14T00:01:00Z');
    await db.batch([
      db.prepare('INSERT INTO users(id,username,password_hash,salt,created_at) VALUES(10,?,?,?,1)').bind('fixture','fake','fake'),
      db.prepare('INSERT INTO saves(user_id,slot,envelope,saved_at,updated_at) VALUES(10,1,?,100,1)').bind(JSON.stringify(source))
    ]);
    const row=()=>db.prepare('SELECT envelope,saved_at,updated_at FROM saves WHERE user_id=10 AND slot=1').first();
    assert.equal((await admitTowerReceiptAttempt(db,{owner,attemptId,mode:'regular',runWeek:towerWeek(at),startFloor:1,expectedCheckpoint:1})).ok,true);
    const item={type:'gear',itemId:'knife',affixes:[{stat:'atk',value:3}]};
    const settled=await settleTowerClear(db,{owner,attemptId,floor,clearId:'clear-1',clearTimeMs:at,expectedCheckpoint:1,
      buildSave:({envelope,savedAt})=>({envelope,savedAt:savedAt+1,pending:[item]})});
    assert.equal(settled.ok,true);
    const buildSave=({envelope,savedAt},grant)=>{
      assert.deepEqual(grant,item);
      const next=grantPendingTowerGear(JSON.parse(envelope),grant);
      return {envelope:JSON.stringify(next.state),savedAt:savedAt+1,uid:next.gear.uid};
    };
    const info={owner,attemptId,floor,itemIndex:0,expectedCheckpoint:2,buildSave};
    assert.equal((await claimTowerPendingGear(db,{...info,owner:99})).reason,'no-owned-clear-receipt');
    assert.equal((await claimTowerPendingGear(db,{...info,expectedCheckpoint:1})).reason,'save-changed');
    assert.equal((await claimTowerPendingGear(db,{...info,buildSave:()=>null})).reason,'bag-full-or-save-incompatible');
    const both=await Promise.all([claimTowerPendingGear(db,info),claimTowerPendingGear(db,info)]);
    assert.equal(both.filter(x=>x.ok&&!x.replayed).length,1);
    assert.equal(both.filter(x=>x.ok&&x.replayed).length,1);
    assert.deepEqual(both[0].receipt,both[1].receipt);
    const saved=await row(),items=JSON.parse(saved.envelope).inventory.gearItems;
    assert.equal(saved.updated_at,3);
    assert.equal(items.length,source.inventory.gearItems.length+1);
    assert.deepEqual(items.at(-1).affixes,item.affixes);
    assert.equal(items.at(-1).uid,both[0].receipt.uid);
    assert.deepEqual((await db.prepare('SELECT receipt FROM tower_payout_receipts WHERE owner=10').first()).receipt,JSON.stringify(settled.receipt));
  }finally{await mf.dispose();}
});
