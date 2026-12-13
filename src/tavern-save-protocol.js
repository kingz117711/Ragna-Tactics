// Save compatibility vocabulary for the Tavern roster. Guests live beside the
// active roster, so their IDs extend past c1-c5 and the save moves to state
// version 2 the first time a character is stored. Older readers refuse a v2
// state instead of silently dropping guests, and older Workers reject the
// fixed-width rt-card-vT row generation in their write/delete predicates.
export const TAVERN_SAVE_PROTOCOL = 1;
export const TAVERN_ROW_PREFIX = 'rt-card-vT:';
export const TAVERN_STATE_VERSION = 2;
export const TAVERN_RELOAD = 'Reload the game before opening or syncing Tavern roster changes.';
export const TAVERN_GUEST_LIMIT = 10;

export const hasTavernPrefix = raw => typeof raw === 'string' && raw.startsWith(TAVERN_ROW_PREFIX);
export const unwrapTavernRow = raw => hasTavernPrefix(raw) ? raw.slice(TAVERN_ROW_PREFIX.length) : raw;
export const tavernRowMarker = (raw, state) => hasTavernPrefix(raw)||hasTavernState(state) ? TAVERN_ROW_PREFIX : '';
export const hasTavernState = state => state?.tavern !== undefined && state.tavern !== null;
export function validTavernState(tavern) {
  return Boolean(tavern) && tavern.version === 1 && Array.isArray(tavern.guests) &&
    tavern.guests.length <= TAVERN_GUEST_LIMIT;
}

// Stored recruits keep their equipment, items and training. Persistence
// entitlement checks must treat them as owned, not as deployed combatants.
export const ownedRoster = state => [
  ...(Array.isArray(state?.characters) ? state.characters : []),
  ...(Array.isArray(state?.tavern?.guests) ? state.tavern.guests : []),
];

// Reject mismatched generation or colliding IDs before creating a marked
// cloud checkpoint. Full character and map validation stays in persistence.
export function validTavernSaveState(state) {
  if(!hasTavernState(state))return state?.version!==TAVERN_STATE_VERSION;
  if(state.version!==TAVERN_STATE_VERSION||!validTavernState(state.tavern)||!Array.isArray(state.characters))return false;
  const units=ownedRoster(state),ids=new Set();
  for(const c of units){
    if(!c||typeof c!=='object'||!/^c[1-9]\d{0,3}$/.test(c.id)||ids.has(c.id)||c.ownerId!==state.ownerId)return false;
    ids.add(c.id);
  }
  return state.characters.length>=1&&state.characters.length<=5;
}
