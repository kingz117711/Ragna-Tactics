import assert from 'node:assert/strict';
import {test} from 'node:test';
import {RoCombatAudio} from '../src/ro-combat-audio.js';

test('hidden tab cancels existing or in-flight character attacks, retaining support audio and mute choices',async()=>{
 const sources=[];
 const unit=new RoCombatAudio({AudioContextType:class{
  state='running';
  currentTime=1;
  createGain(){return {gain:{},connect(){},disconnect(){}};}
  createBufferSource(){
   const sample={playbackRate:{value:1},connect(){},disconnect(){},start(){},
     stop(){sample.stopped=true;sample.onended?.();}};
   sources.push(sample);
   return sample;
  }
 },fetchAsset:()=>{throw new Error('Unexpected network request');}});
 unit.load=()=>Promise.resolve({});
 assert.equal(await unit.unlock(),true);
 unit.setAttackMutes(false,['quiet-character']);
 assert.equal(await unit.play('heal'),true);
 assert.equal(await unit.play('normal-attack',{attackActorId:'audible-character'}),true);
 let release;
 const decodes=new Promise(r=>release=r);
 unit.load=()=>decodes;
 const late=unit.play('fire_bolt',{attackActorId:'audible-character'});
 unit.setAttackPlaybackPaused(true);
 assert.equal(await unit.play('lightning_bolt',{attackActorId:'audible-character'}),false);
 assert.equal(sources[0].stopped,undefined);
 assert.ok(sources.slice(1).every(s=>s.stopped));
 unit.setAttackPlaybackPaused(false);
 release({});
 assert.equal(await late,false);
 unit.context.currentTime+=1;
 assert.equal(await unit.play('fire_bolt',{attackActorId:'quiet-character'}),false);
 assert.equal(await unit.play('fire_bolt',{attackActorId:'audible-character'}),true);
});
