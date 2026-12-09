import {strict as a} from 'node:assert';
import test from 'node:test';
import {createCombatReplay} from '../src/skill-review-combat.js';
import {combatAudioCue,RoCombatAudio} from '../src/ro-combat-audio.js';
import {falconPose,FALCON_FLIGHT_ID} from '../src/hunter-companion.js';
for(const [job,id] of [['hunter','blitz_beat'],['sniper','falcon_assault'],['ranger','falcon_assault']])test(job+' '+id+' emits one source cue at contact',async()=>{
 const r=createCombatReplay(id,job);
 a.ok(r.damage>0);
 const events=r.events.filter(e=>combatAudioCue(e,'meadow')===id);
 a.equal(events.length,1);
 const [e]=events;
 a.equal(e.castName.casterId,'c1');
 a.equal(e.attackAudioActorId,'c1');
 a.equal(e.customFx.id,FALCON_FLIGHT_ID);
 a.equal(e.customFx.variant,job);
 a.equal(falconPose(e.customFx,e.customFx.impact,e.customFx.from,0,p=>p,1,true).action,'glide');
 const plays=[];
 class Audio {
  state='running';currentTime=8;
  createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
  decodeAudioData(sample){return sample;}
  createBufferSource(){return {connect(){},disconnect(){},start(at){plays.push([this.buffer,at]);}};}
 }
 const audible=new RoCombatAudio({AudioContextType:Audio,
   fetchAsset:async path=>({ok:true,arrayBuffer:async()=>path.split('/').at(-1)})});
 await audible.unlock();
 const state={nextId:e.id,effects:[]};
 audible.observe(state,'meadow');
 state.effects=[{...e,life:e.life-.05}];audible.observe(state,'meadow');
 await new Promise(resolve=>setImmediate(resolve));
 a.equal(plays.length,1);
 a.equal(plays[0][0],'hunter_blitzbeat.wav');
 a.ok(Math.abs(plays[0][1]-(8+e.customFx.impact-.05))<.001);
 const muted=new RoCombatAudio({AudioContextType:Audio,fetchAsset:async()=>({ok:false})});
 muted.setAttackMutes(false,['c1']);
 muted.play=()=>{throw Error('mute did not block the falcon');};
 const quiet={nextId:e.id,effects:[]};
 muted.observe(quiet,'meadow');
 quiet.effects=[e];muted.observe(quiet,'meadow');
});
