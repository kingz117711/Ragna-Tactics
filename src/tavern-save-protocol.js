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

// First lifetime recruit is free, then a scaling Zeny fee, capped so a long
// career never prices hiring out of reach. Tunable economy knob.
export const TAVERN_HIRE_STEP = 5_000;
export const TAVERN_HIRE_CAP = 50_000;
export const tavernHireCost = recruitsHired =>
  Math.min(TAVERN_HIRE_CAP, TAVERN_HIRE_STEP * Math.max(0, Number.isSafeInteger(recruitsHired) ? recruitsHired : 0));

export const hasTavernPrefix = raw => typeof raw === 'string' && raw.startsWith(TAVERN_ROW_PREFIX);
export const hasTavernState = state => state?.tavern !== undefined && state.tavern !== null;
export function validTavernState(tavern) {
  return Boolean(tavern) && tavern.version === 1 && Array.isArray(tavern.guests) &&
    tavern.guests.length <= TAVERN_GUEST_LIMIT;
}
