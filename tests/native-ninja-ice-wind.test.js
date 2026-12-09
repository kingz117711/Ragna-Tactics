import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRenewalCombatReplay} from '../src/skill-review-renewal-combat.js';
import {RoCombatAudio,combatAudioCue,hasOriginalCombatAudio,hasBorrowedCombatAudio} from '../src/ro-combat-audio.js';
import routes from '../src/ro-combat-audio-catalog.json' with {type:'json'};
import manifest from '../public/assets/ro-combat-audio/manifest.json' with {type:'json'};

for(const id of ['nj_ice_spear','nj_wind_blade','wl_earth_strain'])test(id+' real cast keeps chosen art and emits one attributable original cue',()=>{
 const {events,c}=createRenewalCombatReplay(id);
 assert.equal(hasOriginalCombatAudio(id),true);
 assert.equal(hasBorrowedCombatAudio(id),false);
 const cues=events.filter(e=>combatAudioCue(e,'meadow')===id);
 assert.equal(cues.length,1);
 assert.equal(cues[0].attackAudioActorId,c?.id??'c1');
 assert.equal(cues[0].renewalFxId,id,'do not replace the existing effect geometry');
 for(const {file} of routes[id].samples){
  const rec=manifest.assets.find(a=>a.file===file);
  const wav=readFileSync(new URL('../public/assets/ro-combat-audio/'+file,import.meta.url));
  assert.equal(wav.toString('ascii',8,12),'WAVE');
  assert.equal(createHash('sha256').update(wav).digest('hex'),rec.sha256);
 }
});

test('the real effect ID picks one Ice Spear variant without changing other cues or mutes',async()=>{
 const heard=[];
 class Context {
  state='running'; currentTime=1;
  createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
  decodeAudioData(value){return value;}
  createBufferSource(){return {connect(){},disconnect(){},start(){heard.push(this.buffer);}};}
 }
 const audio=new RoCombatAudio({AudioContextType:Context,fetchAsset:async url=>({ok:true,arrayBuffer:async()=>url.split('/').at(-1)})});
 await audio.unlock();
 const state={nextId:1,effects:[]};
 audio.observe(state,'meadow');
 for(let id=1;id<=3;id++){
  audio.context.currentTime+=.25;
  state.effects=[{id,mapId:'meadow',kind:'skill',sound:'nj_ice_spear',attackAudioActorId:'c1',life:1.1}];
  audio.observe(state,'meadow');
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 assert.deepEqual(heard,['ef_icearrow2.wav','ef_icearrow3.wav','ef_icearrow1.wav']);
 audio.setAttackMutes(false,['c1']);
 audio.context.currentTime+=.25;
 assert.equal(await audio.play('nj_wind_blade',{attackActorId:'c1'}),false);
 assert.equal(heard.length,3);
});
