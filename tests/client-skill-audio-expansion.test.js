import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {SKILLS,isActiveSkill} from '../src/data.js';
import {AUTHORED_SKILL_SOUND_IDS,renderAuthoredSkillSound} from '../src/authored-skill-sounds.js';
import {combatAudioCue,hasCombatAudio,hasOriginalCombatAudio,hasCapturedCombatAudio,hasSynthesizedCombatAudio} from '../src/ro-combat-audio.js';
import restored from '../src/verified-client-audio-expansion.json' with {type:'json'};
import manifest from '../public/assets/ro-combat-audio/manifest.json' with {type:'json'};

test('all restored WAVs have pinned client provenance and no replacement is mislabeled',()=>{
  assert.equal(Object.keys(restored).length,50);
  for(const [id,r] of Object.entries(restored)){
    assert.ok(isActiveSkill(id)&&SKILLS[id],id);
    assert.ok(r.clientId>0&&r.binding&&r.sourceSha256.length===64,id);
    assert.ok(hasCombatAudio(id),id);
    assert.equal(id==='axe_tornado',hasCapturedCombatAudio(id),id);
    assert.equal(id!=='axe_tornado',hasOriginalCombatAudio(id),id);
    for(const {file} of r.samples){
      const a=manifest.assets.find(a=>a.file===file);
      assert.ok(a,id);
      const bytes=readFileSync(new URL('../public/assets/ro-combat-audio/'+file,import.meta.url));
      assert.equal(bytes.length,a.bytes,id);
      assert.equal(createHash('sha256').update(bytes).digest('hex'),a.sha256,id);
      assert.equal(r.sourceSha256,a.sourceSha256??a.sha256,id);
    }
  }
});

test('34 authored Tactics cues are distinct, short, usable and never labeled original',()=>{
  assert.equal(AUTHORED_SKILL_SOUND_IDS.length,34);
  const hashes=new Set();
  for(const id of AUTHORED_SKILL_SOUND_IDS){
    assert.ok(isActiveSkill(id)&&hasCombatAudio(id)&&hasSynthesizedCombatAudio(id),id);
    assert.ok(!hasOriginalCombatAudio(id)&&!hasCapturedCombatAudio(id)&&!Object.hasOwn(restored,id),id);
    const {rate,pcm}=renderAuthoredSkillSound(id);let max=0,rms=0;
    for(const v of pcm){assert.ok(Number.isFinite(v),id);max=Math.max(max,Math.abs(v));rms+=v*v;}
    assert.ok(pcm.length/rate>=.15&&pcm.length/rate<=.7,id);
    assert.ok(max>=.1&&max<=.681&&Math.sqrt(rms/pcm.length)>.025,id);
    hashes.add(createHash('sha256').update(Buffer.from(pcm.buffer)).digest('hex'));
  }
  assert.equal(hashes.size,34);
});

test('original contact, start and detonation routing keeps misses and duplicates quiet',()=>{
  const cast=id=>({mapId:'field',kind:'skill',castName:{casterId:'c1'},catalogSound:id});
  for(const id of ['wl_soul_expansion','raging_palm_strike','rapid_smiting','sc_fatal_menace']){
    assert.equal(combatAudioCue(cast(id),'field'),null,id);
    assert.equal(combatAudioCue({...cast(id),catalogLanded:true},'field'),id);
  }
  assert.equal(combatAudioCue(cast('spore_explosion'),'field'),null);
  assert.equal(combatAudioCue({mapId:'field',kind:'skill',sound:'spore_explosion',catalogAudioPhase:'detonation'},'field'),'spore_explosion');
  for(const id of ['stalker_chase_walk','champion_zen']){
    assert.equal(combatAudioCue({...cast(id),catalogAudioStarted:true},'field'),null);
    assert.equal(combatAudioCue({mapId:'field',kind:'cast',sound:id,catalogAudioPhase:'start'},'field'),id);
    assert.equal(combatAudioCue(cast(id),'field'),id); // Instant Tactics variant.
  }
  const active=Object.keys(SKILLS).filter(isActiveSkill);
  assert.equal(active.length,346);
  assert.deepEqual(active.filter(id=>!hasCombatAudio(id)),['sand_attack']);
  assert.equal(combatAudioCue(cast('sand_attack'),'field'),null);
  assert.equal(combatAudioCue({mapId:'field',kind:'status',sound:'blind-status'},'field'),'blind-status');
});
