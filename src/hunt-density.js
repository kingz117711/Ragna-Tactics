// Additional small packs on broad maps with observed quiet stretches.
// "trail" is near, but not on top of, the entrance. Integer values refer to
// the existing hunt pocket, and preserve all original monster assignments.
export const EXTRA_HUNT_PACKS=Object.freeze({
  'meadow-west':[0,1],
  forest:['trail',0],
  'orc-village':[0],
  'juno-field':[0],
  'orc-altar':['trail',0],
});


// Reviewed on the imported 3.6-scale floor: three four-monster groups and
// individual roamers along all three pocket-to-pocket routes. Append slots
// rather than moving the first pass's saved monsters.
export const DENSITY_TRIAL=Object.freeze({
  'meadow-west': {
    packs: [
      [[-86.34, 89.9], [-90.4, 88.81], [-85.25, 93.96], [-89.31, 92.87]],
      [[-89.83, -96.1], [-93.89, -97.19], [-85.77, -97.19], [-88.74, -92.04]],
      [[95.02, 10.03], [99.08, 11.12], [90.96, 8.94], [96.11, 5.97]],
    ],
    roam: [[-83.91, 25.35], [-27.08, 69.49], [46.7, 47.22], [-4.85, 5.87], [-51.03, -43.51], [-61.63, -86.87], [-29.76, -66.18], [-19.59, -24.14], [18.16, -9.24], [61.3, -2.8], [82.97, 65.48], [17.9, 68.54], [-47.26, 65.26], [-99.72, 30.66]],
  },
  'orc-village': {
    packs: [
      [[-79.12, 77.55], [-75.06, 78.64], [-83.18, 78.64], [-78.03, 73.49]],
      [[-97.27, -120.03], [-93.21, -118.94], [-98.36, -115.97], [-101.33, -121.12]],
      [[109.34, -2.88], [113.4, -1.79], [105.28, -1.79], [108.25, -6.94]],
    ],
    roam: [[-93.98, 37.07], [-98.92, 4.65], [-99.72, -26.57], [-100.52, -57.79], [-107.26, -85.74], [-74.22, -96.66], [-47.79, -71.34], [-8.03, -61.17], [27.1, -41.74], [63.63, -20.9], [59.34, -5.66], [21.33, -8.44], [-13.73, -16.36], [-44.32, -27.34], [-70.12, -6.88], [-82.27, 27.02]],
  },
});

export const huntSlotCount=id=>{
  const trial=DENSITY_TRIAL[id];
  return (EXTRA_HUNT_PACKS[id]?.length??0)*2+
    (trial ? trial.packs.flat().length+trial.roam.length : 0);
};
export const mapMonsterLimit=id=>DENSITY_TRIAL[id] ? 70 : 40;
export function isDensityRoamer(id,slot){
  const trial=DENSITY_TRIAL[id];
  return Boolean(trial && slot >= huntSlotCount(id)-trial.roam.length && slot < huntSlotCount(id));
}
