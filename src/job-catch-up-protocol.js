import {ownedRoster} from './tavern-save-protocol.js';
// Reader capability is deliberately separate from the simulation so account
// transport can negotiate a protected save without initializing game logic.
export const JOB_CATCH_UP_READER='jobCatchUpReader';
export const JOB_CATCH_UP_RELOAD='Reload the game before opening or syncing earlier-job training.';
export const hasJobCatchUp=state=>ownedRoster(state).some(c=>Object.hasOwn(c??{},'jobCatchUp'));

// Keep the same fixed-width rt-card-v family as v6/v7/v8. Older Workers
// reject unknown generations in their atomic write/delete predicates, even
// when the caller already knows the exact checkpoint. Never alias plain v9.
export const CATCH_UP_RANK_PREFIX='rt-card-vR:';
export const CATCH_UP_GEAR_PREFIX='rt-card-vG:';
export const CATCH_UP_FIELD_PREFIX='rt-card-vF:';
export const CATCH_UP_ENVELOPE_VERSION=2;
