import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import {COSTUME_COLLECTION as list,costumeById as pick,costumeReference,costumeSlotText,accessoryPose} from '../src/costume-collection.js';
import {FREE_ACCESSORIES} from '../src/wardrobe.js';
import {wardrobeMarkup} from '../src/wardrobe-ui.js';
test('all 49 approved wearable costumes are unique and have one legal slot',()=>{
 assert.equal(list.length,49);
 assert.equal(new Set(list.map(x=>x.id)).size,49);
 assert.ok(list.every(x=>x.slots.length===1&&x.slots[0] in FREE_ACCESSORIES));
});
test('multi-position source costumes use one primary Tactics slot',()=>{
 assert.equal(costumeSlotText(pick(31205)),'Head');
 assert.deepEqual(pick(31118).slots,['Face']);
 assert.deepEqual(pick(410201).slots,['Back']);
 assert.deepEqual(pick(31978).slots,['Head']);
 assert.deepEqual(pick(440018).slots,['Head']);
 assert.deepEqual(pick(19598).slots,['Head']);
 assert.deepEqual(pick(420152).slots,['Mouth']);
 assert.deepEqual(pick(480469).slots,['Mouth']);
});
test('all reference links use the source, not a dummy sprite',()=>{
 assert.equal(new URL(costumeReference(pick(410201),7,'f')).searchParams.get('garment'),'410201');
 assert.equal(new URL(costumeReference(pick(31978),7,'m')).searchParams.get('top'),'31978');
 assert.match(costumeReference(pick(400149),7,'m'),/\/database\/item\/400149$/);
 assert.equal(costumeReference({},7,'m'),'');
});
test('all 49 selections are wearable and the three unavailable originals are removed',()=>{
 for (const id of [480205,410363,410686]) assert.equal(pick(id),null);
 assert.ok(list.every(x=>Object.hasOwn(FREE_ACCESSORIES[x.slots[0]],x.equippedKey)));
 assert.ok(FREE_ACCESSORIES.Back[pick(20541).equippedKey]);
 assert.ok(FREE_ACCESSORIES.Face[pick(400149).equippedKey]);
 const markup=wardrobeMarkup([{id:1,name:'Novice'}]);
 assert.doesNotMatch(markup,/data-costume-grid|data-piece-reference/);
});

test('independent cosmetic effects continue while the actor pose is still',()=>{
 const a={delay:20,frames:[9,11,14]};
 assert.equal(accessoryPose({clock:'independent'},a,0,25),11);
 assert.equal(accessoryPose({clock:'independent'},a,0,125),9);
 assert.equal(accessoryPose({},a,1,125),11);
 assert.equal(accessoryPose({},a,8,25),14);
 assert.equal(accessoryPose({clock:'independent'},null,0,20),null);
});

test('reviewed independent idle tracks stay on one facing without freezing genuine effects',()=>{
 const frames=Array.from({length:24},(_,i)=>i);
 const meta={clock:'independent',phaseTracks:[[100,frames]]};
 const a={framesByHost:[0]};
 for (const name of ['blackHandOfDestiny','blackRabbitHeadband','fireRedGiant',
   'babyGloomUnderneath','crowTenguMask','charlestonAntenna','auraOfWisdom','servantsOfMorocc']) {
  for(let step=0;step<72;step++)
   assert.equal(accessoryPose(meta,a,0,step*100,{name,direction:0}),step%8,name);
 }
 assert.equal(accessoryPose(meta,a,0,750,{name:'servantsOfMorocc',direction:2}),0);
 assert.equal(accessoryPose(meta,a,0,1700,{name:'unknownNewEffect',direction:0}),17);
 const walk={clock:'independent',phaseTracks:[[80,[20,21,22,23,24,25,26,27]]]};
 assert.equal(accessoryPose(walk,a,0,560,{name:'fireRedGiant',direction:3}),27);
 const long={clock:'independent',phaseTracks:[[100,Array.from({length:48},(_,i)=>i)]]};
 assert.equal(accessoryPose(long,a,0,1700,{name:'violetStarlight',direction:0}),1);
});

test('Tavern uses one idle and seated cycle from the fitted accessory data',()=>{
 const read=(name)=>readFileSync(new URL('../public/assets/tavern-37ce29448945/'+name,import.meta.url),'utf8');
 let clock=0;
 const runtime={
  performance:{now:()=>clock},
  Image:class {complete=true;naturalWidth=500},
 };
 runInNewContext(read('tavern-accessory-render-v2.js'),runtime);
 for (const id of [20247,20068,31978,410289,20430,20399,20318,31395]){
  const name=pick(id).equippedKey;
  runInNewContext(read('tavern-costume-'+id+'.js'),runtime);
  const fitted=runtime.tavernFittedCostumes[name];
  runtime.tavernAccessoryBank={bodyPins:fitted.bodyPins,stockHeads:{m:{}}};
  const key='novice:m', selected={data:{sha256:fitted.bodyPins[key]}};
  for (const row of [0,1,2]){
   for (const face of [0,1]){
    const track=fitted.pieces['m:'+name].actors[key][row*8+face];
    const [delay,frames]=fitted.phaseTracks[track];
    assert.equal(frames.length,24);
    clock=9*delay;
    const result=runtime.tavernAccessories(selected,key,{sex:'m',accessories:[name]},face,row,()=>{});
    const frame=name==='servantsOfMorocc'&&face!==0?0:1;
    assert.equal(result.cacheKey,name+':'+frames[frame]);
   }
  }
 }
});
