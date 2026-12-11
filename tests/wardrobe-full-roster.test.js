import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {JOBS,jobIsSelectable} from '../src/data.js';
import {createGame,command} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {FREE_ACCESSORIES,supportsWardrobeAccessory,accessoryLayerIds,transferredWardrobePiece} from '../src/wardrobe.js';
import {nativeTavernLookIndex} from '../src/tavern-native-look-catalog.js';
import exact from '../src/wardrobe-fit-transfers.json' with {type:'json'};
import fits from '../src/wardrobe-roster-fits.json' with {type:'json'};
const selected=Object.entries(JOBS).filter(([id])=>jobIsSelectable(id));
const items=Object.entries(FREE_ACCESSORIES).flatMap(([slot,pieces])=>Object.keys(pieces).map(name=>[slot,name]));
const four={Head:'fireRedGiant',Face:'babyGloomUnderneath',Mouth:'auraOfTornado',Back:'dragonWing'};
const parse=rel=>JSON.parse(readFileSync(new URL(rel,import.meta.url),'utf8'));
const assetIndex=parse('../public/assets/index.json');
const legacy={...parse('../public/assets/cosmetic-wardrobe/catalog.json').assets,...parse('../public/assets/cosmetic-wardrobe/extra-accessories-v1.json').assets};

test('every selectable job offers and reloads the full catalog on both models',()=>{
 assert.equal(items.length,98);
 assert.ok(selected.length>=57);
 for(const [job,{native}] of selected)for(const sex of ['m','f']){
  for(const [slot,name] of items)assert.equal(supportsWardrobeAccessory(native,slot,name),true,`${job}:${sex}:${slot}:${name}`);
  if(fits.calibrated.includes(native)||exact.jobs.includes(native)){
   const config=nativeTavernLookIndex[job+':'+sex];
   assert.deepEqual(new Set(config?.accessories),new Set(items.map(x=>x[1])));
  }
  const s=createGame(571),c=s.characters[0];Object.assign(c,{job,sex});
  const result=command(s,{type:'wardrobe-hair',ids:[c.id],appearance:{hairStyle:2,hairDye:0,accessories:four}});
  assert.equal(result,null,`${job}:${sex}`);
  const u=decodeSave(encodeSave(s)).state.characters[0];
  assert.deepEqual(u.appearance.accessories,four,`${job}:${sex}`);
  assert.equal(accessoryLayerIds(sex,u.appearance,native).length,4);
 }
});
test('the generated full-roster offsets have matching same-facing source actions and cover every frame',()=>{
 for(const n of fits.calibrated)for(const sex of ['m','f']){
  const target=assetIndex.classWardrobe[`base-${n}-${sex}`];
  assert.deepEqual(fits.pins[`base-${n}-${sex}`],[target.meta,target.image],`Regenerate fits for changed body ${n}:${sex}`);
  const body=parse('../public/assets/wardrobe/classes/'+target.meta);
  const source=Object.fromEntries(items.map(([slot,id])=>[id,parse('../public/assets/cosmetic-wardrobe/'+legacy[`piece-${id}-${sex}`].meta)]));
  for(const [route,action] of Object.entries(body.actions)){
   const data=fits.actors[`${n}:${sex}`][route];
   for(const slot of ['head','back']){
    const rows=data[slot==='head'?0:1];
    assert.equal(rows.length,action.frames.length);
    const display=rows.map((_,i)=>transferredWardrobePiece(n,sex,'piece-'+(slot==='head'?'halo':'wings')+'-'+sex,route,i));
    for(const [key,at,dx,dy,dz] of display){
     assert.equal(key.at(-1),route.at(-1));
     assert.ok(Number.isInteger(at)&&[dx,dy,dz].every(Number.isInteger));
    }
    for(const [type,id] of items)if((type==='Back')===(slot==='back'))
     for(const key of new Set(display.map(x=>x[0])))assert.ok(source[id].actions[key],`${n}:${sex}:${id}:${key}`);
   }
  }
 }
});
test('Tavern source assets load in every facing for all 98 accessories',()=>{
 const text=name=>readFileSync(new URL('../public/assets/tavern-37ce29448945/'+name,import.meta.url),'utf8');
 const i=text('native-look-index-v1.js');
 const map=JSON.parse(i.match(/globalThis\.ragnaTavernSelectedAssets=({[^\n]+});/)[1]);
 for(const sex of ['m','f'])for(const [,name] of items){
  const recovered=name==='blackThunder';
  const key=(recovered?'recovery:':'')+name+'-'+sex;
  assert.ok(map.items[key],key);
  const script=text(map.items[key]);
  const record=recovered?script.match(/const tracks=({[^\n]+});for\(const/)?.[1]:
   script.split('\n').find(line=>line.startsWith('globalThis.')&&line.includes('["'+name+'-'+sex+'"]={'))?.split(']={')[1];
  assert.ok(record,key);
  const asset=recovered?JSON.parse(record):JSON.parse(('{'+record).replace(/;\s*$/,''));
  if(recovered){
   const source=asset[name+'-'+sex]['guillotineCross:'+sex];
   for(const mode of ['idle','walk','sit'])assert.equal(source[mode].length,8,key+':'+mode);
  }else if(asset.phase){
   for(const mode of ['phase','seatPhase','walkPhase'])if(asset[mode])assert.equal(asset[mode].length,8,key+':'+mode);
  }else {
   const source=asset.actions['assassinCross:'+sex];
   for(const mode of ['idle','walk','sit'])assert.equal(source[mode].length,8,key+':'+mode);
  }
 }
});
