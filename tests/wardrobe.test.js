import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,stats} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {savedProgressKey} from '../src/cloud-save-progress.js';
import {FREE_ACCESSORIES,supportsWardrobe,supportsWardrobeAccessories} from '../src/wardrobe.js';
import {expandedWardrobeLayer} from '../src/expanded-wardrobe.js';
import proof from '../src/wardrobe-expanded.json' with {type:'json'};
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const change=(s,c,appearance)=>command(s,{type:'wardrobe-hair',ids:[c.id],appearance});
test('hair changes save per adventurer and leave stats and gear unchanged',()=>{
 const s=createGame(71),[c,other]=s.characters;
 const previous=JSON.stringify(stats(c)),gear=JSON.stringify(c.gear),saved=savedProgressKey(s);
 assert.equal(change(s,c,{hairStyle:12,hairDye:3}),null);
 assert.deepEqual(c.appearance,{hairStyle:12,hairDye:3});
 assert.equal(JSON.stringify(c.gear),gear);
 assert.equal(JSON.stringify(stats(c)),previous);
 assert.notEqual(savedProgressKey(s),saved);
 assert.equal(other.appearance,undefined);
 const roundTrip=decodeSave(encodeSave(s)).state;
 assert.deepEqual(roundTrip.characters[0].appearance,c.appearance);
 assert.equal(change(s,c,{hairStyle:2,hairDye:0}),null);
 assert.equal(c.appearance,undefined);
});
test('invalid cosmetics cannot alter slots, sexes, or unsupported class routes',()=>{
 const s=createGame(12),c=s.characters[0];
 for(const appearance of [{hairStyle:999,hairDye:0},{hairStyle:2,hairDye:21},{hairStyle:2,hairDye:9},{hairStyle:5,hairDye:1,headwear:'halo'},{hairStyle:5,hairDye:1,sex:'f'}])assert.ok(change(s,c,appearance));
 assert.equal(c.appearance,undefined);
 assert.equal(supportsWardrobe(0),true);
 assert.equal(supportsWardrobe(4054),true);
 assert.equal(supportsWardrobe(4218),false);
 c.job='novice';
 for(const mapId of ['meadow',null]){
  c.mapId=mapId;c.hp=0;
  assert.match(change(s,c,{hairStyle:5,hairDye:1}),mapId?/field/:/Camp/);
  assert.equal(c.appearance,undefined);
 }
});
test('field wardrobe saves fitted looks without redeploying or changing the adventurer’s combat',()=>{
 const s=createGame(72),[c,other]=s.characters;
 assert.equal(command(s,{type:'deploy',ids:[c.id,other.id],mapId:'meadow'}),null);
 const before=structuredClone(c),beforeStats=stats(c),beforeGear=structuredClone(s.inventory);
 const appearance={hairStyle:5,hairDye:1,accessories:{Head:'halo'}};
 assert.equal(change(s,c,appearance),null);
 assert.deepEqual(c.appearance,appearance);
 const {appearance:_,...rest}=c;
 assert.deepEqual(rest,before);
 assert.deepEqual(stats(c),beforeStats);
 assert.deepEqual(s.inventory,beforeGear);
 assert.equal(other.appearance,undefined);
 const saved=decodeSave(encodeSave(s)).state.characters.find(x=>x.id===c.id);
 assert.equal(saved.mapId,'meadow');
 assert.deepEqual(saved.appearance,appearance);
 assert.match(change(s,c,{...appearance,accessories:{Head:'wings'}}),/slot/);
 assert.deepEqual(c.appearance,appearance);
});
test('old saves gain no extra cosmetic data; invalid optional data cannot break a save',()=>{
 const s=createGame(5);
 assert.equal(decodeSave(encodeSave(s)).state.characters[0].appearance,undefined);
 s.characters[0].appearance={hairStyle:999,hairDye:-1};
 assert.equal(decodeSave(encodeSave(s)).state.characters[0].appearance,undefined);
 s.characters[0].appearance={hairStyle:5,hairDye:1,headwear:'halo',owned:['halo']};
 assert.deepEqual(decodeSave(encodeSave(s)).state.characters[0].appearance,{hairStyle:5,hairDye:1});
});

test('expanded native presets all keep class-specific layers and human-only coverage',()=>{
 const index=JSON.parse(readFileSync(new URL('../public/assets/index.json',import.meta.url)));
 assert.equal(Object.keys(proof.bodies).length,76);
 assert.equal(proof.verifiedFrames,16048);
 for(const id of [4218,4308])assert.equal(supportsWardrobe(id),false);
 for(const sex of ['m','f']){
  const m=proof.models[sex];
  assert.equal(Object.keys(m.variants).length,44);
  const atlas=readFileSync(new URL('../public/assets/cosmetic-wardrobe/'+m.atlas,import.meta.url));
  assert.equal(atlas.length,m.bytes);
  assert.equal(createHash('sha256').update(atlas).digest('hex'),m.sha256);
 }
 for(const [key,[metaFile,image]] of Object.entries(proof.bodies)){
  const [,native,sex]=key.split('-'), job=Number(native), record=index.classWardrobe[key];
  assert.equal(supportsWardrobe(job),true);
  // Guillotine Cross and Ranger have verified expanded head accessory routes.
  assert.equal(supportsWardrobeAccessories(job),job===4059||job===4056);
  assert.deepEqual([record.meta,record.image],[metaFile,image]);
  const metadata=JSON.parse(readFileSync(new URL('../public/assets/wardrobe/classes/'+metaFile,import.meta.url)));
  metadata.poses=metadata.poses.map(ids=>ids.map(id=>metadata.layers[id]));
  const body={metadata};
  for(const [route,action] of Object.entries(metadata.actions)){
   const shown=route.startsWith('idle')?action.frames.slice(0,1):action.frames;
   shown.forEach((bodyIndex,frame)=>{
    const look={id:'hair-'+sex+'-24-7',atlas:{}};
    const layer=expandedWardrobeLayer({job,sex,record,body,route,frame,bodyIndex,look});
    assert.ok(layer,`${key}/${route}/${frame}`);
    assert.equal(layer.layer[6],body.metadata.poses[bodyIndex].find(l=>l[7]==='head')[6]);
    assert.equal(layer.layer[7],'head');
   });
  }
 }
});
test('only a validated overlay can replace a baked head; hair saves but never change combat',()=>{
 const s=createGame(2), c=s.characters[0]; c.job='runeKnight';
 const pre=JSON.stringify(stats(c));
 assert.equal(change(s,c,{hairStyle:24,hairDye:7}),null);
 assert.equal(JSON.stringify(stats(c)),pre);
 assert.deepEqual(decodeSave(encodeSave(s)).state.characters[0].appearance,c.appearance);
 const args={job:4054,sex:'m',record:{meta:'changed',image:'changed'},body:{metadata:{headBaked:true}},route:'idle0',frame:0,bodyIndex:0,look:{id:'hair-m-24-7',atlas:{}}};
 assert.equal(expandedWardrobeLayer(args),null);
 args.record={meta:proof.bodies['base-4054-m'][0],image:proof.bodies['base-4054-m'][1]}; args.look={id:'hair-f-24-7'};
 assert.equal(expandedWardrobeLayer(args),null);
});

test('free accessories save, clear, and never change money, gear or stats',()=>{
 const s=createGame(71),[c,other]=s.characters;
 const before=[s.zeny,JSON.stringify(stats(c)),JSON.stringify(c.gear)];
 assert.equal(change(s,c,{hairStyle:2,hairDye:0,accessories:{Head:'halo',Back:'wings'}}),null);
 assert.deepEqual(c.appearance,{hairStyle:2,hairDye:0,accessories:{Head:'halo',Back:'wings'}});
 assert.deepEqual([s.zeny,JSON.stringify(stats(c)),JSON.stringify(c.gear)],before);
 assert.equal(other.appearance,undefined);
 const d=decodeSave(encodeSave(s)).state;
 assert.deepEqual(d.characters[0].appearance,c.appearance);
 assert.match(change(s,c,{hairStyle:2,hairDye:0,accessories:{Head:'wings'}}),/slot/);
 assert.match(change(s,c,{hairStyle:2,hairDye:0,accessories:{Head:'halo',paid:true}}),/slot/);
 assert.equal(change(s,c,{hairStyle:2,hairDye:0,accessories:{}}),null);
 assert.equal(c.appearance,undefined);
 c.job='runeKnight';
 assert.match(change(s,c,{hairStyle:2,hairDye:0,accessories:{Head:'halo'}}),/not fitted/);
});

test('optional donor accessories retain their hashes, fit the supported slots, and stay cosmetic',()=>{
 const read=path=>readFileSync(new URL('../public/assets/cosmetic-wardrobe/'+path,import.meta.url));
 const core=JSON.parse(read('catalog.json')).assets, extra=JSON.parse(read('extra-accessories-v1.json')).assets;
 const equipKeys=Object.values(FREE_ACCESSORIES).flatMap(items=>Object.keys(items));
 assert.equal(new Set(equipKeys).size,equipKeys.length,'each cosmetic has one primary slot');
 const expected=new Set(equipKeys.flatMap(id=>['m','f'].map(sex=>'piece-'+id+'-'+sex)));
 const declared=new Set([...Object.keys(core).filter(key=>key.startsWith('piece-')),...Object.keys(extra)]);
 assert.deepEqual(declared,expected,'both model assets for every offered piece and no unregistered records');
 for(const key of Object.keys(extra))assert.ok(!Object.hasOwn(core,key),key);
 const all={...core,...extra}, verified=new Set();
 const state=createGame(22),c=state.characters[0],before=stats(c);
 for(const [slot,items] of Object.entries(FREE_ACCESSORIES))for(const id of Object.keys(items)){
  for(const sex of ['m','f']){
   const key='piece-'+id+'-'+sex, rec=all[key];
   assert.ok(rec,key);
   for(const kind of ['meta','image']){
    if(!verified.has(rec[kind])){
     const raw=read(rec[kind]);
     assert.equal(raw.length,rec[kind+'Bytes']);
     assert.equal(createHash('sha256').update(raw).digest('hex'),rec[kind+'Sha256']);
     verified.add(rec[kind]);
    }
   }
  }
  assert.equal(change(state,c,{hairStyle:2,hairDye:0,accessories:{[slot]:id}}),null);
  assert.deepEqual(c.appearance.accessories,{[slot]:id});
 }
 assert.deepEqual(stats(c),before);
});
