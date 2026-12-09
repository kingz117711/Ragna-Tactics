// Generator-safe legacy weapon definitions. This module must not import
// progression-gear.json so the generator can bootstrap from scratch.
// Ragna Tactics-original equipment progression, not imported RO item statistics.
export const STAGES = [
  {level:90, name:'Vanguard', price:9000, bonus:4},
  {level:115, name:'Veteran', price:17000, bonus:6},
  {level:140, name:'Exalted', price:30000, bonus:8},
];
const legacyIcon = id => '/assets/equipment-icons/' + id + '.png';
// [label, engine kind, class roots, current family icon, basic range, ATK by tier,
//  MATK by tier (if useful), card slots, role bonuses per tier]
export const families = {
  sword: ['Guard Sword','One-Handed Sword',['novice','swordsman','merchant','superNovice','rogue'],1101,1,[212,252,292],null,2,b=>({str:b,vit:b})],
  greatsword: ['Greatsword','Two-Handed Sword',['swordsman'],1173,1,[255,302,350],null,1,b=>({str:b+3})],
  spear: ['Field Spear','Spear',['swordsman'],1413,2,[222,265,310],null,2,b=>({str:b,dex:b})],
  dagger: ['Trail Dagger','Dagger',['novice','superNovice','thief','ninja','sage','soulLinker'],13050,1,[186,222,262],null,2,b=>({agi:b,dex:b})],
  spellblade: ['Spell Dagger','Dagger',['superNovice','ninja','sage','rogue','soulLinker'],510018,1,[145,178,210],[202,249,295],1,b=>({int:b,agi:b})],
  katar: ['Twin Katar','Katar',['assassin'],28011,1,[215,254,296],null,2,b=>({agi:b,luk:b})],
  bow: ['Field Bow','Bow',['archer','rogue'],1728,5,[169,206,244],null,2,b=>({dex:b,agi:b})],
  lute: ['Resonant Lute','Musical Instrument',['bard'],1905,4,[147,182,217],[182,225,270],2,b=>({int:b,dex:b})],
  whip: ['Silk Lash','Whip',['dancer'],1952,4,[153,189,225],[175,217,260],2,b=>({dex:b,agi:b})],
  rod: ['Channeling Rod','Rod',['mage','acolyte','soulLinker','superNovice','ninja'],1619,1,[58,74,92],[250,294,337],2,b=>({int:b,sp:b*9})],
  staff: ['Invocation Staff','Two-Handed Rod',['mage','acolyte','soulLinker','superNovice'],2000,1,[83,105,125],[288,330,371],1,b=>({int:b+3,dex:b})],
  grimoire: ['Runic Grimoire','Book',['sage'],1596,1,[145,177,212],[235,282,328],2,b=>({int:b,agi:b})],
  starbook: ['Astral Almanac','Book',['starGladiator'],1583,1,[192,227,263],null,2,b=>({agi:b,str:b})],
  mace: ['Field Mace','Mace',['acolyte','merchant','superNovice','swordsman'],1504,1,[213,254,296],null,2,b=>({str:b,vit:b})],
  hybridmace: ['Hallowed Mace','Mace',['priest'],16029,1,[196,233,271],[190,230,273],1,b=>({int:b,agi:b})],
  knuckle: ['Pulse Knuckles','Knuckle',['monk'],1847,1,[218,259,301],null,2,b=>({agi:b,str:b})],
  axe: ['Ridge Axe','Two-Handed Axe',['merchant'],1387,1,[327,360,395],null,1,b=>({str:b+2,vit:b})],
  cartaxe: ['Cart Hatchet','One-Handed Axe',['merchant'],1301,1,[246,288,330],null,2,b=>({dex:b,vit:b})],
  revolver: ['Service Revolver','Revolver',['gunslinger'],13116,7,[190,228,267],null,2,b=>({dex:b,luk:b})],
  rifle: ['Long Rifle','Rifle',['gunslinger'],13180,9,[184,225,265],null,2,b=>({dex:b+2})],
  shotgun: ['Breach Shotgun','Shotgun',['gunslinger'],13181,6,[212,253,293],null,1,b=>({dex:b,vit:b})],
  gatling: ['Rotary Gun','Gatling Gun',['gunslinger'],13182,8,[197,235,273],null,1,b=>({dex:b,agi:b})],
  grenade: ['Bombard Launcher','Grenade Launcher',['gunslinger'],13183,8,[209,250,291],null,1,b=>({dex:b,sp:b*6})],
  huuma: ['Storm Huuma','Huuma Shuriken',['ninja'],650017,1,[183,222,262],[200,237,275],2,b=>({dex:b,agi:b})],
};
export const weights = {
  sword:900,greatsword:1600,spear:1500,dagger:500,spellblade:500,katar:1200,bow:900,
  lute:500,whip:300,rod:400,staff:1100,grimoire:600,starbook:600,mace:1000,
  hybridmace:850,knuckle:650,axe:2200,cartaxe:1000,revolver:450,rifle:850,shotgun:1100,
  gatling:1400,grenade:1300,huuma:1000,
};
const ladders = Object.entries(families).flatMap(([family,p]) => {
  const [label,kind,classes,icon,range,atk,matk,slots,bonus] = p;
  return STAGES.map(({level,name,price,bonus:points},tier) => [
    `progression_${family}_${level}`,
    {name:`${name} ${label}`, kind, classes, slot:'weapon', range, atk:atk[tier],
      ...(matk ? {matk:matk[tier]} : {}), ...bonus(points), slots,
      weaponLevel:tier === 0 ? 3 : 4, refineable:true, equipLevel:level,
      progressionPrice:price, buy:price, weight:weights[family], iconPath:legacyIcon(icon),
      progressionFamily:family},
  ]);
});
// Fill the meaningful gaps before the late-game ladder. Useful, inexpensive, and
// deliberately below stage 90; every firearm kind still uses its own runtime path.
const bridge = [
  ['lute',30,72,65,1600], ['lute',60,113,120,4400],
  ['whip',30,79,60,1600], ['whip',60,120,110,4400],
  ['knuckle',20,80,0,950], ['knuckle',55,151,0,3600],
  ['greatsword',55,178,0,4300], ['spear',55,170,0,4200],
  ['katar',55,170,0,4100], ['bow',55,126,0,4400],
  ['dagger',55,145,0,3900], ['mace',45,147,0,3800], ['hybridmace',60,167,134,4700],
  ['revolver',35,92,0,1900], ['rifle',45,114,0,2650],
  ['shotgun',45,122,0,2650], ['gatling',10,46,0,650],
  ['gatling',45,116,0,2650], ['grenade',10,55,0,650],
  ['grenade',45,128,0,2800],
  ['huuma',25,78,90,1600], ['starbook',30,97,0,1550],
  ['starbook',60,140,0,4200], ['grimoire',60,121,165,4200],
  ['spellblade',55,117,126,4200], ['cartaxe',55,166,0,4100],
].map(([family,level,atk,matk,price]) => {
  const [label,kind,classes,icon,range] = families[family];
  return [`progression_${family}_${level}`,{
    name:`${level >= 55 ? 'Journeyman' : 'Guild'} ${label}`,slot:'weapon',kind,classes,range,atk,
    ...(matk ? {matk} : {}), slots:1, weaponLevel:level >= 55 ? 3 : level >= 20 ? 2 : 1,
    refineable:true, equipLevel:level, progressionPrice:price,
    buy:price, weight:weights[family], iconPath:legacyIcon(icon), progressionFamily:family,
  }];
});
export const PROGRESSION_WEAPONS=Object.fromEntries([...bridge,...ladders]);
export const PROGRESSION_WEAPON_SHOP = Object.keys(PROGRESSION_WEAPONS).filter(id=>{
  const item=PROGRESSION_WEAPONS[id];
  return item.equipLevel<=80&&(!item.grade||item.grade==='standard');
});
// Rows map preset IDs to a usable, stat-appropriate route. Intentionally unarmed
// Taekwon does not pretend an unrelated sword is a class weapon. Role armor carries that path.
export const PROGRESSION_WEAPON_PRESET_FAMILIES = Object.fromEntries(Object.entries({
  sword:'novice swordsman-vanguard swordsman-guard crusader-shield rg-bastion sn-generalist',
  greatsword:'rk-blade',
  spear:'knight-spear knight-dragon crusader-spear rg-lancer',
  dagger:'thief-assassin thief-trickster assassin-poison rogue-control gc-wound gc-sustain sc-dagger-menace',
  spellblade:'sorc-fist ninja-magic ninja-element kagerou-ice oboro-illusion supernovice-mix',
  katar:'assassin-katar gc-ripper',
  bow:'archer-volley archer-trapper sniper-auto sniper-falcon sniper-traps ranger-warg ranger-arrowstorm ranger-trapper ranger-storm rogue-bow rogue-copy sc-bow bard-arrows',
  lute:'bard-minstrel minstrel-echo',
  whip:'dancer-wanderer dancer-whip wanderer-swing',
  rod:'acolyte-healer priest-support ab-covenant sage-enchanter soul-linker-support sl-link sr-curse sn-survivor',
  staff:'mage-bolts mage-control wizard-storm wizard-control acolyte-striker priest-exorcist ab-exorcist wl-tetra wl-frost-pair wl-comet wl-artillery soul-linker-spirit sl-strike sr-drain',
  grimoire:'sage-elemental sorc-poison',
  starbook:'star-emperor-kicks star-emperor-map sg-solar sg-mark se-burst se-stellar',
  mace:'merchant-brawler merchant-support sura-tank',
  hybridmace:'priest-mace-battle ab-duple',
  knuckle:'monk-combo monk-asura sura-gates sura-combo sura-dragon sura-rush sura-asura',
  axe:'smith-forge mech-axe',
  cartaxe:'mechanic-mado mech-mado alchemist-homunculus genetic-cart genetic-cannon genetic-plant genetic-support',
  revolver:'gun-pistol reb-desperado',
  rifle:'gunslinger-rifle gun-rifle reb-rifle',
  shotgun:'gun-shotgun',
  gatling:'gunslinger-gatling',
  grenade:'gunslinger-grenade',
  huuma:'ninja-physical ninja-shuriken kagerou-blade oboro-blade',
  unarmed:'taekwon-kick tk-kicks tk-spin',
}).flatMap(([family,ids])=>ids.split(' ').map(id=>[id,family])));

// Preset IDs carry forward to later jobs; right-hand weapon requirements can
// change at promotion. Prefer the current job's authored kind over the old
// preset-family default so the guide and Auto Gear agree.
export function progressionWeaponPreference(build){
  const authored=build?.gearWeaponKind;
  return authored==='One-Handed Spear'?'Spear':authored??null;
}
export function progressionWeaponFamilyFor(build){
  const base=PROGRESSION_WEAPON_PRESET_FAMILIES[build?.id];
  const kind=progressionWeaponPreference(build);
  if(!kind||families[base]?.[1]===kind)return base;
  const matching=Object.entries(families).filter(([,row])=>row[1]===kind);
  if(build?.gearRole==='Magic')
    return matching.find(([,row])=>row[6])?.[0]??matching[0]?.[0]??null;
  return matching.find(([,row])=>!row[6])?.[0]??matching[0]?.[0]??null;
}
