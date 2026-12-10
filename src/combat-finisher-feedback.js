// A render-only impulse. The simulation, damage packets and audio remain unchanged.
export function combatFinisherImpulse(age,strength=1){
  if(age<0||age>=.16||!Number.isFinite(age))return 0;
  return Math.sin(age*88)*Math.min(2.2,Math.max(0,strength))*(1-age/.16);
}
