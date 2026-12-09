import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {families, weights, PROGRESSION_WEAPONS} from '../src/progression-weapons-legacy.js';
import {roles, accessoryRoles, footwearWalk, PROGRESSION_ARMOR_ITEMS} from '../src/progression-armor-legacy.js';

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const OUT=resolve(ROOT,'src/progression-gear.json');
const ICONS=resolve(ROOT,'public/assets/equipment-icons');
const TIERS=[
  {level:10,title:'Initiate',price:650},
  {level:30,title:'Guild',price:1800},
  {level:50,title:'Champion',price:4200},
  {level:80,title:'Ascendant',price:9000},
  {level:100,title:'Vanguard',price:14000},
  {level:120,title:'Veteran',price:21000},
  {level:140,title:'Exalted',price:30000},
  {level:150,title:'Mythic',price:42000},
];
const TIER_MAPS={
  10:['prontera-culvert-4f','morroc-mesa'],
  30:['byalan-abyss','mjolnir-shaft','ant-hell'],
  50:['pyramid-crypt','geffen-dungeon','sphinx-hall'],
  80:['clock-tower','clock-basement'],
  100:['hugel-woods','magma-dungeon','audhumbla-tundra'],
  120:['abyss-lake','abyss-sanctum','rachel-sanctuary'],
  140:['biolabs-arcane','biolabs-vanguard'],
  150:['biolabs-crucible','biolabs-3f'],
};
const GRADES={
  standard:{ratio:.65,label:'',sources:['merchant','field']},
  field:{ratio:.825,label:'Field',sources:['field']},
  elite:{ratio:.875,label:'Elite',sources:['field']},
};
const WEAPON_SOCKETS={
  standard:[3,2,4,1,2,3,1,2],
  field:[2,3,1,4,2,1,3,2],
  elite:[2,1,3,2,1,2,1,0],
};
const HEAD_SOCKETS=[1,2,0,2,1,2,1,2];
const FOOT_SOCKETS=[0,2,1,2,1,2,0,2];
const NUMERIC_STATS=['atk','matk','def','mdef','hp','sp','str','agi','vit','int','dex','luk','walkSpeedPct'];
const iconIds=new Set(readdirSync(ICONS).filter(name=>/^\d+\.png$/.test(name)).map(name=>Number(name.slice(0,-4))));

function round(value){return Math.round(value);}
function scaleStats(source,factor,{minimum=false}={}){
  const out={};
  for(const key of NUMERIC_STATS){
    const value=source?.[key];
    if(!Number.isFinite(value)||value===0)continue;
    const scaled=round(value*factor);
    if(scaled||minimum)out[key]=Math.max(minimum?1:0,scaled);
  }
  return out;
}
function interpolate(low,high,amount){
  const out={};
  for(const key of NUMERIC_STATS){
    const a=low?.[key]||0,b=high?.[key]||0;
    if(a||b)out[key]=round(a+(b-a)*amount);
  }
  return out;
}
function weaponAnchor(family,level){
  const at90=PROGRESSION_WEAPONS[`progression_${family}_90`];
  const at115=PROGRESSION_WEAPONS[`progression_${family}_115`];
  const at140=PROGRESSION_WEAPONS[`progression_${family}_140`];
  if(level<=80)return {stats:at90,levelScale:level/80};
  if(level<=115)return {stats:interpolate(at90,at115,(level-90)/25),levelScale:1};
  if(level<=140)return {stats:interpolate(at115,at140,(level-115)/25),levelScale:1};
  return {stats:at140,levelScale:1};
}
function armorAnchor(role,slot,level){
  const at90=PROGRESSION_ARMOR_ITEMS[`progression_90_${role}_${slot}`];
  const at115=PROGRESSION_ARMOR_ITEMS[`progression_115_${role}_${slot}`];
  const at140=PROGRESSION_ARMOR_ITEMS[`progression_140_${role}_${slot}`];
  if(level<=80)return {item:at90,levelScale:level/80};
  if(level<=115)return {item:{...at90,...interpolate(at90,at115,(level-90)/25)},levelScale:1};
  if(level<=140)return {item:{...at115,...interpolate(at115,at140,(level-115)/25)},levelScale:1};
  return {item:at140,levelScale:1};
}
function accessoryAnchor(role,level){
  const at90=PROGRESSION_ARMOR_ITEMS[`progression_90_${role}_ring`];
  const at115=PROGRESSION_ARMOR_ITEMS[`progression_115_${role}_ring`];
  const at140=PROGRESSION_ARMOR_ITEMS[`progression_140_${role}_ring`];
  if(level<=80)return {item:at90,levelScale:level/80};
  if(level<=115)return {item:{...at90,...interpolate(at90,at115,(level-90)/25)},levelScale:1};
  if(level<=140)return {item:{...at115,...interpolate(at115,at140,(level-115)/25)},levelScale:1};
  return {item:at140,levelScale:1};
}
function itemBase(tier,grade,extra={}){
  const config=TIERS.find(row=>row.level===tier), gradeConfig=GRADES[grade];
  return {
    equipLevel:tier,tier,grade,sources:[...gradeConfig.sources],recommendedMaps:[...TIER_MAPS[tier]],
    progressionPrice:config.price,buy:config.price,...extra,
  };
}
function requireIcon(id,label){
  if(!iconIds.has(Number(id)))throw new Error(`Missing genuine RO equipment icon ${id} for ${label}`);
}

const items={};
const familyEntries=Object.entries(families);
for(const [familyIndex,[family,definition]] of familyEntries.entries()){
  const [label,kind,classes,icon,range]=definition;
  for(const [tierIndex,tier] of TIERS.entries()){
    const anchor=weaponAnchor(family,tier.level);
    for(const [gradeIndex,grade] of Object.keys(GRADES).entries()){
      if(tier.level>80&&grade==='standard')continue;
      const gradeConfig=GRADES[grade], factor=gradeConfig.ratio*anchor.levelScale;
      const id=`progression_${tier.level}_${family}_${grade}`;
      const sockets=WEAPON_SOCKETS[grade][(tierIndex+familyIndex)%WEAPON_SOCKETS[grade].length];
      const stats=scaleStats(anchor.stats,factor,{minimum:true});
      const item={
        ...itemBase(tier.level,grade,{
          name:`${tier.title} ${label}${gradeConfig.label?' '+gradeConfig.label:''}`,
          kind,classes:[...classes],slot:'weapon',range,
          ...stats,slots:sockets,weaponLevel:tier.level<=30?1:tier.level<=50?2:tier.level<=80?3:4,
          refineable:true,weight:weights[family],iconRoId:icon,progressionFamily:family,
        }),
      };
      requireIcon(icon,item.name);
      items[id]=item;
    }
  }
}

for(const [roleIndex,[role,definition]] of Object.entries(roles).entries()){
  const slots=['armor','garment','footwear'];
  for(const [tierIndex,tier] of TIERS.entries()){
    const anchor=armorAnchor(role,'armor',tier.level);
    for(const [gradeIndex,grade] of Object.keys(GRADES).entries()){
      if(tier.level>80&&grade==='standard')continue;
      const gradeConfig=GRADES[grade],factor=gradeConfig.ratio*anchor.levelScale;
      for(const [slotIndex,slot] of slots.entries()){
        const slotAnchor=armorAnchor(role,slot,tier.level);
        const id=`progression_${tier.level}_${role}_${slot}_${grade}`;
        const sockets=slot==='footwear'
          ?FOOT_SOCKETS[(tierIndex+roleIndex+gradeIndex)%FOOT_SOCKETS.length]
          :(tierIndex+roleIndex+slotIndex+gradeIndex)%3===0?1:0;
        const item={
          ...itemBase(tier.level,grade,{
            name:`${tier.title} ${definition.name} ${definition.pieces[slotIndex]}${gradeConfig.label?' '+gradeConfig.label:''}`,
            kind:slotAnchor.item.kind||'Armor',slot,...scaleStats(slotAnchor.item,factor,{minimum:true}),
            slots:sockets,armorLevel:1,refineable:true,weight:slotAnchor.item.weight||35,
            iconRoId:definition.icons[tierIndex%definition.icons.length][slotIndex],
            progressionRole:role,
            ...(slot==='footwear'?{walkSpeedPct:round(footwearWalk[role][tierIndex%3]*factor)}:{}),
          }),
        };
        requireIcon(item.iconRoId,item.name);
        items[id]=item;
      }
    }
  }
}

// Headgear and shields are role-neutral staples so every field tier covers every slot.
for(const [tierIndex,tier] of TIERS.entries()){
  for(const [gradeIndex,grade] of Object.keys(GRADES).entries()){
    if(tier.level>80&&grade==='standard')continue;
    const gradeConfig=GRADES[grade],factor=gradeConfig.ratio*(tier.level<=80?tier.level/80:1);
    for(const [variant,sourceKey,icon] of [['guard','helm',[2228,5757,400075][tierIndex%3]],['arcane','circlet',[2230,5268,5897][tierIndex%3]]]){
      const source=PROGRESSION_ARMOR_ITEMS[`progression_${tier.level<=80?90:tier.level<=115?115:140}_${sourceKey}`];
      const id=`progression_${tier.level}_head_${variant}_${grade}`;
      const item={
        ...itemBase(tier.level,grade,{
          name:`${tier.title} ${variant==='guard'?'Field Helm':'Channeling Circlet'}${gradeConfig.label?' '+gradeConfig.label:''}`,
          kind:'Headgear',slot:'head',...scaleStats(source,factor,{minimum:true}),
          slots:HEAD_SOCKETS[(tierIndex+gradeIndex+(variant==='arcane'?1:0))%HEAD_SOCKETS.length],
          armorLevel:1,refineable:true,weight:source.weight||50,iconRoId:icon,progressionRole:variant,
        }),
      };
      requireIcon(icon,item.name);items[id]=item;
    }
    const shield=PROGRESSION_ARMOR_ITEMS[`progression_${tier.level<=80?90:tier.level<=115?115:140}_shield`];
    const shieldId=`progression_${tier.level}_shield_guard_${grade}`;
    const shieldItem={
      ...itemBase(tier.level,grade,{
        name:`${tier.title} Bulwark${gradeConfig.label?' '+gradeConfig.label:''}`,
        kind:'Shield',slot:'shield',...scaleStats(shield,factor,{minimum:true}),
        slots:(tierIndex+gradeIndex)%2,armorLevel:1,refineable:true,weight:shield.weight||30,
        iconRoId:[2115,2168,460027][tierIndex%3],progressionRole:'guard',
      }),
    };
    requireIcon(shieldItem.iconRoId,shieldItem.name);items[shieldId]=shieldItem;
  }
}

for(const [roleIndex,[role,definition]] of Object.entries(accessoryRoles).entries()){
  for(const [tierIndex,tier] of TIERS.entries()){
    const anchor=accessoryAnchor(role,tier.level);
    for(const [gradeIndex,grade] of Object.keys(GRADES).entries()){
      if(tier.level>80&&grade==='standard')continue;
      const gradeConfig=GRADES[grade],factor=gradeConfig.ratio*anchor.levelScale;
      const id=`progression_${tier.level}_${role}_accessory_${grade}`;
      const item={
        ...itemBase(tier.level,grade,{
          name:`${tier.title} ${definition.name} ${gradeConfig.label||'Accessory'}`.trim(),
          kind:'Accessory',slot:'accessory1',...scaleStats(anchor.item,factor,{minimum:true}),
          slots:1+((tierIndex+roleIndex+gradeIndex)%2),armorLevel:1,refineable:false,
          weight:anchor.item.weight||10,iconRoId:definition.icons[tierIndex%definition.icons.length][0],
          progressionRole:role,
        }),
      };
      requireIcon(item.iconRoId,item.name);items[id]=item;
    }
  }
}

const data={
  source:'Ragna Tactics progression generator; genuine RO icon IDs only',
  tiers:TIERS.map(({level,title})=>({level,title,maps:TIER_MAPS[level]})),
  counts:Object.fromEntries(TIERS.map(({level})=>[level,Object.values(items).filter(item=>item.tier===level).length])),
  items:Object.fromEntries(Object.entries(items).sort(([a],[b])=>a.localeCompare(b))),
};
const text=JSON.stringify(data,null,2)+'\n';
if(process.argv.includes('--check')){
  if(!existsSync(OUT)||readFileSync(OUT,'utf8')!==text)throw new Error('src/progression-gear.json is stale: run node scripts/build_progression_gear.mjs');
  console.log(`progression gear up to date (${Object.keys(items).length} items).`);
}else{
  mkdirSync(dirname(OUT),{recursive:true});
  writeFileSync(OUT,text);
  console.log(`wrote ${Object.keys(items).length} progression items to src/progression-gear.json`);
}
