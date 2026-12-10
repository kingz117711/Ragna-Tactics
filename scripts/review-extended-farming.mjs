import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {join, resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('..', import.meta.url));
const engine=resolve(process.env.RT_COMPARE_BASE??root);
process.env.RT_LAB_SOURCE=engine;
const imp=n=>import(pathToFileURL(join(engine,'src',n+'.js')));
const {configure,start,newField}=await import('./combat-tuning-fixtures.mjs');
const {MAPS,GEAR_ITEMS,classBuilds,STEP}=await imp('data');
const {tick,stats,canEquipGear,sellPrice}=await imp('sim');
const {carriedSupply,SUPPLY_CATALOG}=await imp('travel-supplies');
const {onFloor}=await imp('dungeon-navigation');
const {isCuratedSetGear}=await imp('trade-in');
const seeds=(process.env.RT_SEEDS??'337,733').split(',').map(Number);
const matrix={
 early:{level:38,maps:['ant-hell-2f','ant-hell-hive'],jobs:['swordsman','mage','archer','acolyte']},
 middle:{level:105,maps:['magma-dungeon','magma-2f'],jobs:['ranger','warlock','runeKnight','archBishop']},
 late:{level:150,maps:['biolabs-vanguard','biolabs-crucible'],jobs:['ranger','guillotineCross','warlock','runeKnight','royalGuard','archBishop']},
};
const bands=(process.env.RT_BANDS??'early,middle,late').split(',');
const group=+process.env.RT_GROUP||0, groups=+process.env.RT_GROUPS||1;
const seconds=+process.env.RT_SECONDS||1920;
const tuningBuild=j=>classBuilds(j).find(x=>x.id===({acolyte:'acolyte-striker',archBishop:'ab-exorcist'})[j])??classBuilds(j)[0];
const inventory=Object.entries(GEAR_ITEMS).filter(([,x])=>x.armoryTier);
const counter=x=>Object.values(x??{}).reduce((s,x)=>s+(Number(x)||0),0);
const normalized=(x)=>x==='accessory1'||x==='accessory2'?'accessory':x;
const already=new Set((process.env.RT_RESUME_FILES??'').split(',').filter(Boolean).flatMap(file=>readFileSync(file,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)).map(r=>[r.seed,r.map,r.job,r.stage].join('/'))));
let count=0;
for(const band of bands)for(const seed of seeds)for(const map of matrix[band].maps)for(const job of matrix[band].jobs)for(const stage of ['old','on']){
 const {level}=matrix[band];
 if(count++%groups!==group||already.has([seed,map,job,stage].join('/')))continue;
 const s=newField(seed,map),{c}=configure(s,job,tuningBuild(job),level);s.characters=[c];
 for(const x of Object.values(c.gear)){
   const old=GEAR_ITEMS[x.itemId];
   if(stage==='old'){
      const downgrade=inventory.filter(([id,g])=>g.slot===old.slot&&g.kind===old.kind&&g.armoryTier<old.armoryTier&&canEquipGear(c.job,id,c.level)).sort((a,b)=>b[1].armoryTier-a[1].armoryTier)[0];
      if(downgrade)x.itemId=downgrade[0];
   }
   x.refine=stage==='old'?(level<60?0:5):(level<60?4:level<150?9:13);
 }
 c.hp=stats(c).hp;c.sp=stats(c).sp;
 const original=Object.fromEntries(Object.entries(c.gear).map(([slot,x])=>[slot,GEAR_ITEMS[x.itemId]]));
 Object.assign(c,{potions:0,supplies:{},travelPack:{red_potion:500,blue_potion:500}});
 const initLevel=c.level,initJob=c.jobLevel,initExp=c.exp,initJobExp=c.jobExp;
 const redStart=carriedSupply(c,'red_potion'),spStart=carriedSupply(c,'blue_potion');
 assert.equal(redStart,500);assert.equal(spStart,500);
 const purse=s.inventory.zeny;
 start(s,c,map,true,MAPS[map].zones.find(x=>onFloor(map,x))??MAPS[map].zones[0],null);
 const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==map));
 const strictUpgrade=entry=>{
   const gear=GEAR_ITEMS[entry.itemId];
   return Boolean(gear?.armoryTier&&canEquipGear(c.job,entry.itemId,c.level)&&Object.entries(original).some(([slot,prior])=>
     normalized(slot)===gear.slot&&gear.kind===prior.kind&&gear.armoryTier>(prior.armoryTier||0)));
 };
 let downAt=null,redEmptyAt=null,firstUpgradeAt=null,spEmptyAt=null,over120At=null;
 for(let i=0;i<Math.round(seconds/STEP);i++){
  tick(s,STEP,{idleMaps});const t=Math.round((i+1)*STEP*10)/10;
  if(downAt===null&&c.hp<=0)downAt=t;
  if(redEmptyAt===null&&carriedSupply(c,'red_potion')===0)redEmptyAt=t;
  if(spEmptyAt===null&&carriedSupply(c,'blue_potion')===0)spEmptyAt=t;
  if(over120At===null&&redStart-carriedSupply(c,'red_potion')>=120)over120At=t;
  if(firstUpgradeAt===null&&s.inventory.gearItems.some(strictUpgrade))firstUpgradeAt=t;
 }
 const hp=redStart-carriedSupply(c,'red_potion'),sp=spStart-carriedSupply(c,'blue_potion');
 const zeny=s.inventory.zeny-purse, potionCost=hp*SUPPLY_CATALOG.red_potion.price+sp*SUPPLY_CATALOG.blue_potion.price;
 const saleValue=s.inventory.gearItems.filter(x=>!x.locked&&!x.refine&&!x.cards?.length&&!x.enchant&&!strictUpgrade(x)&&!isCuratedSetGear(GEAR_ITEMS[x.itemId])).reduce((n,x)=>n+sellPrice(x.itemId),0);
 console.log(JSON.stringify({band,level,seed,map,job,stage,seconds,kills:c.kills,hp,sp,downAt,redEmptyAt,spEmptyAt,over120At,firstUpgradeAt,endLevel:c.level,levelGain:c.level-initLevel,endJob:c.jobLevel,jobGain:c.jobLevel-initJob,baseExpNet:c.exp-initExp,jobExpNet:c.jobExp-initJobExp,upgrades:s.inventory.gearItems.filter(strictUpgrade).length,drops:s.inventory.gearItems.length,materialItems:counter(s.inventory.materials),cards:counter(s.inventory.cards),pocketNet:zeny-potionCost,saleValue,netWithSales:zeny-potionCost+saleValue}));
}
