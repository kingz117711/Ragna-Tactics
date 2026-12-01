// Proposal-only analytical model; does not change the game. Output: CSV to stdout.
import { baseNeed } from '../../src/data.js';
const bands = [
  {from:1,to:9, minutes:.75, mobExp:20},
  {from:10,to:19, minutes:1.5, mobExp:40},
  {from:20,to:39, minutes:3, mobExp:70},
  {from:40,to:59, minutes:5, mobExp:120},
  {from:60,to:79, minutes:7, mobExp:190},
  {from:80,to:99, minutes:10, mobExp:300},
  {from:100,to:119, minutes:15, mobExp:480},
  {from:120,to:139, minutes:22, mobExp:750},
  {from:140,to:149, minutes:35, mobExp:1100},
];
let mins=0, proposedTotal=0, currentTotal=0;
console.log('level,proposed_cumulative_minutes,proposed_cumulative_base_exp,current_cumulative_base_exp,proposed_exp_to_next_level,reference_normal_exp,expected_minutes_to_next_level');
for(let level=1;level<=150;level++) {
  const b=bands.find(x=>level>=x.from&&level<=x.to);
  const need=b ? 8*b.minutes*b.mobExp : 0;
  console.log([level,mins.toFixed(2),proposedTotal,currentTotal,need,b?.mobExp??'',b?.minutes??''].join(','));
  if(b){mins+=b.minutes;proposedTotal+=need;currentTotal+=baseNeed(level);}
}
