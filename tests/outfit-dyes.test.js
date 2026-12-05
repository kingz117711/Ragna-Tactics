import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JOBS} from '../src/data.js';
import {createGame,command,stats} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {OUTFIT_DYES,outfitDye,outfitPalette,recolourOutfitPixels,supportsOutfitDye,loadOutfitDyes} from '../src/outfit-dyes.js';
import manifest from '../public/assets/index.json' with {type:'json'};
const jobs=Object.keys(JOBS).filter(job=>JOBS[job].family!=='doram');
test('all playable classes have exact material palettes for both bodies',async()=>{
 await loadOutfitDyes();
 assert.equal(jobs.length,57);assert.deepEqual(OUTFIT_DYES.map(d=>d[0]),[0,1,6,8,9,10,110,11,12,15]);
 for (const j of jobs) for(const sex of 'mf'){
   const n=JOBS[j].native,key='base-'+n+'-'+sex;
   assert.ok(supportsOutfitDye(n),j);
   const pin=(manifest.wardrobe[key]||manifest.classWardrobe[key])?.image;
   for(const [dye] of OUTFIT_DYES.slice(1))assert.ok(outfitPalette(n,sex,pin,dye)?.size>0,j+' '+sex);
   assert.equal(outfitPalette(n,sex,'other.png',110),null);
 }
});
test('both charcoal dyes save separately and preserve combat stats and cost',()=>{
 for(const job of ['novice','thief','runeKnight','rebel','soulReaper'].filter(id=>jobs.includes(id))){
  const s=createGame(73),c=s.characters[0];c.job=job;const before=stats(c),cost=s.inventory.zeny;
  for(const dye of [10,110,11]){
   assert.equal(command(s,{type:'wardrobe-hair',ids:[c.id],appearance:{hairStyle:2,hairDye:0,outfitDye:dye}}),null);
   assert.equal(outfitDye(decodeSave(encodeSave(s)).state.characters[0].appearance,JOBS[job].native),dye);
   assert.deepEqual(stats(c),before);assert.equal(s.inventory.zeny,cost);
  }
 }
});
test('dye layer remaps RGB, never alpha or unrelated colour',()=>{
 const pix=Uint8ClampedArray.of(1,2,3,80,4,5,6,91,1,2,3,0);
 recolourOutfitPixels(pix,new Map([[0x010203,0x112233]]));
 assert.deepEqual([...pix],[17,34,51,80,4,5,6,91,1,2,3,0]);
});
