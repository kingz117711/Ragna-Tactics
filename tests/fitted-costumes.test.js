import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {costumeById} from '../src/costume-collection.js';
import {accessoryAppearance} from '../src/wardrobe.js';

const a=new URL('../public/assets/cosmetic-wardrobe/',import.meta.url);
const read=(relative)=>readFileSync(new URL(relative,a));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const parts=[[19765,'angelWingEars','Face'],[19621,'evilWingEars','Face'],[19549,'majesticGoat','Head'],[19598,'wanderingWolfHelm','Head']];

test('four sourced sprites each have one slot, distinct native facing and both field body models',()=>{
 const records=JSON.parse(read('extra-accessories-v1.json')).assets;
 for(const [id,key,slot] of parts){
  const row=costumeById(id);
  assert.deepEqual(row.slots,[slot]);
  assert.equal(row.equippedKey,key);
  assert.deepEqual(accessoryAppearance({accessories:{[slot]:key}}),{[slot]:key});
  for(const sex of ['m','f']){
   const rec=records[`piece-${key}-${sex}`];
   const raw=read(rec.meta),png=read(rec.image);
   assert.equal(digest(raw),rec.metaSha256);
   assert.equal(digest(png),rec.imageSha256);
   const metadata=JSON.parse(raw);
   const routes=Object.keys(metadata.actions);
   // Three accessories now also include the approved Ranger native field
   // body. Its swing and aimed-shot tracks are separate from ordinary attacks.
   const expectedCount=19*3*8+(key==='majesticGoat'?0:4*8);
   assert.equal(routes.length,expectedCount);
   if(key!=='majesticGoat')for(const action of ['idle','walk','swing','aimed'])for(let i=0;i<8;i++)
    assert.ok(metadata.actions[`4059:${action}${i}`]?.frames.length,`${key} ${sex} Ranger ${action}${i}`);
   for(const route of routes)assert.ok(metadata.actions[route].frames.length);
   for(let i=0;i<8;i++)assert.ok(metadata.actions[`0:idle${i}`].frames[0]>0);
   assert.ok(new Set(Array.from({length:8},(_,i)=>metadata.actions[`0:idle${i}`].frames[0])).size>=7);
   for(const [x,y,w,h,dx,dy,,name] of metadata.layers){
    assert.equal(name,key);
    assert.ok(x>=0 && y>=0 && w>0 && h>0 && x+w<=metadata.width && y+h<=metadata.height);
    assert.ok(dx>=0 && dy>=0 && dx+w<=320 && dy+h<=280);
   }
  }
 }
 assert.deepEqual(accessoryAppearance({accessories:{Head:'wanderingWolfHelm',Face:'angelWingEars'}}),
  {Head:'wanderingWolfHelm',Face:'angelWingEars'});
});

test('seated, walk and idle frames are backed by the native room pins and shared sprite sheet',()=>{
 const url=new URL('../public/assets/tavern-37ce29448945/',import.meta.url);
 const get=(file,prefix)=>JSON.parse(readFileSync(new URL(file,url),'utf8').trim().slice(prefix.length,-1));
 const bank=get('tavern-selected-costumes-v1.js','globalThis.tavernSelectedCostumes=');
 const seat=get('seated-hair-bank-v2.js','globalThis.tavernSeatedHairBank=');
 const atlas=Buffer.from(bank.src.split(',')[1],'base64');
 assert.match(bank.src,/^data:image\/png;base64,/);
 assert.ok(atlas.length<30000);
 for(const [,name] of parts)for(const sex of ['m','f']){
  const entry=bank.pieces[sex+':'+name].actors;
  assert.equal(Object.keys(entry).length,13);
  for(const [key,draws] of Object.entries(entry)){
   assert.equal(bank.bodyPins[key],seat.bodies[key].pin);
   assert.equal(Object.keys(draws).length,112);
   for(const [frame,i] of Object.entries(draws)){
    assert.ok(Object.hasOwn(seat.bodies[key].rows,frame));
    assert.ok(bank.layers[i]?.length);
   }
  }
 }
});
