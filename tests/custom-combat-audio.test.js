import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { customCombatAudioCatalog, customCombatAudioFiles } from '../src/custom-combat-audio.js';

const intended=[
  'dance_of_vigour','doram_bite','doram_tail','gypsy_card','kagerou_shuriken','meteor_assault','ninja_ice',
  'novice_guard','novice_sword','oboro_dance','se_union','sg_nova','sh_beast','sh_mend',
  'sl_kaina','smith_hammer','solar_wrath','sorrow_dance','star_mark'
];
const knownUnverifiedRagnarok=['cart_cannon','comet','cross_impact','shield_charge','pierce','rolling_cutter','full_strip'];
const assetRoot = new URL('../public/assets/ro-combat-audio/custom/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json',assetRoot),'utf8'));

test('custom routing is explicit, separate from RO, and limited to the approved nineteen skills',()=>{
  assert.deepEqual(Object.keys(customCombatAudioCatalog).sort(),intended);
  assert.equal(manifest.origin,'ragna-tactics-custom');
  assert.deepEqual(manifest.inputs,[]);
  assert.equal(knownUnverifiedRagnarok.some(id=>Object.hasOwn(customCombatAudioCatalog,id)),false);
  for(const id of intended){
    const route=customCombatAudioCatalog[id];
    assert.equal(route.source,'custom');
    assert.equal(route.samples.length,1);
    const [item]=route.samples;
    assert.equal(item.file,'custom/'+id+'.wav');
    assert.ok(item.gain>0 && item.gain<=.8);
  }
});

test('PCM cues are distinct with intact digests, bounded durations and no clipping',()=>{
  const digests = new Set();
  assert.deepEqual(manifest.assets.map(a=>'custom/'+a.file),[...customCombatAudioFiles]);
  for(const { file, bytes, sha256, durationSeconds, origin } of manifest.assets){
    assert.equal(origin,'Ragna Tactics-only original synthesis');
    const wav=readFileSync(new URL(file, assetRoot));
    assert.equal(wav.length,bytes);
    assert.equal(createHash('sha256').update(wav).digest('hex'),sha256);
    assert.equal(wav.toString('ascii',0,4),'RIFF');
    assert.equal(wav.toString('ascii',8,12),'WAVE');
    assert.equal(wav.readUInt16LE(20),1);
    assert.equal(wav.readUInt16LE(22),1);
    assert.equal(wav.readUInt32LE(24),22050);
    assert.equal(wav.readUInt16LE(34),16);
    assert.ok(durationSeconds>=.15 && durationSeconds<=.85);
    assert.ok(Math.abs((wav.length-44)/44100-durationSeconds)<1/22050);
    let peak=0;
    for(let i=44;i<wav.length;i+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(i)));
    assert.ok(peak>9000 && peak<22000);
    assert.equal(wav.readInt16LE(44),0);
    assert.equal(wav.readInt16LE(wav.length-2),0);
    digests.add(sha256);
  }
  assert.equal(digests.size,intended.length);
});
