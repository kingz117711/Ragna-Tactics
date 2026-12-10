import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const engine=resolve(process.env.RT_COMPARE_BASE??'.');
process.env.RT_LAB_SOURCE=engine;
const imp=n=>import(pathToFileURL(join(engine,'src',n+'.js')));
const {configure,start}=await import('./combat-tuning-fixtures.mjs');
const {MAPS,classBuilds,GEAR_ITEMS}=await imp('data');
const {carriedCount}=await imp('travel-supplies');
const {createGame,settleOffline}=await imp('sim');
const {settleOffline:worker}=await imp('farm-worker-compat/sim');
const {encodeSave,decodeSave}=await imp('persistence');
const {onFloor}=await imp('dungeon-navigation');
const s=createGame(733);
const plans=[['archBishop',150,'biolabs-crucible','ab-exorcist'],['acolyte',38,'ant-hell-hive','acolyte-striker']];
for(const [i,[job,level,map,buildId]] of plans.entries()){
 const {c}=configure({characters:[s.characters[i]]},job,classBuilds(job).find(b=>b.id===buildId)??classBuilds(job)[0],level);
 c.travelPack=process.env.RT_UPGRADE_SUPPLIES==='1'
  ? i===0?{white_potion:500,greater_sp:500}:{orange_potion:500,blue_potion:500}
  : {red_potion:500,blue_potion:500};
 c.potions=0;
 c.manualHotbar=Array(8).fill(null);
 for(const item of Object.values(c.gear)){
   item.uid=c.id+'-'+item.uid;
   const d=GEAR_ITEMS[item.itemId];
   if(!d.refineable)item.refine=0;
   if(!Number.isFinite(d.slots))delete item.cards;
 }

 start(s,c,map,true,MAPS[map].zones.find(x=>onFloor(map,x))??MAPS[map].zones[0],null);
}
const time=Date.now(),raw=encodeSave(s,time);
const a=decodeSave(raw,time).state,b=structuredClone(a);
const hours=4, seconds=hours*3600;
const t=Date.now(),na=settleOffline(a,seconds),nWall=(Date.now()-t)/1000;
let wWall=null;
if(process.env.RT_NATIVE_ONLY!=='1'){
 const u=Date.now(),wb=worker(b,seconds);wWall=(Date.now()-u)/1000;
 assert.ok(isDeepStrictEqual(na,wb),'worker and main-thread rewards differ');
 assert.ok(isDeepStrictEqual(a,b),'worker and main-thread state differ');
}
const post=encodeSave(a,time+seconds*1000),c=decodeSave(post,time+seconds*1000).state;
assert.deepEqual(a.characters.map(x=>[x.id,x.level,x.jobLevel,x.kills,x.gear]),c.characters.map(x=>[x.id,x.level,x.jobLevel,x.kills,x.gear]));
assert.equal(a.inventory.zeny,c.inventory.zeny);
console.log(JSON.stringify({hours,parity:process.env.RT_NATIVE_ONLY==='1'?null:true,saveBytes:new TextEncoder().encode(post).length,wallSeconds:[nWall,wWall],final:c.characters.map(x=>({job:x.job,level:x.level,exp:x.exp,status:x.status,kills:x.kills,hpLeft:carriedCount(x,'hp'),spLeft:carriedCount(x,'sp')})),zeny:c.inventory.zeny}));
