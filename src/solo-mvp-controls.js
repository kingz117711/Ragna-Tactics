import {fieldMvpForMap} from './field-mvp.js';
import {MAPS} from './data.js';

// All native MVP encounter types use the start/end policy; only six gain a
// new card. The other eight keep their original native rewards.
export function soloMvpIntent(game,cmd,mapId,ids){
 const map=MAPS[mapId],field=game.maps[mapId];
 if(!map||!field||!ids?.length)return null;
 const nativeField=fieldMvpForMap(mapId);
 const boss=cmd.type==='focus'&&nativeField?.artReady
  ?field.monsters.find(m=>m.id===cmd.targetId&&m.kind===nativeField.kind&&m.isFieldMvp&&m.hp>0)
  :cmd.type==='deploy'&&map.boss&&!field.bossDefeated
   ?field.monsters.find(m=>m.kind===map.monster&&m.hp>0):null;
 if(!boss)return null;
 const fighters=game.characters.filter(c=>ids.includes(c.id)&&c.mapId===mapId&&c.hp>0&&c.order!=='retreat');
 const leader=fighters.find(c=>game.parties.some(p=>p.id===c.partyId&&p.leaderId===c.id))??fighters[0];
 if(!leader)return null;
 const kind=boss.isFieldMvp?nativeField.id:map.monster;
 return {kind,mapId,leader:leader.id,targetId:boss.id,ids:fighters.map(c=>c.id),defeats:field.mvpDefeatCount??0,
  conflict:fighters.some(c=>c.id!==leader.id&&(!leader.partyId||c.partyId!==leader.partyId))};
}

const orders=new Set(['focus','move','hold','resume','retreat','manual-skill','manual-skill-cancel','mvp-move','mvp-hold','thanatos-assign-seals']);
export function soloMvpOrder(cmd,ids,match){
 if(!orders.has(cmd.type)||!match)return null;
 if(cmd.type==='focus'&&match.targetId!==cmd.targetId)return null;
 const crew=(cmd.type==='thanatos-assign-seals'?[cmd.id]:ids).filter(id=>match.frame.party.some(c=>c.id===id));
 if(!crew.length)return null;
 const order={type:cmd.type,ids:crew};
 for(const k of ['point','skillId','allyId'])if(cmd[k]!==undefined)order[k]=cmd[k];
 if(!cmd.type.startsWith('manual-skill')&&cmd.individual!==undefined)order.individual=Boolean(cmd.individual);
 return order;
}

// Projection only. No transient boss HP or moved unit can appear in a save.
export function soloMvpView(game,mapId,frame,targetId){
 if(!frame?.boss||!Array.isArray(frame.party))return game;
 const field=game.maps[mapId];
 if(!field)return game;
 const expectedField=Boolean(fieldMvpForMap(mapId)&&!MAPS[mapId]?.boss);
 const boss=field.monsters.find(m=>m.id===targetId&&m.kind===frame.boss.kind&&Boolean(m.isFieldMvp)===expectedField);

 if(!boss)return game;
 const {id:_serverId,kind:_kind,phase,...bossMotion}=frame.boss;
 const actors=new Map(frame.party.map(c=>[c.id,c]));
 const shownBoss={...boss,...bossMotion,mvpPhase:phase??boss.mvpPhase};
 const monsters=expectedField?field.monsters.map(m=>m===boss?shownBoss:m):
  [shownBoss,...(frame.adds??[]).map(add=>({...field.monsters.find(m=>m.id===add.id&&m.kind===add.kind),...add,mapId}))];
 const characters=game.characters.map(c=>c.mapId===mapId&&actors.has(c.id)?{...c,...actors.get(c.id)}:c);
 const telegraph=frame.telegraph?.mvpId?{...frame.telegraph,mvpId:boss.id}:frame.telegraph;
 const effects=[...(game.effects??[]).filter(e=>e.mapId!==mapId),...(frame.effects??[])];
 return {...game,soloSealView:frame.seals??null,effects,maps:{...game.maps,[mapId]:{...field,monsters,telegraph}},characters};
}
