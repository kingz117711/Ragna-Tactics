import test from 'node:test';
import assert from 'node:assert/strict';
import {canLearnSkill,missingPrereqs,SKILLS,STEP} from '../src/data.js';
import {command,createGame,stats,tick,manualSkillAim,roleOf,kihopPhysicalFactor,autoAllocationPlan,random} from '../src/sim.js';
import {supportTimed,setSupportTimed} from '../src/support-ro-skills.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

function setup(job,skills,{allyJob='novice',party=false,seed=0}={}){
  const s=createGame(seed),[c,ally]=s.characters;
  Object.assign(c,{job,level:50,jobLevel:55,skills,activeSkills:Object.keys(skills),activeSkill:Object.keys(skills)[0],attributes:{dex:35,int:35}});
  Object.assign(ally,{job:allyJob,level:50,attributes:{int:20}});
  if(party)assert.equal(command(s,{type:'party',ids:[c.id,ally.id]}),null);
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  for(const v of (party?[c,ally]:[c])){
    v.hp=stats(v).hp;v.sp=stats(v).sp;v.order='hold';v.home={x:v.x,y:v.y};
    v.tactics={...v.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0};
    v.autoBattle={...v.autoBattle,enabled:false};v.autoBuffEnabled=false;v.attackTimer=40;
  }
  const mobs=s.maps.meadow.monsters.filter(v=>!v.isMiniBoss&&!v.isFieldMvp).slice(0,3);
  s.maps.meadow.monsters=mobs;
  mobs.forEach((m,i)=>Object.assign(m,{hp:3000,timer:80,x:c.x+1+i,y:c.y,home:{x:c.x+1+i,y:c.y}}));
  s.seed=seed;
  const cast=(skillId,target={})=>command(s,{type:'manual-skill',ids:[c.id],skillId,mapId:'meadow',...target});
  const idleMaps=new Set(Object.keys(s.maps).filter(id=>id!=='meadow'));
  const advance=n=>{for(let i=0;i<Math.ceil(n/STEP);i++)tick(s,STEP,{idleMaps});};
  const finish=()=>{while(c.cast?.kind==='manual-skill')advance(STEP);};
  return {s,c,ally,mobs,cast,advance,finish};
}

test('both performer branches learn common skills through their own earlier music training; Swing Dance stays Wanderer-only',()=>{
  for(const id of ['reverberation','metallic_sound','great_echo','gloomy_day']){
    assert.ok(canLearnSkill('wanderer',id)&&canLearnSkill('minstrel',id));
    assert.equal(canLearnSkill('dancer',id),false);
  }
  assert.equal(canLearnSkill('minstrel','swing_dance'),false);
  assert.deepEqual(missingPrereqs({ugly_dance:5},SKILLS.reverberation),[]);
  assert.deepEqual(missingPrereqs({dissonance:5},SKILLS.reverberation),[]);
  assert.equal(missingPrereqs({},SKILLS.reverberation).length,1);
});

test('Highness Heal targets one ally and admits no damage or extra party heal',t=>{
  const {c,ally,cast,finish}=setup('archBishop',{highness_heal:3},{party:true});
  c.hp=stats(c).hp*.85;ally.hp=stats(ally).hp*.45;
  const casterBefore=c.hp,allyBefore=ally.hp,sp=c.sp;
  assert.equal(manualSkillAim(c,'highness_heal'),'ally');
  assert.equal(cast('highness_heal',{allyId:ally.id}),null);
  finish();
  assert.ok(ally.hp>allyBefore+200);
  assert.ok(c.hp-casterBefore<2,'only natural regeneration reached caster');
  assert.ok(c.sp<sp-20);
  t.diagnostic(`Highness Heal r3: ${Math.round(ally.hp-allyBefore)} HP for ${Math.round(sp-c.sp)} SP.`);
});

test('Epiclesis restores HP and SP in timed pulses, revives at cast, and does not move with caster',t=>{
  const {c,ally,cast,finish,advance,s}=setup('archBishop',{epiclesis:3},{party:true});
  s.maps.meadow.monsters=[];
  ally.hp=0;ally.status='down';
  const point={x:c.x,y:c.y};
  assert.equal(manualSkillAim(c,'epiclesis'),'ground');
  assert.equal(cast('epiclesis',{point}),null);
  finish();assert.ok(ally.hp>0);
  Object.assign(ally,{...point,order:'hold',home:point,sp:0});
  const alive=ally.hp;advance(2.15);
  assert.ok(ally.hp>alive);assert.ok(ally.sp>stats(ally).regen*2.15+1);
  assert.deepEqual(supportTimed(c,'epiclesis').point,{...point,mapId:'meadow'});
  t.diagnostic(`Epiclesis r3: revival followed by first pulse and natural regen, +${(ally.hp-alive).toFixed(1)} HP/+ ${ally.sp.toFixed(1)} SP over 2.15s.`);
});

test('Praefatio shields nearby allies and Swing Dance shortens attack interval without changing attack power',()=>{
  const guard=setup('archBishop',{praefatio:4},{party:true});
  const initial=stats(guard.ally).atk;
  assert.equal(guard.cast('praefatio'),null);
  assert.ok(supportTimed(guard.ally,'praefatio')?.hp>1);
  assert.equal(stats(guard.ally).atk,initial);
  const {c,ally,cast,advance}=setup('wanderer',{swing_dance:3},{party:true});
  const plain=stats(ally);
  assert.equal(cast('swing_dance'),null);
  const hasted=stats(ally);
  assert.ok(hasted.interval<plain.interval&&hasted.speed>plain.speed);
  assert.equal(hasted.atk,plain.atk);
  advance(18);
  assert.equal(stats(ally).interval,plain.interval);
  assert.equal(supportTimed(c,'swing_dance'),null);
});

test('Adoramus and Reverberation splash around selected enemy; Metallic Sound hits single target twice',()=>{
  for(const [job,id] of [['archBishop','adoramus'],['minstrel','reverberation'],['wanderer','metallic_sound']]){
    const {s,mobs,cast,finish}=setup(job,{[id]:3});
    assert.equal(cast(id,{targetId:mobs[1].id}),null);
    finish();
    assert.ok(mobs[1].hp<3000,id);
    if(id==='metallic_sound'){
      assert.equal(mobs[0].hp,3000);assert.equal(mobs[2].hp,3000);
      assert.equal(s.effects.filter(e=>e.kind==='skill-hit').length,2);
    }else assert.ok(mobs[0].hp<3000&&mobs[2].hp<3000,id);
  }
});

test('Great Echo gains actual damage from a nearby performing party member',()=>{
  const result=allyJob=>{
    const {c,ally,mobs,cast,finish}=setup('minstrel',{great_echo:3},{party:true,allyJob});
    assert.equal(cast('great_echo',{point:{x:mobs[0].x,y:mobs[0].y}}),null);
    finish();
    return 3000-mobs[0].hp;
  };
  assert.ok(result('wanderer')>result('novice'));
});

test('Gloomy Day is a real no-damage status and new rank IDs survive a save',()=>{
  const {s,c,mobs,cast}=setup('minstrel',{gloomy_day:4});
  assert.equal(cast('gloomy_day',{targetId:mobs[0].id}),null);
  assert.equal(mobs[0].hp,3000);
  assert.ok(mobs[0].statuses.gloomyDay?.potency>.2);
  const reload=decodeSave(encodeSave(s),Date.now()).state;
  assert.equal(reload.characters.find(v=>v.id===c.id).skills.gloomy_day,4);
});

test('Duple Light adds Holy follow-up only on successful melee basic attacks',()=>{
  const {s,c,mobs,cast,advance}=setup('archBishop',{duple_light:10});
  s.maps.meadow.monsters=[mobs[0]];
  mobs[0].hp=50000;
  c.attackTimer=0;c.targetId=mobs[0].id;c.order='focus';
  assert.equal(cast('duple_light'),null);
  // The cue expires and the alternating flag flips back on the second proc.
  // Observe during the encounter rather than only after fifteen seconds.
  let proc=false;
  for(let t=0;t<15;t+=STEP){
    advance(STEP);
    if(s.effects.some(e=>e.text==='Duple Light'&&e.x===mobs[0].x)||supportTimed(c,'duple_light')?.magic===true)proc=true;
  }
  assert.ok(mobs[0].hp<50000);
  assert.ok(proc,'a real basic hit produced its extra Holy strike');
});

test('automatic Resonance rotation converts SP into distinct magic damage without a free generic buff',t=>{
  const {c,mobs,s,advance}=setup('minstrel',{metallic_sound:5,reverberation:5});
  c.buildId='minstrel-echo';c.tactics.autoSkill=true;c.order='focus';c.targetId=mobs[0].id;
  c.attributes.int=66;s.maps.meadow.monsters=[mobs[0]];mobs[0].hp=50000;
  const start=c.sp;
  const casts=new Set();
  for(let i=0;i<120;i++){
    advance(STEP);
    for(const e of s.effects)if(['Metallic Sound','Reverberation'].includes(e.text)&&e.kind==='skill')casts.add(e.id);
  }
  assert.ok(casts.size>=2);
  assert.ok(c.sp<start);
  assert.ok(s.maps.meadow.monsters[0].hp<50000,JSON.stringify({hp:s.maps.meadow.monsters[0].hp,cast:c.cast,skills:[...casts],build:stats(c).build.id}));
  assert.equal(c.buffAtk,0);
  t.diagnostic(`Resonance r5 synthetic lane: ${casts.size} successful cast cues, ${(50000-s.maps.meadow.monsters[0].hp).toFixed(0)} HP lost, ${(start-c.sp).toFixed(1)} net SP over ${(120*STEP).toFixed(1)}s.`);
});

test('Praefatio absorbs a resolved ordinary monster attack instead of changing DEF',()=>{
  const {s,c,ally,mobs,cast,advance}=setup('archBishop',{praefatio:4},{party:true});
  s.maps.meadow.monsters=[mobs[0]];
  Object.assign(mobs[0],{x:ally.x+.4,y:ally.y,targetId:ally.id,threatLock:9,timer:0});
  assert.equal(cast('praefatio'),null);
  const hp=ally.hp,def=stats(ally).def,shield=supportTimed(ally,'praefatio').hp;
  s.seed=0;advance(.5);
  assert.equal(stats(ally).def,def);
  assert.equal(ally.hp,hp);
  assert.ok(supportTimed(ally,'praefatio').hp<shield);
});

test('a Mace Battle Priest claims frontline behavior and a short physical swing range',()=>{
  const {c}=setup('priest',{mace_mastery:5});
  c.buildId='priest-mace-battle';
  assert.equal(roleOf(c),'frontline');
  assert.ok(stats(c).range<=2.7);
  assert.ok(!stats(c).isRangedAtk);
});

test('Angelus ranks increase nearby party physical defence, not attack or movement',()=>{
 function run(rank){
  const {ally,cast,finish}=setup('acolyte',{angelus:rank,divine_protection:3},{party:true});
  const before=stats(ally);
  assert.equal(cast('angelus'),null);
  finish();
  const after=stats(ally);
  assert.equal(after.atk,before.atk);
  assert.equal(after.speed,before.speed);
  return after.def-before.def;
 }
 const low=run(1),high=run(10);
 assert.ok(low>0&&high>low,'allies get rank-scaled physical defence');
});

test('Pushcart rank improves Cart Revolution rather than ordinary attack',()=>{
 function run(rank){
  const {c,mobs,cast,finish}=setup('merchant',{pushcart:rank,cart_revolution:5,mammonite:5});
  const attack=stats(c).atk, speed=stats(c).speed;
  const hp=mobs[0].hp;
  assert.equal(cast('cart_revolution',{targetId:mobs[0].id}),null);
  finish();
  return {attack,speed,damage:hp-mobs[0].hp};
 }
 const low=run(1),high=run(10);
 assert.equal(low.attack,high.attack);
 assert.equal(low.speed,high.speed);
 assert.ok(high.damage>low.damage&&low.damage>0,'the cart move deals more');
});

test('Kihop counts only standing same-map party allies and never buffs a solo fighter',()=>{
 const {s,c,ally}=setup('taekwon',{tk_kihop:5},{party:true});
 c.jobLevel=45;
 assert.equal(decodeSave(encodeSave(s)).state.characters[0].skills.tk_kihop,5);
 assert.equal(kihopPhysicalFactor(s,c),1.025);
 ally.order='retreat';
 assert.equal(kihopPhysicalFactor(s,c),1);
 ally.order='farm';ally.mapId='forest';
 assert.equal(kihopPhysicalFactor(s,c),1);
 ally.mapId=c.mapId;ally.hp=0;
 assert.equal(kihopPhysicalFactor(s,c),1);
 c.partyId=null;
 assert.equal(kihopPhysicalFactor(s,c),1);
});


test('learned Kihop increases actual native physical kick damage for Taekwon and Star Gladiator',()=>{
 function kick(job,onMap){
  const {ally,mobs,cast,finish}=setup(job,{tk_kihop:5,tk_kick:10},{party:true,seed:14});
  if(!onMap)ally.mapId='forest';
  const hp=mobs[0].hp;
  assert.equal(cast('tk_kick',{targetId:mobs[0].id}),null);
  finish();
  return hp-mobs[0].hp;
 }
 for(const job of ['taekwon','starGladiator'])assert.ok(kick(job,true)>kick(job,false),job);
});

test('Star Gladiator passives favour packs, priority targets or defence separately',()=>{
 function land(id,passive,count){
  const {s,c,mobs,cast,finish}=setup('starGladiator',{[id]:5,...(passive?{[passive]:8}:{})},{seed:14});
  s.maps.meadow.monsters=mobs.slice(0,count);
  for(const [i,m] of s.maps.meadow.monsters.entries())Object.assign(m,{hp:50000,maxHp:50000,x:c.x+1+i*.2,y:c.y});
  assert.equal(cast(id,{targetId:mobs[0].id}),null);
  finish();
  return s.maps.meadow.monsters.reduce((n,m)=>n+50000-m.hp,0);
 }
 const core=land('solar_wrath',null,1);
 assert.ok(core>0);
 assert.equal(land('solar_wrath','sg_solar_warmth',1),core);
 assert.ok(land('solar_wrath','sg_solar_warmth',2)>land('solar_wrath',null,2));
 assert.ok(land('star_mark','sg_stellar_anger',1)>land('star_mark',null,1));
 const {c}=setup('starGladiator',{sg_lunar_comfort:8});
 const withMoon=stats(c);
 c.skills={};const base=stats(c);
 assert.ok(withMoon.def>base.def);
 assert.equal(withMoon.atk,base.atk);
 assert.equal(withMoon.interval,base.interval);
 assert.equal(withMoon.speed,base.speed);
});

test('Paladin shield and holy paths use their own equipment and damage rules',()=>{
 const shield=setup('paladin',{rapid_smiting:5},{seed:0});
 const enemy=shield.mobs[0];
 assert.match(shield.cast('rapid_smiting',{targetId:enemy.id}),/equip a shield/i);
 shield.c.gear.shield={uid:'paladin-test',itemId:'guard',refine:0,affixes:[],cards:[]};
 Object.assign(enemy,{hp:50000,maxHp:50000});
 assert.equal(shield.cast('rapid_smiting',{targetId:enemy.id}),null);
 shield.finish();
 assert.ok(enemy.hp<50000);
 assert.equal(shield.s.effects.filter(e=>e.kind==='skill-hit').length,5);
 function holy(int){
  const {c,mobs,cast,finish}=setup('paladin',{gloria_domini:5},{seed:14});
  c.attributes.int=int;
  Object.assign(mobs[0],{hp:50000,maxHp:50000});
  assert.equal(cast('gloria_domini',{targetId:mobs[0].id}),null);
  finish();
  assert.equal(mobs[1].hp,3000,'does not spill onto a second foe');
  return 50000-mobs[0].hp;
 }
 assert.ok(holy(75)>holy(5),'Gloria Domini scales with INT-derived MATK');
 const vanguard=setup('paladin',{}).c;
 Object.assign(vanguard,{attributes:{},buildId:'crusader-spear'});
 const allocation=autoAllocationPlan(vanguard);
 assert.ok(allocation.int>allocation.dex&&allocation.str===undefined);
 assert.equal(stats(vanguard).build.gearRole,'Magic');
});

test('Paladin Devotion redirects a direct hit once and stops when the link is out of range',()=>{
 function run(protect,leaveRange=false,guardianHp=null){
  const {s,c,ally,mobs,cast,finish,advance}=setup('paladin',{devotion:5},{party:true,seed:0});
  ally.hp=stats(ally).hp;
  if(protect){
   assert.equal(manualSkillAim(c,'devotion'),'ally');
   assert.equal(cast('devotion',{allyId:ally.id}),null);finish();
   assert.ok(supportTimed(ally,'devotion'));assert.equal(ally.buffAtk,0);
  }
  if(leaveRange)c.x=ally.x+7;
  if(guardianHp!==null)c.hp=guardianHp;
  const m=mobs[0];s.maps.meadow.monsters=[m];
  Object.assign(m,{kind:'orcWarrior',x:ally.x+.4,y:ally.y,targetId:ally.id,threatLock:40,timer:0});
  s.seed=0;
  advance(STEP);
  const events=s.effects.filter(e=>e.kind==='incoming');
  return {target:Number(events.at(-1)?.text),transfer:events.length===2?Number(events[0].text):0,c};
 }
 const base=run(false),linked=run(true),far=run(true,true),last=run(true,false,1);
 assert.ok(base.target>0);assert.ok(linked.transfer>0);
 assert.equal(linked.target+linked.transfer,base.target);
 assert.equal(far.target,base.target);assert.equal(far.transfer,0);
 assert.ok(last.transfer>0);assert.equal(last.c.hp,0);assert.equal(last.c.status,'down');
 assert.ok(Math.abs(last.transfer+last.target-base.target)<1.1);
});

test('Martyr’s Reckoning pays its own HP cost without risking a self-KO',()=>{
 const {c,mobs,cast,finish}=setup('paladin',{martyrs_reckoning:8},{seed:0});
 const max=stats(c).hp, target=mobs[0];
 c.hp=Math.floor(max*.04);
 assert.match(cast('martyrs_reckoning',{targetId:target.id}),/not enough hp/i);
 c.hp=max;
 const before=target.hp;
 assert.equal(cast('martyrs_reckoning',{targetId:target.id}),null);finish();
 assert.ok(target.hp<before);assert.ok(c.hp<=max*.95&&c.hp>=max*.93);
});

test('Devotion shares the marked MVP strike without redirecting the accompanying pressure pulse',()=>{
 function run(link){
  const s=createGame(61),[c,ally]=s.characters,mapId='biolabs-3f';
  Object.assign(c,{job:'paladin',jobLevel:50,level:150,skills:{devotion:5},activeSkills:['devotion'],activeSkill:'devotion'});
  Object.assign(ally,{job:'archBishop',jobLevel:60,level:150,skills:{}});
  assert.equal(command(s,{type:'party',ids:[c.id,ally.id]}),null);
  assert.equal(command(s,{type:'deploy',ids:[c.id,ally.id],mapId}),null);
  for(const v of s.characters)Object.assign(v,{hp:10**8,sp:stats(v).sp,order:'hold',attackTimer:50,
    autoBuffEnabled:false,autoBattle:{...v.autoBattle,enabled:false},tactics:{...v.tactics,autoSkill:false,potionAt:0,spPotionAt:0,retreatAt:0}});
  const map=s.maps[mapId],boss=map.monsters.find(m=>m.kind==='eremesMvp');
  map.monsters=[boss];boss.timer=50;boss.x=c.x+12;boss.y=c.y;map.bossTimer=50;
  const idleMaps=new Set(Object.keys(s.maps).filter(id=>id!==mapId));
  const advance=()=>tick(s,STEP,{idleMaps});
  if(link){
   assert.equal(command(s,{type:'manual-skill',ids:[c.id],skillId:'devotion',allyId:ally.id,mapId}),null);
   while(c.cast?.kind==='manual-skill')advance();
  }
  s.effects.length=0;
  map.telegraph={x:ally.x,y:ally.y,radius:6,remaining:STEP/2,cleaveTarget:ally.id,cleaveOriginal:ally.id};
  advance();
  const bossDamage=s.effects.filter(e=>e.kind==='boss-hit').map(e=>Number(e.text));
  const transfer=s.effects.filter(e=>e.kind==='incoming').map(e=>Number(e.text));
  return {bossDamage,transfer};
 }
 const base=run(false),guarded=run(true);
 assert.equal(base.bossDamage.length,3);
 assert.deepEqual(guarded.bossDamage.slice(1),base.bossDamage.slice(1),'splash pressure is not transferred');
 assert.equal(guarded.transfer.length,1);
 assert.equal(guarded.transfer[0]+guarded.bossDamage[0],base.bossDamage[0]);
});

test('Gypsy Arrow Vulcan requires a worn whip and lands three hits on one target',()=>{
 const {c,mobs,s,cast,finish}=setup('gypsy',{gypsy_arrow_vulcan:8,slinging_arrow:1},{seed:0});
 assert.match(cast('gypsy_arrow_vulcan',{targetId:mobs[0].id}),/equip a whip/i);
 c.gear.weapon={uid:'gypsy-test-whip',itemId:'armory_weapon_whip_30',cards:[],refine:0,affixes:[]};
 Object.assign(mobs[0],{hp:50000,maxHp:50000});
 assert.equal(cast('gypsy_arrow_vulcan',{targetId:mobs[0].id}),null);finish();
 assert.equal(s.effects.filter(e=>e.kind==='skill-hit').length,3);
 assert.equal(mobs[1].hp,3000);
});

test('Clown and Gypsy lend DEX to a teammate, not themselves',()=>{
 for(const job of ['clown','gypsy']){
  assert.ok(canLearnSkill(job,'marionette_control'));
  assert.deepEqual(missingPrereqs({[job==='clown'?'musical_lesson':'dance_lesson']:3},SKILLS.marionette_control),[]);
  const {ally,c,cast,finish}=setup(job,{marionette_control:8},{party:true});
  const before=stats(ally), own=stats(c);
  setSupportTimed(ally,'marionette_control',{remaining:10,dex:4});
  assert.equal(cast('marionette_control'),null);finish();
  assert.equal(stats(ally).roAttributes.dex.total,before.roAttributes.dex.total+16);
  assert.equal(stats(c).roAttributes.dex.total,own.roAttributes.dex.total);
  assert.equal(ally.buffAtk,0);
  c.skills.marionette_control=1;c.skillTimers={};c.cooldown=0;
  const sp=c.sp;
  assert.notEqual(cast('marionette_control'),null);
  assert.equal(c.sp,sp,'a weaker recast that cannot improve anyone does not consume SP');
  assert.equal(supportTimed(ally,'marionette_control')?.dex,16);
 }
 const solo=setup('clown',{marionette_control:8});
 assert.notEqual(solo.cast('marionette_control'),null);
 assert.equal(supportTimed(solo.c,'marionette_control'),null);
});

test('Gypsy Tarot curses the aimed group through the real magic attack path',()=>{
 const {c,mobs,cast,finish}=setup('gypsy',{gypsy_tarot:5,dance_lesson:3},{seed:0});
 for(const m of mobs)Object.assign(m,{hp:50000,maxHp:50000,y:c.y});
 assert.equal(cast('gypsy_tarot',{targetId:mobs[0].id}),null);finish();
 assert.ok(mobs.slice(0,2).every(m=>m.hp<50000&&m.statuses.curse?.remaining>0));
});

test('Clown Magic Strings reduces variable casts without changing cooldown or attack speed',()=>{
 const {c,ally,cast,finish}=setup('clown',{magic_strings:10},{allyJob:'mage',party:true});
 const before=stats(ally);
 assert.ok(before.castTime>0);
 assert.match(cast('magic_strings'),/equip a musical instrument/i);
 c.gear.weapon={uid:'magic-strings-lute',itemId:'armory_weapon_instrument_30',cards:[],refine:0,affixes:[]};
 assert.equal(cast('magic_strings'),null);finish();
 const after=stats(ally);
 assert.ok(after.castTime<before.castTime);
 assert.equal(after.cooldown,before.cooldown);
 assert.equal(after.interval,before.interval);
});


test('Magic Strings shortens an aimed variable cast but retains the explicit skill windup',()=>{
 function timer(job,id,withSong,attributes){
  const {s,ally,mobs}=setup('clown',{}, {allyJob:job,party:true});
  Object.assign(ally,{level:150,jobLevel:70,attributes,skills:{[id]:3},activeSkills:[id],activeSkill:id});
  ally.sp=stats(ally).sp;
  if(withSong)setSupportTimed(ally,'magic_strings',{remaining:12,reduction:.20});
  assert.equal(command(s,{type:'manual-skill',ids:[ally.id],mapId:'meadow',skillId:id,targetId:mobs[0].id}),null);
  return ally.cast?.total;
 }
 const normal=timer('mage','fire_bolt',false,{}),shorter=timer('mage','fire_bolt',true,{});
 assert.ok(normal>0&&shorter>0&&shorter<normal);
 const attrs={dex:120,int:120};
 const fixed=timer('warlock','wl_crimson_rock',false,attrs);
 assert.ok(fixed>0);
 assert.equal(timer('warlock','wl_crimson_rock',true,attrs),fixed);
});

test('Champion combo requires its own hit on the same enemy, spends the opening once and expires',()=>{
 const {c,mobs,s,cast,finish,advance}=setup('champion',{glacier_fist:8,chain_crush_combo:8},{seed:0});
 for(const m of mobs)Object.assign(m,{hp:50000,maxHp:50000});
 const a={targetId:mobs[0].id},b={targetId:mobs[1].id};
 assert.match(cast('chain_crush_combo',a),/Glacier Fist/);
 assert.equal(cast('glacier_fist',a),null);finish();advance(.9);
 assert.match(cast('chain_crush_combo',b),/Glacier Fist/);
 s.effects.length=0;
 assert.equal(cast('chain_crush_combo',a),null);finish();
 assert.equal(s.effects.filter(e=>e.kind==='skill-hit').length,4);
 c.skillTimers={};c.cooldown=0;
 assert.match(cast('chain_crush_combo',a),/Glacier Fist/);
 assert.equal(cast('glacier_fist',a),null);finish();advance(5.1);
 assert.match(cast('chain_crush_combo',a),/Glacier Fist/);
});

test('Champion Zen boosts one landed palm without empowering other attacks or filling Sura spheres',()=>{
 function damage(zen,job='champion'){
  const {c,mobs,cast,finish}=setup(job,{raging_palm_strike:8,champion_zen:10,sr_tiger_cannon:3},{seed:0});
  const target=mobs[0];target.hp=target.maxHp=50000;
  const t={targetId:target.id};
  if(zen){assert.equal(cast('champion_zen'),null);finish();}
  c.cooldown=0;
  if(job==='sura')assert.match(cast('sr_tiger_cannon',t),/spirit spheres/i);
  assert.equal(cast('raging_palm_strike',t),null);finish();
  return 50000-target.hp;
 }
 assert.ok(damage(true)>damage(false));
 damage(true,'sura');
});

test('Creator combines poison with a targeted flask and keeps potion stock separate from skill healing',()=>{
 function flask(poison){
  const {s,c,mobs,cast,finish}=setup('creator',{corrosive_flask:6,creator_acid:5},{seed:0});
  s.maps.meadow.monsters=mobs;
  for(const m of mobs){m.hp=m.maxHp=50000;m.x=c.x+1;m.y=c.y;}
  if(poison)mobs[0].statuses={poison:{sourceId:c.id,potency:0,remaining:20}};
  assert.equal(cast('corrosive_flask',{targetId:mobs[0].id}),null);finish();
  return mobs.map(m=>50000-m.hp);
 }
 const plain=flask(false),poisoned=flask(true);
 assert.ok(poisoned[0]>plain[0]&&plain[0]>0);
 assert.deepEqual(poisoned.slice(1),plain.slice(1));
 const {s,c,ally,cast,finish}=setup('creator',{slim_potion_pitcher:7},{party:true});
 c.hp=stats(c).hp*.5;ally.hp=stats(ally).hp*.5;
 const before=[c.hp,ally.hp],stock=JSON.stringify(s.inventory.items), carried=c.potions;
 assert.equal(cast('slim_potion_pitcher'),null);finish();
 assert.ok(c.hp>before[0]&&ally.hp>before[1]);
 assert.equal(JSON.stringify(s.inventory.items),stock);
 assert.equal(c.potions,carried);
});

test('Creator healing patch stays on the aimed floor and does not revive',()=>{
 const {c,ally,s,cast,finish,advance}=setup('creator',{cultivate_plant:8},{party:true});
 const point={x:ally.x,y:ally.y};
 ally.hp=stats(ally).hp*.5;
 assert.equal(cast('cultivate_plant',{point}),null);finish();
 const pad=supportTimed(c,'cultivate_plant');
 assert.deepEqual(pad?.point,{...point,mapId:'meadow'});
 c.x=point.x+5;c.home={x:c.x,y:c.y};
 s.effects.length=0;
 advance(2.1);
 assert.ok(s.effects.some(e=>e.kind==='heal'&&e.x===ally.x&&e.y===ally.y));
 assert.ok(!s.effects.some(e=>e.kind==='heal'&&e.x===c.x&&e.y===c.y));
 ally.hp=0;advance(2.1);assert.equal(ally.hp,0);
});

test('Full Chemical Protection reduces ranged basic hits but not melee damage',()=>{
 function hit(kind,buff){
  const {c,ally,mobs,s,cast,finish,advance}=setup('creator',{full_chemical_protection:10},{party:true,seed:0});
  if(buff){assert.equal(cast('full_chemical_protection'),null);finish();assert.equal(ally.buffAtk,0);}
  const mob=mobs[0];s.maps.meadow.monsters=[mob];s.effects.length=0;
  const x=ally.x+(kind==='orcArcher'?4.4:.35);
  Object.assign(mob,{kind,x,y:ally.y,home:{x,y:ally.y},targetId:ally.id,threatLock:40,timer:0});
  s.seed=0;advance(STEP);
  return Number(s.effects.find(e=>e.kind==='incoming')?.text);
 }
 const bare=hit('orcArcher',false),coated=hit('orcArcher',true);
 assert.ok(bare>0&&coated>0&&coated<bare);
 assert.equal(hit('orcWarrior',false),hit('orcWarrior',true));
});

test('Creator rotation primes a real Acid Demonstration hit and skips auto-coating melee-only fights',()=>{
 for(const ranged of [false,true]){
  const {s,c,mobs,advance}=setup('creator',{full_chemical_protection:10,creator_acid:5,corrosive_flask:5},{seed:0});
  const before=c.sp,m=mobs[0],melee=c.x+1.5;
  Object.assign(m,{kind:ranged?'orcArcher':'orcWarrior',x:ranged?c.x+4.4:melee,y:c.y,hp:50000,maxHp:50000,timer:80});
  s.maps.meadow.monsters=[m];c.autoBuffs=['full_chemical_protection'];c.autoBuffEnabled=true;
  c.activeSkills=['creator_acid','corrosive_flask'];c.tactics.autoSkill=true;c.order='focus';c.targetId=m.id;
  const castNames=new Set();
  for(let i=0;i<30;i++){advance(STEP);for(const e of s.effects)castNames.add(e.text);}
  assert.equal(Boolean(supportTimed(c,'full_chemical_protection')),ranged);
  if(!ranged){
   assert.ok(m.statuses?.poison?.remaining>0);
   assert.ok(castNames.has('Corrosive Flask'));
  }
  assert.ok(c.sp<before);
 }
});

test('Stalker Chase Walk improves movement and opens one dagger-only Ambush',()=>{
 const {c,mobs,cast,finish}=setup('stalker',{stalker_chase_walk:10,dagger_ambush:8},{seed:0});
 const m=mobs[0];m.hp=m.maxHp=50000;const t={targetId:m.id};
 assert.match(cast('dagger_ambush',t),/equip a dagger/i);
 c.gear.weapon={uid:'stalker-test-dagger',itemId:'knife',cards:[],refine:0,affixes:[]};
 const baseline=stats(c);
 assert.match(cast('dagger_ambush',t),/Chase Walk/);
 assert.equal(cast('stalker_chase_walk'),null);finish();
 assert.ok(stats(c).speed>baseline.speed);
 assert.equal(stats(c).interval,baseline.interval);
 c.cooldown=0;
 assert.equal(cast('dagger_ambush',t),null);finish();assert.ok(m.hp<50000);
 c.skillTimers={};c.cooldown=0;
 assert.match(cast('dagger_ambush',t),/Chase Walk/);
});

test('Stalker melee parry spends one charge; ranged hits do not consume a charge',()=>{
 for(const ranged of [false,true]){
  const {s,c,mobs,cast,finish,advance}=setup('stalker',{counter_instinct:10},{seed:0});
  assert.equal(cast('counter_instinct'),null);finish();
  const m=mobs[0],x=c.x+(ranged?4.4:.35);s.maps.meadow.monsters=[m];
  Object.assign(m,{kind:ranged?'orcArcher':'orcWarrior',x,y:c.y,home:{x,y:c.y},targetId:c.id,threatLock:30,timer:0});
  s.seed=0;advance(STEP);
  assert.equal(supportTimed(c,'counter_instinct')?.hits,ranged?3:2);
 }
});

test('Whitesmith Cart Momentum boosts a landed ram once without raising attack speed',()=>{
 function ram(buff){
  const {c,mobs,cast,finish}=setup('whitesmith',{cart_termination:8,whitesmith_cart_boost:10},{seed:0});
  const m=mobs[0];m.hp=m.maxHp=50000;const t={targetId:m.id},before=stats(c);
  if(buff){
   assert.equal(cast('whitesmith_cart_boost'),null);finish();
   assert.ok(stats(c).speed>before.speed);assert.equal(stats(c).interval,before.interval);
  }
  c.cooldown=0;
  assert.equal(cast('cart_termination',t),null);finish();
  if(buff)assert.equal(supportTimed(c,'whitesmith_cart_boost')?.charged,false);
  return 50000-m.hp;
 }
 assert.ok(ram(true)>ram(false));
});

test('Maximum Power Thrust spends a charge on a landed melee basic hit, not a skill',()=>{
 const {c,s,mobs,cast,finish,advance}=setup('whitesmith',{maximum_power_thrust:10,melt_down:6},{seed:0});
 const m=mobs[0];s.maps.meadow.monsters=[m];m.hp=m.maxHp=50000;
 assert.equal(cast('maximum_power_thrust'),null);finish();
 const power=supportTimed(c,'maximum_power_thrust');assert.equal(power?.charges,5);
 c.cooldown=0;assert.equal(cast('melt_down',{targetId:m.id}),null);finish();
 assert.equal(power.charges,5);
 c.order='focus';c.targetId=m.id;c.attackFlash=0;c.attackTimer=0;
 advance(STEP);
 assert.equal(power.charges,4);
});

test('Shadow Chaser can spread a real Envenom poison but cannot spread it to elite targets',()=>{
 const {c,s,mobs,cast,finish}=setup('shadowChaser',{envenom:5,sc_deadly_infection:9},{seed:0});
 for(const m of mobs){m.hp=m.maxHp=50000;m.y=c.y;}mobs[2].isElite=true;
 const t={targetId:mobs[0].id};
 assert.match(cast('sc_deadly_infection',t),/poisoned enemy/i);
 assert.equal(cast('envenom',t),null);finish();
 assert.ok(mobs[0].statuses?.poison?.remaining>0);
 c.cooldown=0;s.effects.length=0;
 assert.equal(cast('sc_deadly_infection',t),null);finish();
 assert.ok(mobs[1].statuses?.poison?.remaining>0);
 assert.equal(mobs[2].statuses?.poison,undefined);
 assert.ok(!s.effects.some(e=>e.kind==='skill-hit'));
});

test('Chaos Panic fears ordinary targets without affecting nearby elite control resistance',()=>{
 const {c,mobs,cast,finish}=setup('shadowChaser',{sc_chaos_panic:8},{seed:0});
 for(const m of mobs)Object.assign(m,{hp:50000,maxHp:50000,x:c.x+1,y:c.y});
 mobs[1].isElite=true;
 const at={point:{x:c.x+1,y:c.y}};
 assert.equal(manualSkillAim(c,'sc_chaos_panic'),'ground');
 assert.equal(cast('sc_chaos_panic',at),null);finish();
 assert.ok(mobs[0].statuses?.fear?.remaining>0);
 assert.equal(mobs[1].statuses?.fear,undefined);
});

test('Shadow Spell echoes only each third landed dagger basic hit',()=>{
 const {s,c,mobs,cast,finish,advance}=setup('shadowChaser',{sc_shadow_spell:10},{seed:0});
 const target=mobs[0];s.maps.meadow.monsters=[target];target.hp=target.maxHp=50000;
 assert.match(cast('sc_shadow_spell'),/equip a dagger/i);
 c.gear.weapon={uid:'shadow-echo-dagger',itemId:'knife',cards:[],affixes:[],refine:0};
 assert.equal(cast('sc_shadow_spell'),null);finish();
 c.order='focus';c.targetId=target.id;
 const echo=supportTimed(c,'sc_shadow_spell');
 for(let hit=1;hit<=3;hit++){
  c.attackFlash=0;c.attackTimer=0;c.cooldown=0;
  s.seed=0;s.effects.length=0;advance(STEP);
  assert.equal(s.effects.some(e=>e.kind==='skill'&&e.text==='Shadow Spell'),hit===3);
  assert.equal(echo.charges,hit===3?2:3);
 }
});

test('Deadly Infection cannot extend a stronger poison on an already poisoned recipient',()=>{
 const {c,mobs,cast,finish}=setup('shadowChaser',{sc_deadly_infection:9},{seed:0});
 for(const m of mobs){m.hp=m.maxHp=50000;m.y=c.y;}
 const source=mobs[0];
 source.statuses={poison:{sourceId:c.id,potency:600,remaining:10}};
 mobs[2].statuses={poison:{sourceId:'old-caster',potency:800,remaining:.5}};
 assert.equal(cast('sc_deadly_infection',{targetId:source.id}),null);finish();
 assert.ok(mobs[1].statuses?.poison?.potency>0&&mobs[1].statuses.poison.potency<600);
 assert.equal(mobs[2].statuses?.poison?.sourceId,'old-caster');
 assert.ok(mobs[2].statuses.poison.remaining<=.5);
});

test('Dimensional Door moves only its caster to the selected reachable point',()=>{
 const {c,ally,cast,finish}=setup('shadowChaser',{sc_dimensional_door:5},{party:true});
 const position={x:ally.x,y:ally.y},goal={x:c.x+3,y:c.y};
 assert.match(cast('sc_dimensional_door',{point:{x:c.x+10,y:c.y}}),/out of range/i);
 assert.equal(cast('sc_dimensional_door',{point:goal}),null);finish();
 assert.deepEqual({x:c.x,y:c.y},goal);
 assert.deepEqual({x:ally.x,y:ally.y},position);
});

test('Full Strip exposure buffs physical dagger hits but not the Ghost echo',()=>{
 function hit(exposed){
  const {s,c,mobs,advance}=setup('shadowChaser',{sc_shadow_spell:10},{seed:0});
  const target=mobs[0];s.maps.meadow.monsters=[target];target.hp=target.maxHp=50000;
  c.gear.weapon={uid:'shadow-bonus-dagger',itemId:'knife',cards:[],affixes:[],refine:0};
  setSupportTimed(c,'sc_shadow_spell',{remaining:18,chain:2,charges:3,factor:.48});
  if(exposed)target.statuses={exposed:{remaining:8,potency:0,sourceId:c.id}};
  c.order='focus';c.targetId=target.id;c.attackFlash=0;c.attackTimer=0;s.seed=0;
  advance(STEP);
  return [Number(s.effects.find(e=>e.kind==='hit')?.text),Number(s.effects.find(e=>e.kind==='skill-hit')?.text)];
 }
 const clean=hit(false),exposed=hit(true);
 assert.ok(clean[0]>0&&clean[1]>0);
 assert.ok(exposed[0]>clean[0]);
 assert.equal(exposed[1],clean[1]);
});

test('Wanderer songs improve their intended stat without changing physical attack or cooldown',()=>{
 const {c,ally,cast,finish}=setup('wanderer',{lover_symphony:10,moonlight_serenade:10},{party:true});
 assert.match(cast('lover_symphony'),/equip a whip/i);
 c.gear.weapon={uid:'duet-whip',itemId:'armory_weapon_whip_30',cards:[],affixes:[],refine:0};
 const before=stats(ally);
 assert.equal(cast('lover_symphony'),null);finish();
 assert.equal(supportTimed(ally,'lover_symphony')?.bonus,.12);
 assert.equal(stats(ally).mdef,before.mdef);
 assert.equal(stats(ally).matk,before.matk);
 c.cooldown=0;
 assert.equal(cast('moonlight_serenade'),null);finish();
 const after=stats(ally);
 assert.ok(after.matk>before.matk);
 assert.equal(after.atk,before.atk);assert.equal(after.interval,before.interval);assert.equal(after.cooldown,before.cooldown);
});

test('Minstrel Windmill Rush boosts a teammate’s basic hit without raising displayed skill attack or attack speed',()=>{
 function swing(song){
  const {s,c,ally,mobs,cast,finish,advance}=setup('minstrel',{windmill_rush:10},{party:true,seed:0});
  const before=stats(ally),m=mobs[0];
  c.gear.weapon={uid:'windmill-lute',itemId:'armory_weapon_instrument_30',cards:[],affixes:[],refine:0};
  if(song){assert.equal(cast('windmill_rush'),null);finish();}
  assert.equal(stats(ally).atk,before.atk);assert.equal(stats(ally).interval,before.interval);
  s.maps.meadow.monsters=[m];m.hp=m.maxHp=50000;m.x=ally.x+.8;m.y=ally.y;
  ally.order='focus';ally.targetId=m.id;ally.attackTimer=0;ally.attackFlash=0;s.seed=0;advance(STEP);
  return 50000-m.hp;
 }
 assert.ok(swing(true)>swing(false));
});

test('Lover Symphony is not auto-cast in ordinary fights but can be manually prepared',()=>{
 const {s,c,mobs,cast,finish,advance}=setup('wanderer',{lover_symphony:10},{seed:0});
 c.gear.weapon={uid:'ward-whip',itemId:'armory_weapon_whip_30',cards:[],affixes:[],refine:0};
 c.autoBuffs=['lover_symphony'];c.autoBuffEnabled=true;c.tactics.autoSkill=true;
 s.maps.meadow.monsters=[mobs[0]];c.order='focus';c.targetId=mobs[0].id;
 const before=c.sp;
 advance(1);
 assert.equal(supportTimed(c,'lover_symphony'),null);
 assert.equal(c.sp,before);
 assert.equal(cast('lover_symphony'),null);finish();
 assert.ok(supportTimed(c,'lover_symphony'));
});

test('Song of Mana adds regeneration and Echo Song does not multiply an existing stronger Angelus',()=>{
 const {c,ally,cast,finish,advance}=setup('minstrel',{song_of_mana:10,echo_song:10},{party:true});
 c.gear.weapon={uid:'mana-lute',itemId:'armory_weapon_instrument_30',cards:[],affixes:[],refine:0};
 setSupportTimed(ally,'angelus',{remaining:10,defense:.33});
 const before=stats(ally);ally.sp=before.sp*.5;
 assert.equal(cast('song_of_mana'),null);finish();
 assert.ok(Math.abs(stats(ally).regen-before.regen-1.2)<1e-8);
 const sp=ally.sp;advance(1);assert.ok(ally.sp-sp>before.regen+1);
 c.cooldown=0;assert.equal(cast('echo_song'),null);finish();
 assert.equal(stats(ally).def,before.def);
});

test('Deep Sleep Lullaby pauses an ordinary target until a real hit wakes it',()=>{
 const {s,c,mobs,cast,finish,advance}=setup('minstrel',{deep_sleep_lullaby:10,clown_arrow:5},{seed:0});
 c.gear.weapon={uid:'sleep-lute',itemId:'armory_weapon_instrument_30',cards:[],affixes:[],refine:0};
 const m=mobs[0];s.maps.meadow.monsters=[m];m.hp=m.maxHp=50000;
 const point={x:m.x,y:m.y};
 assert.equal(cast('deep_sleep_lullaby',{point}),null);finish();
 m.kind='orcWarrior';m.targetId=c.id;m.threatLock=40;m.timer=0;m.attackFlash=0;
 s.effects.length=0;advance(.3);assert.ok(!s.effects.some(e=>e.kind==='incoming'));
 c.cooldown=0;assert.equal(cast('clown_arrow',{targetId:m.id}),null);finish();
 advance(.3);assert.ok(s.effects.some(e=>e.kind==='incoming'));
});

test('GX Weapon Blocking opens one counter against the actual melee attacker with either weapon family',()=>{
 for(const weapon of ['armory_weapon_dagger_50','armory_weapon_katar_50']){
  const {s,c,mobs,cast,finish,advance}=setup('guillotineCross',{gx_weapon_blocking:10,gx_counter_slash:9},{seed:0});
  c.level=60;
  c.gear.weapon={itemId:weapon,uid:'gx-test',affixes:[],cards:[],refine:0};
  for(const m of mobs)Object.assign(m,{hp:50000,maxHp:50000});
  assert.match(cast('gx_counter_slash',{targetId:mobs[0].id}),/weapon blocking/i);
  assert.equal(cast('gx_weapon_blocking'),null);finish();
  Object.assign(mobs[0],{kind:'orcWarrior',x:c.x+.4,y:c.y,home:{x:c.x+.4,y:c.y},targetId:c.id,threatLock:30,timer:0});
  s.seed=Array.from({length:10000},(_,n)=>n).find(seed=>{
   const probe={seed};return random(probe)<.65&&random(probe)<.25;
  });
  advance(STEP);c.cooldown=0;
  assert.match(cast('gx_counter_slash',{targetId:mobs[1].id}),/weapon blocking/i);
  assert.equal(cast('gx_counter_slash',{targetId:mobs[0].id}),null);finish();
  c.cooldown=0;c.skillTimers={};
  assert.match(cast('gx_counter_slash',{targetId:mobs[0].id}),/weapon blocking/i);
 }
});

test('GX manual smoke spends one preparation charge and skips poisoned or elite enemies',()=>{
 const {s,c,mobs,cast,finish}=setup('guillotineCross',{gx_poisoning_weapon:10,gx_poison_smoke:10},{seed:0});
 c.gear.weapon={itemId:'armory_weapon_dagger_50',uid:'gx-smoke-dagger',cards:[],affixes:[],refine:0};
 const [fresh,already,elite]=mobs,aim={point:{x:c.x+1,y:c.y}};
 for(const m of mobs)Object.assign(m,{x:c.x+1,y:c.y,hp:50000,maxHp:50000});
 already.statuses={poison:{remaining:2,potency:60,sourceId:c.id}};elite.isElite=true;
 assert.match(cast('gx_poison_smoke',aim),/poisoning weapon/i);
 assert.equal(cast('gx_poisoning_weapon'),null);finish();c.cooldown=0;
 const charges=supportTimed(c,'gx_poisoning_weapon').charges;
 assert.equal(cast('gx_poison_smoke',aim),null);finish();
 assert.equal(supportTimed(c,'gx_poisoning_weapon').charges,charges-1);
 assert.ok(fresh.statuses?.poison?.remaining>0);
 assert.equal(already.statuses.poison.potency,60);assert.equal(elite.statuses?.poison,undefined);
});

test('Soul Reaper Esha uses a collected soul and slows ordinary enemies without opening Eswhoo',()=>{
 const {c,mobs,cast,finish}=setup('soulReaper',{sre_esha:8,sre_soul_collection:5,sre_eswhoo:5},{seed:0});
 for(const m of mobs)Object.assign(m,{hp:50000,maxHp:50000,x:c.x+1,y:c.y});
 mobs[1].isElite=true;
 const target={targetId:mobs[0].id};
 assert.match(cast('sre_esha',target),/soul energy/i);
 assert.equal(cast('sre_soul_collection'),null);finish();c.cooldown=0;
 assert.equal(cast('sre_esha',target),null);finish();c.cooldown=0;
 assert.ok(mobs[0].statuses?.slow?.remaining>0);
 assert.equal(mobs[1].statuses?.slow,undefined);
 assert.match(cast('sre_eswhoo',target),/land espa/i);
});

test('Soul Curse binds to one live target and Curse Explosion consumes it without holding enemies',()=>{
 const {c,mobs,cast,finish,advance}=setup('soulReaper',{sre_soul_collection:5,sre_soul_curse:8,sre_curse_explosion:8,sre_eswhoo:5});
 for(const [i,m] of mobs.entries())Object.assign(m,{hp:50000,maxHp:50000,x:c.x+i+1,y:c.y});
 const a={targetId:mobs[0].id},b={targetId:mobs[1].id};
 assert.match(cast('sre_curse_explosion',a),/land soul curse/i);
 assert.equal(cast('sre_soul_collection'),null);finish();advance(16);c.cooldown=0;c.sp=stats(c).sp;
 assert.equal(cast('sre_soul_curse',a),null);finish();c.cooldown=0;
 assert.match(cast('sre_curse_explosion',b),/land soul curse/i);
 assert.match(cast('sre_eswhoo',a),/land espa/i);
 const hp=mobs.map(v=>v.hp);
 assert.equal(cast('sre_curse_explosion',a),null);finish();
 assert.ok(mobs.every((m,i)=>m.hp<hp[i]));
 advance(9);c.cooldown=0;
 assert.match(cast('sre_curse_explosion',a),/land soul curse/i);
});

test('Soul Curse openings expire and are not restored by saves',()=>{
 const {s,c,mobs,cast,finish,advance}=setup('soulReaper',{sre_soul_collection:5,sre_soul_curse:1,sre_curse_explosion:1});
 const a={targetId:mobs[0].id};
 assert.equal(cast('sre_soul_collection'),null);finish();advance(9);c.cooldown=0;
 assert.equal(cast('sre_soul_curse',a),null);finish();
 const reloaded=decodeSave(encodeSave(s)).state.characters[0];
 assert.equal(reloaded.skills.sre_soul_curse,1);
 assert.equal(reloaded.soulCurse,undefined);
 advance(6);c.cooldown=0;
 assert.match(cast('sre_curse_explosion',a),/land soul curse/i);
});

test('Super Novice Cold Bolt has spell range and only slows an ordinary target',()=>{
 for(const isElite of [false,true]){
  const {c,mobs,cast,finish}=setup('superNovice',{sn_cold_bolt:7},{seed:0});
  const m=mobs[0];Object.assign(m,{hp:50000,maxHp:50000,x:c.x+5.5,y:c.y,isElite});
  assert.equal(cast('sn_cold_bolt',{targetId:m.id}),null);finish();
  assert.ok(m.hp<50000);
  assert.equal(Boolean(m.statuses?.slow?.remaining>0),!isElite);
 }
 assert.equal(canLearnSkill('novice','sn_cold_bolt'),false);
 assert.equal(canLearnSkill('novice','sn_blessing'),false);
 assert.equal(canLearnSkill('novice','sn_bash'),false);
});

test('Super Novice Blessing raises a nearby ally’s ATK; it does not raise MATK',()=>{
 const {ally,cast,finish}=setup('superNovice',{sn_blessing:7},{party:true});
 const old=stats(ally);assert.equal(cast('sn_blessing'),null);finish();
 assert.ok(stats(ally).atk>old.atk);
 assert.equal(stats(ally).matk,old.matk);
});

test('Super Novice Blessing never extends a stronger generic attack buff',()=>{
 const {ally,cast,finish,advance}=setup('superNovice',{sn_blessing:7},{party:true});
 const old=stats(ally).atk;
 ally.buffAtk=.35;ally.buffTimer=1.5;
 const stronger=stats(ally).atk;
 assert.equal(cast('sn_blessing'),null);finish();
 assert.ok(ally.buffTimer<=1.5);
 assert.equal(stats(ally).atk,stronger);
 advance(2);
 assert.ok(stats(ally).atk>old&&stats(ally).atk<stronger);
 assert.equal(ally.buffAtk,0);
});

test('Sura Dragon Combo opens Fallen Empire against only the same living enemy',()=>{
 const {c,mobs,cast,finish,advance}=setup('sura',{sr_dragon_combo:8,sr_fallen_empire:8},{seed:0});
 for(const [i,m] of mobs.entries())Object.assign(m,{hp:50000,maxHp:50000,x:c.x+1+i*.4,y:c.y});
 const a={targetId:mobs[0].id},b={targetId:mobs[1].id};
 assert.match(cast('sr_fallen_empire',a),/land dragon combo/i);
 assert.equal(cast('sr_dragon_combo',a),null);finish();c.cooldown=0;
 assert.match(cast('sr_fallen_empire',b),/land dragon combo/i);
 assert.equal(cast('sr_fallen_empire',a),null);finish();
 c.skillTimers.sr_fallen_empire=0;c.cooldown=0;
 assert.match(cast('sr_fallen_empire',a),/land dragon combo/i);
 c.skillTimers.sr_dragon_combo=0;c.sp=stats(c).sp;
 assert.equal(cast('sr_dragon_combo',a),null);finish();advance(6);c.cooldown=0;
 assert.match(cast('sr_fallen_empire',a),/land dragon combo/i);
});

test('Sura Earth Shaker slows an ordinary close enemy but does not control a nearby elite',()=>{
 const {c,mobs,cast,finish}=setup('sura',{sr_earth_shaker:5},{seed:0});
 for(const [i,m] of mobs.entries())Object.assign(m,{hp:50000,maxHp:50000,x:c.x+1+i*.4,y:c.y,isElite:i===1});
 assert.equal(cast('sr_earth_shaker'),null);finish();
 assert.ok(mobs[0].statuses?.slow?.remaining>0);
 assert.equal(mobs[1].statuses?.slow,undefined);
});

test('Sorcerer Warmer heals only living allies at the chosen spot without summoning or reviving',()=>{
 const {s,c,ally,cast,finish,advance}=setup('sorcerer',{so_warmer:5},{party:true,seed:0});
 s.maps.meadow.monsters=[];
 const spot={x:c.x+5,y:c.y};
 Object.assign(ally,{...spot,home:spot,order:'hold',hp:stats(ally).hp*.4});
 c.hp=stats(c).hp*.4;
 const before=ally.hp,self=c.hp;
 assert.equal(cast('so_warmer',{point:spot}),null);finish();advance(2.1);
 assert.ok(ally.hp-before>stats(ally).hp*.03);
 assert.ok(c.hp-self<stats(c).hp*.02);
 assert.ok(!c.summon);
 ally.hp=0;ally.status='down';advance(2.1);
 assert.equal(ally.hp,0);
});

test('Sorcerer Striking targets a single ally without stacking or prolonging buffs',()=>{
 const {c,ally,cast,finish,advance}=setup('sorcerer',{so_striking:7},{party:true});
 const old=stats(ally),own=stats(c).atk;
 assert.equal(manualSkillAim(c,'so_striking'),'ally');
 assert.notEqual(cast('so_striking',{allyId:c.id}),null);
 assert.equal(cast('so_striking',{allyId:ally.id}),null);finish();
 const raised=stats(ally).atk;
 assert.ok(raised>old.atk);assert.equal(stats(ally).matk,old.matk);assert.equal(stats(c).atk,own);
 ally.buffAtk=.3;ally.buffTimer=1;
 assert.equal(stats(ally).atk,Math.round(old.atk*1.3));
 advance(1.1);assert.equal(stats(ally).atk,raised);
 advance(16);assert.equal(stats(ally).atk,old.atk);
});

test('Sorcerer Vacuum Extreme pins ordinary targets but neither damages nor controls elites',()=>{
 const {c,mobs,cast,finish}=setup('sorcerer',{so_vacuum:5});
 for(const [i,m] of mobs.entries())Object.assign(m,{hp:50000,maxHp:50000,x:c.x+2+i*.4,y:c.y,isElite:i===1});
 assert.equal(cast('so_vacuum',{point:{x:c.x+2,y:c.y}}),null);finish();
 assert.ok(mobs[0].statuses?.immobilize?.remaining>0);
 assert.equal(mobs[1].statuses?.immobilize,undefined);
 assert.ok(mobs.every(m=>m.hp===50000));
});

test('Genetic Blood Sucker heals its caster on ordinary hits only, with a percentage cap',()=>{
 for(const isElite of [false,true]){
  const {c,mobs,cast,finish}=setup('genetic',{gen_blood_sucker:10},{seed:0});
  const m=mobs[0];Object.assign(m,{hp:50000,maxHp:50000,isElite});
  c.hp=stats(c).hp*.5;
  const before=c.hp;
  assert.equal(cast('gen_blood_sucker',{targetId:m.id}),null);finish();
  assert.ok(m.hp<50000);
  const healed=c.hp-before;
  assert.ok(healed<=stats(c).hp*.045+5);
  assert.equal(healed>5,!isElite);
 }
});

test('Genetic Illusion Doping only blinds ordinary enemies and never deals damage',()=>{
 const {c,mobs,cast,finish}=setup('genetic',{gen_illusion_doping:5});
 for(const [i,m] of mobs.entries())Object.assign(m,{hp:50000,maxHp:50000,x:c.x+2+i*.4,y:c.y,isElite:i===1});
 assert.equal(cast('gen_illusion_doping',{point:{x:c.x+2,y:c.y}}),null);finish();
 assert.ok(mobs[0].statuses?.blind?.remaining>0);
 assert.equal(mobs[1].statuses?.blind,undefined);
 assert.ok(mobs.every(m=>m.hp===50000));
});

test('Rebellion Round Trip requires a Gatling Gun and only pushes ordinary enemies',()=>{
 const {c,mobs,cast,finish}=setup('rebellion',{rl_round_trip:10},{seed:0});
 for(const [i,m] of mobs.entries())Object.assign(m,{hp:50000,maxHp:50000,x:c.x+1+i*.4,y:c.y,isElite:i===1});
 assert.match(cast('rl_round_trip'),/Gatling Gun/);
 c.gear.weapon={uid:'gatling-test',itemId:'armory_weapon_gatling_150',refine:0,affixes:[],cards:[]};
 const before=mobs.map(m=>m.x);
 assert.equal(cast('rl_round_trip'),null);finish();
 assert.ok(mobs[0].x>before[0]+.8);
 assert.equal(mobs[1].x,before[1]);
});

test('Rebellion Dragon Tail consumes only the caster’s live Crimson Marker target',async()=>{
 const {s,c,mobs,cast,finish}=setup('rebellion',{rl_dragon_tail:10,rl_crimson_marker:5},{seed:0});
 c.gear.weapon={uid:'grenade-test',itemId:'armory_weapon_grenade_150',refine:0,affixes:[],cards:[]};
 for(const [i,m] of mobs.entries())Object.assign(m,{hp:100000,maxHp:100000,x:c.x+1+i*.4,y:c.y});
 const a={targetId:mobs[0].id},b={targetId:mobs[1].id};
 assert.match(cast('rl_dragon_tail',a),/Crimson Marker/);
 assert.equal(cast('rl_crimson_marker',a),null);finish();c.cooldown=0;
 assert.match(cast('rl_dragon_tail',b),/Crimson Marker/);
 const before=mobs.map(m=>m.hp);
 assert.equal(cast('rl_dragon_tail',a),null);finish();c.cooldown=0;
 assert.ok(mobs.every((m,i)=>m.hp<before[i]));
 const {combatAudioCue,hasOriginalCombatAudio}=await import('../src/ro-combat-audio.js');
 for(const id of ['rl_crimson_marker','rl_dragon_tail']){
  assert.equal(hasOriginalCombatAudio(id),true);
  const casts=s.effects.filter(e=>combatAudioCue(e,c.mapId)===id);
  assert.equal(casts.length,1,id);
  assert.equal(casts[0].attackAudioActorId,c.id);
 }
 c.skillTimers.rl_dragon_tail=0;
 assert.match(cast('rl_dragon_tail',a),/Crimson Marker/);
});

test('Piety requires a shield and applies an independent party ward without changing displayed stats',()=>{
 const {c,ally,cast,finish}=setup('royalGuard',{rg_piety:7},{party:true});
 c.gear.shield=null;
 assert.match(cast('rg_piety'),/shield/i);
 c.gear.shield={uid:'piety-shield',itemId:'shield_2105',refine:0,affixes:[],cards:[]};
 const old=stats(ally);
 assert.equal(cast('rg_piety'),null);finish();
 assert.equal(stats(ally).mdef,old.mdef);
 assert.ok(Math.abs(supportTimed(ally,'rg_piety')?.bonus-.098)<1e-8);
 assert.equal(supportTimed(ally,'lover_symphony'),null);
});

test('Renovatio follows one living target, never revives and does not boost the caster',()=>{
 const {s,c,ally,cast,finish,advance}=setup('archBishop',{ab_renovatio:5},{party:true});
 s.maps.meadow.monsters=[];
 c.hp=stats(c).hp*.5;ally.hp=stats(ally).hp*.5;
 assert.equal(cast('ab_renovatio',{allyId:ally.id}),null);finish();
 const before=ally.hp,own=c.hp;
 ally.x+=5;ally.home={x:ally.x,y:ally.y};
 advance(2.1);
 assert.ok(ally.hp-before>stats(ally).hp*.03);
 assert.ok(c.hp-own<stats(c).hp*.02);
 ally.hp=0;ally.status='down';advance(2.1);
 assert.equal(ally.hp,0);
});

test('Renovatio stops immediately when its caster leaves the field',()=>{
 const {s,c,ally,cast,finish,advance}=setup('archBishop',{ab_renovatio:5},{party:true});
 s.maps.meadow.monsters=[];
 ally.hp=stats(ally).hp*.5;
 assert.equal(cast('ab_renovatio',{allyId:ally.id}),null);finish();
 assert.ok(supportTimed(ally,'ab_renovatio'));
 c.mapId=null;
 advance(.11);
 assert.equal(supportTimed(ally,'ab_renovatio'),null);
});

test('Genetic Demonic Fire burns only ordinary targets near its aimed point',()=>{
 const {c,mobs,cast,finish}=setup('genetic',{gen_demonic_fire:5},{seed:0});
 for(const [i,m] of mobs.entries())Object.assign(m,{hp:50000,maxHp:50000,x:c.x+(i<2?4+i*.5:0),y:c.y,isElite:i===1});
 assert.equal(cast('gen_demonic_fire',{point:{x:c.x+4,y:c.y}}),null);finish();
 assert.ok(mobs[0].hp<50000&&mobs[0].statuses?.burning?.remaining>0);
 assert.ok(mobs[1].hp<50000&&!mobs[1].statuses?.burning);
 assert.equal(mobs[2].hp,50000);
});

test('Mystical Amplification boosts only the wizard’s MATK without changing party attack',()=>{
 const {c,ally,cast,finish,advance}=setup('highWizard',{mystical_amplification:5},{party:true});
 const old=stats(c),other=stats(ally);
 assert.equal(cast('mystical_amplification'),null);finish();
 assert.equal(stats(c).atk,old.atk);
 assert.equal(stats(c).matk,Math.round(old.matk*1.23));
 assert.equal(stats(ally).matk,other.matk);assert.equal(stats(ally).atk,other.atk);
 advance(13);
 assert.equal(stats(c).matk,old.matk);
});

test('Whitesmith Maximize Power higher ranks improve attack without extending a stronger effect',()=>{
 const {ally,cast,finish,advance}=setup('whitesmith',{maximize_power:10},{party:true});
 const base=stats(ally).atk;
 ally.buffAtk=.4;ally.buffTimer=1;
 assert.equal(cast('maximize_power'),null);finish();
 assert.equal(stats(ally).atk,Math.round(base*1.4));
 advance(1.1);assert.equal(ally.buffAtk,0);
 assert.equal(stats(ally).atk,Math.round(base*1.30));
});

test('Arch Bishop Oratio marks nearby ordinary enemies without directly damaging targets',()=>{
 const {c,mobs,cast,finish}=setup('archBishop',{ab_oratio:7});
 for(const [i,m] of mobs.entries())Object.assign(m,{hp:50000,maxHp:50000,x:c.x+1+i*.4,y:c.y,isElite:i===1});
 assert.equal(cast('ab_oratio'),null);finish();
 assert.ok(mobs[0].statuses?.oratio?.remaining>0);
 assert.equal(mobs[1].statuses?.oratio,undefined);
 assert.ok(mobs.every(m=>m.hp===50000));
});

test('Oratio gives a real Holy-only damage increase',()=>{
 function strike(mark,id){
  const {s,c,mobs,cast,finish,advance}=setup('archBishop',id?{ab_oratio:7,[id]:5}:{ab_oratio:7},{seed:0});
  const m=mobs[0];s.maps.meadow.monsters=[m];
  Object.assign(m,{hp:50000,maxHp:50000,x:c.x+1,y:c.y});
  if(mark){assert.equal(cast('ab_oratio'),null);finish();c.cooldown=0;}
  s.seed=0;
  if(id){assert.equal(cast(id,{targetId:m.id}),null);finish();}
  else {c.order='focus';c.targetId=m.id;c.attackTimer=0;c.attackFlash=0;advance(STEP);}
  return 50000-m.hp;
 }
 assert.ok(strike(true,'judex')>strike(false,'judex'));
 assert.ok(strike(false,null)>0);
 assert.equal(strike(true,null),strike(false,null));
});

test('Finger Offensive is a two-hit Monk attack from beyond melee reach',()=>{
 const {c,mobs,cast,finish,s}=setup('monk',{monk_finger_offensive:5},{seed:0});
 const m=mobs[0];m.x=c.x+4;m.hp=50000;
 assert.equal(cast('monk_finger_offensive',{targetId:m.id}),null);
 finish();
 assert.equal(s.effects.filter(e=>e.kind==='skill-hit').length,2);
});

test('Kaina discounts Soul Linker spells but not a teammate’s attack stat',()=>{
 const cost=(kaina)=>{
  const {c,ally,mobs,cast,finish}=setup('soulLinker',{sl_eske:10,sl_kaina:10},{party:true,seed:0});
  const atk=stats(ally).atk;
  if(kaina){assert.equal(cast('sl_kaina'),null);finish();c.cooldown=0;}
  assert.equal(stats(ally).atk,atk);
  const sp=c.sp;assert.equal(cast('sl_eske',{targetId:mobs[0].id}),null);finish();
  return Math.round(sp-c.sp);
 };
 assert.equal(cost(true),4);
 assert.equal(cost(false),6);
});

test('Encore spends one charge on a successfully performed support song, not an attack',()=>{
 const {c,mobs,cast,finish}=setup('clown',{performer_encore:10,dissonance:5,song_of_bravery:5},{seed:0});
 assert.equal(cast('performer_encore'),null);finish();c.cooldown=0;
 assert.equal(cast('dissonance',{targetId:mobs[0].id}),null);finish();c.cooldown=0;
 assert.ok(supportTimed(c,'performer_encore'));
 const sp=c.sp;
 assert.equal(cast('song_of_bravery'),null);finish();
 assert.equal(Math.round(sp-c.sp),12);
 assert.equal(supportTimed(c,'performer_encore'),null);
});

test('Venom Splasher consumes only the aimed monster’s poison after a landed splash',()=>{
 const {c,mobs,cast,finish,s}=setup('assassinCross',{ac_venom_splasher:8},{seed:0});
 c.gear.weapon={uid:'venom-dagger',itemId:'armory_weapon_dagger_150',refine:0,affixes:[],cards:[]};
 const [m,side]=mobs;
 for(const v of [m,side])v.hp=50000;
 assert.match(cast('ac_venom_splasher',{targetId:m.id}),/poisoned enemy/);
 for(const v of [m,side])v.statuses={poison:{remaining:6,potency:1,sourceId:c.id}};
 s.seed=0;assert.equal(cast('ac_venom_splasher',{targetId:m.id}),null);finish();
 assert.ok(m.hp<50000&&side.hp<50000);
 assert.equal(m.statuses?.poison,undefined);
 assert.ok(side.statuses?.poison?.remaining>0);
});

test('Sixteenth Night improves only variable casting and does not stack with Magic Strings',()=>{
 const {c,cast,finish,advance}=setup('oboro',{ninja_sixteenth_night:7},{seed:0});
 // Oboro's selected class preset supplies a cast time for its magic rotation.
 c.buildId='ninja-magic';
 const plain=stats(c);
 assert.equal(cast('ninja_sixteenth_night'),null);finish();
 assert.equal(stats(c).baseCastTime,plain.baseCastTime);
 assert.ok(stats(c).castReductionPct>plain.castReductionPct);
 const faster=stats(c).castReductionPct;
 setSupportTimed(c,'magic_strings',{remaining:5,reduction:.12});
 assert.equal(stats(c).castReductionPct,faster);
 advance(13);
 assert.equal(stats(c).castReductionPct,plain.castReductionPct);
});

test('Professor Spirit Transfer moves existing SP to one nearby ally without creating SP',()=>{
  const id='professor_spirit_transfer';
  const {s,c,ally,cast,finish}=setup('professor',{[id]:10},{party:true});
  const max=stats(ally).sp;
  assert.equal(manualSkillAim(c,id),'ally');
  assert.match(cast(id,{allyId:c.id}),/ally/i);
  assert.match(cast(id,{allyId:ally.id}),/needs SP/i);
  ally.sp=max-15;
  const at={x:ally.x,y:ally.y};
  ally.x+=20;
  assert.match(cast(id,{allyId:ally.id}),/range/i);
  Object.assign(ally,at);
  c.sp=45;
  assert.match(cast(id,{allyId:ally.id}),/SP/i);
  c.sp=stats(c).sp;
  const initial=c.sp;
  assert.equal(cast(id,{allyId:ally.id}),null);
  finish();
  assert.equal(ally.sp,max);
  assert.ok(initial-c.sp>=49,'short transfer still spends the full cost');
  assert.ok(s.effects.some(e=>e.text==='+15 SP'));
});

test('Assumptio improves defense rather than attack and does not stack with Angelus',()=>{
  const {c,ally,cast,finish}=setup('highPriest',{assumptio:10},{party:true});
  const plain=stats(ally);
  assert.equal(cast('assumptio'),null);
  finish();
  const warded=stats(ally);
  assert.ok(warded.def>plain.def);
  assert.equal(warded.atk,plain.atk);
  setSupportTimed(ally,'angelus',{remaining:12,defense:.1});
  assert.equal(stats(ally).def,warded.def);
});

test('High Priest Benediction restores one wounded ally and leaves other allies untouched',()=>{
  const {c,ally,cast,finish}=setup('highPriest',{hp_benediction:10,hp_mercy:10},{party:true});
  c.hp=stats(c).hp*.50;
  ally.hp=stats(ally).hp*.35;
  const before=c.hp, injured=ally.hp;
  assert.equal(manualSkillAim(c,'hp_benediction'),'ally');
  assert.equal(cast('hp_benediction',{allyId:ally.id}),null);
  finish();
  assert.ok(ally.hp>injured+100);
  assert.ok(c.hp-before<8);
});

test('Gravity Field slows ordinary monsters but not elite targets',()=>{
  const {c,mobs,cast,finish}=setup('highWizard',{hw_gravity_field:3});
  const source=mobs[0];
  Object.assign(mobs[1],{x:source.x+.2,y:source.y,isElite:true});
  assert.equal(cast('hw_gravity_field',{point:{x:source.x,y:source.y}}),null);
  finish();
  assert.ok(source.hp<3000);
  assert.ok(source.statuses?.slow?.remaining>0);
  assert.ok(!mobs[1].statuses?.slow);
});

test('Venom Edge opens the Assassin Cross splash without an earlier active on the bar',()=>{
 const id='ac_venom_edge';
 const {c,mobs,cast,finish,advance,s}=setup('assassinCross',{[id]:7,ac_venom_splasher:8},{seed:0});
 c.gear.weapon={uid:'venom-dagger-stage',itemId:'armory_weapon_dagger_150',refine:0,affixes:[],cards:[]};
 const [foe,side]=mobs;
 foe.hp=side.hp=50000;
 assert.equal(cast(id,{targetId:foe.id}),null);
 finish();
 assert.ok(foe.statuses?.poison?.remaining>0);
 assert.equal(side.statuses?.poison,undefined);
 advance(1);
 s.seed=0;
 const sideBefore=side.hp;
 assert.equal(cast('ac_venom_splasher',{targetId:foe.id}),null);
 finish();
 assert.ok(side.hp<sideBefore);
 assert.equal(foe.statuses?.poison,undefined);
});

test('Assassin Cross weapon training raises its own attack only with the named weapon',()=>{
 const run=(family,withRank)=>{
  const skills={meteor_assault_cross:6,...(withRank?{ac_katar_technique:10}:{})};
  const {c,mobs,cast,finish}=setup('assassinCross',skills,{seed:0});
  c.gear.weapon={uid:'technique-'+family,itemId:'progression_'+family+'_140',refine:0,affixes:[],cards:[]};
  mobs[0].hp=50000;
  assert.equal(cast('meteor_assault_cross',{targetId:mobs[0].id}),null);
  finish();return 50000-mobs[0].hp;
 };
 assert.ok(run('katar',true)>run('katar',false));
 assert.equal(run('dagger',true),run('dagger',false));
});

test('Lord Knight Iron Guard protects a two-handed sword build only',()=>{
 const {c}=setup('lordKnight',{});
 const withWeapon=(itemId,rank)=>{
  c.gear.weapon={uid:'guard-test',itemId,refine:0,affixes:[],cards:[]};
  c.skills=rank?{lk_iron_guard:rank}:{};
  return stats(c);
 };
 const plain=withWeapon('armory_weapon_greatsword_100',0),guarded=withWeapon('armory_weapon_greatsword_100',10);
 assert.ok(guarded.def>plain.def);
 assert.equal(guarded.atk,plain.atk);
 assert.equal(withWeapon('armory_weapon_spear_100',10).def,withWeapon('armory_weapon_spear_100',0).def);
});

test('Lord Knight Spiral Form needs a spear for its actual hit bonus',()=>{
 const run=(itemId,rank)=>{
  const {c,mobs,cast,finish}=setup('lordKnight',{spiral_pierce:5,...(rank?{lk_spear_form:rank}:{})},{seed:0});
  c.gear.weapon={uid:'form-test',itemId,refine:0,affixes:[],cards:[]};
  mobs[0].hp=50000;
  assert.equal(cast('spiral_pierce',{targetId:mobs[0].id}),null);
  finish();return 50000-mobs[0].hp;
 };
 assert.ok(run('armory_weapon_spear_100',10)>run('armory_weapon_spear_100',0));
 assert.equal(run('armory_weapon_greatsword_100',10),run('armory_weapon_greatsword_100',0));
});

test('Sage Ley Focus increases the control spell without changing the basic attack stat',()=>{
 const hit=rank=>{
  const {c,mobs,cast,finish}=setup('sage',{magnetic_earth:10,...(rank?{sage_ley_focus:rank}:{})},{seed:0});
  mobs[0].hp=50000;
  const atk=stats(c).atk;
  assert.equal(cast('magnetic_earth',{targetId:mobs[0].id}),null);
  finish();
  return {atk,damage:50000-mobs[0].hp};
 };
 assert.ok(hit(10).damage>hit(0).damage);
 assert.equal(hit(10).atk,hit(0).atk);
});

test('Sniper trap calibration strengthens a damage trap, not Focused Arrow Strike',()=>{
 const hit=(id,rank)=>{
  const {c,mobs,cast,finish}=setup('sniper',{[id]:5,...(rank?{sniper_trap_calibration:rank}:{})},{seed:0});
  c.gear.weapon={uid:'sniper-kit',itemId:'armory_weapon_bow_100',refine:0,affixes:[],cards:[]};
  mobs[0].hp=50000;
  const target=manualSkillAim(c,id)==='ground'?{point:{x:mobs[0].x,y:mobs[0].y}}:{targetId:mobs[0].id};
  assert.equal(cast(id,target),null);
  finish();return 50000-mobs[0].hp;
 };
 assert.ok(hit('claymore_trap',10)>hit('claymore_trap',0));
 assert.equal(hit('focused_arrow_strike',10),hit('focused_arrow_strike',0));
});

test('Performer training lowers Marionette SP but not the cost of an attack',()=>{
 const run=(id,rank)=>{
  const {c,mobs,cast,finish}=setup('clown',{[id]:5,...(rank?{performer_breath_control:rank}:{})},{party:true,seed:0});
  const before=c.sp;
  assert.equal(cast(id,id==='tarot_card'?{targetId:mobs[0].id}:{}),null);
  finish();return Math.round(before-c.sp);
 };
 assert.ok(run('marionette_control',10)<run('marionette_control',0));
 assert.equal(run('tarot_card',10),run('tarot_card',0));
});

test('Restorative Formula improves a Potion Pitcher heal without consuming stock',()=>{
 const run=rank=>{
  const {c,s,ally,cast,finish}=setup('alchemist',{potion_pitcher:10,...(rank?{al_potion_craft:rank}:{})},{party:true});
  c.hp=stats(c).hp;
  ally.hp=Math.round(stats(ally).hp*.2);
  const hp=ally.hp;
  const stock=structuredClone(s.inventory);
  assert.equal(cast('potion_pitcher',{allyId:ally.id}),null);
  finish();
  assert.deepEqual(s.inventory,stock);
  return ally.hp-hp;
 };
 assert.ok(run(10)>run(0));
});

test('Guardian’s Vow increases Devotion duration without redirecting a larger fraction',()=>{
 const run=rank=>{
  const {ally,cast,finish}=setup('paladin',{devotion:10,...(rank?{pal_guardian_vow:rank}:{})},{party:true,seed:0});
  assert.equal(cast('devotion',{allyId:ally.id}),null);
  finish();
  return supportTimed(ally,'devotion');
 };
 const plain=run(0),trained=run(10);
 assert.ok(Math.abs(trained.remaining-plain.remaining-6)<.001);
 assert.equal(trained.fraction,plain.fraction);
 assert.equal(trained.radius,plain.radius);
});

test('Spirit Projection makes Estun hit harder without changing its setup requirement',()=>{
 const run=rank=>{
  const {c,mobs,cast,finish}=setup('soulLinker',{sl_esma:5,sl_estun:7,...(rank?{sl_projection:rank}:{})},{seed:0});
  const target=mobs[0];
  target.hp=50000;
  assert.match(cast('sl_esma',{targetId:target.id}),/Estun/);
  assert.equal(cast('sl_estun',{targetId:target.id}),null);
  finish();
  return 50000-target.hp;
 };
 assert.ok(run(10)>run(0));
});

test('Professor Spirit Reach extends legal transfer range but leaves the SP payment unchanged',()=>{
 const id='professor_spirit_transfer';
 const run=(extended)=>{
  const {c,ally,cast,finish}=setup('professor',{[id]:10},{party:true});
  ally.x=c.x+7;ally.y=c.y;ally.sp=0;
  c.sp=stats(c).sp;
  assert.match(cast(id,{allyId:ally.id}),/out of range/i);
  if(extended)c.skills.professor_reach=10;
  else ally.x=c.x+4;
  const before=c.sp;
  assert.equal(cast(id,{allyId:ally.id}),null);
  finish();
  assert.ok(ally.sp>=49&&ally.sp<=52);
  return before-c.sp;
 };
 assert.equal(run(true),run(false));
});

test('Rebellion Field Guard requires a firearm and does not increase ATK',()=>{
 const {c}=setup('rebellion',{});
 const read=(itemId,rank)=>{
  c.gear.weapon={itemId,uid:'rc-guard',refine:0,affixes:[],cards:[]};
  c.skills=rank?{rl_field_guard:rank}:{};
  return stats(c);
 };
 const plain=read('armory_weapon_rifle_100',0),trained=read('armory_weapon_rifle_100',10);
 assert.ok(trained.def>plain.def);
 assert.equal(trained.atk,plain.atk);
 assert.equal(read('armory_weapon_dagger_100',10).def,read('armory_weapon_dagger_100',0).def);
});

test('Both advanced ninja lines can aim Shadow Snare and only ordinary mobs are slowed',()=>{
 for(const job of ['kagerou','oboro']){
  const {mobs,cast,finish}=setup(job,{ko_shadow_snare:5});
  const [target,elite]=mobs;
  Object.assign(elite,{x:target.x+.2,y:target.y,isElite:true});
  assert.equal(cast('ko_shadow_snare',{point:{x:target.x,y:target.y}}),null);
  finish();
  assert.ok(target.statuses?.slow?.remaining>0,job);
  assert.ok(!elite.statuses?.slow,job);
 }
});

test('Dancer Focus Deadly boosts nearby basic crit chance, never ATK or skill crit',()=>{
  const {c,ally,cast,finish,advance}=setup('dancer',{focus_deadly:10},{party:true});
  ally.x=c.x+.25;ally.y=c.y;
  const prior=stats(ally);
  assert.equal(cast('focus_deadly'),null);
  finish();
  const boosted=stats(ally);
  assert.ok(Math.abs(boosted.crit-prior.crit-.114)<1e-10);
  assert.equal(boosted.atk,prior.atk);
  assert.equal(boosted.matk,prior.matk);
  assert.equal(boosted.skillCritChance,prior.skillCritChance);
  assert.equal(boosted.criticalHitMultiplier,prior.criticalHitMultiplier);
  assert.equal(ally.buffAtk,0);
  advance(12.2);
  assert.equal(stats(ally).crit,prior.crit);
});

test('a weaker Focus Deadly never overwrites the stronger song',()=>{
  const {c,ally,cast,finish}=setup('dancer',{focus_deadly:1},{party:true});
  ally.x=c.x+.25;ally.y=c.y;
  setSupportTimed(ally,'focus_deadly',{remaining:20,bonus:.114});
  assert.equal(cast('focus_deadly'),null);
  finish();
  assert.equal(supportTimed(ally,'focus_deadly').bonus,.114);
  assert.equal(supportTimed(c,'focus_deadly').bonus,.06);
});

test('Renovatio plays its shared client cue once without replaying on healing pulses',async()=>{
 const {combatAudioCue}=await import('../src/ro-combat-audio.js');
 const {s,c,ally,cast,finish,advance}=setup('archBishop',{ab_renovatio:5},{party:true});
 s.maps.meadow.monsters=[];
 c.hp=stats(c).hp*.5;ally.hp=stats(ally).hp*.5;
 assert.equal(cast('ab_renovatio',{allyId:ally.id}),null);
 finish();
 const cues=s.effects.filter(e=>combatAudioCue(e,'meadow')==='ab_renovatio');
 assert.equal(cues.length,1);
 assert.equal(cues[0].kind,'skill');
 assert.equal(cues[0].attackAudioActorId,undefined);
 const before=ally.hp;
 s.effects=[];
 for(let i=0;i<5;i++){
   advance(2);
   assert.ok(!s.effects.some(e=>combatAudioCue(e,'meadow')==='ab_renovatio'));
 }
 assert.ok(ally.hp>before);
});

test('ordinary Heal uses INT, not DEX, at the same base level and rank',()=>{
 function actual(attributes){
  const {c,ally,s,cast,finish}=setup('priest',{heal:3},{party:true});
  s.maps.meadow.monsters=[];
  c.attributes=attributes;
  ally.hp=1;
  const before=ally.hp;
  assert.equal(cast('heal',{allyId:ally.id}),null);
  finish();
  return ally.hp-before;
 }
 const blank=actual({}),dex=actual({dex:45}),int=actual({int:45});
 assert.equal(dex,blank);
 assert.ok(int>=blank+60);
});
