import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DYES,HAIRSTYLES,hairStylesFor,hairDyesFor,validHair,supportsHairVariant,hairLayerId,setWardrobeHair} from '../src/wardrobe.js';
import {expandedWardrobeLayer,expandedWardrobeModel,hasExpandedWardrobe} from '../src/expanded-wardrobe.js';
import proof from '../src/wardrobe-expanded.json' with {type:'json'};
import choices from '../src/wardrobe-hair-choices.json' with {type:'json'};

const BASE=[0,1,2,3,4,5,6,7,8,9,10,11,12,4008,4009,4010,4011,4012,4013];
const asset=(path)=>readFileSync(new URL('../public/assets/'+path,import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

test('both models have their own exact 20 style list across the 57 verified human jobs',()=>{
  const expanded=[...new Set(Object.keys(proof.bodies).map(key=>Number(key.split('-')[1])))];
  assert.equal(expanded.length,38);
  assert.equal(BASE.length+expanded.length,57);
  assert.equal(HAIRSTYLES.length,29);
  for(const native of [...BASE,...expanded])for(const sex of ['m','f']){
    const styles=hairStylesFor(native,sex);
    assert.equal(styles.length,20);
    for(const style of styles){
      const dyes=hairDyesFor(native,sex,style);
      assert.ok(dyes.length>=6&&dyes.length<=16);
      assert.equal(dyes.length,new Set(dyes).size);
      for(const dye of DYES)assert.equal(supportsHairVariant(native,sex,style,dye),true);
    }
  }
  for(const native of [4218,4308,-1])assert.deepEqual(hairStylesFor(native,'m'),[]);
  assert.ok(!hairStylesFor(0,'m').includes(4) && hairStylesFor(0,'f').includes(4));
  assert.ok(!hairStylesFor(0,'f').includes(7) && hairStylesFor(0,'m').includes(7));
});

test('saves retain legacy numeric hair IDs and accept exact duplicates but reject the other body’s hair',()=>{
  for(const sex of ['m','f']){
    const c={id:'c1',ownerId:'account',job:'rune',sex,hp:100,appearance:{hairStyle:24,hairDye:8}};
    const state={ownerId:'account',characters:[c]},native=4054;
    assert.ok(hasExpandedWardrobe(native));
    const apply=(hairStyle,hairDye)=>setWardrobeHair(state,{ids:['c1'],appearance:{hairStyle,hairDye}},()=>native);
    assert.ok(validHair(c.appearance));
    assert.equal(apply(24,8),null);
    assert.deepEqual(c.appearance,{hairStyle:24,hairDye:8});
    const modelSpecific=sex==='m'?7:4;
    assert.equal(apply(modelSpecific,8),null);
    assert.equal(c.appearance.hairStyle,modelSpecific);
    assert.match(apply(sex==='m'?4:7,8),/available hairstyle/);
    assert.equal(hairLayerId(sex,{hairStyle:sex==='m'?4:7,hairDye:0}),'hair-'+sex+'-2-0');
    for(const [style,dyes] of Object.entries(choices.baked[sex])){
      for(const dye of DYES.filter(id=>id<=8&&!dyes.includes(id))) {
        assert.equal(apply(Number(style),dye),null,'a hidden duplicate dye remains a valid saved ID');
        assert.equal(c.appearance.hairDye,dye);
      }
    }
  }
});

test('new routes carry exact donor file hashes and baked fits retain authored offsets',()=>{
  const catalog=JSON.parse(asset('cosmetic-hair/catalog.json'));
  assert.equal(Object.keys(catalog.assets).length,270);
  const validated=new Set();
  for(const r of Object.values(catalog.assets))for(const key of ['meta','image']){
    if(validated.has(r[key]))continue;
    const bytes=asset('cosmetic-hair/'+r[key]);validated.add(r[key]);
    assert.equal(bytes.length,r[key+'Bytes']);assert.equal(sha(bytes),r[key+'Sha256']);
  }
  for(const sex of ['m','f']){
    const descriptor=choices.expandedAssets[sex];
    const m=JSON.parse(asset('cosmetic-hair/'+descriptor.fit));
    const atlas=asset('cosmetic-hair/'+m.atlas);
    assert.equal(sha(atlas),m.sha256);
    assert.equal(m.bytes,atlas.length);
    const key=Object.keys(proof.bodies).find(id=>id.endsWith('-'+sex));
    const [meta,image]=proof.bodies[key],job=Number(key.split('-')[1]);
    const metadata=JSON.parse(asset('wardrobe/classes/'+meta));
    metadata.poses=metadata.poses.map(pose=>pose.map(index=>metadata.layers[index]));
    const id='hair-'+sex+'-'+(sex==='f'?4:7)+'-8';
    const sample=expandedWardrobeModel(id);
    for(const [route,info] of Object.entries(metadata.actions)){
      for(const [frame,bodyIndex] of info.frames.slice(0,route.startsWith('idle')?1:info.frames.length).entries()){
        const original=metadata.poses[bodyIndex].find(l=>l[7]==='head');
        const expected=m.poses[m.variants[sample.style][route][frame]];
        const result=expandedWardrobeLayer({job,sex,record:{meta,image},body:{metadata},route,frame,bodyIndex,look:{id,atlas,model:m}});
        assert.deepEqual(result.layer.slice(4,6),[original[4]+expected[4],original[5]+expected[5]]);
      }
    }
  }
});
