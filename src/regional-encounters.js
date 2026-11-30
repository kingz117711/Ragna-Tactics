// Regional hunts use the existing animated RO sprites. Combat values are tuned
// for this game's small roster. The atlas supplies each destination's level band.
export const REGIONAL_ENCOUNTERS = {
  'sunken-ship':     ['wreckSkeleton','whisper','Dungeon','cave','#98c0b5'],
  'turtle-island':   ['permeter','seaOtter','Dungeon','payon','#97bf84'],
  'ant-hell':        ['andre','thiefBug','Dungeon','dune','#d7ae80'],
  'pyramid-dungeon': ['mummy','isis','Dungeon','sograt','#d0a575'],
  sphinx:            ['pasana','minorous','Dungeon','sograt','#d3a272'],
  'geffen-dungeon':  ['ghoul','whisper','Dungeon','cave','#b79cbe'],
  'orc-village':     ['orcWarrior','orcArcher','Field','payon','#98af73'],
  'orc-dungeon':     ['zenorc','orcArcher','Dungeon','cave','#a3a087'],
  'clock-tower':     ['clock','whisper','Dungeon','cave','#c3a579'],
  'glast-heim':      ['abysmalKnight','wraith','Dungeon','labyrinth','#9aa0ad'],
  'juno-field':      ['harpy','stemWorm','Field','prontera','#a0bc91'],
  'magma-dungeon':   ['lavaGolem','magmaring','Dungeon','dune','#db9073'],
  'abyss-lake':      ['acidus','stalacticGolem','Dungeon','cave','#98c3b2'],
  'thanatos-tower':  ['thanatos',null,'Boss','labyrinth','#b59ac7'],
  'ice-dungeon':     ['snowier','stalacticGolem','Dungeon','cave','#98c6da'],
  'rachel-sanctuary':['vanberk','wraith','Dungeon','labyrinth','#d4a591'],
  'biolabs-2f':      ['egni','eremes','Dungeon','cave','#a3b9b2'],
  'biolabs-3f':      ['eremesMvp',null,'Boss','cave','#c198af'],
};

export const regionalLoot={
  'sunken-ship':['jacket_2303','silver_guard_2146','sword_1101'],
  'turtle-island':['wonder_nutshell_5050','water_dragon_coat_20728','mink_coat_2311'],
  'ant-hell':['earth_pedigree_book_1596','safety_boots_2413'],
  'pyramid-dungeon':['skull_hood_5667','full_plate_2316','matyr_s_leash_2618'],
  sphinx:['crescent_helm_5142','thorny_buckler_2124','iron_wrist_2719'],
  'geffen-dungeon':['kronos_2004','survivor_s_rod_int_1620','exorcism_bible_2129'],
  'orc-village':['meteo_plate_armor_2364','black_leather_boots_2425'],
  'orc-dungeon':['bone_plate_15000','thorny_buckler_2124','diabolus_armor_2375'],
  'clock-tower':['time_keeper_robe_15007','silversmith_bracelet_2949'],
  'glast-heim':['diabolus_armor_2375','staff_of_destruction_2000','valkyrja_s_shield_2115'],
  'juno-field':['sylphid_manteau_2543','excelion_wing_20773'],
  'magma-dungeon':['meteo_plate_armor_2364','reissue_schmitz_helm_5757'],
  'abyss-lake':['dragon_breath_2527','aegir_shoes_22059','ascendant_crown_5897'],
  'thanatos-tower':['staff_of_destruction_2000','ascendant_crown_5897'],
  'ice-dungeon':['tidal_shoes_2424','wool_scarf_2528','aegir_shoes_22059'],
  'rachel-sanctuary':['exorcism_bible_2129','orleans_s_gown_2365','ascendant_crown_5897'],
  'biolabs-2f':['excelion_wing_20773','diabolus_robe_2374'],
  'biolabs-3f':['reissue_schmitz_helm_5757','menblatt_wing_manteau_20863','ascendant_crown_5897'],
};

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
export const regionalMonsters={}, regionalAffinities={};
for (const [id,[sprite,name,element,material,level,range]] of Object.entries(species)) {
  const boss=id==='thanatos'||id==='eremesMvp';
  regionalMonsters[id]={name,sprite:String(sprite),material,range,
    hp:Math.round((100+level*13+level*level*.12)*(boss?3:1)),
    atk:Math.round(9+level*1.05), def:Math.round(level*.22),
    exp:Math.round(level**1.66*(boss?8:1)), jobExp:Math.round(level**1.52*(boss?8:1)),
    zeny:Math.round(level*(boss?18:2.2)), speed:range>4?1.7:2.2, interval:boss?2.1:1.85};
  regionalAffinities[id]=element;
}
