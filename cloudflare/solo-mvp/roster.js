// Server read model for solo MVP admission. A validated save is a
// reasonable solo loadout source, not proof that the items were earned.
import {decodeSave} from '../../src/persistence.js';
import {canEquipGear,stats} from '../../src/sim.js';
import {installSoloMvpCards} from '../../src/mvp-reward-catalog.js';
import {CARDS,SKILLS,monsterMaxHp} from '../../src/data.js';
import {CARRY_LIMIT,carriedCount,carriedSupply,supplyCarryLimit,SUPPLY_CATALOG} from '../../src/travel-supplies.js';

import {soloSources} from './sources.js';

const retained=['id','name','sex','job','level','jobLevel','attributes','skills','activeSkills','activeSkill',
 'autoBuffs','autoBuffEnabled','manualHotbar','buildId','tactic','gear','equipment','refine','card','cardStars',
 'pet','techniques','element','mapId','x','y','hp','sp','status','partyId','potions','supplies','travelPack',
 'potionPriority','tactics','autoBattle','supplyBuffs','skillTimers','cooldown','attackTimer','buffTimer','buffAtk','rangerUnlimit'];
export function soloRoster(envelope,kind,leaderId,{perPotionCarry=false}={}) {
 if(!Object.hasOwn(soloSources,kind)||!/^c[1-9]\d{0,3}$/.test(leaderId))throw Error('Unknown solo encounter or leader.');
 const {mapId,field,kind:bossKind}=soloSources[kind];
 // The verifier uses the same catalogue as the versioned save reader.
 installSoloMvpCards(CARDS);
 const {state}=decodeSave(JSON.stringify(envelope),envelope.savedAt);
 const leader=state.characters.find(c=>c.id===leaderId);
 // Imported checkpoints may preserve a retreat order without the matching
 // status or cast. Exclude it before the combat projection drops order.
 const leaving=c=>c.status==='retreating'||(kind==='thanatos'&&c.order==='retreat');
 if(leader?.mapId!==mapId||leader.hp<=0||leaving(leader))throw Error('Deploy a standing adventurer on this MVP map.');
 const party=leader.partyId?state.parties.find(p=>p.id===leader.partyId):null;
 const crew=state.characters.filter(c=>c.id===leader.id||(party&&c.partyId===party.id&&c.mapId===mapId&&!leaving(c)));
 const characters=crew.map(c=>{
  for(const item of Object.values(c.gear))if(!canEquipGear(c.job,item.itemId,c.level))throw Error('The solo loadout has an incompatible equipment piece.');
  // Carry credit belongs to the previous class, not current-class training.
  const spent=Object.entries(c.skills).reduce((sum,[id,rank])=>sum+(SKILLS[id]?.job===c.job?rank:0),0);
  if(spent>c.jobLevel)throw Error('The solo loadout exceeds its current-job skill budget.');
  if(c.travelPack ? Object.keys(SUPPLY_CATALOG).some(id=>carriedSupply(c,id)>supplyCarryLimit(id)) : (perPotionCarry?c.potions:carriedCount(c))>CARRY_LIMIT)throw Error('The solo loadout carries too many supplies.');
  const panel=stats(c);
  const sanitized=Object.fromEntries(retained.filter(k=>Object.hasOwn(c,k)).map(k=>[k,structuredClone(c[k])]));
  sanitized.hp=Math.min(panel.hp,sanitized.hp);
  sanitized.sp=Math.min(panel.sp,sanitized.sp);
  for(const timer of ['autoReviveAt','manualReviveReadyAt'])if(Number.isFinite(c[timer]))
   sanitized[timer]=Math.max(0,c[timer]-state.time);
  return sanitized;
 });
 const nativeMap=state.maps[mapId],boss=nativeMap?.monsters.find(m=>m.kind===bossKind&&Boolean(m.isFieldMvp)===field);
 const spawn={defeats:nativeMap?.mvpDefeatCount??0,ready:!!boss&&boss.hp===monsterMaxHp(boss)&&
  (field?boss.mvpPhase!=='cooldown'&&!(boss.respawn>0):!nativeMap.bossDefeated&&!(nativeMap.bossRespawnRemaining>0))};
 return {spawn,kind,bossKind,mapId,field,leaderId,characters,parties:party?[structuredClone(party)]:[],
  cardAlbum:structuredClone(state.inventory.cardAlbum??null),
  retinue:field?[]:nativeMap.monsters.filter(m=>m!==boss).map(m=>structuredClone(m))};
}
