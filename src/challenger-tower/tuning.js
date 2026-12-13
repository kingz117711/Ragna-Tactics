// Provisional review-only HP curve. Values are fractions of the authored MVP
// share, not percentages of field bosses. They are not release balance.
const anchors=[[1,.25],[10,.25],[20,.15],[30,.10],[40,.10],[50,.08],
  [60,.10],[70,.10],[80,.10],[90,.15],[100,.15]];
export function proposedMvpHpMultiplier(floor) {
  if(!Number.isSafeInteger(floor)||floor<1)throw RangeError('Invalid tower floor');
  const position=(floor-1)%100+1;
  for(let i=1;i<anchors.length;i++){
    const [a,x]=anchors[i-1],[b,y]=anchors[i];
    if(position<=b)return x+(y-x)*(position-a)/(b-a);
  }
  return anchors.at(-1)[1];
}

// Exploratory non-MVP encounter multipliers derived from three-seed, week-zero
// synthetic built-party runs. They scale the entire encounter, not each wave's
// budget. MVP slots are 1 because their boss share has its own curve above.
// Do not treat this as release balance: other weeks and real builds need trials.
const floorHp=[
  1,1,1,1,1,1,1,1,1,1,
  1,1,1,.98,.82,1,.99,.82,.79,1,
  .76,.67,.71,.63,.51,.67,.58,.54,.52,1,
  .57,.60,.54,.50,.35,.65,.60,.54,.50,1,
  .46,.39,.42,.37,.31,.48,.35,.31,.36,1,
  .67,.72,.67,.58,.49,.67,.64,.60,.62,1,
  .60,.64,.62,.56,.48,.71,.61,.58,.63,1,
  .51,.37,.58,.45,.33,.42,.40,.40,.47,1,
  .93,.93,.92,.83,.29,.87,.87,.77,.74,1,
  .84,.81,.76,.63,.59,.70,.60,.54,.53,1
];
export function proposedFloorHpMultiplier(floor) {
  if(!Number.isSafeInteger(floor)||floor<1)throw RangeError('Invalid tower floor');
  return floorHp[(floor-1)%100];
}
