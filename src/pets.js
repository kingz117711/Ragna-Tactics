// Pet data shared by the sim and the UI. Pets are tamed field monsters, so every
// pet uses a native monster sprite; no new art is needed. This module is DOM-free.

export const PET_GRADES = ['common', 'rare', 'epic', 'legendary'];

// Flat character bonuses while a pet is equipped. Higher grades are stronger.
export const PET_GRADE_INFO = {
  common: { name: 'Common', atk: 2, def: 1, hp: 20 },
  rare: { name: 'Rare', atk: 5, def: 2, hp: 60 },
  epic: { name: 'Epic', atk: 10, def: 4, hp: 140 },
  legendary: { name: 'Legendary', atk: 20, def: 8, hp: 300 },
};

// Percent chance that an egg of one grade hatches into a pet of each grade.
export const EGG_HATCH = {
  common: { common: 80, rare: 18, epic: 2 },
  rare: { common: 50, rare: 40, epic: 9, legendary: 1 },
  epic: { rare: 50, epic: 40, legendary: 10 },
  legendary: { epic: 50, legendary: 50 },
};

// Chance per kill that an egg drops. Field kills are common, bosses are the only
// real source of higher grades, and legendary eggs come only from Phreeoni.
export const EGG_DROPS = {
  field: { common: 0.012, rare: 0.001 },
  baphomet: { rare: 0.3, epic: 0.05 },
  phreeoni: { epic: 0.2, legendary: 0.02 },
};

// Non-boss monsters that can be tamed into pets.
export const PET_SPECIES = ['poring', 'fabre', 'willow', 'peco', 'scorpion', 'zombie', 'skeleton'];

// Merging three pets of one grade gives one pet of the next grade. Legendary cannot merge.
export const PET_MERGE_COUNT = 3;
export function nextPetGrade(grade) {
  const index = PET_GRADES.indexOf(grade);
  return index >= 0 && index < PET_GRADES.length - 1 ? PET_GRADES[index + 1] : null;
}

// Bonus a character gets from their equipped pet, or zeros when none is equipped.
export function petBonus(pet) {
  const info = pet && PET_GRADE_INFO[pet.grade];
  return info ? { atk: info.atk, def: info.def, hp: info.hp } : { atk: 0, def: 0, hp: 0 };
}
