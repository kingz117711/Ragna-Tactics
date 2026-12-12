// Reader capability is deliberately separate from the simulation so account
// transport can negotiate a protected save without initializing game logic.
export const JOB_CATCH_UP_READER='jobCatchUpReader';
export const JOB_CATCH_UP_RELOAD='Reload the game before opening or syncing earlier-job training.';
export const hasJobCatchUp=state=>Array.isArray(state?.characters)&&state.characters.some(c=>Object.hasOwn(c??{},'jobCatchUp'));
