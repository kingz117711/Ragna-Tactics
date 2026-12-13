import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url)),engine=resolve(process.env.RT_COMPARE_BASE??root);
process.env.RT_LAB_SOURCE=engine;
const imp=n=>import(pathToFileURL(resolve(engine,'src',n+'.js')));
const {configure,start,newField}=await import('./combat-tuning-fixtures.mjs');
const {MAPS,GEAR_ITEMS,classBuilds,STEP,monsterMaxHp,monsterLevel}=await imp('data');
const {tick,stats,canEquipGear}=await imp('sim');
const {gearTrait}=await imp('gear-traits');
const {onFloor}=await imp('dungeon-navigation');
const {normalEnchantOptions,advancedEnchantOptions}=await imp('gear-enchant-rules');
const {validGearEnchantSave}=await imp('gear-enchant-save');
const {carriedSupply}=await imp('travel-supplies');
const levels=[
 [35,'ant-hell-2f',[['swordsman',null,'str'],['archer',null,'dex'],['mage',null,'int']]],
 [79,'clock-tower',[['assassinCross','assassin-katar','str'],['sniper','sniper-falcon','dex'],['highWizard','wizard-storm','int']]],
 [105,'magma-dungeon',[['guillotineCross','assassin-katar','str'],['ranger','ranger-arrowstorm','dex'],['warlock','wizard-storm','int']]],
 [130,'biolabs-1f',[['guillotineCross','assassin-katar','str'],['ranger','ranger-arrowstorm','dex'],['warlock','wizard-storm','int']]],
 [140,'biolabs-arcane',[['warlock','wizard-storm','int']]],
 [150,'biolabs-crucible',[['guillotineCross','assassin-katar','str'],['ranger','ranger-arrowstorm','dex'],['warlock','wizard-storm','int']]],
];
const seeds=(process.env.RT_SEEDS??'41,171').split(',').map(Number);
const seconds=Number(process.env.RT_SECONDS??120);
const wantedLevels=process.env.RT_LEVELS?.split(',').map(Number);
const wantedJobs=process.env.RT_JOBS?.split(',');
let index=0;
for(const [level,map,scenarios] of levels){
 if(wantedLevels&&!wantedLevels.includes(level))continue;
 assert.ok(MAPS[map],map);
 for(const [job,buildId,primary] of scenarios) for(const ench of ['median','strong']) for(const seed of seeds){
  if(wantedJobs&&!wantedJobs.includes(job))continue;
  if(index++ % Number(process.env.RT_GROUPS??1)!==Number(process.env.RT_GROUP??0))continue;
  const source=newField(seed,map);
  const targetBuild=classBuilds(job).find(b=>b.id===buildId)??classBuilds(job)[0];
  const {c,weapon}=configure(source,job,targetBuild,level);
  source.characters=[c];
  const priority=({str:['str','agi','vit'],dex:['dex','agi','luk'],int:['int','dex','vit']})[primary];
  const mode=({str:['iron_force','onslaught','razor_focus','stoneguard','lifebloom'],
    dex:['farshot','onslaught','razor_focus','stoneguard','lifebloom'],
    int:['aether_surge','quickspell','onslaught','wardline','lifebloom']})[primary];
  const affinity=({str:['strikePct','meleePhysicalDamagePct','critDamagePct','basicPct'],dex:['rangedDamagePct','basicPct','bossPct','speedPct'],int:['magicDamagePct','castCutPct','spRegenPct','healPct']})[primary];
  const acc=Object.entries(GEAR_ITEMS).filter(([id,g])=>id.startsWith('armory_trinket_')&&canEquipGear(c.job,id,level));
  const top=acc.length?Math.max(...acc.map(([,g])=>g.equipLevel)):0;
  const options=acc.filter(([,g])=>g.equipLevel===top);
  const fitness=g=>affinity.reduce((t,k,i)=>t+(gearTrait(g)?.stats[k]??0)/(1+i),0);
  const match=options.sort((a,b)=>fitness(b[1])-fitness(a[1]))[0];
  if(match)for(const slot of ['accessory1','accessory2'])c.gear[slot]={uid:'trial-'+slot,itemId:match[0],refine:0,cards:[],affixes:[]};
  let enchanted=0,specials=0;
  for(const instance of Object.values(c.gear)){
    if(level===35)continue;
    const item=GEAR_ITEMS[instance.itemId];
    const options=normalEnchantOptions(item),advanced=advancedEnchantOptions(item);
    if(!options.length)continue;
    // Both rolls are legal. Their normal attributes are identical in type to
    // isolate line magnitude and rank-four strength; not a probability claim.
    const flat=primary==='int'?'focus':'force', newPool=options.some(o=>o.id===flat);
    // Controlled useful-but-mixed rolls with a flat on each piece. Strong
    // uses the best offensive attributes and eligible fourth lines.
    const ids=ench==='strong'||!newPool?priority:[priority[0],flat,instance.uid.endsWith('armor')&&options.some(o=>o.id==='guard')?'guard':priority[2]];
    const normal=ids.map(id=>options.find(o=>o.id===id)).map(({id,range})=>({id,value:ench==='strong'?range[1]:Math.round((range[0]+range[1])/2)}));
    const specialId=ench==='strong'?mode.find(id=>advanced.some(o=>o.id===id)):null;
    const special=specialId?{id:specialId,rank:4}:null;
    instance.enchant={version:1,misses:0,sequence:1,applied:{normal,special},pending:null};
    assert.ok(validGearEnchantSave(item,instance.enchant),instance.itemId);
    enchanted++;if(special)specials++;
  }
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  const before={hp:c.hp,sp:c.sp,atk:stats(c).atk,matk:stats(c).matk};
  const stHp=carriedSupply(c,'red_potion'),stSp=carriedSupply(c,'blue_potion');
  start(source,c,map,true,MAPS[map].zones.find(z=>onFloor(map,z))??MAPS[map].zones[0]??MAPS[map].deploy);
  const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==map));
  let downAt=null,minHp=1;
  for(let frame=0;frame<seconds/STEP;frame++){
    tick(source,STEP,{idleMaps});
    minHp=Math.min(minHp,c.hp/stats(c).hp);
    if(c.hp<=0&&downAt===null)downAt=(frame+1)*STEP;
  }
  const {monsters}=source.maps[map],ordinary=monsters.find(m=>m.kind===MAPS[map].monster&&!m.isFieldMvp&&!m.isElite&&!m.isMiniBoss);
  console.log(JSON.stringify({level,map,job,ench,seed,weapon,build:targetBuild.id,before,enchanted,specials,accessories:c.gear.accessory1?.itemId??null,monsterLevel:monsterLevel(ordinary),mobHp:monsterMaxHp(ordinary),seconds,kills:c.kills,downAt,minHp,hp:stHp-carriedSupply(c,'red_potion'),sp:stSp-carriedSupply(c,'blue_potion'),endSp:Math.round(c.sp),endLevel:c.level}));
 }
}
