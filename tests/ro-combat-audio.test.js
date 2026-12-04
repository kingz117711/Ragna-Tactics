import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import verifiedSkills from '../src/ro-combat-audio-catalog.json' with {type:'json'};
import { combatAudioFiles, combatAudioCue, hasBorrowedCombatAudio, hasCombatAudio, hasOriginalCombatAudio, hasSynthesizedCombatAudio, RoCombatAudio } from '../src/ro-combat-audio.js';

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
    if(file==='_blind.wav')assert.equal(url,'https://raw.githubusercontent.com/linhan85/rAthenaCN_LeeClient/bc268afe2d9686a8d61c87d1821e0c75d1b6431d/data/wav/_blind.wav');
    else assert.match(url, /^https:\/\/(grf\.robrowser\.com\/data\/wav\/|assets\.latam-tools\.com\.br\/effect\/sound\?file=)/);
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
  for (const sound of ['comet','cross_impact']) {
    assert.equal(hasOriginalCombatAudio(sound),false);
    assert.equal(hasSynthesizedCombatAudio(sound),true);
    assert.equal(combatAudioCue({mapId:'field',kind:'skill',sound},'field'),sound);
  }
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

test('borrowed audio is playable without being mislabelled as native to the requested skills', async () => {
  const started = [];
  const node = () => ({ gain:{value:1}, connect(){}, disconnect(){} });
  class Context {
    currentTime = 4;
    state = 'running';
    createGain() { return node(); }
    createBufferSource() { return {...node(), start() { started.push(this.buffer); }}; }
    decodeAudioData(asset) { return asset; }
  }
  const audio = new RoCombatAudio({ AudioContextType:Context, fetchAsset:async url =>
    ({ok:true, arrayBuffer:async() => url.split('/').at(-1)}) });
  await audio.unlock();
  const effect = {mapId:'field',kind:'skill'};
  for (const [id, file] of Object.entries({
    sm_bash_guard:'ef_endure.wav', napalm_beat:'_hit_fist1.wav', pushcart:'ef_magnumbreak.wav',
  })) {
    assert.equal(hasOriginalCombatAudio(id),false,id);
    assert.equal(hasBorrowedCombatAudio(id),true,id);
    assert.equal(hasCombatAudio(id),true,id);
    assert.equal(combatAudioCue({...effect,sound:id},'field'),id);
    assert.equal(await audio.play(id),true);
    assert.equal(started.pop(),file);
  }
});

test('Thief plays Poison, Detoxify and Hiding originals without fabricating unverified sounds', () => {
  const files = id => verifiedSkills[id].samples.map(x=>x.file);
  assert.deepEqual(files('envenom'),['_poison.wav']);
  assert.deepEqual(files('detoxify'),['ef_detoxication.wav']);
  assert.deepEqual(files('hiding'),['ef_bash.wav']);
  for (const id of ['steal','double_attack','sand_attack'])
    assert.equal(hasCombatAudio(id),false,id);
});

test('Double Strafe schedules the bow release once and omits the second impact if only one hit lands', async () => {
  let now = 4;
  const started = [];
  const node = () => ({ gain:{value:1}, connect(){}, disconnect(){} });
  class Context {
    get currentTime() { return now; }
    state = 'running';
    createGain() { return node(); }
    createBufferSource() { return {...node(), start(at) {
      started.push([this.buffer,Number((at-now).toFixed(2))]);
      queueMicrotask(()=>this.onended());
    }}; }
    decodeAudioData(asset) { return asset; }
  }
  const audio = new RoCombatAudio({AudioContextType:Context, fetchAsset:async url=>
    ({ok:true,arrayBuffer:async()=>url.split('/').at(-1)})});
  await audio.unlock();
  assert.equal(await audio.play('double_strafe'),true);
  const full=[
    ['attack_bow1.wav',0],['ef_bash.wav',0],['_hit_arrow.wav',.19],['ef_hit2.wav',.19],['_hit_arrow.wav',.39],
  ];
  assert.deepEqual(started,full);
  started.length=0;
  now++;
  assert.equal(await audio.play('double_strafe',{hits:1}),true);
  assert.deepEqual(started,full.slice(0,4));
});

test('Blessing and Angelus audio only follow the explicit cast, not recipient artwork', () => {
  for (const id of ['blessing','blessing_priest','angelus']) {
    const fx={mapId:'field',kind:'skill',nativeFx:{id}};
    assert.equal(combatAudioCue(fx,'field'),null);
    assert.equal(combatAudioCue({...fx,sound:id},'field'),id==='blessing_priest'?'blessing':id);
  }
});

test('the full active roster distinguishes synthesized cues, shared originals, borrowings and contextual Blind', async () => {
  const {SKILLS,isActiveSkill}=await import('../src/data.js');
  const {reviewSkill}=await import('../src/skill-review-data.js');
  const catalog=(await import('../src/synthesized-skill-audio.json',{with:{type:'json'}})).default;
  const audioRoot=new URL('../public/assets/ro-combat-audio/synthesized/',import.meta.url);
  const manifest=JSON.parse(readFileSync(new URL('manifest.json',audioRoot)));
  assert.deepEqual(manifest.sourceInputs,[]);
  assert.deepEqual(Object.keys(catalog),manifest.assets.map(a=>a.skill));
  assert.equal(new Set(manifest.assets.map(a=>a.sha256)).size,manifest.assets.length);
  for(const {skill,file,bytes,sha256,durationSeconds} of manifest.assets){
    assert.ok(isActiveSkill(skill),skill);
    assert.equal(hasSynthesizedCombatAudio(skill),true,skill);
    assert.equal(hasOriginalCombatAudio(skill),false,skill);
    assert.equal(reviewSkill(skill).audio,'synthesized',skill);
    const wav=readFileSync(new URL(file,audioRoot));
    assert.equal(wav.length,bytes);
    assert.equal(createHash('sha256').update(wav).digest('hex'),sha256);
    assert.equal(wav.toString('ascii',0,4),'RIFF');
    assert.equal(wav.toString('ascii',8,12),'WAVE');
    assert.equal(wav.readUInt32LE(24),manifest.sampleRate);
    assert.ok(durationSeconds>=.18&&durationSeconds<1.15,skill);
    let peak=0;
    for(let i=44;i+1<wav.length;i+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(i)));
    assert.ok(peak>6000&&peak<=23000,skill);
  }
  const active=Object.keys(SKILLS).filter(isActiveSkill);
  assert.deepEqual(active.filter(id=>!hasCombatAudio(id)),['sand_attack']);
  assert.equal(reviewSkill('sand_attack').audio,'contextual');
  assert.equal(combatAudioCue({mapId:'field',kind:'skill',sound:'blind-status'},'field'),'blind-status');
  for(const [id,sample,effectId] of [['arrow_shower','ef_hit2.wav',1],['spear_stab','_enemy_hit_normal1.wav',150]]){
    assert.equal(hasOriginalCombatAudio(id),true,id);
    assert.equal(verifiedSkills[id].samples[0].file,sample);
    assert.equal(verifiedSkills[id].samples[0].effectId,effectId);
  }
  for(const id of ['song_of_bravery','high_sanctuary']){
    assert.equal(hasBorrowedCombatAudio(id),true,id);
    assert.equal(hasOriginalCombatAudio(id),false,id);
    assert.equal(hasCombatAudio(id),true,id);
  }
});
