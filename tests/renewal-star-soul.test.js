import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, command, stats, tick, manualSkillAim} from '../src/sim.js';
import {classBuilds, STEP} from '../src/data.js';
import {renewalState} from '../src/renewal-advanced-magic.js';

function fight(job,skills) {
  const s=createGame(42), [c]=s.characters;
  Object.assign(c,{job,jobLevel:70,level:130,skills,manualHotbar:Array(8).fill(null),activeSkills:[],activeSkill:null,attributes:{int:85,dex:75}});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  Object.assign(c,{x:0,y:0,hp:stats(c).hp,order:'hold',home:{x:0,y:0},autoBuffEnabled:false});
  c.tactics={...c.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0};
  c.autoBattle={...c.autoBattle,enabled:false};
  const mobs=s.maps.meadow.monsters=s.maps.meadow.monsters.slice(0,4);
  for(const [i,m] of mobs.entries()){
    Object.assign(m,{kind:'poring',x:i===0?2:i===1?3:i===2?0:1,y:i<2?0:i===2?3:0,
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

const solar={se_solar_stance:3,se_blaze_kick:7,se_solar_explosion:5,se_stellar_stance:3,se_flash_kick:7,se_falling_stars:3};
const soul={sre_soul_collection:5,sre_soul_energy_research:2,sre_espa:3,sre_eswhoo:5,sre_kaute:3};
test('Solar kick opens one explosion and Stellar replaces Solar',()=>{
  const {c,mobs,cast,land}=fight('starEmperor',solar), aim={targetId:mobs[0].id};
  assert.match(cast('se_blaze_kick',aim),/solar stance/);
  const atk=stats(c).atk;
  assert.equal(cast('se_solar_stance'),null);land();
  assert.ok(stats(c).atk>atk);
  assert.match(cast('se_solar_explosion'),/Blaze Kick/);
  assert.equal(cast('se_blaze_kick',aim),null);land();
  assert.ok(mobs[0].hp<hp);
  assert.equal(renewalState(c).trigger.name,'solar-kick');
  assert.equal(cast('se_solar_explosion'),null);land();
  assert.equal(renewalState(c).trigger,null);
  assert.equal(cast('se_stellar_stance'),null);land();
  assert.equal(stats(c).atk,atk);
  assert.ok(stats(c).stellarInterval<1);
  c.skillTimers.se_blaze_kick=0;
  assert.match(cast('se_blaze_kick',aim),/solar stance/);
});
test('Stellar follows its own marked enemy with a basic-attack proc',()=>{
  const {s,c,mobs,cast,land}=fight('starEmperor',solar);
  const m=mobs[3];m.x=1;
  // Keep the marked target alive through both proc windows at current endgame damage.
  m.hp=m.maxHp=1_000_000_000;
  assert.equal(cast('se_stellar_stance'),null);land();
  assert.equal(cast('se_flash_kick',{targetId:m.id}),null);land();
  assert.equal(m.statuses.stellarMark.sourceId,c.id);
  assert.equal(cast('se_falling_stars'),null);land();
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null);
  s.effects.length=0;
  const sawStar=()=>s.effects.some(e=>e.text==='Falling Stars');
  const strikes=()=>{
    for(let i=0;i<45;i++){
      c.attackTimer=0;c.attackFlash=0;c.cooldown=0;
      tick(s,STEP);if(sawStar())return true;
    }
    return false;
  };
  m.statuses.stellarMark.sourceId='another-adventurer';
  assert.equal(strikes(),false);
  m.statuses.stellarMark.sourceId=c.id;
  assert.equal(strikes(),true);
});
test('Soul Linker can combo Estun into one actual Esma cast',()=>{
  const {c,mobs,cast,land}=fight('soulLinker',{sl_estun:7,sl_esma:5});
  const aim={targetId:mobs[0].id};
  assert.match(cast('sl_esma',aim),/Estun/);
  assert.equal(cast('sl_estun',aim),null);land();
  const before=mobs[0].hp;
  assert.equal(cast('sl_esma',aim),null);land();
  assert.ok(mobs[0].hp<before);
  assert.equal(renewalState(c).trigger,null);
});
test('Soul Reaper pays souls and must land Espa before Eswhoo',()=>{
  const {s,c,mobs,cast,land}=fight('soulReaper',soul);
  const aim={targetId:mobs[0].id};
  assert.match(cast('sre_espa',aim),/Soul Energy/);
  assert.equal(cast('sre_soul_collection'),null);land();
  const pool=renewalState(c).soul;
  assert.equal(pool.cap,11);
  assert.equal(pool.count,3);
  assert.match(cast('sre_eswhoo',aim),/Espa/);
  assert.equal(cast('sre_espa',aim),null);land();
  assert.equal(pool.count,2);
  assert.equal(cast('sre_eswhoo',aim),null);land();
  assert.equal(pool.count,0);
  assert.ok(mobs[1].hp<hp);
  for(let i=0;i<150&&pool.count===0;i++)tick(s,STEP);
  assert.equal(pool.count,1);
});
test('Kaute feeds a living ally missing SP, not self or full-SP allies',()=>{
  const {s,c,cast,land}=fight('soulReaper',soul), ally=s.characters[1];
  assert.equal(command(s,{type:'deploy',ids:[ally.id],mapId:'meadow'}),null);
  Object.assign(c,{partyId:'together'});
  Object.assign(ally,{partyId:'together',x:1,y:0,order:'hold',hp:stats(ally).hp,sp:stats(ally).sp});
  assert.equal(manualSkillAim(c,'sre_kaute'),'ally');
  assert.equal(cast('sre_soul_collection'),null);land();
  assert.match(cast('sre_kaute',{allyId:c.id}),/needs SP/);
  assert.match(cast('sre_kaute',{allyId:ally.id}),/needs SP/);
  const oldHp=c.hp;
  ally.sp=0;
  assert.equal(cast('sre_kaute',{allyId:ally.id}),null);land();
  assert.ok(ally.sp>=stats(ally).sp*.19);
  assert.ok(c.hp<oldHp);
  assert.equal(renewalState(c).soul.count,0);
});
test('Each expanded job now has distinct selectable default rotations',()=>{
  for(const job of ['starGladiator','starEmperor','soulLinker','soulReaper']){
    const builds=classBuilds(job);
    assert.ok(builds.length>=2,job);
  }
});

test('Lunar Stance replaces Solar, adds soft defense, and opens one Full Moon Kick',()=>{
 const {c,mobs,cast,land}=fight('starEmperor',{...solar,se_lunar_stance:5,se_new_moon_kick:7,se_full_moon_kick:7});
 const def=stats(c).def;
 assert.equal(cast('se_solar_stance'),null);land();
 assert.match(cast('se_new_moon_kick'),/lunar stance/);
 assert.equal(cast('se_lunar_stance'),null);land();
 assert.ok(stats(c).def>def);
 assert.equal(renewalState(c).stance.name,'lunar');
 assert.match(cast('se_full_moon_kick'),/New Moon Kick/);
 mobs[1].isElite=true;
 assert.equal(cast('se_new_moon_kick'),null);land();
 assert.equal(cast('se_full_moon_kick'),null);land();
 assert.ok(mobs[0].statuses?.blind?.remaining>0);
 assert.equal(mobs[1].statuses?.blind,undefined);
 assert.equal(renewalState(c).trigger,null);
 assert.equal(cast('se_stellar_stance'),null);land();
 assert.equal(stats(c).def,def);
});

test('Star Emperor auto-buffs follow the first slotted stance without cycling',()=>{
 const {s,c,cast,land}=fight('starEmperor',{...solar,se_lunar_stance:5});
 assert.equal(cast('se_solar_stance'),null);land();
 assert.equal(renewalState(c).stance.name,'solar');
 c.autoBuffs=['se_lunar_stance','se_stellar_stance'];c.autoBuffEnabled=true;
 for(let n=0;n<40;n++)tick(s,STEP);
 assert.equal(renewalState(c).stance.name,'lunar');
 assert.equal(c.skillTimers.se_stellar_stance,undefined);
});

test('Star Emperor manual stance overrides the same configured slot until changed',()=>{
 const {s,c,cast,land}=fight('starEmperor',{...solar,se_lunar_stance:5});
 c.autoBuffs=['se_solar_stance'];c.autoBuffEnabled=true;
 assert.equal(cast('se_lunar_stance'),null);land();
 for(let n=0;n<20;n++)tick(s,STEP);
 assert.equal(renewalState(c).stance.name,'lunar');
 c.autoBuffs=['se_stellar_stance'];
 for(let n=0;n<20;n++)tick(s,STEP);
 assert.equal(renewalState(c).stance.name,'stellar');
});
