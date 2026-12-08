import {setSupportTimed} from '../src/support-ro-skills.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advance, command, createGame, createFieldMvpFixture, stats, autoAllocationPlan,
  MVP_TELEGRAPH_DAMAGE, MVP_TELEGRAPH_SECONDS,
} from '../src/sim.js';
import { MONSTERS, monsterAtk } from '../src/data.js';
import { FIELD_MVP_ENCOUNTERS, fieldMvpTelegraphContains } from '../src/field-mvp.js';
import { onFloor, sameFloorRoom, clearFloorLine } from '../src/dungeon-navigation.js';

// Field MVP telegraphs: the counterplay the activation memo said was missing.
// These tests pin the three properties that make it counterplay rather than
// extra damage: it is announced, it is avoidable, and it cannot touch anyone who
// did not join the fight.

function engagedParty(level = 40, mapId = 'prontera-culvert-4f') {
  const s = createGame(11);
  const [a, b] = s.characters;
  for (const [c, job] of [[a, 'knight'], [b, 'priest']]) {
    c.level = level; c.job = job; c.attributes = autoAllocationPlan(c);
    c.hp = stats(c).hp; c.sp = stats(c).sp;
  }
  command(s, { type: 'party', ids: ['c1', 'c2'] });
  assert.equal(command(s, { type: 'deploy', ids: ['c1', 'c2'], mapId }), null);
  return { s, a, b, map: s.maps[mapId] };
}

// Step the simulation a second at a time and report the first telegraph seen.
function untilTelegraph(s, map, limit = 60) {
  for (let t = 0; t < limit; t++) {
    advance(s, 1, { effects: false });
    if (map.telegraph?.mvpId) return { cast: map.telegraph, at: t + 1 };
  }
  return null;
}

test('an engaged field MVP announces its attack before it lands', () => {
  const { s, map } = engagedParty();
  const mvp = createFieldMvpFixture(s, 'goldenThiefBug');
  assert.equal(command(s, { type: 'focus', ids: ['c1', 'c2'], targetId: mvp.id }), null);
  const seen = untilTelegraph(s, map);
  assert.ok(seen, 'the MVP must telegraph its attack, not just swing');
  // A wind-up is useless if it is not long enough to react to.
  assert.ok(seen.cast.duration >= 2, `wind-up ${seen.cast.duration}s is too short to react to`);
  assert.equal(seen.cast.duration, MVP_TELEGRAPH_SECONDS);
  assert.equal(seen.cast.mvpId, mvp.id);
  assert.ok(seen.cast.radius > 0);
});

test('an unengaged MVP never telegraphs, so farming the field stays safe', () => {
  const { s, map } = engagedParty();
  createFieldMvpFixture(s, 'goldenThiefBug');
  // Deployed next to a live MVP but never focused: the "roams but does not
  // attack ordinary farmers" rule has to survive the new mechanic.
  for (let t = 0; t < 60; t++) {
    advance(s, 1, { effects: false });
    assert.equal(map.telegraph?.mvpId, undefined, `telegraphed with no participants at t=${t}`);
  }
  assert.ok(s.characters.every(c => c.status !== 'down'));
});

test('leaving the ring avoids the hit and standing in it does not', () => {
  // Same fight, same seed, one difference: whether the party leaves the mark.
  // This is the whole claim of the mechanic, so it is asserted as damage dealt,
  // not as "a telegraph appeared".
  const run = (leave) => {
    const { s, a, b, map } = engagedParty();
    map.id = 'prontera-culvert-4f';
    const mvp = createFieldMvpFixture(s, 'goldenThiefBug');
    assert.equal(command(s, { type: 'focus', ids: ['c1', 'c2'], targetId: mvp.id }), null);
    const seen = untilTelegraph(s, map);
    assert.ok(seen, 'no telegraph');
    for (const m of map.monsters) if (!m.isFieldMvp) m.hp = 0; // isolate the MVP
    const before = { a: a.hp, b: b.hp };
    // Hold the party still inside the ring, or walk both out just before it lands.
    const target = { x: seen.cast.x, y: seen.cast.y };
    if (leave) {
      command(s, { type: 'move', ids: ['c1', 'c2'], point: { x: target.x + seen.cast.radius + 3, y: target.y } });
    } else {
      command(s, { type: 'move', ids: ['c1', 'c2'], point: target });
    }
    // Resolve the wind-up without the melee swing landing (the MVP is out of
    // range of the vacated party in the leave case, and is frozen here).
    mvp.frozen = true;
    const fightSeconds = Math.ceil(seen.cast.remaining);
    // Read the hit off the effect stream: HP alone cannot distinguish a landed
    // ring from the field's own regen ticking back up in the same second.
    const hits = [];
    for (let t = 0; t < fightSeconds; t++) {
      advance(s, 1, { effects: true });
      mvp.hp = Math.max(1, mvp.hp); // never let the party end the fight mid-test
      hits.push(...s.effects.filter(e => e.kind === 'boss-hit' && e.mapId === map.id));
    }
    return { hits, amount: Math.round(monsterAtk(mvp) * MVP_TELEGRAPH_DAMAGE * 2.6) };
  };
  const stayed = run(false);
  const left = run(true);
  assert.equal(stayed.hits.length, 2, 'standing in the ring must hit both members');
  assert.ok(stayed.hits.every(h => Number(h.text) === stayed.amount),
    `the ring deals the tuned multiplier (${stayed.amount}); saw ${stayed.hits.map(h => h.text)}`);
  assert.deepEqual(left.hits, [], 'leaving the ring must avoid it completely');
});

test('a bystander who never joined the fight is never hit by the telegraph', () => {
  const { s, a, b, map } = engagedParty();
  const mvp = createFieldMvpFixture(s, 'goldenThiefBug');
  // a joins the fight; b stays on the same field farming and is close enough to
  // be inside every ring. `individual` is what keeps the focus order from
  // expanding to the whole deployed line.
  assert.equal(command(s, { type: 'focus', ids: ['c1'], targetId: mvp.id, individual: true }), null);
  const seen = untilTelegraph(s, map);
  assert.ok(seen, 'no telegraph to test');
  b.x = seen.cast.x; b.y = seen.cast.y;
  // Clear the ordinary field spawns so the only damage source left is the MVP:
  // otherwise a trash mob's swing would be indistinguishable from a stray ring.
  for (const m of map.monsters) if (!m.isFieldMvp) m.hp = 0;
  const bStart = b.hp;
  // Resolve the wind-up.
  advance(s, Math.ceil(seen.cast.remaining) + 1, { effects: false });
  assert.ok(!mvp.mvpParticipants.includes('c2'), 'b stayed a nonparticipant');
  assert.equal(b.hp, bStart, `a bystander took telegraph damage (${bStart} -> ${b.hp})`);
  assert.ok(a.hp < stats(a).hp, 'the participant should have been pressured');
});

test('the telegraph is the source of real pressure at level, not the melee swing', () => {
  // Measured against the activation memo: with only the melee swing a party at
  // the MVP's level never dropped below 45% HP. With the wind-up it must.
  const { s, a, b, map } = engagedParty();
  const mvp = createFieldMvpFixture(s, 'goldenThiefBug');
  command(s, { type: 'focus', ids: ['c1', 'c2'], targetId: mvp.id });
  let lowest = 1;
  for (let t = 0; t < 120 && mvp.hp > 0; t++) {
    advance(s, 1, { effects: false });
    lowest = Math.min(lowest, a.hp / stats(a).hp, b.hp / stats(b).hp);
  }
  assert.ok(lowest < 0.45, `party never pressured below 45% (lowest ${Math.round(lowest * 100)}%)`);
  assert.ok(map.monsters.some(m => m.isFieldMvp), 'the fight ran against the MVP');
});

test('the telegraph rides the existing boss channel, so saves validate it', async () => {
  const { encodeSave, decodeSave } = await import('../src/persistence.js');
  const { s, map } = engagedParty();
  const mvp = createFieldMvpFixture(s, 'goldenThiefBug');
  command(s, { type: 'focus', ids: ['c1'], targetId: mvp.id });
  const seen = untilTelegraph(s, map);
  assert.ok(seen);
  // A telegraph in the save must reload without being rejected: it uses the same
  // shape as a dedicated-boss telegraph, plus one extra id field.
  const loaded = decodeSave(encodeSave(s)).state;
  const reloaded = loaded.maps['prontera-culvert-4f'].telegraph;
  assert.ok(reloaded === null || reloaded.mvpId === mvp.id || reloaded.mvpId === undefined);
});

test('Drake’s ground warning does not damage through a solid divider on the same map', () => {
  const { s, a, b, map } = engagedParty(58, 'sunken-captain');
  const origin = { x: -26.5, y: -41.2 }, blocked = { x: -23.7, y: -41.2 };
  assert.ok(onFloor(map.id, origin) && onFloor(map.id, blocked));
  assert.ok(sameFloorRoom(map.id, origin, blocked));
  assert.equal(clearFloorLine(map.id, origin, blocked), false);
  const boss = createFieldMvpFixture(s, 'drake', { at: origin });
  map.monsters = [boss]; boss.timer = 90;
  assert.equal(command(s, { type: 'focus', ids: [a.id, b.id], targetId: boss.id }), null);
  for (const [c, pt] of [[a, origin], [b, blocked]]) {
    Object.assign(c, pt, { order: 'hold', home: { ...pt }, targetId: null });
    c.autoBattle.enabled = false;
    c.tactics.autoSkill = false;
  }
  map.telegraph = { ...origin, radius: 4.2, remaining: 0.01, duration: 2.6, mvpId: boss.id };
  const hpA = a.hp, hpB = b.hp;
  advance(s, 0.1, { effects: true });
  assert.ok(a.hp < hpA, 'the ground attack lands on the open side');
  assert.equal(b.hp, hpB, 'the divider shields the other participant');
  assert.ok(s.effects.some(e => e.text === 'Water Ball Volley lands'));
});

test('a committed cone hits forward, not behind or to the flank', () => {
  const cast = { x: 0, y: 0, radius: 8, mvpAngle: Math.PI / 2 };
  assert.equal(fieldMvpTelegraphContains(cast, { x: 0, y: 5 }), true);
  assert.equal(fieldMvpTelegraphContains(cast, { x: 0, y: -5 }), false);
  assert.equal(fieldMvpTelegraphContains(cast, { x: 5, y: 0 }), false);
  assert.equal(fieldMvpTelegraphContains(cast, { x: 0, y: 8 }), false);
});

test('an annular attack leaves actual safe ground both in its center and outside', () => {
  const cast = { x: 0, y: 0, radius: 7, innerRadius: 2.5 };
  assert.equal(fieldMvpTelegraphContains(cast, { x: 0, y: 0 }), false);
  assert.equal(fieldMvpTelegraphContains(cast, { x: 0, y: 4 }), true);
  assert.equal(fieldMvpTelegraphContains(cast, { x: 0, y: 7 }), false);
});

for (const id of ['drake', 'osiris', 'darkLord']) {
  test(`${id} uses its configured shape and saves the cast without changing the geometry`, async () => {
    const { encodeSave, decodeSave } = await import('../src/persistence.js');
    const enc = FIELD_MVP_ENCOUNTERS[id];
    const { s, a, b, map } = engagedParty(90, enc.mapId);
    const boss = createFieldMvpFixture(s, id, { at: a });
    map.monsters = [boss];
    assert.equal(command(s, { type: 'focus', ids: [a.id, b.id], targetId: boss.id }), null);
    const cast = untilTelegraph(s, map)?.cast;
    assert.ok(cast);
    assert.equal(cast.radius, enc.pattern.radius);
    assert.equal(cast.duration, enc.pattern.seconds);
    assert.equal(Number.isFinite(cast.mvpAngle), ['cone','lane'].includes(enc.pattern.shape));
    assert.equal(cast.innerRadius, enc.pattern.innerRadius);
    assert.deepEqual(decodeSave(encodeSave(s)).state.maps[map.id].telegraph, cast);

    const hp = a.hp;
    if (enc.pattern.interruptible) {
      boss.statuses.stun = { remaining: 1, potency: 0, sourceId: a.id };
      advance(s, 0.1, { effects: true });
      assert.equal(map.telegraph, null);
      assert.ok(a.hp >= hp);
      assert.ok(s.effects.some(e => e.text === 'Meteor Storm interrupted'));
    }
  });
}

test('Gloom alternates a safe-center ring with a burst that forces leaving the mark', () => {
  const enc = FIELD_MVP_ENCOUNTERS.gloomUnderNight;
  const { s, a, b, map } = engagedParty(126, enc.mapId);
  const boss = createFieldMvpFixture(s, enc.id, { at: a });
  map.monsters = [boss]; boss.timer = 90;
  assert.equal(command(s, { type: 'focus', ids: [a.id, b.id], targetId: boss.id }), null);
  const first = untilTelegraph(s, map)?.cast;
  assert.ok(first?.innerRadius > 0);
  assert.equal(first.mvpFollowUp, undefined);
  advance(s, 4, { effects: false });
  const second = untilTelegraph(s, map)?.cast;
  assert.equal(second?.mvpFollowUp, true);
  assert.equal(second.innerRadius, undefined);
  assert.equal(second.radius, enc.followUp.radius);
});

test('a water lane is narrow on the sides and extends forward', () => {
  const cast = { x:0, y:0, radius:10, mvpAngle:0, mvpWidth:1.1 };
  assert.ok(fieldMvpTelegraphContains(cast, { x:8, y:1 }));
  assert.ok(!fieldMvpTelegraphContains(cast, { x:8, y:2 }));
  assert.ok(!fieldMvpTelegraphContains(cast, { x:-1, y:0 }));
});

function workingField(id) {
  const enc = FIELD_MVP_ENCOUNTERS[id];
  const {s,a,b,map} = engagedParty(Math.max(40, MONSTERS[enc.kind].level), enc.mapId);
  const boss = createFieldMvpFixture(s,id,{at:a});
  map.monsters = [boss]; boss.timer = 90;
  for (const c of [a,b]) {
    c.tactics.autoSkill=false; c.autoBattle.enabled=false;
    Object.assign(c,{x:a.x,y:a.y});
  }
  assert.equal(command(s,{type:'focus',ids:[a.id,b.id],targetId:boss.id}),null);
  return {s,a,b,map,boss};
}

test('holding fire pauses the joined team and resumes focus as the shield ends', () => {
  const {s,a,b,map,boss} = workingField('goldenThiefBug');
  map.telegraph={x:boss.x,y:boss.y,radius:2.4,remaining:.35,duration:3.4,mvpId:boss.id,mvpFollowUp:true,mvpGuarded:[]};
  assert.equal(command(s,{type:'mvp-hold',mapId:map.id}),null);
  const hp=boss.hp;
  advance(s,.2,{effects:false});
  assert.equal(boss.hp,hp);
  assert.ok([a,b].every(c=>c.order==='hold' && c.targetId===null));
  advance(s,.4,{effects:false});
  assert.equal(map.telegraph,null);
  assert.ok([a,b].every(c=>c.order==='focus' && c.targetId===boss.id));
});

test('Reflect Shield really blocks close damage and rebounds once per attacker', () => {
  const {s,a,map,boss} = workingField('goldenThiefBug');
  const before=boss.hp;
  map.telegraph={x:boss.x,y:boss.y,radius:2.4,remaining:3.35,duration:3.4,mvpId:boss.id,mvpFollowUp:true,mvpGuarded:[]};
  advance(s,2,{effects:true});
  assert.equal(boss.hp,before);
  assert.ok(map.telegraph.mvpGuarded.includes(a.id));
  assert.equal(new Set(map.telegraph.mvpGuarded).size,map.telegraph.mvpGuarded.length);
});

test('Earthquake shares each pulse with nearby allies, not a solo fighter', () => {
  const hit = solo => {
    const {s,a,b,map,boss} = workingField('ifrit');
    if (solo) boss.mvpParticipants=[a.id];
    for (const c of [a,b]) { c.order='hold'; c.targetId=null; c.home={x:c.x,y:c.y}; }
    map.telegraph={x:a.x,y:a.y,radius:9,remaining:.01,duration:3,mvpId:boss.id};
    const hp=a.hp;
    advance(s,.1,{effects:true});
    assert.equal(map.telegraph.mvpBeat,2);
    return hp-a.hp;
  };
  assert.ok(hit(false)<hit(true)*.7);
});

test('manual counter orders do not enroll farmers or choose a position for the player', () => {
  const {s,a,b,map,boss} = workingField('pharaoh');
  boss.mvpParticipants=[a.id];
  map.telegraph={x:boss.x,y:boss.y,radius:2.8,remaining:2.3,duration:3.1,mvpId:boss.id,mvpMarkIds:[a.id],mvpZones:[]};
  assert.ok(command(s,{type:'mvp-move',mapId:map.id}));
  const old=b.order;
  assert.equal(command(s,{type:'mvp-move',mapId:map.id,point:{x:a.x,y:a.y}}),null);
  assert.equal(a.order,'move');
  assert.equal(b.order,old);
});


test('Magical field-MVP warnings take the stronger ward without stacking or reducing physical warnings',()=>{
 function loss(kind,{song=0,piety=0}={}){
  const spec=FIELD_MVP_ENCOUNTERS.find?.(x=>x.id===kind)??FIELD_MVP_ENCOUNTERS[kind];
  const mapId=spec?.mapId??(kind==='drake'?'sunken-captain':'prontera-culvert-4f');
  const {s,a,map}=engagedParty(100,mapId);
  const origin={x:a.x,y:a.y};
  const boss=createFieldMvpFixture(s,kind,{at:origin});
  boss.mvpParticipants=[a.id];boss.attackFlash=100;boss.timer=100;
  map.telegraph={...origin,radius:4.2,remaining:.01,duration:2.6,mvpId:boss.id};
  a.hp=1e9;a.order='hold';
  if(song)setSupportTimed(a,'lover_symphony',{remaining:12,bonus:song});
  if(piety)setSupportTimed(a,'rg_piety',{remaining:12,bonus:piety});
  advance(s,.1);
  return 1e9-a.hp;
 }
 const magical=loss('drake'),warded=loss('drake',{song:.12});
 assert.ok(magical>0&&warded>0&&warded<magical);
 assert.ok(loss('drake',{piety:.098})<magical);
 assert.equal(loss('drake',{song:.12,piety:.098}),warded);
 assert.equal(loss('goldenThiefBug'),loss('goldenThiefBug',{song:.12,piety:.098}));
});
