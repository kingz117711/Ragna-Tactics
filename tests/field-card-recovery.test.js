import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {resolveFieldCardRecovery} from '../src/field-card-recovery.js';
const nonce=randomUUID(),different=randomUUID(), expectedCheckpoint=100;
const marker={kind:'field-card-award',nonce,expectedCheckpoint};
const read=(checkpoint,id,prior=100,receiptCheckpoint=101)=>({checkpoint,envelope:{state:{inventory:{stagedFieldReceipt:{nonce:id,previousCheckpoint:prior,checkpoint:receiptCheckpoint}}}}});
test('only the exact persisted nonce and checkpoint prove the returned award',()=>{
 assert.equal(resolveFieldCardRecovery(marker,read(101,nonce)),'committed');
 assert.equal(resolveFieldCardRecovery(marker,read(101,different)),'unresolved');
 assert.equal(resolveFieldCardRecovery(marker,read(101,nonce,99)),'unresolved');
 assert.equal(resolveFieldCardRecovery(marker,read(102,nonce)),'committed-advanced');
 assert.equal(resolveFieldCardRecovery(marker,read(99,nonce)),'unresolved');
});
test('no write and invalid intent never prove an award',()=>{
 assert.equal(resolveFieldCardRecovery(marker,{checkpoint:100}),'not-written');
 assert.equal(resolveFieldCardRecovery(marker,null),'unresolved');
 assert.equal(resolveFieldCardRecovery({...marker,nonce:'n/a'},read(101,nonce)),'unresolved');
});

test('reopening during an ambiguous request preserves the pending intent',()=>{
 const intent={...marker,issuedAt:1000};
 assert.equal(resolveFieldCardRecovery(intent,{checkpoint:100},{reopen:true,now:2000}),'unresolved');
 assert.equal(resolveFieldCardRecovery(intent,{checkpoint:100},{reopen:true,now:24000}),'not-written');
 assert.equal(resolveFieldCardRecovery(intent,read(101,nonce),{reopen:true,now:2000}),'committed');
});
