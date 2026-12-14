// Live sessions are ephemeral. Saves use a nonmutating field projection;
// offline settlement, state replacement and ownership hand-off must end the run.
import {startTowerFight, nextTowerFight, leaveTowerFight} from './fight.js';
import {towerLayout} from './layout.js';
import {MAPS} from '../data.js';
import {towerSessionFor,setTowerSession,clearTowerSession} from './session-registry.js';

// Assignment and transient orders are restored. Tower damage and spend remain;
// Tower-only recovery must never raise field HP or SP above entry.
const assignmentKeys=['mapId','x','y','home','order','status','targetId','destination','cast',
  'supportId','farmCenter','farmRadius','autoReviveAt','autoBattle'];
function capture(c){
  return Object.fromEntries(assignmentKeys.filter(key=>Object.hasOwn(c,key)).map(key=>[key,structuredClone(c[key])]));
}
function restore(c,{assignment:previous,hp,sp}){
  const currentAuto=c.autoBattle;
  for(const key of assignmentKeys)delete c[key];
  Object.assign(c,structuredClone(previous));
  if(currentAuto&&previous.autoBattle)c.autoBattle={...currentAuto,wholeMap:previous.autoBattle.wholeMap};
  c.hp=Math.min(c.hp,hp);c.sp=Math.min(c.sp,sp);
  if(c.hp<=0){c.hp=0;c.status='down';c.cast=null;c.destination=null;delete c.autoReviveAt;}
}

/** Enter a no-reward instance using the actual guild state, not a clone.
 * Callers must guard persistence and tab ownership before admission.
 */
export function beginLiveTower(state,options){
  if(!state||Boolean(towerSessionFor(state)))throw Error('A Tower run is already active');
  // Reuse all existing admission checks before touching the live guild.
  const mode=options?.mode??'regular',week=options?.week??0,prior=state.milestones?.towerWeekly;
  if(!['regular','endless'].includes(mode))throw RangeError('Invalid Tower mode');
  if(!Number.isSafeInteger(week))throw RangeError('Invalid Tower week');
  const best=mode==='endless'?(state.milestones.towerEndlessBest??0):(prior?.best??0);
  const fight=startTowerFight(state,{...options,mode,week,best});
  const id=towerLayout(fight.run.encounter.hall).id;
  if(Object.hasOwn(state.maps,id))throw Error('Tower room already exists');
  const selected=state.characters.filter(c=>fight.run.party.includes(c.id));
  const saved=new Map(selected.map(c=>[c.id,{assignment:capture(c),hp:c.hp,sp:c.sp}]));
  const layout=towerLayout(fight.run.encounter.hall);
  const room={id,monsters:[],telegraph:null,bossTimer:8,bossDefeated:false,respawn:0};
  // All validation is complete before the first mutation.
  fight.s=state;fight.liveWorld=true;fight.mapId=id;state.maps[id]=room;
  selected.forEach((c,index)=>{
    c.mapId=id;Object.assign(c,layout.anchors.party[index]);c.home={x:c.x,y:c.y};
    c.order='farm';c.status='farming';c.targetId=null;c.destination=null;c.cast=null;
    delete c.supportId;delete c.farmCenter;delete c.farmRadius;delete c.autoReviveAt;
    c.autoBattle={...c.autoBattle,wholeMap:true};
  });
  const session={state,fight,saved,closed:false};
  fight.onClear=run=>{
    if(run.mode==='endless'){
      if(run.best>(state.milestones.towerEndlessBest??0))state.milestones.towerEndlessBest=run.best;
      return;
    }
    const current=state.milestones.towerWeekly;
    // The week chooses encounters; it must not revoke earned checkpoints.
    const existing=current?.best??0;
    if(run.best>existing)state.milestones.towerWeekly={week:run.week,best:run.best};
  };
  setTowerSession(state,session);
  return session;
}
export function hasLiveTower(state){return Boolean(towerSessionFor(state));}
export function advanceLiveTowerFloor(session){
  if(!session||session.closed||towerSessionFor(session.state)!==session)throw Error('Tower session is not active');
  nextTowerFight(session.fight);
}
/** Idempotent cleanup; ends an unfinished attempt and restores field assignments. */
export function endLiveTower(session){
  if(!session||session.closed)return false;
  if(towerSessionFor(session.state)!==session)throw Error('Tower session is not active');
  const {state,fight}=session;
  if(!['complete','wipe','leave'].includes(fight.run.phase))leaveTowerFight(fight);
  for(const c of state.characters){const prior=session.saved.get(c.id);if(prior)restore(c,prior);}
  delete state.maps[fight.mapId];
  state.effects=state.effects.filter(e=>!MAPS[e.mapId]?.towerInstance);
  session.closed=true;clearTowerSession(state);return true;
}

// Snapshot as if the run ended at this instant. Does not mutate the live state;
// interrupted runs restart outside the Tower at the last field assignment.
export function towerSaveProjection(state) {
  const session=towerSessionFor(state);if(!session)return state;
  const characters=state.characters.map(c=>{
    const prior=session.saved.get(c.id);if(!prior)return c;
    const copy=structuredClone(c);restore(copy,prior);return copy;
  });
  const maps=Object.fromEntries(Object.entries(state.maps).filter(([id])=>!MAPS[id]?.towerInstance));
  return {...state,characters,maps,effects:state.effects.filter(e=>!MAPS[e.mapId]?.towerInstance)};
}
