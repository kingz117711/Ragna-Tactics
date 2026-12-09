// Kept distinct from ASPD. Existing saved gear only needs its item ID for its
// innate bonus; future affixes must negotiate their own safe save rollout.
export const FOOTWEAR_WALK_CAP_PCT=50;
export const FOOTWEAR_ROLL_ID='fleet_footwear';
// Worker settlement and other pure simulation callers never get implicit
// permission to create expanded gear. Browser and offline worker opt in
// only after negotiating the protected save reader.
let admitted=()=>false;
export function setFootwearRollAdmission(readiness){
 admitted=typeof readiness==='function'?readiness:()=>readiness===true;
}
export const footwearRollAdmitted=()=>admitted();
// Roll bands are keyed by the equip level of the boots. The armory ladder owns
// the level rungs; 90/115/140 stay listed for saved legacy boots.
const tiers={10:[1,2],30:[1,3],50:[2,5],80:[2,6],100:[3,9],120:[4,11],150:[5,14],
             90:[2,6],115:[3,9],140:[5,14]};
export const footwearRollRange=level=>tiers[level]??null;
export function rollFootwearWalking(item,draw){
  const range=item?.slot==='footwear'?footwearRollRange(item.equipLevel):null;
  if(!range||!Number.isFinite(draw)||draw<0||draw>=1)return null;
  const [min,max]=range;
  return {id:FOOTWEAR_ROLL_ID,value:min+Math.floor(draw*(max-min+1))};
}
export function footwearWalkingBonus(item,bonusRoll=0){
  if(item?.slot!=='footwear')return 0;
  const positive=x=>Number.isFinite(x)?Math.max(0,x):0;
  return Math.min(FOOTWEAR_WALK_CAP_PCT,positive(item.walkSpeedPct)+positive(bonusRoll));
}
