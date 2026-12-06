import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {RoCombatAudio,combatAudioCue,hasOriginalCombatAudio,hasBorrowedCombatAudio} from '../src/ro-combat-audio.js';
import {STEP} from '../src/data.js';
import {createGame,command,stats,tick} from '../src/sim.js';

test('Metallic Sound uses one exact original clip on a committed two-hit cast, with owner and map filtering',()=>{
  const wav=readFileSync(new URL('../public/assets/ro-combat-audio/metalic.wav',import.meta.url));
  assert.equal(wav.toString('ascii',0,4)+wav.toString('ascii',8,12),'RIFFWAVE');
  assert.equal(createHash('sha256').update(wav).digest('hex'),'2a6d4fe6abffdc99cfac9b4b32e070ad9c9c5596035016cc2852c30134c6195b');
  assert.equal(hasOriginalCombatAudio('metallic_sound'),true);
  assert.equal(hasBorrowedCombatAudio('metallic_sound'),false);
  const s=createGame(0),c=s.characters[0];
  Object.assign(c,{job:'minstrel',level:50,jobLevel:55,skills:{metallic_sound:3},activeSkills:['metallic_sound'],activeSkill:'metallic_sound',attributes:{dex:35,int:35}});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  c.hp=stats(c).hp;c.sp=stats(c).sp;c.order='hold';
  c.tactics={...c.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0};
  c.autoBattle={...c.autoBattle,enabled:false};c.autoBuffEnabled=false;c.attackTimer=40;
  const mob=s.maps.meadow.monsters.find(m=>!m.isMiniBoss&&!m.isFieldMvp);
  s.maps.meadow.monsters=[mob];Object.assign(mob,{hp:3000,timer:80,x:c.x+2,y:c.y,home:{x:c.x+2,y:c.y}});
  s.seed=0;
  const first=structuredClone(s);
  assert.equal(command(s,{type:'manual-skill',ids:[c.id],skillId:'metallic_sound',mapId:'meadow',targetId:mob.id}),null);
  const idleMaps=new Set(Object.keys(s.maps).filter(id=>id!=='meadow'));
  for(let i=0;c.cast?.kind==='manual-skill'&&i<150;i++)tick(s,STEP,{idleMaps});
  assert.ok(mob.hp<3000);
  const hits=s.effects.filter(e=>e.kind==='skill-hit');
  assert.equal(hits.length,2);
  assert.ok(hits.every(e=>!e.sound));
  const cue=s.effects.filter(e=>combatAudioCue(e,'meadow')==='metallic_sound');
  assert.equal(cue.length,1);assert.equal(cue[0].attackAudioActorId,c.id);
  assert.equal(combatAudioCue(cue[0],'other-map'),null);
  assert.equal(combatAudioCue({...cue[0],preview:true},'meadow'),null);
  for(const muted of [false,true]){
    const audio=new RoCombatAudio();const heard=[];audio.play=(...args)=>heard.push(args);
    const stub={nextId:first.nextId,effects:[]};audio.observe(stub,'meadow');
    audio.setAttackMutes(false,muted?[c.id]:[]);
    stub.effects=[{...cue[0],life:cue[0].life0??1.1}];audio.observe(stub,'meadow');
    assert.equal(heard.length,muted?0:1);
  }
});
