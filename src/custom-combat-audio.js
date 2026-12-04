import catalog from './custom-combat-audio.json' with {type:'json'};

// Only Ragna Tactics authored skills use this catalog. Never count these as
// original Ragnarok Online playback or use them for uncertain native routes.
export const customCombatAudioCatalog = Object.freeze(catalog);
export const customCombatAudioFiles = Object.freeze(
  Object.values(catalog).flatMap(route => route.samples.map(sample => sample.file)),
);
