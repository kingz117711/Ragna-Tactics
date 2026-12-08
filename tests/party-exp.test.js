import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, character, command, tick, advance, stats, settleOffline} from '../src/sim.js';
import {MONSTERS, monsterExpModifier, monsterLevel} from '../src/data.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {fieldBaseExpFactor} from '../src/field-base-exp.js';

function setup(highLevel=70,lowLevel=50,{party=true}={}) {
  const s=createGame(), [high,low]=s.characters;
  high.level=highLevel; low.level=lowLevel;
  for (const c of [high,low]) { c.hp=stats(c).hp; c.sp=stats(c).sp; c.tactics.autoSkill=false; c.attackTimer=1000; }
  if(party) assert.equal(command(s,{type:'party',ids:['c1','c2']}),null);
  assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  if(!party) assert.equal(command(s,{type:'deploy',ids:['c2'],mapId:'meadow'}),null);
  const m=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite);
  s.maps.meadow.monsters=[m]; m.hp=10000; m.timer=100;
  for (const c of [high,low]) Object.assign(c,{x:m.x,y:m.y,home:{x:m.x,y:m.y},order:'hold',targetId:m.id});
  return {s,high,low,m};
}
function tag(s,c,m) {
  c.attackTimer=0;
  for(let i=0;i<30&&!m.contributors?.[c.id];i++) tick(s);
  assert.equal(m.contributors?.[c.id],c.level);
  c.attackTimer=1000;
}
function finish(s,c,m) {
  m.hp=1; c.attackTimer=0;
  for(let i=0;i<30&&!m.rewarded;i++) tick(s);
  assert.equal(m.rewarded,true);
}

test('20-level contributor gap shares 120% pool, while 21 excludes the lower recipient', () => {
  for(const [level,lowFraction,highFraction] of [[70,.6,.6],[71,0,1]]) {
    const {s,high,low,m}=setup(level); tag(s,high,m);
    finish(s,low,m);
    assert.ok(Math.abs(low.exp-MONSTERS.poring.exp*lowFraction*monsterExpModifier(monsterLevel(m),low.level)*fieldBaseExpFactor(low.level))<1e-8);
    assert.ok(Math.abs(high.exp-MONSTERS.poring.exp*highFraction*monsterExpModifier(monsterLevel(m),high.level)*fieldBaseExpFactor(high.level))<1e-8);
    assert.equal(s.inventory.materials.Jellopy,1);
  }
});

test('a high-level helper outside the party cannot bypass the sharing boundary or change materials', () => {
  const {s,high,low,m}=setup(71,50,{party:false}); low.assignment='materials';
  tag(s,high,m); finish(s,low,m);
  assert.equal(low.exp,0); assert.equal(high.exp,0);
  assert.equal(s.inventory.materials.Jellopy,2);
});

test('an idle higher-level party recipient cannot share far outside the contributing level', () => {
  const {s,high,low,m}=setup(71); finish(s,low,m);
  assert.equal(high.exp,0); assert.equal(low.exp,MONSTERS.poring.exp*monsterExpModifier(monsterLevel(m),low.level));
});

test('actual healing in an ongoing encounter records a high-level support contributor', () => {
  const {s,high,low,m}=setup(71); high.job='priest'; high.skills={heal:1}; high.activeSkill='heal'; high.activeSkills=['heal'];
  high.sp=stats(high).sp; low.hp=stats(low).hp-10; m.targetId=low.id;
  assert.equal(command(s,{type:'skill',ids:['c1']}),null);
  assert.equal(m.contributors.c1,71);
  finish(s,low,m); assert.equal(low.exp,0); assert.equal(s.inventory.materials.Jellopy,1);
});

test('contributor ledger survives save and is reset on monster respawn', () => {
  const {s,high,m}=setup(71); tag(s,high,m); m.hp=1;
  const loaded=decodeSave(encodeSave(s)).state, mob=loaded.maps.meadow.monsters[0];
  assert.equal(mob.contributors.c1,71);
  mob.hp=0; mob.rewarded=true; mob.respawn=0; tick(loaded);
  assert.equal(mob.contributors,undefined);
});

test('party EXP, material and contributor ledgers match offline settlement', () => {
  const {s,high,low,m}=setup(70); tag(s,high,m); m.hp=1; low.attackTimer=0;
  const away=structuredClone(s); advance(s,5,{effects:false}); settleOffline(away,5);
  assert.deepEqual(away.characters.map(c=>[c.exp,c.jobExp,c.kills]),s.characters.map(c=>[c.exp,c.jobExp,c.kills]));
  assert.deepEqual(away.inventory.materials,s.inventory.materials);
});

test('saved contributor ledger rejects invalid characters and levels', () => {
  const s=createGame(), m=s.maps.meadow.monsters[0]; m.contributors={c9:150};
  assert.throws(()=>decodeSave(encodeSave(s)),/invalid/);
  m.contributors={c1:151}; assert.throws(()=>decodeSave(encodeSave(s)),/invalid/);
});

test('a five-member eligible party divides one 180% EXP pool equally', () => {
  const s=createGame(); for(let i=3;i<=5;i++) s.characters.push(character(`c${i}`,`Member ${i}`));
  const ids=s.characters.map(c=>c.id);
  for(const c of s.characters) { c.level=50; c.hp=stats(c).hp; c.tactics.autoSkill=false; c.attackTimer=1000; }
  assert.equal(command(s,{type:'party',ids}),null); assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  const m=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite); s.maps.meadow.monsters=[m];
  for(const c of s.characters) Object.assign(c,{x:m.x,y:m.y,home:{x:m.x,y:m.y},order:'hold',targetId:m.id});
  finish(s,s.characters[0],m);
  for(const c of s.characters) assert.ok(Math.abs(c.exp-MONSTERS.poring.exp*.36*monsterExpModifier(monsterLevel(m),c.level))<1e-8);
});

test('a high-level character tanking damage is an encounter contributor', () => {
  const {s,high,low,m}=setup(71); m.targetId=high.id; m.timer=0;
  for(let i=0;i<100&&!m.contributors?.c1;i++) tick(s);
  assert.equal(m.contributors.c1,71);
  finish(s,low,m); assert.equal(low.exp,0);
});

test('monster level modifiers have the agreed inclusive boundaries', () => {
  for(const [gap,expected] of [[-31,.1],[-30,.35],[-16,.35],[-15,.75],[-6,.75],[-5,1],[0,1],[10,1],[11,.5],[15,.5],[16,0]])
    assert.equal(monsterExpModifier(100+gap,100),expected,`gap ${gap}`);
});

test('map-specific challenge levels use the field band without changing monster stats', async () => {
  const {MAPS}=await import('../src/data.js');
  assert.equal(monsterLevel({kind:'zombie',mapId:'payon'}),17);
  assert.equal(monsterLevel({kind:'zombie',mapId:'pyramid-dungeon'}),MAPS['pyramid-dungeon'].levels[0]);
  assert.equal(monsterLevel({kind:'arclouse',mapId:'clock-tower'}),MAPS['clock-tower'].levels[0]);
  assert.equal(monsterLevel({kind:'deleter',mapId:'abyss-sanctum'}),MAPS['abyss-sanctum'].levels[0]);
  assert.equal(monsterLevel({kind:'baphomet',mapId:'arena'}),MONSTERS.baphomet.level);
});

test('combat applies monster modifier per recipient to both EXP types, without reducing materials', () => {
  const s=createGame(), [high,low]=s.characters;
  for(const [c,lvl] of [[high,70],[low,50]]) {
    c.job='knight';c.jobLevel=20;c.level=lvl;c.hp=stats(c).hp;c.sp=stats(c).sp;c.tactics.autoSkill=false;c.attackTimer=1000;
  }
  assert.equal(command(s,{type:'party',ids:['c1','c2']}),null);
  assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'orc-stronghold'}),null);
  const m=s.maps['orc-stronghold'].monsters.find(m=>m.kind==='orcWarrior'&&!m.isElite);
  s.maps['orc-stronghold'].monsters=[m];m.hp=10000;m.timer=100;
  for(const c of [high,low]) Object.assign(c,{x:m.x,y:m.y,home:{x:m.x,y:m.y},order:'hold',targetId:m.id});
  assert.equal(monsterLevel(m),60);tag(s,high,m);finish(s,low,m);
  const mob=MONSTERS.orcWarrior;
  for(const [c,mult] of [[high,.45],[low,.6]]) {
    assert.ok(Math.abs(c.exp-mob.exp*mult*fieldBaseExpFactor(c.level))<1e-8);
    assert.ok(Math.abs(c.jobExp-mob.jobExp*mult)<1e-8);
  }
  assert.equal(s.inventory.materials[mob.material],1);
});

test('a monster 16 levels above a solo fighter grants no EXP but still grants drops', () => {
  const s=createGame(), c=s.characters[0];c.level=44;c.job='knight';c.jobLevel=20;
  c.hp=stats(c).hp;c.sp=stats(c).sp;c.tactics.autoSkill=false;
  assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'orc-stronghold'}),null);
  const m=s.maps['orc-stronghold'].monsters.find(m=>m.kind==='orcWarrior'&&!m.isElite);
  s.maps['orc-stronghold'].monsters=[m];Object.assign(m,{hp:1,timer:100});
  Object.assign(c,{x:m.x,y:m.y,home:{x:m.x,y:m.y},order:'hold',targetId:m.id,attackTimer:0,assignment:'materials'});
  assert.equal(monsterLevel(m),60); finish(s,c,m);
  assert.equal(c.exp,0);assert.equal(c.jobExp,0);assert.equal(s.inventory.materials['Orcish Voucher'],2);
});
