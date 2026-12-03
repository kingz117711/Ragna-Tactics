// Five independent local impacts. Timing matches the native sheet: the fireball
// reaches the ground on frame 8, then the remaining frames are an impact tail.
export const METEOR_COUNT=5;
export const METEOR_GAP=.24;
export const METEOR_FALL=.8;
export const METEOR_RADIUS=3.7;
export const SONIC_HIT_GAP=.13;
export const SONIC_COMBO_FINAL_LIFE=1.05;
export const SONIC_HIT_LIFE=.46;

export function meteorLandingPoints(centre,caster,isValid) {
  const a=Math.atan2(centre.y-caster.y,centre.x-caster.x)+Math.PI/4;
  const points=[{x:centre.x,y:centre.y}];
  for(let i=0;i<METEOR_COUNT-1;i++){
    const angle=a+i*2*Math.PI/(METEOR_COUNT-1);
    let spot=null;
    for(const spread of [1.58,1.27,.96]){
      const p={x:centre.x+Math.cos(angle)*spread,y:centre.y+Math.sin(angle)*spread};
      if(isValid(p)){spot=p;break;}
    }
    points.push(spot??{x:centre.x,y:centre.y});
  }
  return points;
}

// Apply enemy DEF once to the cast budget, then split integer damage without
// inflating it through rounding or five per-hit minimums. Missing impacts do
// not reassign their damage to the other meteors.
export function meteorDamageShare(fullDamage,index) {
  return Math.floor(fullDamage*(index+1)/METEOR_COUNT)-Math.floor(fullDamage*index/METEOR_COUNT);
}

// The eight Sonic Blow slash marks are presentation. Existing skill resolution
// still rolls and applies only its original one or two damage packets.
export const SONIC_VISUAL_SLASHES=8;
export function sonicDamageShares(damage,pieces) {
  return Array.from({length:pieces},(_,i)=>
    Math.floor(damage*(i+1)/pieces)-Math.floor(damage*i/pieces)).filter(value=>value>0);
}
