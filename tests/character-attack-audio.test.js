import assert from 'node:assert/strict';
import {test} from 'node:test';
import {RoCombatAudio} from '../src/ro-combat-audio.js';

function rig(){
  const starts=[],stops=[];
  class Context{
    state='running';currentTime=7;
    decodeAudioData(file){return file;}
    createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
    createBufferSource(){
      return {playbackRate:{value:1},connect(){},disconnect(){},
        start(at){starts.push({file:this.buffer,at,source:this});},
        stop(){stops.push(this);this.onended?.();}};
    }
  }
  const sound=new RoCombatAudio({AudioContextType:Context,fetchAsset:async file=>({ok:true,arrayBuffer:async()=>file.split('/').at(-1)})});
  return {sound,starts,stops};
}
const event=(overrides={})=>({id:1,mapId:'test-field',kind:'hit',life:1.1,...overrides});

test('only owned attack and offensive cast audio is filtered, before deduplication',()=>{
  const audio=new RoCombatAudio(),calls=[];
  audio.play=(id,options)=>calls.push({id,...options});
  const state={nextId:1,effects:[]};
  audio.observe(state,'test-field');
  audio.setAttackMutes(false,['c1']);
  state.effects=[
    event({attackAudioActorId:'c1'}),
    event({id:2,attackAudioActorId:'c2'}),
    event({id:3,kind:'skill',sound:'fire_bolt',attackAudioActorId:'c1'}),
    event({id:4,kind:'skill',sound:'heal'}),
    event({id:5,kind:'skill',sound:'fire_bolt',attackAudioActorId:'c2',nativeFx:{hits:2}}),
  ];
  audio.observe(state,'test-field');
  assert.deepEqual(calls,[
    {id:'heal',hits:Infinity,attackActorId:null},
    {id:'fire_bolt',hits:2,attackActorId:'c2'},
    {id:'normal-attack',hits:Infinity,attackActorId:'c2'},
  ]);
  calls.length=0;
  audio.setAttackMutes(true,['c1']);
  state.effects=[
    event({id:6,attackAudioActorId:'c1'}),
    event({id:7,attackAudioActorId:'c2'}),
    event({id:8,kind:'status',sound:'blind-status'}),
    event({id:9,kind:'skill',sound:'fire_bolt',attackAudioActorId:'c2'}),
  ];
  audio.observe(state,'test-field');
  assert.deepEqual(calls,[{id:'blind-status',hits:Infinity,attackActorId:null}]);
  assert.equal(audio.muted,false,'legacy combat master is untouched');
});

test('muting a character cancels its already scheduled samples, not another character or a direct cue',async()=>{
  const {sound,starts,stops}=rig();
  await sound.unlock();
  assert.equal(await sound.play('fire_bolt',{attackActorId:'c1'}),true);
  assert.equal(await sound.play('normal-attack',{attackActorId:'c2'}),true);
  assert.equal(await sound.play('heal'),true);
  assert.equal(starts.length,5);
  sound.setAttackMutes(false,['c1']);
  assert.deepEqual(stops,starts.slice(0,2).map(event=>event.source));
  sound.setAttackMutes(true,['c1']);
  assert.deepEqual(stops,starts.slice(0,4).map(event=>event.source));
  assert.equal(sound.active,1,'the unowned cue remains in flight');
  assert.equal(await sound.play('fire_bolt',{attackActorId:'c1'}),false);
  sound.context.currentTime=8;
  sound.setAttackMutes(false,['c1']);
  assert.equal(await sound.play('fire_bolt',{attackActorId:'c2'}),true);
});

test('a mute while decoding prevents delayed samples from being scheduled',async()=>{
  const {sound,starts}=rig();
  await sound.unlock();
  let release;
  sound.load=()=>new Promise(resolve=>{release=resolve;});
  const pending=sound.play('lightning_bolt',{attackActorId:'c1'});
  sound.setAttackMutes(false,['c1']);
  release('sample');
  assert.equal(await pending,false);
  assert.deepEqual(starts,[]);
});
