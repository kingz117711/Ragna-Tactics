// Experimental review build; keep separate from the no-break rule itself.
const rates={
  1:[100,100,100,100,100,100,100,60,40,19,34,31,28,25,25,22,19,19,16,13],
  2:[100,100,100,100,100,100,60,40,20,19,32,29,26,23,23,20,17,17,14,11],
  3:[100,100,100,100,100,60,50,20,20,19,30,26,23,20,20,17,14,14,11,8],
  4:[100,100,100,100,60,40,40,20,20,9,26,23,20,17,15,13,11,11,8,6],
};
export const REFINE_MILESTONES=Object.freeze([10,14,17]);
export function refineFailureFloor(current){
  return REFINE_MILESTONES.findLast(rank=>rank<=current)??0;
}
export function rankAfterRefineFailure(current){
  return Math.max(refineFailureFloor(current),current-1);
}
export function refineFailureHint(current){
  const floor=refineFailureFloor(current);
  if(floor&&current===floor)return `Milestone protected: failure keeps +${floor}. Item and cards stay intact.`;
  if(floor)return `Failure lowers the rank by one, never below +${floor}. Item and cards stay intact.`;
  return 'Failure lowers the rank by one. Item and cards stay intact.';
}
export function proposedRefineChance(item,current){
  const grade=item?.slot==='weapon'?item.weaponLevel:4;
  return item?.refineable?(rates[grade]?.[current]||0):0;
}
export function proposedRefineCost(item,current,safeLimit){
  const armor=item.slot!=='weapon';
  if(current>=10)return{zeny:150000,material:armor?'carnium':'bradium',amount:1};
  const risky=current>=safeLimit;
  if(armor)return{zeny:risky?8000:2000,material:'elunium',amount:1};
  const price=risky?[1500,3000,8000,35000]:[50,200,5000,20000];
  const grade=item.weaponLevel||4;
  return{zeny:price[grade-1]??price[3],material:['phracon','emveretarcon','oridecon','oridecon'][grade-1]||'oridecon',amount:1};
}
