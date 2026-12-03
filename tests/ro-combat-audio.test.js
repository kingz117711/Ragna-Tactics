import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { combatAudioFiles, combatAudioCue, RoCombatAudio } from '../src/ro-combat-audio.js';

test('combat recordings are unchanged original RIFF/WAVE files', () => {
  const asset = name => new URL('../public/assets/ro-combat-audio/' + name, import.meta.url);
  const manifest = JSON.parse(readFileSync(asset('manifest.json')));
  assert.deepEqual(manifest.assets.map(x => x.file).sort(), [...combatAudioFiles].sort());
  for (const { file, bytes, sha256, url } of manifest.assets) {
    const recording = readFileSync(asset(file));
    assert.equal(recording.length, bytes);
    assert.equal(recording.toString('ascii', 0, 4), 'RIFF');
    assert.equal(recording.toString('ascii', 8, 12), 'WAVE');
    assert.equal(createHash('sha256').update(recording).digest('hex'), sha256);
    assert.match(url, /^https:\/\/grf\.robrowser\.com\/data\/wav\//);
  }
});

test('live Audio cues follow the viewed field and exclude skill damage duplicates and preview effects', () => {
  const effect = {mapId:'field', kind:'hit'};
  assert.equal(combatAudioCue(effect, 'field'), 'normal-attack');
  assert.equal(combatAudioCue({...effect, kind:'critical'}, 'field'), 'normal-attack');
  assert.equal(combatAudioCue({...effect, kind:'skill-hit'}, 'field'), null);
  assert.equal(combatAudioCue({...effect, kind:'skill', sound:'fire_bolt'}, 'field'), 'fire_bolt');
  assert.equal(combatAudioCue({...effect, kind:'skill', nativeFx:{id:'heal'}}, 'field'), 'heal');
  assert.equal(combatAudioCue({...effect, kind:'skill', sound:'heal_crusader'}, 'field'), 'heal');
  assert.equal(combatAudioCue({...effect, kind:'skill', sound:'blessing_priest'}, 'field'), 'blessing');
  assert.equal(combatAudioCue({...effect, kind:'skill', sound:'bash'}, 'field'), null);
  assert.equal(combatAudioCue({...effect, preview: true}, 'field'), null);
  assert.equal(combatAudioCue(effect, 'another-field'), null);
});

test('observe drains effects once, even when offscreen or transitioning', () => {
  const audio = new RoCombatAudio();
  const played = [];
  audio.play = cue => played.push(cue);
  const state = {nextId:7, effects:[{id:6,mapId:'b',kind:'critical',life:1.1}]};
  audio.observe(state, 'b');
  state.effects.push({id:7,mapId:'a',kind:'critical',life:1.1}, {id:8,mapId:'b',kind:'hit',life:1.1},
    {id:9,mapId:'b',kind:'skill',sound:'blessing',life:2,life0:2}, {id:10,mapId:'b',kind:'skill',sound:'heal',life:.1},
    {id:11,mapId:'b',kind:'skill',sound:'blessing',life:1.1});
  audio.observe(state, 'b');
  audio.observe(state, 'a');
  assert.deepEqual(played, ['blessing','normal-attack']);
});

test('browser audio awaits activation, shares samples, preserves fire impact timing, and mutes', async () => {
  const started = [];
  let fetched = 0;
  const node = () => ({ gain:{value:1}, connect(){}, disconnect(){} });
  class Context {
    currentTime = 4;
    state = 'suspended';
    resume() { this.state = 'running'; }
    createGain() { return node(); }
    createBufferSource() { return {...node(), start(time) { started.push(time); }}; }
    decodeAudioData(data) { return data; }
  }
  const audio = new RoCombatAudio({ AudioContextType:Context, fetchAsset:async () => {
    fetched++; return {ok:true, arrayBuffer:async() => new ArrayBuffer(8)};
  } });
  assert.equal(await audio.play('fire_bolt'), false);
  assert.equal(await audio.unlock(), true);
  assert.equal(await audio.play('fire_bolt'), true);
  assert.equal(await audio.play('fire_bolt'), false);
  assert.deepEqual(started, [4,4.28]);
  assert.equal(fetched, combatAudioFiles.length);
  audio.setMuted(true);
  assert.equal(audio.master.gain.value, 0);
  assert.equal(await audio.play('heal'), false);
  audio.setVolume(.2);
  audio.setMuted(false);
  assert.equal(audio.master.gain.value, .2);
  assert.equal(await audio.play('heal'), true);
});
