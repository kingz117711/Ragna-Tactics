// Run from any directory: node tools/balance-research/audit-progression-weapons.mjs
// Native-family is not a claim that a particular staged name matches a model file.
import { readFileSync } from 'node:fs';
import { JOBS, classBuilds, jobChoices, GEAR_ITEMS, GEAR_SHOP, gearIconPath } from '../../src/data.js';
import { canEquipGear, shopPrice } from '../../src/sim.js';
import { Sprites, weaponFamily } from '../../src/sprites.js';
import { PROGRESSION_WEAPONS, PROGRESSION_WEAPON_PRESET_FAMILIES as families } from '../../src/progression-weapons.js';

const to = name => new URL(`../../public/assets/${name}`,import.meta.url);
const index = JSON.parse(readFileSync(to('index.json'),'utf8'));
const weapon = new Sprites();
weapon.weaponRecords = new Map(Object.entries(index.classWardrobe).filter(([key])=>key.startsWith('weapon-')));
const jobs = new Set(['novice']);
for (const job of jobs) for (const [next] of jobChoices(job)) jobs.add(next);
const rows = [], issues = [];
const baked = new Map();
function hasBakedWeapon(job,sex){
  const key = `base-${job}-${sex}`;
  if(baked.has(key))return baked.get(key);
  const legacy = index.wardrobe?.[key], entry=legacy||index.classWardrobe?.[key];
  if(!entry){baked.set(key,false);return false;}
  const meta=JSON.parse(readFileSync(to(`wardrobe/${legacy?'':'classes/'}${entry.meta}`),'utf8'));
  const visible=Object.entries(meta.actions||{}).some(([route,action]) =>
    /^(attack|aimed|swing|fist|thrust)\d+$/.test(route) &&
    action.frames.some(frame => meta.poses[frame]?.some(layer => (meta.layers?meta.layers[layer]:layer)?.[7] === 'weapon')));
  baked.set(key,visible);
  return visible;
}

for (const job of jobs) for (const preset of classBuilds(job).length ? classBuilds(job) : [{id:job}]) {
  const family=families[preset.id];
  if (family==='unarmed') {
    rows.push({job,preset:preset.id,family,tiers:[],sprites:{m:'intentionally unarmed',f:'intentionally unarmed'}});
    continue;
  }
  const tiers=[90,115,140].map(level=>{
    const id = `progression_${family}_${level}`, item=GEAR_ITEMS[id];
    const eligible = GEAR_SHOP.includes(id) && canEquipGear(job,id,Math.max(99,level));
    if (!eligible) issues.push({job,preset:preset.id,id});
    return {id,level,price:shopPrice(id),eligible,kind:item?.kind};
  });
  const item=tiers.at(-1).id, intended=weaponFamily(GEAR_ITEMS[item]?.kind);
  const sprites=Object.fromEntries(['m','f'].map(sex=>{
    const actual=weapon.weaponChoice({job,sex,gear:{weapon:{itemId:item}}},JOBS[job].native);
    return [sex, !actual ? (hasBakedWeapon(JOBS[job].native,sex)?'stock weapon baked into body':'no equipped overlay') : actual===intended ? `native family: ${actual}` : `existing fallback: ${actual}`];
  }));
  rows.push({job,preset:preset.id,family,tiers,sprites});
}
const summary={classes:jobs.size,presetRows:rows.length,weaponRows:rows.filter(r=>r.tiers.length).length,
  unarmedRows:rows.filter(r=>!r.tiers.length).length,newWeapons:Object.keys(PROGRESSION_WEAPONS).length,coverage:Array.isArray(issues)&&!issues.length};
const spriteCounts={nativeFamily:0,existingFallback:0,bakedStockWeapon:0,noEquippedOverlay:0};
for (const row of rows) if(row.tiers.length) for (const label of Object.values(row.sprites)) {
  spriteCounts[label.startsWith('native')?'nativeFamily':label.startsWith('existing')?'existingFallback':label.startsWith('stock')?'bakedStockWeapon':'noEquippedOverlay']++;
}
const newItemIcons=[...new Set(Object.values(PROGRESSION_WEAPONS).map(gearIconPath))].sort();
console.log(JSON.stringify({summary,spriteCounts,newItemIcons,issues,rows},null,2));
if (issues.length) process.exitCode=1;
