// Analytical design target, not gameplay. 168 credited farming hours to 150.
// One suitable solo character; 8 reference normal-equivalent kills/min, no other XP.
const anchors = [[1,.5],[10,2],[20,6],[40,18],[60,35],[80,60],[100,100],[120,150],[140,220],[149,260]];
function rawMinutes(level){for(let i=1;i<anchors.length;i++){const [x,y]=anchors[i];if(level<=x){const [a,b]=anchors[i-1];return b+(y-b)*(level-a)/(x-a);}}return anchors.at(-1)[1];}
const scale=168*60/Array.from({length:149},(_,i)=>rawMinutes(i+1)).reduce((a,b)=>a+b,0);
let minutes=0, total=0;
console.log('level,cumulative_minutes,cumulative_hours,ideal_day_at_8_credited_hours_per_day,cumulative_base_exp,exp_to_next,reference_normal_base_exp,expected_minutes_to_next');
for(let l=1;l<=150;l++){
 const duration=l<150?rawMinutes(l)*scale:0;
 // Reference reward is a calibration index, NOT a universal species reward.
 const xp=l<150?Math.max(10,Math.round(l**1.66)):0;
 const need=l<150?Math.round(8*xp*duration):0;
 console.log([l,minutes.toFixed(4),(minutes/60).toFixed(4),(minutes/480).toFixed(4),total,need,xp||'',duration.toFixed(4)].join(','));
 minutes+=duration;total+=need;
}
