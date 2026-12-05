import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {costumeById} from '../src/costume-collection.js';
import {accessoryAppearance} from '../src/wardrobe.js';
import iconMap from '../src/wardrobe-picker-atlas.json' with {type:'json'};
const parts={"31118": ["assassinSkullMask", "Face", "Assassin Skull Mask"], "480361": ["fourSoulDualSwords", "Back", "Four Soul’s Dual Swords"], "480433": ["twinEdge", "Back", "Twin Edge"], "480581": ["samuraiTwinSword", "Back", "Samurai Twin Sword"], "480408": ["dragonWing", "Back", "Dragon Wing"], "20509": ["wingsOfUriel", "Back", "Wings of Uriel"]};
const a=new URL('../public/assets/cosmetic-wardrobe/',import.meta.url);
const t=new URL('../public/assets/tavern-37ce29448945/',import.meta.url);
const read=(root,name)=>readFileSync(new URL(name,root));
const js=(file,prefix)=>JSON.parse(read(t,file).toString().trim().slice(prefix.length,-1));
const sha=data=>createHash('sha256').update(data).digest('hex');
test('approved wearables occupy one slot and resolve to pinned exact user-facing art',()=>{
 const records=JSON.parse(read(a,'extra-accessories-v1.json')).assets;
 const pins=js('seated-hair-bank-v2.js','globalThis.tavernSeatedHairBank=').bodies;
 const iconSlots=new Set();
 for(const [id,[key,slot,name]] of Object.entries(parts)){
  const bank=js('tavern-costume-'+id+'.js','globalThis.tavernFittedCostumes??={};globalThis.tavernFittedCostumes.'+key+'=');
  const png=Buffer.from(bank.src.split(',')[1],'base64');
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
  const item=costumeById(Number(id));
  assert.deepEqual([item.slots,item.equippedKey,item.name],[[slot],key,name]);
  assert.deepEqual(accessoryAppearance({accessories:{[slot]:key}}),{[slot]:key});
  for(const sex of ['m','f']){
   const id='piece-'+key+'-'+sex, record=records[id], icon=iconMap.icons[id];
   assert.ok(Number.isInteger(icon) && icon>=0 && icon<iconMap.columns*iconMap.rows);
   assert.ok(!iconSlots.has(icon)); iconSlots.add(icon);
   const meta=read(a,record.meta),img=read(a,record.image);
   assert.equal(sha(meta),record.metaSha256);
   assert.equal(sha(img),record.imageSha256);
   assert.equal(Object.keys(JSON.parse(meta).actions).length,19*3*8);
   const room=bank.pieces[sex+':'+key].actors;
   assert.equal(Object.keys(room).length,13);
   for(const [actor,frames] of Object.entries(room)){
    assert.equal(bank.bodyPins[actor],pins[actor].pin);
    assert.ok(Object.keys(frames).length>0);
    for(const [frame,n] of Object.entries(frames)){
     assert.ok(Object.hasOwn(pins[actor].rows,frame));
     for(const [x,y,w,h] of bank.layers[n]) assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=width&&y+h<=height);
    }
   }
  }
 }
});
