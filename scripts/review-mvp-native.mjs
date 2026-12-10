import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const target=resolve(process.env.RT_COMPARE_BASE??'.');
const imp=x=>import(pathToFileURL(join(target,x)));
const {startSoloFight,soloOrder,stepSoloFight,normalizeSoloFight}=await imp('cloudflare/solo-mvp/fight.js');
const {soloRoster}=await imp('cloudflare/solo-mvp/roster.js');
const {thanatosSoulSealStatus}=await imp('src/sim.js');
const {encodeSave}=await imp('src/persistence.js');
const {soloTestPartySave}=await imp('tests/fixtures/mvp-native-replay.mjs');
const {endgameDriver}=await imp('tests/fixtures/mvp-endgame-driver.mjs');
for(const kind of ['drake','thanatos']){
 const roster=soloRoster(JSON.parse(encodeSave(soloTestPartySave(kind))),kind,'c1');
 let f=startSoloFight(roster,41);
 const drive=endgameDriver(f.mapId,{retrySeals:true}), maxHP=f.s.maps[f.mapId].monsters.find(m=>m.id===f.bossId).hp;
 let result,maxOccupied=0,broken=false,n=0,orders=0,failedOrders=0,openedAt=null;
 for(;n<1100;n++){
   if(kind==='thanatos'){
    const seals=thanatosSoulSealStatus(f.s)??f.runtime?.seals;
    maxOccupied=Math.max(maxOccupied,seals?.occupied??0);broken ||=seals?.phase==='broken';
    if(seals?.phase==='shielded'&&openedAt===null)openedAt=f.steps/10;
    const snapshot={seconds:f.steps/10,s:f.s,bossId:f.bossId,runtime:{seals}};
    for(const order of drive(snapshot)){
      if(order.type==='thanatos-assign-seals')orders++;
      const err=soloOrder(f,order);if(err&&order.type==='thanatos-assign-seals')failedOrders++;
    }
   }
   result=stepSoloFight(f,10);
   f=normalizeSoloFight(f);
   if(result.done)break;
 }
 const ending=thanatosSoulSealStatus(f.s)??f.runtime?.seals;
 console.log(JSON.stringify({kind,maxHP,elapsed:f.steps/10,completed:Boolean(result?.done),clear:Boolean(result?.result?.clear),maxOccupied:Math.max(maxOccupied,ending?.occupied??0),broken:broken||ending?.phase==='broken',openedAt,orders,failedOrders}));
}
