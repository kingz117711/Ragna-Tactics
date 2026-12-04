import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {refinementResult,playForgeCue,stopForgeCue} from '../src/refinement-ui.js';
test('refinement presentation distinguishes actual success, downgrade, break and no change',()=>{
  assert.equal(refinementResult('Knife',0,1).outcome,'success');
  assert.match(refinementResult('Knife',10,7).message,/fell from \+10 to \+7/);
  assert.match(refinementResult('Knife',7,null).message,/broke.*returned/);
  assert.equal(refinementResult('Knife',6,6).outcome,'unchanged');
});
test('refinement preview uses pinned original asset bytes',()=>{
  const base=new URL('../public/assets/forge-native/',import.meta.url);
  const manifest=JSON.parse(readFileSync(new URL('manifest.json',base)));
  assert.equal(manifest.assets.length,12);
  for(const row of manifest.assets){
    const buf=readFileSync(new URL(row.file,base));
    assert.equal(buf.length,row.bytes,row.file);
    assert.equal(createHash('sha256').update(buf).digest('hex'),row.sha256,row.file);
  }
});
test('the timed two-strike cue uses exact reference clips and cancels on mute',async()=>{
  const started=[],stop=[],hit=new Map([['bs_refine_1.wav',11],['bs_refine_2.wav',12],['bs_refine_success.wav',13],['bs_refine_failed.wav',14]]);
  class FakeAudio{
    constructor(){this.currentTime=4;this.destination={};this.state='running';}
    resume(){return Promise.resolve();}
    decodeAudioData(buffer){return Promise.resolve(new Uint8Array(buffer)[0]);}
    createGain(){return {gain:{value:0},connect(){},disconnect(){}};}
    createBufferSource(){return {connect(){},disconnect(){},start(t){started.push([this.buffer,t]);},stop(){stop.push(this.buffer);}};}
  }
  const ready=await playForgeCue('success',{AudioContext:FakeAudio,fetch:async url=>({ok:true,arrayBuffer:async()=>Uint8Array.of(hit.get(url.split('/').at(-1))).buffer})});
  assert.equal(ready,true);
  assert.deepEqual(started.map(v=>v[0]),[11,12,13]);
  assert.deepEqual(started.map(v=>Math.round((v[1]-4.015)*1000)),[40,440,660]);
  stopForgeCue();assert.deepEqual(stop,[11,12,13]);
});
