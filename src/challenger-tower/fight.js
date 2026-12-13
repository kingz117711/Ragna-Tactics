// A detached simulation used for integration and balance testing. It never
// mutates the source guild or settles a save; it is not an entry point yet.
import {MAPS, MONSTERS, STEP} from '../data.js';
import {applyTowerWarning, character, command, createGame, stats, tick} from '../sim.js';
import {newBossPatternState, stepBossPattern} from './boss-patterns.js';
import {vitalityScale} from '../combat-vitality-rollout.js';
import {proposedFloorHpMultiplier,proposedMvpHpMultiplier} from './tuning.js';
import {halls, towerLayout} from './layout.js';
import {beginTowerAttempt, readyTowerAttempt, tickTowerAttempt, towerEnemyDefeated, towerEncounter,
  nextTowerFloor, endTowerAttempt} from './encounter.js';

// Private map definitions are deliberately non-enumerable: existing field
// population, Atlas, offline replay and save schema must not see them as fields.
for (const hall of Object.keys(halls)) {
  const layout = towerLayout(hall);
  if (!Object.hasOwn(MAPS, layout.id)) Object.defineProperty(MAPS, layout.id, {
    value: {id: layout.id, name: layout.name, bounds: layout.bounds,
      deploy: layout.anchors.entry, subtitle: 'Challenger Tower', tier: 'DUNGEON · WEEKLY', biome:'cave', boss: false, count: 0, zones: [], towerInstance: true},
    enumerable: false, writable: false, configurable: false
  });
}

function prepareRoom(fight) {
  const {s, run} = fight, layout = towerLayout(run.encounter.hall), id = layout.id;
  // Only the detached state is modified. Restore of real field assignments is
  // intentionally left to the future authoritative instance integration.
  const room={id, monsters: [], telegraph: null, bossTimer: 8, bossDefeated: false, respawn: 0};
  if(fight.liveWorld){
    if(fight.mapId && fight.mapId!==id){
      delete s.maps[fight.mapId];
      s.effects=s.effects.filter(e=>e.mapId!==fight.mapId);
    }
    s.maps[id]=room;
  } else s.maps = {[id]:room};
  fight.mapId = id;
  fight.bossPattern = newBossPatternState();
  fight.bossElapsed = 0;
  s.characters.filter(c=>run.party.includes(c.id)).forEach((c, index) => {
    c.mapId = id; Object.assign(c, layout.anchors.party[index]);
    c.home = {x: c.x, y: c.y}; c.order = 'farm'; c.status = c.hp > 0 ? 'farming' : 'down';
    c.targetId = null; c.destination = null; c.cast = null;
    delete c.supportId; delete c.farmCenter; delete c.farmRadius; delete c.autoReviveAt;
    c.autoBattle = {...c.autoBattle, wholeMap: true};
  });
}

// Fixed floor-only reference, never scaled to the entering team. The numbers
// are provisional and must be validated with real gear and manual tactics.
export function towerMvpTemplate(encounter) {
  if(encounter.rank!=='mvp')return null;
  const reference=character('tower-reference','Reference');
  reference.job='knight';reference.level=encounter.level;
  const tank=stats(reference),referenceHp=tank.hp/vitalityScale(reference);
  return {level:encounter.level, defense:Math.max(1,Math.round(encounter.level/8)),
    attack:Math.max(1,Math.round(tank.def+referenceHp*.03*(encounter.pressure/100)*2.1)),
    guardAttack:Math.max(1,Math.round(tank.def+referenceHp*.03*(encounter.pressure/100))),
    interval:2, hp:encounter.waves[0][0].maxHp};
}

function spawnWave(fight) {
  const {s, run, mapId} = fight;
  const template=towerMvpTemplate(run.encounter);
  for (const spec of run.encounter.waves[run.wave]) {
    if (!Object.hasOwn(MONSTERS, spec.kind)) throw Error('Unknown tower monster ' + spec.kind);
    const {x,y} = spec.position;
    s.maps[mapId].monsters.push({id:'m'+s.nextId++, towerId: spec.id, towerMaxHp: spec.maxHp,
      ...(run.encounter.rank==='mvp' ? {towerMvpDefense:template.defense,towerMvpLevel:template.level,
        ...(spec.id===`${run.floor}:0:0` ? {towerAttackScale:fight.bossAttackMultiplier,towerMvpAttack:template.attack} : {towerGuardAttack:template.guardAttack})} : {}),
      kind:spec.kind, mapId, x, y, home:{x,y}, spawnHome:{x,y}, hp:spec.maxHp,
      timer:1, respawn:0, targetId:null, statuses:{}, stance:'idle', direction:0, attackFlash:0});
  }
}

function tuneFloor(run,enabled) {
  if(!enabled||run.encounter.rank==='mvp')return run;
  const multiplier=proposedFloorHpMultiplier(run.floor);
  const waves=run.encounter.waves.map(wave=>wave.map(unit=>({...unit,maxHp:Math.max(1,Math.round(unit.maxHp*multiplier))})));
  const hp=waves.flat().reduce((sum,unit)=>sum+unit.maxHp,0);
  return {...run,encounter:{...run.encounter,hp,waves}};
}

function tuneBoss(run, multiplier) {
  if(run.encounter.rank!=='mvp'||multiplier===1)return run;
  const waves=run.encounter.waves.map(wave=>wave.map(unit=>({...unit})));
  const boss=waves[0][0], before=boss.maxHp;
  boss.maxHp=Math.max(1,Math.round(before*multiplier));
  return {...run,encounter:{...run.encounter,hp:run.encounter.hp-before+boss.maxHp,waves}};
}

export function startTowerFight(source, {party, mode='regular', floor=1, best=0, seed=712711,
    bossHpMultiplier=1, bossAttackMultiplier=1, week=0, floorTemplate=false} = {}) {
  if(typeof floorTemplate!=='boolean')throw RangeError('Invalid floor tuning');
  const bossFloorTemplate=bossHpMultiplier==='template';
  if((!bossFloorTemplate&&(!Number.isFinite(bossHpMultiplier)||bossHpMultiplier<=0||bossHpMultiplier>1))||!Number.isFinite(bossAttackMultiplier)||bossAttackMultiplier<=0||bossAttackMultiplier>1)throw RangeError('Invalid experimental boss tuning');
  const bossScale=bossFloorTemplate?proposedMvpHpMultiplier(floor):bossHpMultiplier;
  const run = tuneFloor(tuneBoss(beginTowerAttempt({party, mode, floor, best, week}),bossScale),floorTemplate);
  if (!source || !Array.isArray(source.characters) || !Array.isArray(source.parties)) throw Error('Invalid source guild');
  const chosen = party.map(id => source.characters.find(c => c.id === id));
  if (chosen.some(c => !c || c.hp <= 0 || c.status === 'down' || c.order === 'retreat'))
    throw Error('Choose living, available adventurers');
  // Clones prevent tower combat, consumed supplies and provisional progress
  // from leaking into the live guild before the save/settlement contract exists.
  const s = createGame(seed, {soloMapId:'meadow'});
  s.inventory = structuredClone(source.inventory);
  s.characters = chosen.map(c => ({...character(c.id,c.name,c.sex),...structuredClone(c)}));
  s.parties = structuredClone(source.parties).filter(p => s.characters.some(c => c.partyId === p.id));
  for (const p of s.parties) if (!s.characters.some(c => c.id === p.leaderId && c.partyId === p.id))
    p.leaderId = s.characters.find(c => c.partyId === p.id).id;
  const fight = {s,run,mapId:null,steps:0,bossHpMultiplier:bossScale,bossFloorTemplate,bossAttackMultiplier,floorTemplate};
  prepareRoom(fight);
  return fight;
}

// The lab can review any floor without presenting a checkpoint bypass as
// real progression. Neither this fixture nor its result is persisted.
export function startTowerReviewFight(source,{floor=1,mode='regular',party,seed=712711,bossHpMultiplier=1,bossAttackMultiplier=1,week=0,floorTemplate=false}={}) {
  const encounter=towerEncounter(floor,mode,week); // validates mode, floor and budget
  const block=floor-(floor-1)%5;
  const fight=startTowerFight(source,{floor:block,best:block-1,mode,party,seed,bossHpMultiplier,bossAttackMultiplier,week,floorTemplate});
  fight.bossHpMultiplier=fight.bossFloorTemplate?proposedMvpHpMultiplier(floor):bossHpMultiplier;
  fight.run=tuneFloor(tuneBoss({...fight.run,floor,best:floor-1,encounter},fight.bossHpMultiplier),floorTemplate);
  prepareRoom(fight);
  return fight;
}

export function readyTowerFight(fight) { fight.run = readyTowerAttempt(fight.run); }

export function stepTowerFight(fight, ticks=1) {
  if (!Number.isSafeInteger(ticks) || ticks < 1 || ticks > 1000) throw RangeError('Invalid tick count');
  for (let i=0;i<ticks;i++) {
    if (['cleared','complete','wipe','leave','ready'].includes(fight.run.phase)) {
      if(fight.liveWorld)tick(fight.s,STEP);
      else break;
      continue;
    }
    const previous = fight.run.phase;
    fight.run = tickTowerAttempt(fight.run, STEP);
    if (previous !== 'combat' && fight.run.phase === 'combat') spawnWave(fight);
    if (fight.liveWorld && fight.run.phase !== 'combat')tick(fight.s,STEP);
    if (fight.run.phase === 'combat') {
      if (fight.run.encounter.rank === 'mvp') {
        const boss=fight.s.maps[fight.mapId].monsters.find(m=>m.towerId===`${fight.run.floor}:0:0` && m.hp>0);
        if(boss) {
          fight.bossElapsed+=STEP;
          // First 10% increase is at 195s, then every 15s thereafter.
          boss.towerEnrageStacks=Math.max(0,Math.floor((fight.bossElapsed-180+1e-7)/15));
        }
      }
      tick(fight.s, STEP);
      if (fight.run.encounter.rank === 'mvp') {
        const boss=fight.s.maps[fight.mapId].monsters.find(m=>m.towerId===`${fight.run.floor}:0:0`);
        const targets=fight.s.characters.filter(c=>c.hp>0&&c.mapId===fight.mapId);
        fight.bossPattern=stepBossPattern(fight.bossPattern,boss,targets,STEP);
        if(fight.bossPattern.resolved) {
          const {type,victims}=fight.bossPattern.resolved;
          applyTowerWarning(fight.s,boss,victims,type==='stack');
          delete fight.bossPattern.resolved;
        }
      }
      const phaseBeforeDefeats=fight.run.phase;
      for (const mob of fight.s.maps[fight.mapId].monsters) if (mob.hp <= 0)
        fight.run = towerEnemyDefeated(fight.run, mob.towerId);
      if(fight.run.phase==='cleared' && phaseBeforeDefeats==='combat')fight.onClear?.(fight.run);
      if (fight.run.phase !== 'cleared' && !fight.s.characters.some(c=>c.hp>0 && c.mapId===fight.mapId))
        fight.run = endTowerAttempt(fight.run, 'wipe');
    }
    fight.steps++;
  }
  return fight.run.phase;
}

export function nextTowerFight(fight) {
  const next = nextTowerFloor(fight.run);
  if(next.phase!=='complete'&&fight.bossFloorTemplate)fight.bossHpMultiplier=proposedMvpHpMultiplier(next.floor);
  fight.run = next.phase==='complete' ? next : tuneFloor(tuneBoss(next,fight.bossHpMultiplier),fight.floorTemplate);
  if (fight.run.phase === 'complete') return;
  // Between-floor recovery applies only to living members. Every five floors
  // the next block starts fully restored, including previously defeated members.
  const block = (fight.run.floor-1)%5 === 0;
  for (const c of fight.s.characters.filter(c=>fight.run.party.includes(c.id))) {
    const st = stats(c);
    if (block) {c.hp=st.hp; c.sp=st.sp; c.status='farming';}
    else if (c.hp>0) {c.hp=Math.min(st.hp,c.hp+st.hp*.2); c.sp=Math.min(st.sp,c.sp+st.sp*.2);}
  }
  prepareRoom(fight);
}

export function towerFightOrder(fight, input) {
  if (fight.run.phase !== 'combat') return 'Orders are available during combat.';
  if (!input || !['move','focus','hold','resume','manual-skill','manual-skill-cancel'].includes(input.type) ||
      !Array.isArray(input.ids) || !input.ids.length || new Set(input.ids).size !== input.ids.length ||
      !input.ids.every(id=>fight.run.party.includes(id))) return 'Invalid tower order.';
  return command(fight.s,{...input,mapId:fight.mapId});
}

export function leaveTowerFight(fight) {
  fight.run = endTowerAttempt(fight.run, 'leave');
}
