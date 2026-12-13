export const MAX_ADVENTURE_NUMBER = 9999;
// IDs stay unique across the active roster and Tavern guests, so stored
// characters never collide with a later recruit.
export function lastAdventureNumber(s) {
  let max = s.tavern?.lastAdventurerNumber ?? 0;
  for (const c of [...s.characters, ...(s.tavern?.guests ?? [])]) {
    const n = Number(/^c(\d+)$/.exec(String(c.id))?.[1]);
    if (Number.isSafeInteger(n) && n > max) max = n;
  }
  return max;
}

export function starterDismissBlock(state,id){
  // The first three expedition objectives explicitly require both founders.
  return (id==='c1'||id==='c2')&&(state.milestones?.expeditionStep??0)<3
    ? 'Finish choosing both starting adventurers’ first jobs before dismissing one.'
    : null;
}
