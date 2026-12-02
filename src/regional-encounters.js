import { OVERHAUL_MAPS, OVERHAUL_MONSTERS, OVERHAUL_AFFINITIES, FIELD_ATK_PRESSURE } from './overhaul-content.js';

// Regional hunts use the existing animated RO sprites. Combat values are tuned
// for this game's roster. The atlas supplies each destination's level band.
export const REGIONAL_ENCOUNTERS = Object.fromEntries(
  OVERHAUL_MAPS
    .filter(m => !['meadow', 'forest', 'payon', 'morroc', 'arena', 'lair', 'prontera-culvert', 'byalan-dungeon', 'mjolnir-dead-pit'].includes(m.id))
    .map(m => [m.id, [m.species[0], m.species[1], m.type, m.biome, m.color, m.species[2], m.miniBoss]])
);

export const regionalLoot = Object.fromEntries(OVERHAUL_MAPS.map(m => [m.id, m.loot]));

// Sprite, displayed name, affinity, material, encounter strength and attack reach.
const species = {
  wreckSkeleton:[1076,'Skeleton','undead','Skel-Bone',19,1.7],
  whisper:[1179,'Whisper','ghost','Fabric',27,2.3],
  permeter:[1314,'Permeter','neutral','Turtle Shell',39,2],
  seaOtter:[1323,'Sea Otter','water','Sea-Otter Fur',36,1.6],
  andre:[1095,'Andre','earth','Insect Feeler',34,1.5],
  mummy:[1041,'Mummy','undead','Rotten Bandage',44,1.6],
  isis:[1029,'Isis','shadow','Shining Scale',49,2.2],
  pasana:[1154,'Pasana','fire','Burning Heart',54,1.8],
  minorous:[1149,'Minorous','fire','Nose Ring',58,2],
  ghoul:[1036,'Ghoul','undead','Decayed Nail',48,1.6],
  orcWarrior:[1023,'Orc Warrior','earth','Orcish Voucher',59,1.8],
  orcArcher:[1189,'Orc Archer','earth','Orc Fang',63,6.2],
  zenorc:[1177,'Zenorc','shadow','Zenorc Fang',71,1.8],
  clock:[1269,'Clock','earth','Clock Hand',80,2],
  abysmalKnight:[1219,'Abysmal Knight','shadow','Reins',93,2.5],
  wraith:[1192,'Wraith','undead','Fabric',90,2.5],
  harpy:[1376,'Harpy','wind','Harpy Feather',95,3.8],
  stemWorm:[1215,'Stem Worm','wind','Stem',89,1.8],
  lavaGolem:[1366,'Lava Golem','fire','Burning Heart',108,2.2],
  magmaring:[1836,'Magmaring','fire','Burning Heart',102,1.6],
  acidus:[1713,'Acidus','holy','Dragon Scale',122,4.5],
  stalacticGolem:[1278,'Stalactic Golem','neutral','Brigan',103,2],
  thanatos:[1708,'Thanatos Phantom','ghost','Fragment of Agony',134,3.2],
  snowier:[1775,'Snowier','water','Ice Heart',107,1.9],
  vanberk:[1771,'Vanberk','neutral','White Mask',116,1.8],
  egni:[1652,'Egnigem Cenia','fire','Laboratory Permit',131,2],
  eremes:[1635,'Eremes Guile','poison','Handcuffs',139,1.8],
  eremesMvp:[1635,'Eremes Guile · Containment Commander','poison','Bloodied Shackle',150,2.6],
};
export const regionalMonsters={...OVERHAUL_MONSTERS}, regionalAffinities={...OVERHAUL_AFFINITIES};
for (const [id,[sprite,name,element,material,level,range]] of Object.entries(species)) {
  const boss=id==='thanatos'||id==='eremesMvp';
  regionalMonsters[id]={name,sprite:String(sprite),level,mvp:boss||undefined,material,range,
    hp:Math.round((100+level*13+level*level*.12)*(boss?3:1)),
    // Same documented solo/party split as fieldCurve: see FIELD_ATK_PRESSURE.
    atk:Math.round((9+level*1.05)*FIELD_ATK_PRESSURE*(boss?1:1)), def:Math.round(level*.22),
    exp:Math.round(level**1.66*(boss?8:1)), jobExp:Math.round(level**1.52*(boss?8:1)),
    zeny:Math.round(level*(boss?18:2.2)), speed:range>4?1.7:2.2, interval:boss?2.1:1.85};
  regionalAffinities[id]=element;
}
