import {expandedWardrobeModel,hasExpandedWardrobe} from './expanded-wardrobe.js';
import hairChoices from './wardrobe-hair-choices.json' with {type:'json'};
import {outfitDye} from './outfit-dyes.js';
import recoveredNativeFits from './wardrobe-native-options.json' with {type:'json'};
import rosterFits from './wardrobe-roster-fits.json' with {type:'json'};
import nativeTransfers from './wardrobe-fit-transfers.json' with {type:'json'};
import {CUSTOM_HAIR_DYES,customDyesForHair} from './tactics-hair-dyes.js';
// Cosmetics are not equipment and never affect a character's stats.
const baseHairstyles = [2, 5, 12, 17, 24];
export const HAIRSTYLES = Object.freeze([...new Set(Object.values(hairChoices.layered).flatMap(model=>Object.keys(model).map(Number)))].sort((a,b)=>a-b));
export const isAdditionalHairLayer = id => {
  const match=/^hair-[mf]-(\d+)-[0-8]$/.exec(id);
  return Boolean(match && !baseHairstyles.includes(Number(match[1])));
};
export const DYES = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7, 8,...CUSTOM_HAIR_DYES.map(row=>row[0])]);
const retiredPreviewDye=dye=>Number.isInteger(dye)&&dye>=9&&dye<=13;
export const ORIGINAL_HAIR = Object.freeze({hairStyle:2, hairDye:0});
const layeredJobs = new Set([0,1,2,3,4,5,6,7,8,9,10,11,12,4008,4009,4010,4011,4012,4013]);
export const usesLayeredWardrobeHair = native => layeredJobs.has(native);
// Only show a class when the original or calibrated field and Tavern tracks
// exist for its body models. Hair support alone is not accessory support.
const expandedAccessories = new Map([[4059,new Map([['Head',new Set(['wanderingWolfHelm','halo','catEars','blackRibbon','classicHat','dragonHelm','ribbon','freyaCrown','umbrellaHat','redBeret','aquaBunny','foxEars','goldDragonHelm'])],['Face',new Set(['angelWingEars','evilWingEars','glasses','sunglasses','elfEars','darkElfEars','mask','elvenGlasses','phantomMask','bandagedEye','heartPatch','hexGlasses','demonMask'])],['Mouth',new Set(['flower','frozenRose','leaf','orange','strawberry','poringLetter','hankie','chocoStick','pokerCard','redPencil'])]])]]);
// Recover original per-class placements without removing the existing GX fits.
for (const native of [...nativeTransfers.jobs,...rosterFits.calibrated]) {
 const entries=expandedAccessories.get(native)??new Map();
 for (const [id,slot] of Object.entries(nativeTransfers.slots)) {
  if (!entries.has(slot)) entries.set(slot,new Set());
  entries.get(slot).add(id);
 }
 expandedAccessories.set(native,entries);
}
export const recoveredWardrobePiece=(native,id)=>recoveredNativeFits.jobs.includes(native)&&
 /^piece-[a-zA-Z]+-[mf]$/.test(id)&&Object.hasOwn(recoveredNativeFits.slots,id.slice(6,-2));
export const wardrobePieceCacheKey=(native,id)=>recoveredWardrobePiece(native,id)?'native:'+id:id;
export const supportsWardrobeAccessories = native => layeredJobs.has(native)||expandedAccessories.has(native);
export function transferredWardrobePiece(native,sex,id,route,frame) {
 if(typeof id!=='string')return null;
 const slot=nativeTransfers.slots[id.slice(6,-2)];
 if(!slot)return null;
 if(rosterFits.calibrated.includes(native)){
  const fit=rosterFits.actors[native+':'+sex]?.[route]?.[slot==='Back'?1:0]?.[frame];
  const p=rosterFits.poses[fit];
  return p?['4013:'+['idle','walk','attack'][p[0]]+route.at(-1),...p.slice(1)]:null;
 }
 if(!nativeTransfers.jobs.includes(native))return null;
 return nativeTransfers.actors[native+':'+sex]?.field?.[route]?.[slot==='Back'?'back':'head']?.[frame]??null;
}
export const supportsWardrobeAccessory = (native,slot,id) => Object.hasOwn(FREE_ACCESSORIES[slot]??{},id)&&
  (layeredJobs.has(native)||Boolean(expandedAccessories.get(native)?.get(slot)?.has(id)));
export const supportsWardrobe = native => layeredJobs.has(native)||hasExpandedWardrobe(native);
const fittedHair = (native,sex) => layeredJobs.has(native) ? hairChoices.layered[sex]
  : hasExpandedWardrobe(native) ? hairChoices.baked[sex] : null;
export const hairStylesFor = (native,sex) => Object.keys(fittedHair(native,sex) ?? {}).map(Number);
export function hairDyesFor(native,sex,style) {
  const nativeDyes=fittedHair(native,sex)?.[style];
  if(!nativeDyes)return [];
  return [...nativeDyes,...customDyesForHair(sex,style)];
}
export function supportsHairVariant(native,sex,style,dye) {
  if(!DYES.includes(dye) || !HAIRSTYLES.includes(style) || !['m','f'].includes(sex))return false;
  if(dye>8&&!hairDyesFor(native,sex,style).includes(dye))return false;
  // The picker omits exact duplicate dyes; the original numeric IDs stay valid.
  if(layeredJobs.has(native))return Object.hasOwn(hairChoices.layered[sex],style);
  return hasExpandedWardrobe(native)&&Boolean(expandedWardrobeModel('hair-'+sex+'-'+style+'-'+dye));
}

export const FREE_ACCESSORIES = Object.freeze({
  Head: Object.freeze({"blackHandOfDestiny":"Black Hand of Destiny","blackRabbitHeadband":"Black Rabbit Headband","fireRedGiant":"Fire Red Giant","shamansHat":"Shaman’s Hat","bigOrcHeroHelmet":"Big Orc Hero's Helmet","helmOfGalaxia":"Helm of Galaxia","guardianOfSunHelma":"Guardian of Sun Helma","droopingToothless":"Drooping Toothless","droopingTigress":"Drooping Tigress","droopingShifu":"Drooping Shifu","droopingPo":"Drooping Po","tenGallonFlameHat":"Alive Ten Gallon Hat Of Flame","afterlifeGuideCap":"Afterlife Guide Cap","aliceDoll":"Alice Doll","halo":"Angel halo","catEars":"Cat ears","ribbon":"Ribbon","freyaCrown":"Freya crown","umbrellaHat":"Umbrella hat","classicHat":"Classic hat","redBeret":"Red beret","blackRibbon":"Black tail ribbon","aquaBunny":"Aqua bunny ears","foxEars":"Fox ears and bells","dragonHelm":"Dragon Helm","goldDragonHelm":"Gold Dragonhelm","majesticGoat":"Majestic Goat","wanderingWolfHelm":"Wondering Wolf Helm"}),
  Face: Object.freeze({"babyGloomUnderneath":"Baby Gloom Underneath","servantsOfMorocc":"Servants of Morocc","crowTenguMask":"Crow Tengu Mask","charlestonAntenna":"Charleston Antenna","violetStarlight":"Violet Starlight","assassinSkullMask":"Assassin Skull Mask","newWaveSunglasses":"New Wave Sunglasses","glasses":"Glasses","sunglasses":"Sunglasses","mask":"Mask","elvenGlasses":"Elven sunglasses","elfEars":"Elf ears","darkElfEars":"Dark elf ears","phantomMask":"Phantom mask","bandagedEye":"Bandaged eyepatch","heartPatch":"Heart eyepatch","hexGlasses":"Hexagon glasses","gozarianMask":"Gozarian Mask","demonMask":"Demon Mask","blackThunder":"Black Thunder","angelWingEars":"Angel Wing Ears","evilWingEars":"Evil Wing Ears"}),
  Mouth: Object.freeze({"analyzeEye":"Analyze Eye","auraOfWisdom":"Aura of Wisdom","auraOfAntigravity":"Aura of Antigravity","conOfSingapura":"Con of Singapura","lightAndDarkMaster":"Light and Dark Master","shadowbender":"Shadowbender","auraOfDownpour":"Aura of Downpour","darkAura":"Dark Aura","auraOfTornado":"Aura of Tornado","blackEremesScarf":"Eremes' Scarf (Black)","eremesScarf":"Eremes' Scarf","batStole":"Bat Stole","flower":"Flower","leaf":"Leaf","orange":"Orange slice","hankie":"Handkerchief","strawberry":"Strawberry","chocoStick":"Chocolate stick","pokerCard":"Poker card","redPencil":"Red pencil","frozenRose":"Frozen rose","poringLetter":"Poring letter"}),
  Back: Object.freeze({"archangelMovingWings":"Archangel Moving Wings","bookOfSkulls":"Book of Skulls","himmelmezSpear":"Spear of Himmelmez","blueMoonLoliRuri":"Blue Moon Crescent","wingsOfUriel":"Wings of Uriel","dragonWing":"Dragon Wing","samuraiTwinSword":"Samurai Twin Sword","twinEdge":"Twin Edge","fourSoulDualSwords":"Four Soul’s Dual Swords","himmelmezSword":"Himmelmez Sword","wings":"Archangel wings","mechanicWings":"Mechanical wings","blueCupidWings":"Blue Cupid wings","angelFeathers":"Angel feathers","twilightWings":"Light and darkness wings","ribbonWings":"Ribboned angel wings","leticiaWings":"Leticia wings","sandalphonWings":"Sandalphon wings","fairyEden":"Fairy of Eden","mysteryWings":"Mystery wings","evilScythe":"Evil Scythe","bearBag":"Bear Bag","shuriken":"Shuriken","poisonSpider":"Poison Spider","mainspringScrew":"Mainspring Screw","sorcererCape":"Sorcerer Cape"}),
});
export function accessoryAppearance(look) {
  const choices=look?.accessories;
  if(!choices||typeof choices!=='object'||Array.isArray(choices))return {};
  return Object.fromEntries(Object.entries(FREE_ACCESSORIES).flatMap(([slot,items])=>{
    const id=Object.hasOwn(choices,slot)?choices[slot]:null;
    return typeof id==='string'&&Object.hasOwn(items,id)?[[slot,id]]:[];
  }));
}
export function savedAppearance(look,job) {
  const hair=hairAppearance(look), accessories=accessoryAppearance(look);
  const dye=outfitDye(look,job);
  return {...hair,...(Object.keys(accessories).length?{accessories}:{}),...(dye?{outfitDye:dye}:{})};
}
export const accessoryLayerIds=(sex,look,native)=>Object.entries(accessoryAppearance(look))
  .filter(([slot,id])=>native===undefined||supportsWardrobeAccessory(native,slot,id))
  .map(([,id])=>'piece-'+id+'-'+sex);
export const validHair = look => Boolean(look && typeof look === 'object' &&
  HAIRSTYLES.includes(look.hairStyle) && (DYES.includes(look.hairDye)||retiredPreviewDye(look.hairDye)));
export const hairAppearance = look => validHair(look)
  ? {hairStyle:look.hairStyle,hairDye:retiredPreviewDye(look.hairDye)?0:look.hairDye} : {...ORIGINAL_HAIR};
export const hairLayerId = (sex, look) => {
  const {hairStyle,hairDye}=hairAppearance(look);
  return Object.hasOwn(hairChoices.layered[sex] ?? {},hairStyle)
    ? 'hair-'+sex+'-'+hairStyle+'-'+hairDye : 'hair-'+sex+'-2-0';
};
export function setWardrobeHair(state, cmd, jobFor) {
  const c=Array.isArray(cmd.ids)&&cmd.ids.length===1&&state.characters.find(x=>x.id===cmd.ids[0]);
  if(!c||c.ownerId!==state.ownerId)return 'Choose one adventurer.';
  if(!supportsWardrobe(jobFor(c.job)))return 'This class does not support hair changes yet.';
  if(c.hp<=0)return c.mapId ? 'Revive this adventurer on the field before changing their look.'
    : 'Recover this adventurer at Camp before changing their look.';
  const requested=cmd.appearance;
  if(!validHair(requested)||!supportsHairVariant(jobFor(c.job),c.sex,requested.hairStyle,requested.hairDye)||Object.keys(requested).some(k=>!['hairStyle','hairDye','accessories','outfitDye'].includes(k)))return 'Choose an available hairstyle and dye.';
  if(Object.hasOwn(requested,'accessories')){
    const choices=requested.accessories;
    if(!choices||typeof choices!=='object'||Array.isArray(choices)||
       Object.keys(choices).length!==Object.keys(accessoryAppearance(requested)).length)
      return 'Choose an available accessory for its slot.';
    if(Object.entries(choices).some(([slot,id])=>!supportsWardrobeAccessory(jobFor(c.job),slot,id)))
      return 'This accessory is not fitted for this outfit yet.';
  }
  const job=jobFor(c.job);
  if(Object.hasOwn(requested,'outfitDye')&&outfitDye(requested,job)!==requested.outfitDye)return 'Choose an available outfit dye.';
  // The picker only submits fitted items for this job. An omitted fitted
  // choice means unequip; a saved, currently unfitted item wasn't editable.
  const hiddenAccessories=Object.fromEntries(Object.entries(accessoryAppearance(c.appearance))
    .filter(([slot,id])=>!supportsWardrobeAccessory(job,slot,id)));
  const look=savedAppearance({
    ...requested,
    accessories:Object.hasOwn(requested,'accessories')
      ? {...hiddenAccessories,...requested.accessories}:c.appearance?.accessories,
    outfitDye:Object.hasOwn(requested,'outfitDye')?requested.outfitDye:c.appearance?.outfitDye,
  },job);
  if(look.hairStyle===2&&look.hairDye===0&&!look.accessories&&!look.outfitDye)delete c.appearance;
  else c.appearance=look;
  return null;
}
