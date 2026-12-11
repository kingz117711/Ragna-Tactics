import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, command, stats, tick, manualSkillAim} from '../src/sim.js';
import {canLearnSkill, classBuilds, GEAR_ITEMS, SKILLS, STEP} from '../src/data.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {RENEWAL_ADVANCED_MAGIC,renewalState} from '../src/renewal-advanced-magic.js';
import {skillSp} from '../src/skillcore.js';

const key=['wl_summon_fire_ball','wl_summon_water_ball','wl_summon_lightning_ball','wl_summon_stone'];
function fight(job,skills) {
  const s=createGame(42), [c]=s.characters;
  Object.assign(c,{job,jobLevel:70,level:130,skills,manualHotbar:Array(8).fill(null),activeSkills:[],activeSkill:null,attributes:{int:85,dex:75}});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  Object.assign(c,{x:0,y:0,hp:stats(c).hp,order:'hold',home:{x:0,y:0},autoBuffEnabled:false});
  c.tactics={...c.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0};
  c.autoBattle={...c.autoBattle,enabled:false};
  const mobs=s.maps.meadow.monsters=s.maps.meadow.monsters.slice(0,4);
  for(const [i,m] of mobs.entries()){
    Object.assign(m,{kind:'poring',x:i===0?6:i===1?7:i===2?0:3,y:i<2?0:i===2?3:0,
      hp:80000,home:{x:m.x,y:m.y},timer:180,stopped:180});
    delete m.isElite; delete m.isMiniBoss;
  }
  const cast=(id,aim={})=>{
    c.cooldown=0;c.attackFlash=0;c.sp=stats(c).sp;
    assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId:id}),null);
    return command(s,{type:'manual-skill',mapId:c.mapId,ids:[c.id],skillId:id,...aim});
  };
  const land=()=>{for(let i=0;i<100&&c.cast?.kind==='manual-skill';i++)tick(s,STEP);assert.equal(c.cast,null);};
  return {s,c,mobs,cast,land};
}
const hp=80000;

test('new jobs can train their actual skills and prerequisites are reachable',()=>{
  for(const def of Object.values(RENEWAL_ADVANCED_MAGIC)){
    assert.equal(canLearnSkill(def.job,def.id),true);
    assert.equal(canLearnSkill('novice',def.id),false);
    for(const [id,rank] of def.prereq){
      assert.equal(canLearnSkill(def.job,id),true,def.id+' needs '+id);
      assert.ok(SKILLS[id].maxRank>=rank);
    }
  }
  const s=createGame(42),c=s.characters[0];
  Object.assign(c,{job:'runeKnight',jobLevel:70,level:130,skills:{},mapId:null,status:'camp'});
  const learn=skillId=>command(s,{type:'skill-learn',ids:[c.id],skillId});
  assert.match(learn('rk_sonic_wave'),/Enchant Blade 3/);
  for(const id of ['rune_mastery','rune_mastery','rk_enchant_blade','rk_enchant_blade','rk_enchant_blade','rk_sonic_wave'])
    assert.equal(learn(id),null,id);
  assert.equal(c.skills.rk_sonic_wave,1);
  const saved=decodeSave(encodeSave(s));
  assert.equal(saved.state.characters[0].skills.rk_sonic_wave,1);
});

test('Crimson Rock uses a distant target-centered impact, not the caster AoE',()=>{
  const {c,mobs,cast,land}=fight('warlock',{wl_crimson_rock:5});
  assert.equal(cast('wl_crimson_rock',{targetId:mobs[0].id}),null);
  land();
  assert.ok(mobs[0].hp<hp);
  assert.ok(mobs[1].hp<hp);
  assert.equal(mobs[2].hp,hp);
  assert.ok(mobs[1].statuses.stun?.remaining>0);
});

test('Frost Misty marks targets, plays its original cue, and enables Jack Frost',async()=>{
  const skills={wl_frost_misty:3,wl_jack_frost:5};
  const a=fight('warlock',skills), b=fight('warlock',skills);
  assert.equal(manualSkillAim(a.c,'wl_frost_misty'),'self');
  assert.equal(a.cast('wl_frost_misty'),null); a.land();
  assert.ok(a.mobs[3].statuses.frostbite?.remaining>0);
  const {combatAudioCue,hasOriginalCombatAudio}=await import('../src/ro-combat-audio.js');
  assert.equal(hasOriginalCombatAudio('wl_frost_misty'),true);
  const cues=a.s.effects.filter(e=>combatAudioCue(e,a.c.mapId)==='wl_frost_misty');
  assert.equal(cues.length,1);
  assert.equal(cues[0].attackAudioActorId,a.c.id);
  const current=a.mobs[3].hp;
  b.s.seed=a.s.seed;
  assert.equal(a.cast('wl_jack_frost'),null); a.land();
  assert.equal(b.cast('wl_jack_frost'),null); b.land();
  assert.ok(a.mobs[3].statuses.freeze?.remaining>0);
  assert.ok(current-a.mobs[3].hp>hp-b.mobs[3].hp);
});

test('Tetra Vortex requires four orbs, consumes them once, and cleaves only at rank 6+',()=>{
  for(const rank of [5,6]){
    const {s,c,mobs,cast,land}=fight('warlock',{...Object.fromEntries(key.map(k=>[k,1])),wl_tetra_vortex:rank});
    assert.match(cast('wl_tetra_vortex',{targetId:mobs[0].id}),/four elemental spheres/);
    for(const k of key){assert.equal(cast(k),null,k);land();}
    assert.equal(Object.keys(renewalState(c).orbs).length,4);
    assert.equal(cast('wl_tetra_vortex',{targetId:mobs[0].id}),null);land();
    assert.equal(Object.keys(renewalState(c).orbs).length,0);
    assert.ok(mobs[0].hp<hp);
    assert.equal(mobs[1].hp<hp,rank>=6);
    assert.equal(s.effects.filter(e=>e.kind==='skill-hit').length>=3,true);
  }
});

test('Cloud Kill gives Poison Buster a real precondition and the blast consumes it',()=>{
  const {s,mobs,cast,land}=fight('sorcerer',{so_cloud_kill:4,so_poison_buster:5});
  assert.match(cast('so_poison_buster',{targetId:mobs[0].id}),/already affected by poison/);
  assert.equal(cast('so_cloud_kill',{point:{x:6,y:0}}),null);land();
  assert.ok(mobs[0].statuses.poison?.remaining>0);
  s.seed=42;
  assert.equal(cast('so_poison_buster',{targetId:mobs[0].id}),null);land();
  assert.ok(!mobs[0].statuses.poison);
});

test('Enchant Blade and Spell Fist are self-only timed basic-attack effects',()=>{
  for(const [job,skill,type] of [['runeKnight','rk_enchant_blade','rune'],['sorcerer','so_spell_fist','bolt']]){
    const {s,c,mobs,cast,land}=fight(job,{[skill]:5,fire_bolt:4,cold_bolt:4,lightning_bolt:4});
    assert.equal(cast(skill),null);land();
    const state=renewalState(c), hits=state.imbue.hits;
    assert.equal(state.imbue.type,type);
    assert.ok(state.imbue.until>s.time);
    assert.equal(s.characters[1].buffAtk,0);
    c.cooldown=0;c.attackTimer=0;c.attackFlash=0;
    mobs[3].x=1; mobs[3].y=0;
    assert.equal(command(s,{type:'focus',ids:[c.id],targetId:mobs[3].id}),null);
    for(let i=0;i<70&&mobs[3].hp===hp;i++)tick(s,STEP);
    assert.ok(mobs[3].hp<hp);
    assert.equal(state.imbue.hits,type==='rune'?Infinity:hits-1);
  }
});

test('earlier trained ranks do not eat the new job budget or get credited twice',()=>{
  const s=createGame(42),c=s.characters[0];
  Object.assign(c,{job:'lordKnight',jobLevel:50,level:110,skills:{bash:10,provoke:10,endure:10},mapId:null,status:'camp'});
  const promote=()=>command(s,{type:'promote',ids:[c.id],job:'runeKnight'});
  assert.equal(promote(),null);
  assert.equal(c.skillPointCarry,30);
  assert.equal(c.skills.bash,10);
  c.jobLevel=5;
  const learn=skillId=>command(s,{type:'skill-learn',ids:[c.id],skillId});
  assert.equal(learn('rune_mastery'),null);
  assert.equal(learn('rune_mastery'),null);
  assert.equal(learn('rk_enchant_blade'),null);
  const loaded=decodeSave(encodeSave(s)).state;
  assert.equal(loaded.characters[0].skillPointCarry,30);
  assert.equal(loaded.characters[0].skills.rk_enchant_blade,1);
});

const weapon=kind=>Object.keys(GEAR_ITEMS).find(id=>GEAR_ITEMS[id].kind?.toLowerCase()===kind && GEAR_ITEMS[id].slot==='weapon');
test('Royal Guard lance and Prestige Shield loadouts are selectable real presets',()=>{
  const s=createGame(42),c=s.characters[0];
  Object.assign(c,{job:'royalGuard',level:130,jobLevel:70,skills:{rg_cannon_spear:1,rg_banishing_point:5,rg_shield_press:3,rg_prestige:1,earth_drive:2}});
  const builds=classBuilds(c.job);
  assert.ok(builds.some(b=>b.id==='rg-lancer')&&builds.some(b=>b.id==='rg-bastion'));
  const choose=buildId=>command(s,{type:'build',ids:[c.id],buildId});
  assert.equal(choose('rg-lancer'),null);
  assert.deepEqual(c.activeSkills,['rg_cannon_spear','rg_banishing_point']);
  assert.equal(choose('rg-bastion'),null);
  assert.deepEqual(c.activeSkills,['rg_shield_press','earth_drive']);
  assert.deepEqual(c.autoBuffs,['rg_prestige']);
});

test('Cannon Spear needs spear equipment and hits a lane, not a caster circle',()=>{
  const {s,c,mobs,cast,land}=fight('royalGuard',{rg_cannon_spear:4});
  assert.match(cast('rg_cannon_spear',{targetId:mobs[0].id}),/equip a spear/i);
  assert.ok(weapon('spear'));
  c.gear.weapon=weapon('spear');s.seed=42;
  assert.equal(cast('rg_cannon_spear',{targetId:mobs[0].id}),null);
  land();
  assert.ok(mobs[0].hp<hp);
  assert.ok(mobs[3].hp<hp);
  assert.equal(mobs[2].hp,hp);
});

test('Rolling Cutter charges the same-ID Ripper only when wielding an actual katar',()=>{
  const {c,mobs,cast,land}=fight('guillotineCross',{rolling_cutter:5,cross_ripper_slasher:5});
  assert.ok(weapon('katar'));
  c.gear.weapon=weapon('katar');
  assert.match(cast('cross_ripper_slasher',{targetId:mobs[0].id}),/Rolling Cutter/);
  // Rolling Cutter is a self-centred sweep in RO (a 0-cell cast with a 3-cell
  // radius): its aim is a victim inside the sweep, not a ranged target.
  mobs[3].x=0;mobs[3].y=2;
  assert.equal(cast('rolling_cutter',{targetId:mobs[3].id}),null);land();
  assert.equal(renewalState(c).cutter.count,1);
  assert.equal(cast('cross_ripper_slasher',{targetId:mobs[0].id}),null);land();
  assert.equal(renewalState(c).cutter.count,1);
});

test('Rolling Cutter uses a rapid delay and builds persistent ten-second Ripper counters',()=>{
  const {s,c,mobs,cast,land}=fight('guillotineCross',{rolling_cutter:5,cross_ripper_slasher:5});
  c.gear.weapon=weapon('katar'); mobs[3].x=0; mobs[3].y=2;
  assert.equal(SKILLS.rolling_cutter.cooldown,0.2);
  assert.equal(SKILLS.rolling_cutter.sp,5);
  assert.equal(SKILLS.cross_ripper_slasher.cooldown,0.2);
  assert.equal(skillSp(SKILLS.rolling_cutter,5,c.job),5);
  assert.equal(skillSp(SKILLS.cross_ripper_slasher,1,c.job),20);
  assert.equal(skillSp(SKILLS.cross_ripper_slasher,5,c.job),36);
  assert.equal(cast('rolling_cutter',{targetId:mobs[3].id}),null);land();
  assert.ok(c.cooldown<=0.2+1e-6);
  assert.equal(renewalState(c).cutter.until,s.time+10);
  assert.match(cast('rolling_cutter',{targetId:mobs[3].id}),/cooldown/i);
  for(let i=0;i<3;i++)tick(s,STEP);
  assert.equal(cast('rolling_cutter',{targetId:mobs[3].id}),null);land();
  assert.equal(renewalState(c).cutter.count,2);
  assert.equal(cast('cross_ripper_slasher',{targetId:mobs[0].id}),null);land();
  assert.equal(renewalState(c).cutter.count,2);
  c.x+=0.5;
  for(let i=0;i<3;i++)tick(s,STEP);
  assert.match(cast('cross_ripper_slasher',{targetId:mobs[0].id}),/Rolling Cutter/);
});

test('Rolling Cutter counters expire and other skills clear them',()=>{
  const {s,c,mobs,cast,land}=fight('guillotineCross',{rolling_cutter:5,cross_ripper_slasher:5,cross_impact:1});
  c.gear.weapon=weapon('katar'); mobs[3].x=0; mobs[3].y=2;
  assert.equal(cast('rolling_cutter',{targetId:mobs[3].id}),null);land();
  s.time+=10;
  assert.match(cast('cross_ripper_slasher',{targetId:mobs[0].id}),/Rolling Cutter/);
  c.skillTimers.rolling_cutter=0;
  assert.equal(cast('rolling_cutter',{targetId:mobs[3].id}),null);land();
  assert.equal(cast('cross_impact',{targetId:mobs[3].id}),null);land();
  assert.equal(renewalState(c).cutter,null);
});

test('Monk Chain Combo follows a landed Trifecta on the same target once',()=>{
  const {s,c,mobs,cast,land}=fight('monk',{raging_trifecta:5,chain_combo:5});
  const [a,b]=[mobs[2],mobs[3]]; Object.assign(a,{x:0,y:1});Object.assign(b,{x:1,y:1});
  assert.match(cast('chain_combo',{targetId:a.id}),/Trifecta/);
  assert.equal(cast('raging_trifecta',{targetId:a.id}),null);land();
  assert.equal(renewalState(c).monkCombo.target,a);
  assert.match(cast('chain_combo',{targetId:b.id}),/Trifecta/);
  assert.equal(cast('chain_combo',{targetId:a.id}),null);land();
  assert.equal(renewalState(c).monkCombo,null);
  assert.match(cast('chain_combo',{targetId:a.id}),/cooldown|Trifecta/i);
});

test('Monk opening expires, other skills cancel it, and old standalone saves still work',()=>{
  const {s,c,mobs,cast,land}=fight('monk',{raging_trifecta:5,chain_combo:5,investigate:1});
  const m=mobs[2];Object.assign(m,{x:0,y:1});
  assert.equal(cast('raging_trifecta',{targetId:m.id}),null);land();
  s.time+=5;
  assert.match(cast('chain_combo',{targetId:m.id}),/Trifecta/);
  c.skillTimers.raging_trifecta=0;
  assert.equal(cast('raging_trifecta',{targetId:m.id}),null);land();
  assert.equal(cast('investigate',{targetId:m.id}),null);land();
  assert.equal(renewalState(c).monkCombo,null);
  delete c.skills.raging_trifecta;
  assert.equal(cast('chain_combo',{targetId:m.id}),null);land();
  const old=createGame(19), saved=old.characters[0];
  Object.assign(saved,{job:'monk',jobLevel:40,skills:{chain_combo:5},activeSkills:[],activeSkill:null});
  const loaded=decodeSave(encodeSave(old)).state.characters[0];
  assert.equal(loaded.skills.chain_combo,5);
});

test('Sura sphere spenders have a precondition and consume actual spheres and HP',()=>{
  const {c,mobs,cast,land}=fight('sura',{sr_rising_dragon:2,sr_tiger_cannon:1,sr_rampage_blaster:3});
  assert.match(cast('sr_tiger_cannon',{targetId:mobs[3].id}),/spirit spheres/);
  assert.equal(cast('sr_rising_dragon'),null);land();
  assert.equal(renewalState(c).spheres.count,5);
  const now=c.hp;
  assert.equal(cast('sr_tiger_cannon',{targetId:mobs[3].id}),null);land();
  assert.equal(renewalState(c).spheres.count,3);
  assert.ok(c.hp<now);
  assert.equal(cast('sr_rampage_blaster'),null);land();
  assert.equal(renewalState(c).spheres.count,0);
});
