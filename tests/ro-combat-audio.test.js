import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import verifiedSkills from '../src/ro-combat-audio-catalog.json' with {type:'json'};
import { combatAudioFiles, combatAudioCue, hasCombatAudio, RoCombatAudio } from '../src/ro-combat-audio.js';

test('combat recordings are verified client RIFF/WAVE files', () => {
  const asset = name => new URL('../public/assets/ro-combat-audio/' + name, import.meta.url);
  const manifest = JSON.parse(readFileSync(asset('manifest.json')));
  assert.deepEqual(manifest.assets.map(x => x.file).sort(), [...combatAudioFiles].sort());
  for (const { file, bytes, sha256, url, sourceSha256, transform } of manifest.assets) {
    const recording = readFileSync(asset(file));
    assert.equal(recording.length, bytes);
    assert.equal(recording.toString('ascii', 0, 4), 'RIFF');
    assert.equal(recording.toString('ascii', 8, 12), 'WAVE');
    assert.equal(createHash('sha256').update(recording).digest('hex'), sha256);
    assert.match(url, /^https:\/\/(grf\.robrowser\.com\/data\/wav\/|assets\.latam-tools\.com\.br\/effect\/sound\?file=)/);
    if (transform) {
      assert.ok(['gospel-ef370-intro.wav','song-of-bravery-ef288-intro.wav','apple-of-idun-ef289-intro.wav','focus-deadly-293-intro.wav'].includes(file));
      assert.match(sourceSha256, /^[a-f0-9]{64}$/);
      assert.deepEqual(transform, {kind:'excerpt',inSeconds:0,outSeconds:3.2,fadeOutSeconds:.35});
    }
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
  assert.equal(combatAudioCue({...effect, kind:'skill', sound:'no-verified-clip'}, 'field'), null);
  assert.equal(combatAudioCue({...effect, preview: true}, 'field'), null);
  assert.equal(combatAudioCue(effect, 'another-field'), null);
});

test('verified casting routes play only their documented original WAVs', () => {
  for (const skill of ['fire_wall','cold_bolt','storm_gust','magnus_exorcismus','asura_strike','meteor_storm','magnum_break']) {
    const route = verifiedSkills[skill];
    assert.ok(route?.samples.length, skill);
    assert.match(route.skill, /^[A-Z]+_/);
    for (const {file,effectId,delay} of route.samples) {
      assert.ok(combatAudioFiles.includes(file));
      assert.ok(effectId > 0);
      assert.ok(delay >= 0 && delay < .5);
    }
    assert.equal(combatAudioCue({ mapId:'field', kind:'skill', sound:skill }, 'field'), skill);
  }
});

test('advanced skill audio uses the original mapped client cues, not look-alike placeholders', () => {
  const route = id => verifiedSkills[id].samples.map(({file,effectId}) => [file,effectId]);
  assert.deepEqual(route('dragon_breath'), [['dragon_breath.wav',587]]);
  assert.deepEqual(route('ignition_break'), [['wl_jackfrost.wav',722]]);
  assert.deepEqual(route('sonic_blow'), [['ef_stonecurse.wav',121], ['assasin_sonicblow.wav',122]]);
  assert.equal(verifiedSkills.sonic_blow.samples[1].legacy, true);
  for (const sound of ['dragon_breath','ignition_break','sonic_blow'])
    assert.equal(combatAudioCue({mapId:'field',kind:'skill',sound},'field'),sound);
  for (const sound of ['comet','cross_impact'])
    assert.equal(combatAudioCue({mapId:'field',kind:'skill',sound},'field'),null);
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
  const fetched = [];
  const node = () => ({ gain:{value:1}, connect(){}, disconnect(){} });
  class Context {
    currentTime = 4;
    state = 'suspended';
    resume() { this.state = 'running'; }
    createGain() { return node(); }
    createBufferSource() { return {...node(), start(time) { started.push(time); }}; }
    decodeAudioData(data) { return data; }
  }
  const audio = new RoCombatAudio({ AudioContextType:Context, fetchAsset:async url => {
    fetched.push(url.split('/').at(-1)); return {ok:true, arrayBuffer:async() => new ArrayBuffer(8)};
  } });
  assert.equal(await audio.play('fire_bolt'), false);
  assert.equal(await audio.unlock(), true);
  assert.equal(await audio.play('fire_bolt'), true);
  assert.equal(await audio.play('fire_bolt'), false);
  assert.deepEqual(started, [4,4.28]);
  const numCoreFiles = fetched.length;
  assert.equal(numCoreFiles, 8);
  assert.ok(combatAudioFiles.length > numCoreFiles);
  assert.ok(!fetched.includes(verifiedSkills.storm_gust.samples[0].file));
  assert.equal(await audio.play('storm_gust'), true);
  assert.ok(fetched.includes(verifiedSkills.storm_gust.samples[0].file));
  assert.equal(fetched.length, numCoreFiles + 1);
  audio.setMuted(true);
  assert.equal(audio.master.gain.value, 0);
  assert.equal(await audio.play('heal'), false);
  audio.setVolume(.2);
  audio.setMuted(false);
  assert.equal(audio.master.gain.value, .2);
  assert.equal(await audio.play('heal'), true);
});


test('archived cast cues resolve to explicit client effect IDs even when clips are shared',()=>{
  const effect={mapId:'field',kind:'skill'};
  for(const [skill,file,effectId] of [
    ['aqua_benedicta','ef_aqua.wav',39],
    ['jupitel_thunder','hunter_shockwavetrap.wav',93],
    ['back_stab','rog-back-stab.wav',275],
    ['edp','assasin_cloaking.wav',493],
    ['diamond_dust','wl_jackfrost.wav',928],
    ['gate_of_hell','sr_gateofhell.wav','ef_gateofhell'],
  ]){
    assert.deepEqual(verifiedSkills[skill].samples.map(x=>[x.file,x.effectId]),[[file,effectId]]);
    assert.equal(combatAudioCue({...effect,sound:skill},'field'),skill);
  }
});

test('Gospel uses the verified EF370 intro and audio-only cast routing', () => {
  assert.equal(hasCombatAudio('gospel'),true);
  assert.equal(hasCombatAudio('no-verified-clip'),false);
  assert.deepEqual(verifiedSkills.gospel.samples.map(({file,effectId})=>[file,effectId]),
    [['gospel-ef370-intro.wav',370]]);
  assert.equal(combatAudioCue({mapId:'field',kind:'skill',sound:'gospel'},'field'),'gospel');
  assert.equal(combatAudioCue({mapId:'field',kind:'skill',sound:'gospel',preview:true},'field'),null);
});
