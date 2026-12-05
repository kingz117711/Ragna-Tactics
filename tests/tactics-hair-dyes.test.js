import {test} from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,stats} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {supportsHairVariant,hairDyesFor,hairStylesFor,hairLayerId} from '../src/wardrobe.js';
import {expandedWardrobeModel} from '../src/expanded-wardrobe.js';
import {CUSTOM_HAIR_DYES,nativeHairSourceId,transformHairRgba,customHairPalette,recolourHairPixels} from '../src/tactics-hair-dyes.js';

test('seven selectable solid hair palettes preserve Classic IDs and match both fitted body paths',()=>{
 const ids=CUSTOM_HAIR_DYES.map(row=>row[0]);
 assert.deepEqual(ids,[14,15,16,17,18,19,20]);
 for(const job of [0,4054])for(const sex of ['m','f']){
  assert.equal(hairStylesFor(job,sex).length,20);
  for(const style of hairStylesFor(job,sex)){
   assert.deepEqual(hairDyesFor(job,sex,style).slice(-7),ids);
   for(const dye of ids){
    const id=hairLayerId(sex,{hairStyle:style,hairDye:dye});
    assert(supportsHairVariant(job,sex,style,dye));
    assert.match(nativeHairSourceId(id),new RegExp('^hair-'+sex+'-'+style+'-[0-8]$'));
    assert(customHairPalette(id).size>=3);
    if(job===4054)assert.deepEqual(expandedWardrobeModel(id),expandedWardrobeModel(nativeHairSourceId(id)));
   }
  }
  assert.deepEqual(hairDyesFor(job,sex,42).slice(0,8),[0,2,3,4,5,6,7,8]);
  assert(supportsHairVariant(job,sex,42,1),'previous duplicate IDs must still restore');
 }
 assert.deepEqual(hairDyesFor(4218,'m',42),[]);
 assert(!supportsHairVariant(4218,'m',42,9));
 assert(!supportsHairVariant(0,'bogus',42,9));
 assert(!supportsHairVariant(0,'f',7,9));
 assert(!supportsHairVariant(0,'f',42,21));
 assert(!supportsHairVariant(0,'f',42,9));
});

test('exact colour selector transforms only hair entries, preserves alpha and has seven distinct shade ramps',()=>{
 const src=0x8e596d8b;
 const colors=CUSTOM_HAIR_DYES.map(([id])=>transformHairRgba(src,id));
 assert.equal(new Set(colors).size,7);
 assert(colors.every(x=>(x&255)===(src&255)));
 assert.equal(transformHairRgba(src,4),src);
 assert.equal(transformHairRgba(0x8e596d00,17),0x8e596d00);
 for(const sex of ['m','f'])for(const style of hairStylesFor(0,sex)){
  const sets=CUSTOM_HAIR_DYES.map(([id])=>customHairPalette('hair-'+sex+'-'+style+'-'+id));
  assert.equal(new Set(sets.map(m=>JSON.stringify([...m]))).size,7);
  for(const [from,to] of sets[0]){
   let fixed=0xdeadbe;while(sets[0].has(fixed))fixed++;
   const pack=(color,alpha)=>[color>>>16,color>>>8&255,color&255,alpha];
   const arr=new Uint8ClampedArray([...pack(from,127),...pack(fixed,255),...pack(from,0)]);
   recolourHairPixels(arr,sets[0]);
   assert.deepEqual([...arr],[...pack(to,127),...pack(fixed,255),...pack(from,0)]);
  }
 }
 assert.equal(customHairPalette('hair-m-42-3'),null);
});

test('original dyes persist across save roundtrip on layered and baked classes without changing stats',()=>{
 for(const job of ['novice','runeKnight'])for(const sex of ['m','f'])for(const [newDye] of CUSTOM_HAIR_DYES){
  const state=createGame(23), c=state.characters[0];c.job=job;c.sex=sex;
  const oldStats=stats(c), oldGear=JSON.stringify(c.gear);
  const appearance={hairStyle:42,hairDye:newDye,outfitDye:1};
  assert.equal(command(state,{type:'wardrobe-hair',ids:[c.id],appearance}),null);
  assert.deepEqual(c.appearance,appearance);
  assert.deepEqual(stats(c),oldStats);assert.equal(JSON.stringify(c.gear),oldGear);
  assert.deepEqual(decodeSave(encodeSave(state)).state.characters[0].appearance,appearance);
 }
});

test('retired preview colours restore the hairstyle and other saved cosmetics',()=>{
 const state=createGame(24), c=state.characters[0];
 c.appearance={hairStyle:42,hairDye:11,outfitDye:1,accessories:{Head:'classicHat'}};
 assert.deepEqual(decodeSave(encodeSave(state)).state.characters[0].appearance,{...c.appearance,hairDye:0});
});
