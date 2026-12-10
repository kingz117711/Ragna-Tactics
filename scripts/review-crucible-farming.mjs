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
const seeds=(process.env.RT_SEEDS??'12,170,51,311,619,913').split(',').map(Number);
const maps=(process.env.RT_MAPS??'biolabs-vanguard,biolabs-crucible').split(',');
const jobs=(process.env.RT_JOBS??'ranger,guillotineCross').split(',');
const group=+process.env.RT_GROUP||0, groups=+process.env.RT_GROUPS||1;
const seconds=+process.env.RT_SECONDS||900;
const inventory=Object.entries(GEAR_ITEMS).filter(([,x])=>x.armoryTier);
const counter=x=>Object.values(x??{}).reduce((s,x)=>s+(Number(x)||0),0);
const normalized=(x)=>x==='accessory1'||x==='accessory2'?'accessory':x;
let count=0;
for(const seed of seeds)for(const map of maps)for(const job of jobs)for(const stage of ['old','on']){
 if(count++%groups!==group)continue;
 const s=newField(seed,map),{c}=configure(s,job,classBuilds(job)[0],150);s.characters=[c];
 for(const x of Object.values(c.gear)){
   const old=GEAR_ITEMS[x.itemId];
   if(stage==='old'){
      const downgrade=inventory.filter(([id,g])=>g.slot===old.slot&&g.kind===old.kind&&g.armoryTier<old.armoryTier&&canEquipGear(c.job,id,c.level)).sort((a,b)=>b[1].armoryTier-a[1].armoryTier)[0];
      if(downgrade)x.itemId=downgrade[0];
   }
   x.refine=stage==='old'?5:13;
 }
 c.hp=stats(c).hp;c.sp=stats(c).sp;
 const original=Object.fromEntries(Object.entries(c.gear).map(([slot,x])=>[slot,GEAR_ITEMS[x.itemId]]));
 const redStart=carriedSupply(c,'red_potion'),spStart=carriedSupply(c,'blue_potion');
 assert.equal(redStart,120);assert.equal(spStart,120);
 const purse=s.inventory.zeny;
 start(s,c,map,true,MAPS[map].zones.find(x=>onFloor(map,x))??MAPS[map].zones[0],null);
 const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==map));
 const strictUpgrade=entry=>{
   const gear=GEAR_ITEMS[entry.itemId];
   return Boolean(gear?.armoryTier&&canEquipGear(c.job,entry.itemId,c.level)&&Object.entries(original).some(([slot,prior])=>
     normalized(slot)===gear.slot&&gear.kind===prior.kind&&gear.armoryTier>(prior.armoryTier||0)));
 };
 let downAt=null,redEmptyAt=null,firstUpgradeAt=null;
 for(let i=0;i<Math.round(seconds/STEP);i++){
  tick(s,STEP,{idleMaps});const t=Math.round((i+1)*STEP*10)/10;
  if(downAt===null&&c.hp<=0)downAt=t;
  if(redEmptyAt===null&&carriedSupply(c,'red_potion')===0)redEmptyAt=t;
  if(firstUpgradeAt===null&&s.inventory.gearItems.some(strictUpgrade))firstUpgradeAt=t;
 }
 const hp=redStart-carriedSupply(c,'red_potion'),sp=spStart-carriedSupply(c,'blue_potion');
 const zeny=s.inventory.zeny-purse, potionCost=hp*SUPPLY_CATALOG.red_potion.price+sp*SUPPLY_CATALOG.blue_potion.price;
 const saleValue=s.inventory.gearItems.filter(x=>!x.locked&&!x.refine&&!x.cards?.length&&!x.enchant&&!strictUpgrade(x)&&!isCuratedSetGear(GEAR_ITEMS[x.itemId])).reduce((n,x)=>n+sellPrice(x.itemId),0);
 console.log(JSON.stringify({seed,map,job,stage,seconds,kills:c.kills,hp,sp,downAt,redEmptyAt,firstUpgradeAt,upgrades:s.inventory.gearItems.filter(strictUpgrade).length,drops:s.inventory.gearItems.length,materialItems:counter(s.inventory.materials),cards:counter(s.inventory.cards),pocketNet:zeny-potionCost,saleValue,netWithSales:zeny-potionCost+saleValue}));
}
