import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCombatReplay} from '../src/skill-review-combat.js';
import {createRenewalCombatReplay,hasRenewalCombatReplay} from '../src/skill-review-renewal-combat.js';
import {combatAudioCue,hasOriginalCombatAudio} from '../src/ro-combat-audio.js';
const archive=JSON.parse(readFileSync(new URL('../src/ro-combat-audio-catalog.json',import.meta.url),'utf8'));
const casts=[
 ['frost_nova','WZ_FROSTNOVA','ef_frostdiver2.wav',true],
 ['meteor_storm','WZ_METEOR','wizard_meteor.wav',true],
 ['diamond_dust','SO_DIAMONDDUST','wl_jackfrost.wav',true],
 ['warg_strike','RA_WUGSTRIKE','wug_strike.wav',true],
 ['enchant_poison','AS_ENCHANTPOISON','ef_detoxication.wav',false],
 ['edp','ASC_EDP','assasin_cloaking.wav',false],
 ['severe_rainstorm','WM_SEVERE_RAINSTORM','rainstorm.wav',true],
];
for(const [id,clientId,file,attack] of casts)test(id+' emits exactly one verified cue on a resolved field cast',()=>{
 const replay=hasRenewalCombatReplay(id)?createRenewalCombatReplay(id):createCombatReplay(id);
 assert.equal(hasOriginalCombatAudio(id),true);
 assert.equal(archive[id].skill,clientId);
 assert.ok(archive[id].samples.some(s=>s.file===file));
 const {events,mapId='meadow'}=replay;
 const trueCasts=events.filter(e=>e.sound===id);
 assert.equal(trueCasts.length,1);
 const [event]=trueCasts;
 assert.equal(event.kind,'skill');
 assert.ok(event.castName?.casterId);
 assert.equal(!!event.attackAudioActorId,attack);
 assert.equal(combatAudioCue(event,mapId),id);
 assert.equal(combatAudioCue(event,'camp'),null);
 assert.equal(combatAudioCue({...event,preview:true},mapId),null);
 assert.equal(events.filter(e=>combatAudioCue(e,mapId)===id).length,1,'hits and recipient visuals do not replay the cast sample');
});

test('Envenom plays a single original on newly inflicted poison, not on cast or a refresh',async()=>{
 const {command,createGame,stats,tick}=await import('../src/sim.js');
 const {STEP}=await import('../src/data.js');
 function run(prepoisoned){
   const s=createGame(42),[c]=s.characters;
   Object.assign(c,{job:'thief',level:35,jobLevel:24,skills:{envenom:5},activeSkills:['envenom'],activeSkill:'envenom',attributes:{dex:35}});
   assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
   Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:80,
    tactics:{...c.tactics,autoSkill:false},autoBattle:{...c.autoBattle,enabled:false},autoBuffEnabled:false});
   const mob=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss);
   s.maps.meadow.monsters=[mob];
   Object.assign(mob,{x:c.x+1,y:c.y,hp:3000,timer:80,statuses:prepoisoned?{poison:{remaining:8,potency:0,sourceId:c.id}}:{}});
   s.seed=42;
   assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId:'envenom'}),null);
   assert.equal(command(s,{type:'manual-skill',ids:[c.id],skillId:'envenom',mapId:'meadow',targetId:mob.id}),null);
   for(let i=0;i<130&&c.cast;i++)tick(s,STEP);
   assert.ok(mob.hp<3000);
   assert.ok(mob.statuses.poison.remaining>0);
   assert.ok(s.effects.some(e=>e.kind==='skill'&&e.castName?.label==='Envenom'&&e.sound==null));
   return s.effects.filter(e=>combatAudioCue(e,'meadow')==='envenom');
 }
 assert.deepEqual(run(true),[]);
 const [hit,...extra]=run(false);
 assert.equal(extra.length,0);
 assert.equal(hit.kind,'status');
 assert.equal(hit.attackAudioActorId,'c1');
 assert.equal(archive.envenom.samples[0].file,'_poison.wav');
});
