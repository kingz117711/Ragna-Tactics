import {cardStarMultiplier} from './card-stars.js';

// Pinned rAthena Renewal items: 4147, 4137, 4359, 4408, 4430, 4399.
// This catalog describes the Tactics adaptations, not imported RO scripts.
export const FUTURE_MVP_CARDS=Object.freeze({
 baphomet:Object.freeze({roId:4147,name:'Baphomet Card',slotLabel:'Weapon',slot:'weapon'}),
 drake:Object.freeze({roId:4137,name:'Drake Card',slotLabel:'Weapon',slot:'weapon'}),
 eremesMvp:Object.freeze({roId:4359,name:'Assassin Cross Eremes Card',slotLabel:'Garment',slot:'garment'}),
 gloomUnderNight:Object.freeze({roId:4408,name:'Gloom Under Night Card',slotLabel:'Armor',slot:'armor'}),
 ifrit:Object.freeze({roId:4430,name:'Ifrit Card',slotLabel:'Accessory',slot:'accessory'}),
 thanatos:Object.freeze({roId:4399,name:'Memory of Thanatos Card',slotLabel:'Weapon',slot:'weapon'}),
});
export function futureMvpCardFitsSlot(id,slot){
 const card=Object.hasOwn(FUTURE_MVP_CARDS,id)?FUTURE_MVP_CARDS[id]:null;
 if(!card)return true;
 if(card.slot==='weapon')return slot==='weapon'||slot==='offhand';
 if(card.slot==='accessory')return slot==='accessory1'||slot==='accessory2'||slot==='accessory';
 return card.slot===slot;
}
const noEffects=Object.freeze({});
export function equippedFutureMvpEffects(eligibleGear){
 let out=null;
 for(const {slot,instance} of eligibleGear){
  for(const [i,id] of (instance?.cards||[]).entries()){
   if(!Object.hasOwn(FUTURE_MVP_CARDS,id)||!futureMvpCardFitsSlot(id,slot))continue;
   const mult=cardStarMultiplier(instance.cardStars?.[i]??0);
   (out??={})[id]=Math.max(out[id]||0,mult);
  }
 }
 return out??noEffects;
}
export function futureMvpPhysicalBonus(effects,{magic=false,element='neutral',race=''}={}){
 if(magic)return 0;
 const eligible=element==='holy'||element==='shadow'||race==='angel'||race==='demon';
 return .12*(effects.drake||0)+(eligible ? .25*(effects.gloomUnderNight||0):0);
}
export function futureMvpPhysicalDefense(effects,{magic=false,critical=false,armorPierce=0}={}){
 if(critical)return 0;
 const remaining=1-Math.max(0,Math.min(1,armorPierce));
 return magic?remaining:remaining*(1-Math.min(.50,.36*(effects.thanatos||0)));
}
export function ifritJobBonus(effects,jobLevel){
 return Math.floor(Math.min(70,Math.max(0,jobLevel||0))/10)*(effects.ifrit||0);
}
export const baphometSplashFraction=effects=>Math.min(.40,.30*(effects.baphomet||0));
export const eremesMoveGuard=effects=>Math.min(.40,.28*(effects.eremesMvp||0));
export const ifritPulseChance=effects=>Math.min(.08,.06*(effects.ifrit||0));
export function futureMvpDescription(id,stars){
 const scale=cardStarMultiplier(stars??0), v=n=>Number((n*scale).toFixed(1));
 const descriptions={
  baphomet:`Basic hits splash ${v(30)}% of attack damage to up to two nearby enemies. −${v(10)} HIT. Splash doesn’t crit or trigger other cards.`,
  drake:`+${v(12)}% physical damage on field and MVP targets, within the card damage cap.`,
  eremesMvp:`Take ${v(28)}% less damage from ordinary strikes while moving without a target. Does not hide you from enemies.`,
  gloomUnderNight:`+${v(25)}% physical damage against Holy or Shadow enemies, or Angel or Demon enemies. Counts once per target, within the card damage cap.`,
  ifrit:`Gain ${v(1)} ATK, HIT and percentage points of crit chance per 10 Job Levels, up to Job Lv. 70. Up to ${v(6)}% chance to counter an ordinary hit with an Earthquake pulse, at most once every 10 seconds.`,
  thanatos:`Ignore up to ${Math.min(50,v(36))}% of remaining DEF on noncritical physical damage. Landed physical basics spend 1 SP and gain no penetration without it. −${v(30)} DEF and Flee.`,
 };
 return descriptions[id]||'';
}
