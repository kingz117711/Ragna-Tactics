import {hasExpandedWardrobe} from './expanded-wardrobe.js';
import {outfitDye} from './outfit-dyes.js';
// Cosmetics are not equipment and never affect a character's stats.
export const HAIRSTYLES = Object.freeze([2, 5, 12, 17, 24]);
export const DYES = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7, 8]);
export const ORIGINAL_HAIR = Object.freeze({hairStyle:2, hairDye:0});
const layeredJobs = new Set([0,1,2,3,4,5,6,7,8,9,10,11,12,4008,4009,4010,4011,4012,4013]);
export const supportsWardrobeAccessories = native => layeredJobs.has(native);
export const supportsWardrobe = native => layeredJobs.has(native)||hasExpandedWardrobe(native);
export const FREE_ACCESSORIES = Object.freeze({
  Head: Object.freeze({halo:'Angel halo',catEars:'Cat ears',ribbon:'Ribbon'}),
  Face: Object.freeze({glasses:'Glasses',mask:'Mask'}),
  Mouth: Object.freeze({flower:'Flower'}),
  Back: Object.freeze({wings:'Archangel wings'}),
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
export const accessoryLayerIds=(sex,look)=>Object.values(accessoryAppearance(look)).map(id=>'piece-'+id+'-'+sex);
export const validHair = look => Boolean(look && typeof look === 'object' &&
  HAIRSTYLES.includes(look.hairStyle) && DYES.includes(look.hairDye));
export const hairAppearance = look => validHair(look)
  ? {hairStyle:look.hairStyle,hairDye:look.hairDye} : {...ORIGINAL_HAIR};
export const hairLayerId = (sex, look) => {
  const {hairStyle,hairDye}=hairAppearance(look);
  return 'hair-'+sex+'-'+hairStyle+'-'+hairDye;
};
export function setWardrobeHair(state, cmd, jobFor) {
  const c=Array.isArray(cmd.ids)&&cmd.ids.length===1&&state.characters.find(x=>x.id===cmd.ids[0]);
  if(!c||c.ownerId!==state.ownerId)return 'Choose one adventurer.';
  if(!supportsWardrobe(jobFor(c.job)))return 'This class does not support hair changes yet.';
  if(c.mapId||c.hp<=0)return 'Bring this adventurer back to Camp to change their look.';
  const requested=cmd.appearance;
  if(!validHair(requested)||Object.keys(requested).some(k=>!['hairStyle','hairDye','accessories','outfitDye'].includes(k)))return 'Choose an available hairstyle and dye.';
  if(Object.hasOwn(requested,'accessories')){
    const choices=requested.accessories;
    if(!choices||typeof choices!=='object'||Array.isArray(choices)||
       Object.keys(choices).length!==Object.keys(accessoryAppearance(requested)).length)
      return 'Choose an available accessory for its slot.';
    if(Object.keys(choices).length&&!supportsWardrobeAccessories(jobFor(c.job)))return 'Accessories are not fitted for this outfit yet.';
  }
  const job=jobFor(c.job);
  if(Object.hasOwn(requested,'outfitDye')&&outfitDye(requested,job)!==requested.outfitDye)return 'Choose an available outfit dye.';
  const look=savedAppearance({
    ...requested,
    accessories:Object.hasOwn(requested,'accessories')?requested.accessories:c.appearance?.accessories,
    outfitDye:Object.hasOwn(requested,'outfitDye')?requested.outfitDye:c.appearance?.outfitDye,
  },job);
  if(look.hairStyle===2&&look.hairDye===0&&!look.accessories&&!look.outfitDye)delete c.appearance;
  else c.appearance=look;
  return null;
}
