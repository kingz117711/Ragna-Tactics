// Deterministic, isolated Tower combat for a future authenticated owner actor.
// Not a router: source, checkpoint, seed, identity and clock belong to the server.
// Never construct this from a submitted browser save or accept browser wall time.
import {STEP} from '../../src/data.js';
import {SUPPLY_CATALOG,carriedSupply} from '../../src/travel-supplies.js';
import {startTowerFight,readyTowerFight,stepTowerFight,leaveTowerFight,nextTowerFight,towerFightOrder} from '../../src/challenger-tower/fight.js';
import {towerWeek,planFloor} from '../../src/challenger-tower/plan.js';

const STEP_MS=STEP*1000, MAX_GAP_MS=1800, MAX_TICKS=10, MAX_ORDERS=8;
const boundedId=(v,max=120)=>typeof v==='string'&&v.length>0&&v.length<=max;
const nowValid=n=>Number.isSafeInteger(n)&&n>=0;
const ORDER_TYPES=new Set(['move','hold','resume','focus','manual-skill','manual-skill-cancel']);
const validPoint=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=10000&&Math.abs(p.y)<=10000;
const supplyIds=Object.keys(SUPPLY_CATALOG);
export const towerLoadoutKey=c=>JSON.stringify([c.id,c.partyId,c.job,c.level,c.jobLevel,c.gear,c.skills,c.attributes,c.buildId,c.activeSkills,c.manualHotbar,c.tactics]);
const crewSnapshot=c=>({id:c.id,hp:c.hp,sp:c.sp,
  supplies:Object.fromEntries(supplyIds.map(id=>[id,carriedSupply(c,id)])),
  supplyBuffs:structuredClone(c.supplyBuffs??null)});

export function createTowerBattleAuthority({ownerId,attemptId,admittedRevision,source,mode='regular',floor=1,best,party,seed,now,checkpoint}){
  if(!Number.isSafeInteger(ownerId)||ownerId<1||!boundedId(attemptId)||!Number.isSafeInteger(admittedRevision)||admittedRevision<1||
     (!checkpoint&&(!Number.isSafeInteger(seed)||!Number.isSafeInteger(best)))||!nowValid(now))throw RangeError('Invalid pinned Tower admission');
  const week=checkpoint?.week??towerWeek(now);
  const fight=checkpoint?.fight??startTowerFight(source,{party,mode,floor,best,seed,week,bossHpMultiplier:'template',floorTemplate:true});
  let floorStartCrew=checkpoint?.floorStartCrew??new Map(fight.s.characters.map(c=>[c.id,crewSnapshot(c)]));
  const partyIds=new Set(fight.run.party);
  const loadouts=checkpoint?.loadouts??new Map(source.characters.filter(c=>partyIds.has(c.id)).map(c=>[c.id,towerLoadoutKey(c)]));
  let cursor=now,sequence=checkpoint?.sequence??0,revision=checkpoint?.revision??0,proof=checkpoint?.proof??null;
  const getClock=t=>{
    if(!nowValid(t)||t<cursor)throw RangeError('Invalid server clock');
    return t;
  };
  const view=()=>{
    const {run}=fight, room=fight.s.maps[fight.mapId];
    const enemyKeys=new Map((room?.monsters??[]).map(m=>[m.id,m.towerId]));
    return {attemptId,revision,sequence,week,floor:run.floor,mode,phase:run.phase,
      wave:run.wave,waves:run.encounter.waves.length,rank:run.encounter.rank,hall:run.encounter.hall,timer:run.timer,
      time:fight.s.time,step:fight.steps,remaining:run.remaining.length,warning:structuredClone(fight.bossPattern?.warning??null),
      characters:fight.s.characters.map(c=>({id:c.id,hp:c.hp,sp:c.sp,x:c.x,y:c.y,order:c.order,status:c.status,
        stance:c.stance,direction:c.direction,cast:structuredClone(c.cast??null),targetId:enemyKeys.get(c.targetId)??null,
        attackFlash:c.attackFlash??0,moveGlow:c.moveGlow??0})),
      enemies:(room?.monsters??[]).map(m=>({key:m.towerId,kind:m.kind,hp:m.hp,x:m.x,y:m.y,
        maxHp:m.towerMaxHp,stance:m.stance,direction:m.direction,statuses:structuredClone(m.statuses??{}),attackFlash:m.attackFlash??0})),
      effects:fight.s.effects.filter(e=>e.mapId===fight.mapId).slice(-48).map(e=>structuredClone(e))};
  };
  function apply(o){
    if(!o||!ORDER_TYPES.has(o.type)||!Array.isArray(o.ids)||o.ids.length<1||o.ids.length>5||
       new Set(o.ids).size!==o.ids.length||o.ids.some(id=>!partyIds.has(id)))return 'Invalid Tower order.';
    if(o.type.startsWith('manual-skill')&&o.ids.length!==1)return 'Select exactly one caster.';
    const opts={type:o.type,ids:[...o.ids],mapId:fight.mapId,individual:o.individual===true};
    if(o.point!==undefined){
      if(!validPoint(o.point)||!['move','hold','manual-skill'].includes(o.type))return 'Invalid Tower position.';
      opts.point={x:o.point.x,y:o.point.y};
    }
    if(o.type==='move'&&!opts.point)return 'Choose a Tower destination.';
    if(o.targetTowerId!==undefined){
      if(!boundedId(o.targetTowerId)||!['focus','manual-skill'].includes(o.type))return 'Invalid Tower target.';
      const enemy=fight.s.maps[fight.mapId].monsters.find(m=>m.towerId===o.targetTowerId&&m.hp>0);
      if(!enemy)return 'Choose a living Tower enemy.';
      opts.targetId=enemy.id;
    }else if(o.type==='focus')return 'Choose a Tower enemy.';
    if(o.type==='manual-skill'){
      if(!boundedId(o.skillId,64))return 'Choose a learned skill.';
      opts.skillId=o.skillId;
      if(o.allyId!==undefined){
        if(!partyIds.has(o.allyId))return 'Choose a Tower crew member.';
        opts.allyId=o.allyId;
      }
    }
    return towerFightOrder(fight,opts);
  }
  return Object.freeze({
    snapshot:view,
    // Internal DO storage only. Never accepted from account requests.
    durableCheckpoint(){return structuredClone({week,fight,floorStartCrew,loadouts,sequence,revision,proof});},
    ready(at){getClock(at);readyTowerFight(fight);cursor=at;revision++;return view();},
    // Validate transport and cursor before doing any game work. Orders take
    // effect at arrival, never backdated into unseen simulation ticks.
    frame({previousRev,orders=[],clockMode},at){
      getClock(at);
      if(previousRev!==revision)return {conflict:true,frame:view()};
      if(clockMode!==undefined&&clockMode!=='visible'&&clockMode!=='resume')throw RangeError('Invalid Tower clock mode');
      if(!Array.isArray(orders)||orders.length>MAX_ORDERS||
         orders.some((o,i)=>o?.seq!==sequence+i+1))throw RangeError('Invalid Tower order sequence');
      if(['countdown','warning','combat'].includes(fight.run.phase)){
        const elapsed=at-cursor;
        if(clockMode==='resume'||(clockMode===undefined&&elapsed>MAX_GAP_MS))cursor=at;
        else{
          const elapsedTicks=Math.floor(elapsed/STEP_MS);
          const ticks=Math.min(MAX_TICKS,elapsedTicks);
          // A responsive visible client can make bounded progress on a slow
          // link; discard excess instead of replaying accumulated wall time.
          // Explicit resume is handled above and never advances hidden time.
          if(clockMode==='visible'&&elapsedTicks>MAX_TICKS)cursor=at-ticks*STEP_MS;
          for(let i=0;i<ticks;i++){
            cursor+=STEP_MS;
            stepTowerFight(fight,1);
            if(fight.run.phase==='cleared'){
              const {floor,wave,encounter}=fight.run;
              if(wave!==encounter.waves.length-1||fight.run.remaining.length)throw Error('Incomplete Tower clear');
              const result=planFloor(floor,mode,week);
              proof={ownerId,attemptId,admittedRevision,mode,rotationWeek:week,payoutWeek:towerWeek(cursor),
                clearFloor:floor,clearAt:cursor,serverStep:fight.steps,boss:result.boss,rank:result.rank,
                defeatedKeys:encounter.waves.flat().map(unit=>unit.id),
                crew:fight.s.characters.map(c=>({before:floorStartCrew.get(c.id),after:crewSnapshot(c),loadout:loadouts.get(c.id)}))};
              cursor=at;
              break;
            }
            if(fight.run.phase==='wipe'){cursor=at;break;}
          }
        }
      }else cursor=at;
      const accepted=orders.map(o=>{
        sequence=o.seq;
        return {seq:sequence,error:fight.run.phase==='combat'?apply(o):'Tower combat is not active.'};
      });
      revision++;
      return {frame:view(),accepted};
    },
    // Internal server evidence only. The router must not accept this object
    // from a client. Uncommitted clears cannot advance the battle.
    clearProof(){return proof&&structuredClone(proof);},
    exitProof(at){
      getClock(at);
      if(proof||!['countdown','warning','combat','wipe'].includes(fight.run.phase))return null;
      return {ownerId,attemptId,mode,exitFloor:fight.run.floor,exitPhase:fight.run.phase,
        crew:fight.s.characters.map(c=>({before:structuredClone(floorStartCrew.get(c.id)),after:crewSnapshot(c),loadout:loadouts.get(c.id)}))};
    },
    nextAfterSettlement({floor:paidFloor},at){
      getClock(at);
      if(!proof||paidFloor!==proof.clearFloor)throw Error('Current Tower floor is not settled');
      nextTowerFight(fight);floorStartCrew=new Map(fight.s.characters.map(c=>[c.id,crewSnapshot(c)]));
      proof=null;cursor=at;revision++;return view();
    },
    leave(at){getClock(at);leaveTowerFight(fight);cursor=at;revision++;return view();}
  });
}
