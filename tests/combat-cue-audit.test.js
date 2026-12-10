import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SKILLS,isActiveSkill} from '../src/data.js';
import {createCombatReplay,hasCombatReplay} from '../src/skill-review-combat.js';
import {combatAudioCue,combatAudioFiles,classLineCombatAudioRoute,hasCombatAudio,hasOriginalCombatAudio} from '../src/ro-combat-audio.js';
import {customCombatAudioCatalog} from '../src/custom-combat-audio.js';
import synthesized from '../src/synthesized-skill-audio.json' with {type:'json'};
import {APPROVED_PRONTERA_FX} from '../src/prontera-fx-selections.js';
import {NATIVE_BOOKS,NATIVE_SKILLS} from '../src/ro-skill-vfx.js';
import {RENEWAL_BLENDER_FX} from '../src/renewal-blender-fx.js';

const active=Object.values(SKILLS).filter(skill=>isActiveSkill(skill.id));

test('skill catalog routes reference decodable-format local audio and atlas files, not dead asset URLs',()=>{
  const audio=new Set(combatAudioFiles);
  for(const route of [...Object.values(customCombatAudioCatalog),...Object.values(synthesized)])
    for(const {file} of route.samples)audio.add(file);
  for(const {id} of active)for(const [file] of classLineCombatAudioRoute(id)?.samples??[])audio.add(file);
  assert.ok(audio.size>=160);
  for(const file of audio){
    const b=readFileSync(new URL('../public/assets/ro-combat-audio/'+file,import.meta.url));
    assert.ok(b.length>44,file);
    assert.equal(b.subarray(0,4).toString(),'RIFF',file);
    assert.equal(b.subarray(8,12).toString(),'WAVE',file);
  }
  for(const {book,cast,layers} of Object.values(NATIVE_SKILLS)){
    for(const key of [book,cast?.book,...cast?.layers??[],...layers??[]].filter(Boolean))assert.ok(NATIVE_BOOKS[key],key);
  }
  for(const book of Object.values(NATIVE_BOOKS)){
    const b=readFileSync(new URL('../public/assets/ro-skill-fx/'+book.file,import.meta.url));
    assert.equal(b.subarray(8,12).toString(),'WEBP',book.file);
  }
  for(const id of new Set([...Object.keys(APPROVED_PRONTERA_FX),...Object.keys(RENEWAL_BLENDER_FX),...Object.keys(NATIVE_SKILLS)]))
    assert.ok(SKILLS[id]||NATIVE_SKILLS[id],id);
});

test('every real combat replay commits a visual cue and mapped replay skills are audible',()=>{
  const skills=active.filter(skill=>hasCombatReplay(skill.id));
  assert.ok(skills.length>=75);
  for(const skill of skills){
    const {id}=skill,r=createCombatReplay(id);
    const commits=r.events.filter(e=>e.castName?.label===skill.name);
    assert.ok(commits.some(e=>e.pronteraFxId||e.renewalFxId||e.nativeFx||e.customFx||e.fx),id);
    if(hasCombatAudio(id)){
      // Route aliases are legitimate. Audit specifically the committed cast and
      // the adapter's own native events, not unrelated normal swings.
      const heard=r.events.map(e=>combatAudioCue(e,r.mapId)).filter(cue=>cue&&cue!=='normal-attack');
      assert.ok(heard.length,id);
    }
  }
});

test('restored cues play on the resolved cast, once, without substituting skill art',()=>{
  const fixed=['charge_arrow','arrow_repel','hiding','th_throw_stone','cross_ripper_slasher','dark_illusion',
    'comet','aimed_bolt','cross_impact','rolling_cutter','swing_dance','tk_counter'];
  for(const id of fixed){
    const skill=SKILLS[id],r=createCombatReplay(id);
    const [cue,...duplicates]=r.events.filter(e=>combatAudioCue(e,r.mapId)===id);
    assert.equal(duplicates.length,0,id);
    assert.equal(cue?.castName?.label,skill.name,id);
    assert.ok(cue.fx||cue.pronteraFxId||cue.renewalFxId,id);
    if(['strike','area','ground'].includes(skill.shape)) assert.equal(cue.attackAudioActorId,cue.castName.casterId,id);
  }
  for(const id of ['charge_arrow','arrow_repel','hiding'])assert.ok(hasOriginalCombatAudio(id),id);
});

test('matching Super Novice and Gypsy skill variants use the exact original sound',async()=>{
  const {createGame,command,manualSkillAim,stats,tick}=await import('../src/sim.js');
  const {GEAR_ITEMS,STEP}=await import('../src/data.js');
  for(const [id,route] of Object.entries({sn_bash:'bash',sn_cold_bolt:'cold_bolt',sn_blessing:'blessing',gypsy_arrow_vulcan:'arrow_vulcan'})){
    const s=createGame(12),c=s.characters[0], skill=SKILLS[id], mapId='meadow';
    const weapon=id==='gypsy_arrow_vulcan'?Object.keys(GEAR_ITEMS).find(id=>GEAR_ITEMS[id].kind==='Whip'):'knife';
    assert.ok(weapon,id);
    c.gear.weapon={uid:'audit-weapon',itemId:weapon,refine:0,affixes:[],cards:[]};
    Object.assign(c,{job:skill.job,level:90,jobLevel:65,skills:{[id]:3},activeSkills:[],activeSkill:null,autoBuffEnabled:false});
    const issue=(type,p={})=>assert.equal(command(s,{type,ids:[c.id],...p}),null,id);
    issue('deploy',{mapId});
    Object.assign(c,{x:-80,y:-36,order:'hold',home:{x:-80,y:-36},hp:stats(c).hp,sp:stats(c).sp,attackTimer:90});
    c.autoBattle={...c.autoBattle,enabled:false};c.tactics={...c.tactics,autoSkill:false};
    const victim=s.maps[mapId].monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&!m.areaMob);
    Object.assign(victim,{x:c.x+1,y:c.y,home:{x:c.x+1,y:c.y},timer:90,stopped:90,hp:80000});
    s.maps[mapId].monsters=[victim];
    issue('manual-hotbar-slot',{slot:0,skillId:id});
    issue('manual-skill',{mapId,skillId:id,...(manualSkillAim(c,id)==='enemy'?{targetId:victim.id}:{})});
    const idleMaps=new Set(Object.keys(s.maps).filter(map=>map!==mapId));
    for(let i=0;i<120&&c.cast?.kind==='manual-skill';i++)tick(s,STEP,{idleMaps});
    assert.ok(hasOriginalCombatAudio(id),id);
    const cues=s.effects.filter(e=>combatAudioCue(e,mapId)===route);
    assert.equal(cues.length,1,id);
    assert.equal(cues[0].castName?.label,skill.name,id);
  }
});

test('a real cast without sound-specific art still resolves its loaded route; impacts do not replay it',()=>{
  const castName={label:'Bash',casterId:'c1'};
  const base={mapId:'meadow',kind:'skill',catalogSound:'bash',castName};
  assert.equal(combatAudioCue(base,'meadow'),'bash');
  assert.equal(combatAudioCue({...base,kind:'skill-hit'},'meadow'),null);
  assert.equal(combatAudioCue({...base,castName:null},'meadow'),null);
  assert.equal(combatAudioCue({...base,preview:true},'meadow'),null);
  assert.equal(combatAudioCue(base,'town'),null);
  assert.equal(combatAudioCue({...base,sound:'cold_bolt'},'meadow'),'cold_bolt');
});

test('Keep Tactics picks deliver the reviewed effect, while Sonic Blow keeps the selected Grind art',()=>{
  for(const [id,art] of [['soul_destroyer','soul_destroyer'],['grimtooth','grimtooth'],['cross_ripper_slasher','soul_destroyer'],['dark_illusion','dark_illusion']]){
    const r=createCombatReplay(id);
    const cue=r.events.find(e=>e.castName?.label===SKILLS[id].name);
    assert.equal(cue.fieldNativeFx?.id,art,id);
    assert.equal(cue.pronteraFxId,undefined,id);
  }
  const cue=createCombatReplay('sonic_blow').events.find(e=>e.pronteraFxId==='sonic_blow');
  assert.ok(cue);assert.equal(cue.fieldNativeFx,undefined);
});
