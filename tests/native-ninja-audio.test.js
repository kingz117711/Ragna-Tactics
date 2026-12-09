import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {SKILLS,STEP} from '../src/data.js';
import {createGame,command,manualSkillAim,stats,tick} from '../src/sim.js';
import {combatAudioCue,hasOriginalCombatAudio,RoCombatAudio} from '../src/ro-combat-audio.js';
const ids=['ninja_kunai','ko_kunai_explosion','ko_kunai_splash','ko_swirling_petal','ninja_sixteenth_night'];
for(const id of ids)for(const job of id==='ninja_kunai'?['ninja']:['kagerou','oboro'])test(job+' '+id,async()=>{
 const s=createGame(42),[c]=s.characters,m=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.areaMob);
 Object.assign(c,{job,level:130,jobLevel:70,skills:{[id]:5},activeSkills:[],activeSkill:null});
 if(id==='ko_swirling_petal')c.gear.weapon={uid:'qa',itemId:'paradise_ninja_punishment_shuriken_650010',refine:0};
 const issue=({type,...options})=>a.equal(command(s,{type,ids:[c.id],...options}),null);
 issue({type:'deploy',mapId:'meadow'});
 Object.assign(c,{x:0,y:0,home:{x:0,y:0},order:'hold',hp:stats(c).hp,sp:stats(c).sp,attackTimer:90,autoBuffEnabled:false,tactics:{...c.tactics,autoSkill:false},autoBattle:{...c.autoBattle,enabled:false}});
 Object.assign(m,{x:2,y:0,home:{x:2,y:0},hp:80000,timer:60,stopped:60});
 s.maps.meadow.monsters=[m];
 issue({type:'manual-hotbar-slot',slot:0,skillId:id});
 const aim=manualSkillAim(c,id);
 issue({type:'manual-skill',mapId:'meadow',skillId:id,...(aim==='ground'?{point:{x:2,y:0}}:aim==='enemy'?{targetId:m.id}:{})});
 const idleMaps=new Set(Object.keys(s.maps).filter(k=>k!=='meadow'));
 for(let i=0;i<120&&c.cast?.kind==='manual-skill';i++)tick(s,STEP,{idleMaps});
 a.equal(hasOriginalCombatAudio(id),true);
 const cues=s.effects.filter(e=>combatAudioCue(e,'meadow')===id);
 a.equal(cues.length,1);
 const [cast]=cues;
 a.equal(cast.castName.label,SKILLS[id].name);
 if(id==='ninja_sixteenth_night')a.equal(cast.attackAudioActorId,undefined);
 else {a.equal(cast.attackAudioActorId,c.id); a.ok(m.hp<80000);}
 if(['ko_kunai_explosion','ko_swirling_petal'].includes(id))a.equal(cast.pronteraFxId,id);
});

test('new WAVs match the exact client archive records and canonical impact timing',async()=>{
 const {createHash}=await import('node:crypto');
 const {default:catalog}=await import('../src/ro-combat-audio-catalog.json',{with:{type:'json'}});
 const dir=new URL('../public/assets/ro-combat-audio/',import.meta.url);
 const {assets}=JSON.parse(readFileSync(new URL('manifest.json',dir),'utf8'));
 const files=[...new Set(ids.flatMap(id=>catalog[id].samples.map(sample=>sample.file)))];
 a.equal(files.length,4,'throw and explosion share the same source WAV');
 for(const file of files){
  const src=assets.find(row=>row.file===file);
  a.ok(src?.mapping?.includes('5d2f057b34dc991349d879af58f5ecc283957900'));
  const data=readFileSync(new URL(file,dir));
  a.equal(data.toString('ascii',0,4),'RIFF');
  a.equal(data.toString('ascii',8,12),'WAVE');
  a.equal(data.length,src.bytes);
  a.equal(createHash('sha256').update(data).digest('hex'),src.sha256);
 }
 a.deepEqual(catalog.ko_kunai_explosion.samples.map(s=>s.delay),[.1,.53]);
});

test('Rebellion target sounds are pinned client WAVs with no substitute',async()=>{
 const {createHash}=await import('node:crypto');
 const {default:catalog}=await import('../src/ro-combat-audio-catalog.json',{with:{type:'json'}});
 const dir=new URL('../public/assets/ro-combat-audio/',import.meta.url);
 const {assets}=JSON.parse(readFileSync(new URL('manifest.json',dir),'utf8'));
 for(const [id,ro] of [['rl_crimson_marker','RL_C_MARKER'],['rl_dragon_tail','RL_D_TAIL']]){
  a.equal(catalog[id].skill,ro);
  a.equal(hasOriginalCombatAudio(id),true);
  const file=catalog[id].samples[0].file;
  a.equal(file,ro+'.wav');
  const src=assets.find(row=>row.file===file),data=readFileSync(new URL(file,dir));
  a.equal(src.clientWav,'effect/'+file);
  a.equal(data.toString('ascii',8,12),'WAVE');
  a.equal(data.length,src.bytes);
  a.equal(createHash('sha256').update(data).digest('hex'),src.sha256);
 }
});
