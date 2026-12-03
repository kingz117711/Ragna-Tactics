import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, character, command, tick, advance, stats, settleOffline} from '../src/sim.js';
import {canLearnSkill, SKILLS} from '../src/data.js';
import {encodeSave, decodeSave} from '../src/persistence.js';

function prepared() {
  const s=createGame(), healer=s.characters[0], ally=s.characters[1];
  Object.assign(healer,{job:'priest',jobLevel:10,skills:{heal:1},activeSkill:'heal',activeSkills:['heal']});
  assert.equal(command(s,{type:'skill-learn',ids:['c1'],skillId:'resurrection'}),null);
  assert.equal(command(s,{type:'party',ids:['c1','c2']}),null);
  assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  s.maps.meadow.monsters=[];
  healer.hp=stats(healer).hp; healer.sp=stats(healer).sp;
  healer.order='hold'; healer.home={x:healer.x,y:healer.y};
  ally.x=healer.x; ally.y=healer.y; ally.hp=0; ally.status='down'; ally.potions=0; ally.tactics.autoSkill=false;
  return {s,healer,ally};
}

test('Resurrection is learned by Priests and inherited only through the Priest branch', () => {
  const s=createGame(), c=s.characters[0];
  for (const id of ['priest','highPriest','archBishop']) assert.equal(canLearnSkill(id,'resurrection'),true,id);
  for (const id of ['novice','acolyte','monk','champion','sura']) assert.equal(canLearnSkill(id,'resurrection'),false,id);
  c.job='acolyte'; c.jobLevel=10; c.skills={heal:1};
  assert.match(command(s,{type:'skill-learn',ids:['c1'],skillId:'resurrection'}),/class line/);
  c.job='priest'; c.skills={};
  assert.match(command(s,{type:'skill-learn',ids:['c1'],skillId:'resurrection'}),/Heal/);
  c.skills={heal:1};
  assert.equal(command(s,{type:'skill-learn',ids:['c1'],skillId:'resurrection'}),null);
  assert.equal(c.skills.resurrection,1); assert.equal(SKILLS.resurrection.sp,40);
});

test('old non-Priest Resurrection training is removed and its skill point refunded on load', async () => {
  const {skillPoints}=await import('../src/data.js');
  for (const job of ['acolyte','monk','champion','sura']) {
    const s=createGame(), c=s.characters[0];
    Object.assign(c,{job,jobLevel:10,skills:{heal:1,resurrection:1},activeSkill:'heal',activeSkills:['heal','resurrection']});
    const before=skillPoints(c.jobLevel,c.skills);
    const after=decodeSave(encodeSave(s)).state.characters[0];
    assert.equal(after.skills.resurrection,undefined,job);
    assert.equal(skillPoints(after.jobLevel,after.skills),before+1,job);
    assert.ok(!after.activeSkills.includes('resurrection'));
  }
});

test('automatic Resurrection restores a party member in place, spends SP and persists cooldown', () => {
  const {s,healer,ally}=prepared(), pos={x:ally.x,y:ally.y};
  const initialSp=healer.sp; tick(s);
  // Resurrection sets 30% of max HP; field regen ticks once in the same tick, so
  // compare the restoration rather than an exact integer.
  assert.ok(ally.hp >= Math.ceil(stats(ally).hp*.3));
  assert.ok(ally.hp < Math.ceil(stats(ally).hp*.31));
  assert.deepEqual({x:ally.x,y:ally.y},pos);
  assert.equal(healer.sp,initialSp-40); assert.ok(healer.resurrectionReadyAt > s.time+44);
  const saved=decodeSave(encodeSave(s)).state;
  assert.equal(saved.characters[0].resurrectionReadyAt,healer.resurrectionReadyAt);
  const h=saved.characters[0], target=saved.characters[1];
  target.hp=0; target.status='down'; h.sp=stats(h).sp;
  advance(saved,44); assert.equal(target.hp,0);
  h.tactics.autoSkill=false; advance(saved,2);
  h.sp=stats(h).sp; h.cooldown=0; h.attackFlash=0; h.tactics.autoSkill=true; tick(saved); assert.ok(target.hp>0);
});

test('automatic Resurrection requires a living learned caster, enabled auto skills, SP, party, map and range', () => {
  const cases=[
    ['not learned',({healer})=>{delete healer.skills.resurrection;}],
    ['wrong job',({healer})=>{healer.job='swordsman';}],
    ['auto off',({healer})=>{healer.tactics.autoSkill=false;}],
    ['no SP',({healer})=>{healer.sp=0; healer.tactics.spPotionAt=0;}],
    ['not in same party',({ally})=>{ally.partyId=null;}],
    ['different map',({ally})=>{ally.mapId='forest';}],
    ['out of range',({ally})=>{ally.x+=12;}],
    ['dead caster',({healer})=>{healer.hp=0; healer.status='down';}],
  ];
  for(const [name,setup] of cases){ const ctx=prepared(); setup(ctx); tick(ctx.s); assert.equal(ctx.ally.hp,0,name); }
});

test('two healers never pay twice for one corpse; offline and online simulation agree', () => {
  const {s,healer,ally}=prepared();
  const extra=character('c3','Second'); s.characters.push(extra);
  Object.assign(extra,{job:'priest',jobLevel:10,skills:{heal:1,resurrection:1},activeSkill:'heal',activeSkills:['heal'],partyId:healer.partyId,mapId:'meadow',x:healer.x,y:healer.y,order:'hold',home:{x:healer.x,y:healer.y}});
  extra.hp=stats(extra).hp; extra.sp=stats(extra).sp;
  const offline=structuredClone(s); advance(s,1,{effects:false}); settleOffline(offline,1);
  assert.ok(ally.hp>0); assert.equal(extra.resurrectionReadyAt,undefined);
  assert.equal(offline.characters[1].hp,ally.hp);
  assert.equal(offline.characters[0].resurrectionReadyAt,healer.resurrectionReadyAt);
  assert.equal(offline.characters[2].resurrectionReadyAt,undefined);
});

test('Resurrection cooldown is validated and old saves do not need a deadline', () => {
  const s=createGame(); assert.equal(decodeSave(encodeSave(s)).state.characters[0].resurrectionReadyAt,undefined);
  s.characters[0].resurrectionReadyAt=-1;
  assert.throws(()=>decodeSave(encodeSave(s)),/invalid/);
});

test('a slotted Resurrection can be cast manually with automatic skills disabled', () => {
  const {s,healer,ally}=prepared(); healer.tactics.autoSkill=false;
  healer.activeSkills=['resurrection']; healer.activeSkill='resurrection';
  assert.equal(command(s,{type:'skill',ids:['c1']}),null);
  assert.equal(ally.hp,Math.ceil(stats(ally).hp*.3));
  assert.ok(healer.resurrectionReadyAt>s.time);
});

test('a healer with a reachable fallen ally saves SP for a ready Resurrection', () => {
  const {s,healer,ally}=prepared(); healer.sp=0;
  advance(s,20); assert.equal(ally.hp,0); assert.ok(healer.sp>15);
  advance(s,35); assert.ok(ally.hp>0,'regenerated SP was saved for the revival');
});

test('Resurrection cannot reach a corpse through blocked terrain', () => {
  const {s,healer,ally}=prepared();
  Object.assign(healer,{x:-82,y:6,home:{x:-82,y:6},order:'hold'});
  Object.assign(ally,{x:-78,y:0,hp:0,status:'down'});
  tick(s);
  assert.equal(ally.hp,0); assert.equal(healer.resurrectionReadyAt,undefined);
});

test('offline settlement disconnects boss parties before automatic resurrection or rewards', () => {
  const {s,healer,ally}=prepared(); ally.hp=stats(ally).hp; ally.status='farming'; ally.job='swordsman';
  assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'arena'}),null);
  ally.hp=0; ally.status='down';
  const before=structuredClone(s.inventory); settleOffline(s,120);
  assert.equal(ally.mapId,null); assert.equal(ally.hp,0); assert.equal(ally.status,'down');
  assert.equal(healer.mapId,null); assert.deepEqual(s.inventory,before); assert.equal(s.milestones.bossKills,0);
});

test('Recovery casts a learned Resurrection on the requested ally without needing auto skills or a hotbar slot', () => {
  const {s,healer,ally}=prepared();
  healer.tactics.autoSkill=false;
  const sp=healer.sp;
  healer.activeSkills=['heal'];
  const far=character('c3','Other fallen'); s.characters.push(far);
  Object.assign(far,{mapId:ally.mapId,partyId:ally.partyId,hp:0,status:'down',x:ally.x+1,y:ally.y});
  assert.equal(command(s,{type:'resurrect-ally',ids:['c1'],targetId:'c3'}),null);
  assert.equal(far.hp,Math.ceil(stats(far).hp*.3));
  assert.equal(ally.hp,0,'never substitutes the nearest corpse');
  assert.equal(healer.sp,sp-40);
  assert.equal(healer.resurrectionReadyAt,s.time+45);
  assert.match(command(s,{type:'resurrect-ally',ids:['c1'],targetId:'c2'}),/ready skill/);
  assert.equal(healer.sp,sp-40,'rejection does not spend again');
});

test('targeted Recovery refuses a corpse out of reach, behind walls, or outside the party', () => {
  for (const placement of [
    ({ally})=>{ally.x+=12;},
    ({ally})=>{ally.partyId=null;},
    ({ally})=>{ally.mapId='forest';},
    ({healer,ally})=>{Object.assign(healer,{x:-82,y:6}); Object.assign(ally,{x:-78,y:0});},
    ({healer})=>{healer.sp=39;},
    ({healer})=>{delete healer.skills.resurrection;},
    ({healer})=>{healer.job='acolyte';},
  ]) {
    const ctx=prepared(); placement(ctx);
    const {s,healer,ally}=ctx, sp=healer.sp;
    assert.match(command(s,{type:'resurrect-ally',ids:['c1'],targetId:ally.id}),/Resurrection needs/);
    assert.equal(ally.hp,0);
    assert.equal(healer.sp,sp);
    assert.equal(healer.resurrectionReadyAt,undefined);
  }
});

test('downed recall preserves a saved return timer, death, inventory, and revive cooldown until camp recovery', () => {
  const {s,healer,ally}=prepared();
  assert.equal(healer.tactics.autoSkill,true,'an auto healer should not interrupt an explicit recall');
  ally.manualReviveReadyAt=s.time+60;
  const before=structuredClone(s.inventory);
  assert.equal(command(s,{type:'recall-fallen',ids:[ally.id]}),null);
  assert.equal(ally.cast.remaining,3);
  assert.match(command(s,{type:'revive',ids:[ally.id]}),/already being recalled/);
  advance(s,1);
  const saved=decodeSave(encodeSave(s)).state;
  const restored=saved.characters[1];
  assert.equal(restored.mapId,'meadow');
  assert.equal(restored.hp,0);
  assert.ok(restored.cast.remaining>1.9 && restored.cast.remaining<2.1);
  advance(saved,2.2);
  assert.equal(restored.mapId,null);
  assert.equal(restored.hp,0);
  assert.equal(restored.status,'down');
  assert.equal(restored.manualReviveReadyAt,60);
  assert.deepEqual(saved.inventory,before);
  assert.equal(command(saved,{type:'recover',ids:[restored.id],individual:true}),null);
  assert.equal(restored.hp,stats(restored).hp);
  assert.equal(restored.manualReviveReadyAt,60);
});

test('a standing adventurer who dies mid-retreat must choose a new recall to leave', () => {
  const {s,healer,ally}=prepared();
  healer.tactics.autoSkill=false;
  Object.assign(ally,{hp:stats(ally).hp,status:'holding'});
  assert.equal(command(s,{type:'retreat',ids:[ally.id],individual:true}),null);
  ally.hp=0;
  tick(s);
  assert.equal(ally.mapId,'meadow');
  assert.equal(ally.status,'down');
  assert.equal(ally.cast,null);
  assert.equal(command(s,{type:'retreat',ids:[ally.id],individual:true}),null);
  advance(s,3.1);
  assert.equal(ally.mapId,null);
  assert.equal(ally.hp,0);
});
