import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {COSTUME_COLLECTION,accessoryPose} from '../src/costume-collection.js';
import {tavernRoster} from '../src/tavern.js';
import {command,createGame,stats} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
const release={"410289": ["babyGloomUnderneath", "Face", "Baby Gloom Underneath"], "480059": ["archangelMovingWings", "Back", "Archangel Moving Wings"]};
const read=path=>readFileSync(new URL('../public/assets/'+path,import.meta.url));
const registry=JSON.parse(read('cosmetic-wardrobe/extra-accessories-v1.json'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const [number,[key,slot,label]] of Object.entries(release))test(label+' is registered with original paired, hashed layers and one slot in field and Tavern',()=>{
 const row=COSTUME_COLLECTION.find(e=>e.id===Number(number));
 assert.deepEqual([row.equippedKey,row.slots],[key,[slot]]);
 const rawBank=read('tavern-37ce29448945/tavern-costume-'+number+'.js').toString();
 const bank=JSON.parse(rawBank.slice(rawBank.indexOf('.'+key+'=')+key.length+2,-1));
 for(const sex of ['m','f']){
  const entry=registry.assets['piece-'+key+'-'+sex];
  for(const kind of ['meta','image'])assert.equal(hash(read('cosmetic-wardrobe/'+entry[kind])),entry[kind+'Sha256']);
  const source=JSON.parse(read('cosmetic-wardrobe/'+entry.meta));
  if(slot==='Back'){
    assert.ok(source.layers.some(l=>l[6]===-2000),'rear view draws behind the host');
    assert.ok(source.layers.some(l=>l[6]>-2000),'front native overlay remains allowed');
    assert.ok(bank.layers.some(p=>p.some(l=>l[6]===0)),'Tavern uses rear stage for native back facings');
    assert.ok(bank.layers.some(p=>p.some(l=>l[6]===2)),'Tavern preserves original front-facing stage');
  }

  assert.equal(Object.keys(source.actions).length,19*3*8);
  assert.equal(source.clock,'independent');
  const idle=source.actions['0:idle0'], host=source.phaseTracks[idle.framesByHost[0]];
  const [expected,count]=[host[0],host[1].length];
  assert.ok(expected>0&&count>6);
  assert.ok(new Set(host[1]).size>2);
  assert.equal(accessoryPose(source,idle,0,0),accessoryPose(source,idle,0,count*expected));
  assert.ok(host[1].some((v,i)=>v!==accessoryPose(source,idle,0,0)&&accessoryPose(source,idle,0,i*expected)===(v??null)));
  assert.equal(accessoryPose(source,{framesByHost:[null]},0,400),null);
  const blankTrack={framesByHost:[0]}, phaseTracks=[[expected,[8,null,10]]];
  assert.equal(accessoryPose({clock:'independent',phaseTracks},blankTrack,0,expected),null);

  assert.ok(Object.keys(bank.pieces[sex+':'+key].actors).length>0);
 }
 const game=createGame(115), c=game.characters[0];
 assert.equal(command(game,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
 const before=stats(c);
 const appearance={hairStyle:2,hairDye:0,accessories:{[slot]:key}};
 assert.equal(command(game,{type:'wardrobe-hair',ids:[c.id],appearance}),null);
 assert.deepEqual(stats(c),before);
 const saved=decodeSave(encodeSave(game)).state.characters[0];
 assert.equal(saved.mapId,'meadow');
 assert.deepEqual(saved.appearance.accessories,{[slot]:key});
 assert.deepEqual(tavernRoster([saved])[0].accessories,[key]);
 const wrongSlot=slot==='Head'?'Mouth':'Head';
 assert.match(command(game,{type:'wardrobe-hair',ids:[c.id],appearance:{...appearance,accessories:{[wrongSlot]:key}}}),/slot/);
});
