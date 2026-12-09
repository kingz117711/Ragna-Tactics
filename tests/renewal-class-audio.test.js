import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SKILLS,JOBS,skillCatalog,isActiveSkill} from '../src/data.js';
import {customCombatAudioCatalog} from '../src/custom-combat-audio.js';
import manifest from '../src/renewal-class-audio.json' with {type:'json'};
import {renewalReviewEntries} from '../src/skill-review-renewal.js';
import {RoCombatAudio,combatAudioCue,hasCombatAudio,hasBorrowedCombatAudio,hasOriginalCombatAudio,classLineCombatAudioRoute} from '../src/ro-combat-audio.js';

test('every unmatched Renewal active without its own cue reuses one loadable class-line route',()=>{
  const rows=renewalReviewEntries(SKILLS);
  const targets=rows.filter(r=>!r.match&&isActiveSkill(r.id));
  assert.equal(rows.length,89);
  assert.equal(targets.length,36);
  assert.deepEqual(targets.filter(r=>!classLineCombatAudioRoute(r.id)).map(r=>r.id),['wl_frost_misty','wl_earth_strain','cart_tornado','rl_anti_material_blast','nj_ice_spear','nj_wind_blade','ko_kunai_splash']);
  assert.equal(Object.keys(manifest).length,29);
  for(const id of ['rl_anti_material_blast','wl_frost_misty','nj_ice_spear','nj_wind_blade','ko_kunai_splash'])assert.equal(hasOriginalCombatAudio(id),true,id);
  assert.equal(hasBorrowedCombatAudio('rl_anti_material_blast'),false);
  for(const [id,{job,donor,donorJob}] of Object.entries(manifest)){
    const route=classLineCombatAudioRoute(id);
    assert.ok(route,id);
    assert.equal(SKILLS[id].job,job,id);
    assert.equal(SKILLS[donor].job,donorJob,id);
    assert.equal(isActiveSkill(id),true,id);
    assert.ok(JOBS[donorJob],id);
    assert.ok(skillCatalog(job).some(([learnable])=>learnable===donor),id);
    assert.equal(route.scope,job===donorJob?'same-job':'inherited',id);
    assert.equal(route.source,hasOriginalCombatAudio(donor)?'native':Object.hasOwn(customCombatAudioCatalog,donor)?'custom':'synthesized');
    assert.equal(hasCombatAudio(id),true,id);
    assert.equal(hasBorrowedCombatAudio(id),true,id);
    assert.equal(hasOriginalCombatAudio(id),false,id);
    for(const [file,delay,gain] of route.samples){
      const raw=readFileSync(new URL('../public/assets/ro-combat-audio/'+file,import.meta.url));
      assert.equal(raw.toString('ascii',0,4),'RIFF',file);
      assert.equal(raw.toString('ascii',8,12),'WAVE',file);
      assert.ok(delay>=0&&gain>0&&gain<=1,file);
    }
  }
  for(const {id} of rows.filter(r=>!isActiveSkill(r.id))) {
    assert.equal(classLineCombatAudioRoute(id),null,id);
    assert.equal(hasCombatAudio(id),false,id);
  }
  assert.equal(hasCombatAudio('cart_tornado'),true);
  assert.equal(hasBorrowedCombatAudio('cart_tornado'),false);
  assert.equal(hasBorrowedCombatAudio('sm_bash_guard'),true);
  assert.equal(hasOriginalCombatAudio('cold_bolt'),true);
  assert.equal(hasCombatAudio('sand_attack'),false);
  assert.equal(hasCombatAudio('blind-status'),true);
});

test('only the explicit cast cue reaches the borrowed path, not multihits or recipient art',()=>{
  const effect={mapId:'field',sound:'se_falling_stars'};
  for(const kind of ['cast','hit','critical','skill-hit','skill-slice','skill-combo','status','heal'])
    assert.equal(combatAudioCue({...effect,kind},'field'),null,kind);
  assert.equal(combatAudioCue({...effect,kind:'skill'},'field'),'se_falling_stars');
  assert.equal(combatAudioCue({mapId:'field',kind:'skill',nativeFx:{id:'se_falling_stars'}},'field'),null);
  assert.equal(combatAudioCue({...effect,kind:'skill',preview:true},'field'),null);
  assert.equal(combatAudioCue({...effect,kind:'skill'},'town'),null);
});

test('browser playback uses only the permitted donor sample or timed pair; a retry is throttled',async()=>{
  const heard=[];
  class FakeContext{
    state='running'; currentTime=4;
    createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
    decodeAudioData(file){return file;}
    createBufferSource(){
      return {connect(){},disconnect(){},start(at){heard.push([this.buffer,at]);}};
    }
  }
  const audio=new RoCombatAudio({AudioContextType:FakeContext,
    fetchAsset:async file=>({ok:true,arrayBuffer:async()=>file.replace('/assets/ro-combat-audio/','')})});
  assert.equal(await audio.unlock(),true);
  assert.equal(await audio.play('wl_summon_water_ball'),true);
  assert.equal(await audio.play('wl_summon_water_ball'),false);
  assert.equal(await audio.play('wl_hell_inferno'),true);
  assert.deepEqual(heard,[['ef_icearrow1.wav',4],['ef_fireball.wav',4],['ef_firehit.wav',4.22]]);
  audio.setMuted(true);
  assert.equal(await audio.play('rl_mass_spiral'),false);
});

test('Jack Frost emits one native sound on its attributed real cast and keeps the approved visual',async()=>{
  const {createRenewalCombatReplay}=await import('../src/skill-review-renewal-combat.js');
  const id='wl_jack_frost', replay=createRenewalCombatReplay(id);
  assert.equal(hasOriginalCombatAudio(id),true);
  assert.equal(hasBorrowedCombatAudio(id),false);
  const cues=replay.events.filter(e=>combatAudioCue(e,'meadow')===id);
  assert.equal(cues.length,1);
  assert.equal(cues[0].attackAudioActorId,'c1');
  assert.equal(cues[0].pronteraFxId,id);
  assert.match(replay.summary,/actual target HP removed/);
  const wav=readFileSync(new URL('../public/assets/ro-combat-audio/wl_jackfrost.wav',import.meta.url));
  assert.equal(wav.toString('ascii',0,4),'RIFF');
  assert.equal(wav.toString('ascii',8,12),'WAVE');
  const audio=new RoCombatAudio(), heard=[];
  audio.play=(cue,options)=>heard.push({cue,options});
  for(const muted of [true,false]){
    const state={effects:[], nextId:cues[0].id};
    audio.observe(state,'meadow');
    audio.setAttackMutes(false,muted?['c1']:[]);
    state.effects=cues;
    audio.observe(state,'meadow');
    assert.equal(heard.length,muted?0:1);
  }
});

test('five exact client sounds resolve once on actual offensive casts, with no visual substitution',async()=>{
  const {command,createGame,manualSkillAim,stats,tick}=await import('../src/sim.js');
  const {STEP}=await import('../src/data.js');
  const routes={
    adoramus:'ab_adoramus.wav',wl_crimson_rock:'crimson_r.wav',warg_bite:'wug_bite.wav',
    sr_tiger_cannon:'sr_tigercannon.wav',sr_knuckle_arrow:'sr_knucklearrow.wav',
  };
  for(const [id,file] of Object.entries(routes)){
    const skill=SKILLS[id], mapId='meadow', game=createGame(42);
    const caster=game.characters[0], target=game.maps[mapId].monsters.find(m=>m.kind==='poring'&&!m.isElite);
    const prep=id==='sr_tiger_cannon'?'sr_rising_dragon':id==='warg_bite'?'warg_mastery':null;
    Object.assign(caster,{job:skill.job,jobLevel:65,level:130,skills:{[id]:1,...(prep?{[prep]:1}:{})},
      activeSkills:[],activeSkill:null,attributes:{int:85,dex:75},autoBuffEnabled:false,attackTimer:90});
    const issue=(type,options={})=>assert.equal(command(game,{type,ids:[caster.id],...options}),null,id);
    issue('deploy',{mapId});
    Object.assign(caster,{x:0,y:0,home:{x:0,y:0},order:'hold',wargSummoned:id==='warg_bite'?false:undefined});
    caster.tactics={...caster.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0};
    caster.autoBattle={...caster.autoBattle,enabled:false};
    Object.assign(target,{x:1.5,y:0,home:{x:1.5,y:0},hp:80000,timer:85,stopped:85});
    game.maps[mapId].monsters=[target];
    const idleMaps=new Set(Object.keys(game.maps).filter(map=>map!==mapId));
    const cast=key=>{
      caster.cooldown=0;caster.attackFlash=0;caster.hp=stats(caster).hp;caster.sp=stats(caster).sp;
      issue('manual-hotbar-slot',{slot:0,skillId:key});
      const aim=manualSkillAim(caster,key);
      issue('manual-skill',{mapId,skillId:key,...(aim==='enemy'?{targetId:target.id}:{})});
      for(let i=0;i<120&&caster.cast?.kind==='manual-skill';i++)tick(game,STEP,{idleMaps});
      assert.equal(caster.cast,null,key);
    };
    if(prep)cast(prep);
    game.effects=[];
    const hp=target.hp;
    cast(id);
    assert.ok(target.hp<hp,id);
    const cues=game.effects.filter(e=>combatAudioCue(e,mapId)===id);
    assert.equal(cues.length,1,id);
    assert.equal(cues[0].attackAudioActorId,caster.id,id);
    assert.equal(hasOriginalCombatAudio(id),true,id);
    const wav=readFileSync(new URL('../public/assets/ro-combat-audio/'+file,import.meta.url));
    assert.equal(wav.toString('ascii',0,4),'RIFF',file);
    assert.equal(wav.toString('ascii',8,12),'WAVE',file);
  }
});

test('next client sounds play once on actual completed casts, without replaying support pulses or procs',async()=>{
  const {command,createGame,manualSkillAim,stats,tick}=await import('../src/sim.js');
  const {STEP,GEAR_ITEMS}=await import('../src/data.js');
  const {default:allRoutes}=await import('../src/ro-combat-audio-catalog.json',{with:{type:'json'}});
  const {createRenewalCombatReplay}=await import('../src/skill-review-renewal-combat.js');
  const confirmedIds=["wl_tetra_vortex","rg_banishing_point","rg_cannon_spear","rg_prestige","rg_overbrand","gc_hallucination_walk","sr_rising_dragon","sr_rampage_blaster","duple_light","epiclesis","highness_heal","unlimit","reverberation"];
  const selfSupport=new Set(['duple_light','epiclesis','highness_heal','unlimit','rg_prestige','gc_hallucination_walk','sr_rising_dragon']);
  const spear=Object.keys(GEAR_ITEMS).find(id=>GEAR_ITEMS[id].kind?.toLowerCase()==='spear'&&GEAR_ITEMS[id].slot==='weapon');
  for(const id of confirmedIds){
    const sample=allRoutes[id].samples[0];
    assert.ok(hasOriginalCombatAudio(id),id);
    const wav=readFileSync(new URL('../public/assets/ro-combat-audio/'+sample.file,import.meta.url));
    assert.equal(wav.toString('ascii',0,4),'RIFF',id);
    assert.equal(wav.toString('ascii',8,12),'WAVE',id);
    let events,mapId='meadow';
    if(id==='wl_tetra_vortex'){
      const replay=createRenewalCombatReplay(id);
      assert.ok(replay.damage>0,id);
      events=replay.events;
    }else{
      const skill=SKILLS[id], game=createGame(42), [caster,ally]=game.characters;
      const target=game.maps[mapId].monsters.find(m=>m.kind==='poring'&&!m.isElite);
      const prep=id==='sr_rampage_blaster'?'sr_rising_dragon':null;
      Object.assign(caster,{job:skill.job,jobLevel:65,level:130,skills:{[id]:1,...(prep?{[prep]:1}:{})},
        activeSkills:[],activeSkill:null,attributes:{int:85,dex:75},autoBuffEnabled:false,attackTimer:90});
      if(['rg_banishing_point','rg_cannon_spear','rg_overbrand'].includes(id))caster.gear.weapon=spear;
      if(id==='rg_prestige')caster.gear.shield={uid:'test-shield',itemId:'guard',refine:0,affixes:[]};
      const issue=(type,options={})=>assert.equal(command(game,{type,ids:[caster.id],...options}),null,id);
      if(id==='highness_heal')assert.equal(command(game,{type:'party',ids:[caster.id,ally.id]}),null);
      issue('deploy',{mapId});
      Object.assign(caster,{x:0,y:0,home:{x:0,y:0},order:'hold'});
      for(const hero of [caster,ally]){
        hero.tactics={...hero.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0};
        hero.autoBattle={...hero.autoBattle,enabled:false};
        hero.autoBuffEnabled=false;hero.attackTimer=90;
      }
      if(id==='highness_heal'){ally.x=1;ally.y=0;ally.hp=1;ally.order='hold';}
      Object.assign(target,{x:1.5,y:0,home:{x:1.5,y:0},hp:80000,timer:85,stopped:85});
      game.maps[mapId].monsters=[target];
      const idleMaps=new Set(Object.keys(game.maps).filter(map=>map!==mapId));
      const advance=()=>tick(game,STEP,{idleMaps});
      function cast(key){
        caster.cooldown=0;caster.attackFlash=0;caster.hp=stats(caster).hp;caster.sp=stats(caster).sp;
        issue('manual-hotbar-slot',{slot:0,skillId:key});
        const aim=manualSkillAim(caster,key);
        issue('manual-skill',{mapId,skillId:key,...(aim==='enemy'?{targetId:target.id}:aim==='ground'?{point:{x:0,y:0}}:aim==='ally'?{allyId:ally.id}:{})});
        for(let i=0;i<120&&caster.cast?.kind==='manual-skill';i++)advance();
        assert.equal(caster.cast,null,key);
      }
      if(prep)cast(prep);
      game.effects=[];
      const hp=target.hp;
      cast(id);
      if(!selfSupport.has(id))assert.ok(target.hp<hp,id);
      if(id==='highness_heal')assert.ok(ally.hp>1,id);
      const timeline=new Map(game.effects.map(e=>[e.id,e]));
      if(id==='duple_light'){
        caster.attackFlash=0;caster.attackTimer=0;
        issue('focus',{targetId:target.id});
      }
      if(id==='epiclesis'){caster.hp=Math.floor(stats(caster).hp*.5);caster.sp=0;}
      for(let i=0;i<Math.ceil(3/STEP);i++){
        advance();
        for(const e of game.effects)if(!timeline.has(e.id))timeline.set(e.id,e);
      }
      events=[...timeline.values()];
      if(id==='duple_light')assert.ok(events.filter(e=>e.text==='Duple Light').length>1,'a bonus strike actually occurred');
      if(id==='epiclesis')assert.ok(events.some(e=>e.kind==='heal'),'a healing pulse actually occurred');
    }
    const cues=events.filter(e=>combatAudioCue(e,mapId)===id);
    assert.equal(cues.length,1,id);
    assert.equal(cues[0].attackAudioActorId,selfSupport.has(id)?undefined:'c1',id);
  }
});

test('seven native cast cues use their own verified WAVs without replaying art or hits',async()=>{
  const {createCombatReplay}=await import('../src/skill-review-combat.js');
  const routes={
    sonic_blow:['ef_stonecurse.wav','assasin_sonicblow.wav'],
    grimtooth:['ef_frostdiver.wav'],soul_destroyer:['soul-destroyer-ef361.wav'],
    meteor_assault_cross:['meteor-assault-409.wav'],judex:['ab_judex.wav'],
    focused_arrow_strike:['focused-arrow-strike-ef388.wav'],psychic_wave:['psychic-wave-922.wav'],
  };
  const heard=[];
  class Context {
    state='running';currentTime=0;
    createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
    decodeAudioData(sample){return sample;}
    createBufferSource(){
      return {connect(){},disconnect(){},start(at){heard.push([this.buffer,at]);}};
    }
  }
  for(const [id,files] of Object.entries(routes)){
    const replay=createCombatReplay(id);
    assert.ok(replay.damage>0,id);
    assert.equal(hasOriginalCombatAudio(id),true,id);
    const cues=replay.events.filter(e=>combatAudioCue(e,replay.mapId)===id);
    assert.equal(cues.length,1,id);
    const [cast]=cues;
    assert.equal(cast.kind,'skill',id);
    assert.equal(cast.castName.label,SKILLS[id].name,id);
    assert.equal(cast.attackAudioActorId,'c1',id);
    assert.equal(combatAudioCue(cast,'town'),null,id);
    const player=new RoCombatAudio({AudioContextType:Context,fetchAsset:async path=>({
      ok:true,arrayBuffer:async()=>{
        const raw=readFileSync(new URL('../public'+path,import.meta.url));
        assert.equal(raw.toString('ascii',0,4),'RIFF',path);
        assert.equal(raw.toString('ascii',8,12),'WAVE',path);
        return path.split('/').at(-1);
      },
    })});
    await player.unlock();
    heard.length=0;
    player.setAttackMutes(false,['c1']);
    assert.equal(await player.play(id,{attackActorId:'c1'}),false,id);
    player.setAttackMutes(false,[]);
    assert.equal(await player.play(id,{attackActorId:'c1'}),true,id);
    assert.deepEqual(heard.map(([file])=>file),files,id);
    if(id==='sonic_blow')assert.deepEqual(heard.map(([,at])=>at),[0,.15]);
  }
});
