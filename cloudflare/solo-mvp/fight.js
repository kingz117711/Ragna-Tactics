// Solo fight replay from a checkpoint pinned by the signed-in Worker.
// It uses the existing field/expedition maps and native combat commands.
import * as native from '../../src/sim.js';
import {character,command,createGame,populateFieldMvps,tick,manualSkillAim,trackSoloMvpFinalHit,soloMvpFinalHit,soloMvpRetinueHits,thanatosSoulSealStatus} from '../../src/sim.js';
import {MAPS,STEP,monsterMaxHp} from '../../src/data.js';
import {syncCardAlbum} from '../../src/card-album.js';
import {soloSources} from './sources.js';

export function startSoloFight(roster,seed) {
 const {kind,bossKind=kind,mapId,field,characters,parties,cardAlbum}=roster;
 const s=createGame(seed,{soloMapId:mapId});
 s.characters=characters.map(c=>({...character(c.id,c.name,c.sex),...structuredClone(c),home:{x:c.x,y:c.y}}));
 s.parties=structuredClone(parties);
 if(cardAlbum)s.inventory.cardAlbum=structuredClone(cardAlbum);
 syncCardAlbum(s);
 const f=s.maps[mapId];
 const boss=field?populateFieldMvps(s,MAPS[mapId])[0]:f.monsters.find(m=>m.kind===bossKind);
 if(!Object.hasOwn(soloSources,kind)||soloSources[kind].kind!==bossKind||soloSources[kind].mapId!==mapId||
    boss?.kind!==bossKind||boss.mapId!==mapId||Boolean(boss.isFieldMvp)!==field||Boolean(MAPS[mapId].boss)===field||
    boss.hp!==monsterMaxHp(boss))throw Error('Solo boss source mismatch.');
 if(field)f.monsters=[boss]; // Ordinary field mobs belong to local farming, not the boss verifier.
 else if(roster.retinue){
  f.monsters=[boss,...structuredClone(roster.retinue)];
  s.nextId=Math.max(s.nextId,...f.monsters.map(m=>Number(m.id.slice(1))+1||1));
  // The sparse fight can start with a lower ID than a restored native save.
  if(roster.retinue.some(m=>m.id===boss.id))boss.id="m"+s.nextId++;
 }
 const crewIds=s.characters.map(c=>c.id);
 if(field){
  const issue=command(s,{type:'focus',ids:crewIds,targetId:boss.id});
  if(issue)throw Error(issue);
 }
 return {kind,bossKind,mapId,bossId:boss.id,crewIds,initialHp:boss.hp,steps:0,s};
}

// Older game tabs sent an enemy cast with no point. Solo orders already
// resolve the selected enemy to the authoritative boss; use that same anchor.
const formerEnemyGroundSkills=new Set(['magnetic_earth','diamond_dust','psychic_wave','severe_rainstorm']);

export function soloOrder(replay,input) {
 if(!input||Array.isArray(input)||typeof input!=='object')return 'Invalid order.';
 const {type,ids,point,skillId,allyId,individual}=input;
 const seal=type==='thanatos-assign-seals';
 const counter=type==='mvp-move'||type==='mvp-hold',manual=type==='manual-skill',cancel=type==='manual-skill-cancel';
 const caster=manual&&Array.isArray(ids)?replay.s.characters.find(c=>c.id===ids[0]):null;
 const aim=caster&&manualSkillAim(caster,skillId);
 const legacyGround=aim==='ground'&&point===undefined&&formerEnemyGroundSkills.has(skillId);
 const needsPoint=type==='move'||type==='mvp-move'||aim==='ground';
 const canPoint=needsPoint||type==='hold';
 const allowed=['focus','move','hold','resume','retreat','manual-skill','manual-skill-cancel','mvp-move','mvp-hold','thanatos-assign-seals'];
 const permitted=manual?['type','ids','point','skillId','allyId']:['type','ids','point','individual'];
 if(!allowed.includes(type)||((counter||seal)&&!native.restoreSoloRuntime)||(seal&&replay.kind!=='thanatos')||(manual&&(!aim||typeof skillId!=='string'))||
    (allyId!==undefined&&(!manual||aim!=='ally'||!replay.crewIds.includes(allyId)))||
    (individual!==undefined&&typeof individual!=='boolean')||
    Object.keys(input).some(k=>!permitted.includes(k))||
    !Array.isArray(ids)||ids.length<1||ids.length>replay.crewIds.length||new Set(ids).size!==ids.length||
    !ids.every(id=>replay.crewIds.includes(id))||((manual||cancel||individual||seal)&&ids.length!==1)||(needsPoint&&point===undefined&&!legacyGround)||
    (point!==undefined&&(!canPoint||!point||Object.keys(point).length!==2||!Number.isFinite(point.x)||!Number.isFinite(point.y))))return 'Invalid order.';
 syncCardAlbum(replay.s);
 native.restoreSoloRuntime?.(replay.s,replay.mapId,replay.runtime);
 const boss=legacyGround?replay.s.maps[replay.mapId]?.monsters.find(m=>m.id===replay.bossId&&m.hp>0):null;
 if(legacyGround&&!boss)return 'Choose a living enemy.';
 const ground=point??boss;
 const issue=command(replay.s,{type,ids,mapId:replay.mapId,...(ground?{point:{x:ground.x,y:ground.y}}:{}),
  ...(type==='focus'||aim==='enemy'?{targetId:replay.bossId}:{}),...(manual?{skillId}:{}),
  ...(allyId?{allyId}:{}),...(individual?{individual:true}:{}),...(seal?{id:ids[0]}:{})});
 if(!issue&&native.captureSoloRuntime)replay.runtime=native.captureSoloRuntime(replay.s,replay.mapId);
 return issue;
}

export function stepSoloFight(replay,ticks) {
 if(!Number.isSafeInteger(ticks)||ticks<1||ticks>32)throw Error('Invalid replay chunk.');
 const {s,mapId,bossId}=replay;
 const boss=s.maps[mapId]?.monsters.find(m=>m.id===bossId);
 if(!boss||boss.kind!==(replay.bossKind??replay.kind))throw Error('Solo boss checkpoint mismatch.');
 const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
 const standing=()=>s.characters.some(c=>c.hp>0&&c.mapId===mapId);
 syncCardAlbum(s);
 native.restoreSoloRuntime?.(s,mapId,replay.runtime);
 // A retreat order is a cast, not arrival at camp. Let the native cast finish.
 // No latest-tick cutoff: a slow fight keeps going until the combat ends.
 trackSoloMvpFinalHit(s,mapId);
 for(let i=0;i<ticks&&boss.hp>0&&standing();i++){
  tick(s,STEP,{idleMaps,effects:true});
  replay.steps++;
 }
 if(native.captureSoloRuntime)replay.runtime=native.captureSoloRuntime(s,mapId);
 if(mapId==='thanatos-tower')replay.sealView=thanatosSoulSealStatus(s);
 const clear=boss.hp===0&&boss.rewarded===true;
 if(clear)replay.finalHit=soloMvpFinalHit(s)??replay.finalHit;
 const adds=soloMvpRetinueHits(s);
 if(adds.length){
   const hits=new Map((replay.retinueHits??[]).map(hit=>[hit.id,hit]));
   for(const hit of adds)hits.set(hit.id,hit);
   replay.retinueHits=[...hits.values()].slice(0,250);
 }
 return {done:clear||!standing(),result:{clear,steps:replay.steps,remainingHp:boss.hp}};
}

export const normalizeSoloFight = game => JSON.parse(JSON.stringify(game));
