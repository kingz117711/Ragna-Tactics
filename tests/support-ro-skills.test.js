import test from 'node:test';
import assert from 'node:assert/strict';
import {canLearnSkill,missingPrereqs,SKILLS,STEP} from '../src/data.js';
import {command,createGame,stats,tick,manualSkillAim,roleOf} from '../src/sim.js';
import {supportTimed} from '../src/support-ro-skills.js';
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
  advance(15);
  assert.ok(mobs[0].hp<50000);
  assert.ok(s.effects.some(e=>e.text==='Duple Light'&&e.x===mobs[0].x)||supportTimed(c,'duple_light')?.magic===true,
    'a real basic hit produced its extra Holy strike');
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
