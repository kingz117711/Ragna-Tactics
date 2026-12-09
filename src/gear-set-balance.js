// Owner-approved Ragna Tactics balance layer for genuine RO set memberships.
// scripts/build_gear_sets.py still emits the exact pinned rAthena bonus; this
// module preserves that as upstreamBonus and applies the RT-only tuning that
// makes completing a farmed set worth the effort.
export const GEAR_SET_BALANCE=Object.freeze({
  '2425+2529':Object.freeze({bonus:Object.freeze({flee:25,speed:5}),relevanceTarget:15}),
  '2425+2530':Object.freeze({bonus:Object.freeze({flee:25,speed:5}),relevanceTarget:15}),
  '2434+2529':Object.freeze({bonus:Object.freeze({flee:25,speed:5}),relevanceTarget:15}),
  '2434+2530':Object.freeze({bonus:Object.freeze({flee:25,speed:5}),relevanceTarget:15}),
  '1628+2535':Object.freeze({bonus:Object.freeze({matkPct:15,spPct:5}),relevanceTarget:15}),
  '1618+2535':Object.freeze({bonus:Object.freeze({matkPct:15,spPct:5}),relevanceTarget:15}),
  '1620+2535':Object.freeze({bonus:Object.freeze({matkPct:15,spPct:5}),relevanceTarget:15}),
  '2424+2528':Object.freeze({bonus:Object.freeze({hpPct:18,hpRegen:10}),relevanceTarget:15}),
});
export function applyGearSetBalance(set){
  const tuning=GEAR_SET_BALANCE[set.id];
  if(!tuning)return set;
  return {...set,bonus:{...set.bonus,...tuning.bonus},upstreamBonus:set.bonus,
    balanceLayer:'ragna-tactics',relevanceTarget:tuning.relevanceTarget};
}
