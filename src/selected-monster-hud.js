import { AFFINITIES, MONSTERS, affinityMultiplier, monsterLabel, monsterMaxHp } from './data.js';

// Keep the selection scoped to the field and discard it on death, before an
// encounter reuses its spawn ID for the next monster.
export function selectedMonsterDetails(selection, mapId, field) {
  if (!selection || selection.mapId !== mapId) return null;
  const mob = field?.monsters?.find(m => m.id === selection.id && m.hp > 0);
  if (!mob || !MONSTERS[mob.kind]) return null;
  const maxHp = monsterMaxHp(mob);
  return { mob, label: monsterLabel(mob), hp: Math.max(0, mob.hp), maxHp,
    percent: Math.max(0, Math.min(100, mob.hp / maxHp * 100)),
    element: AFFINITIES[mob.kind] || 'neutral',
    weaknesses: ['fire','water','wind','earth','holy','poison','ghost'].filter(element=>affinityMultiplier(element,mob.kind)>1) };
}

// Prefer the selected adventurer, then another fighting party member on this map.
export function displayedMonsterSelection(manual, mapId, field, characters, selectedIds) {
  const present = characters.filter(c => c.mapId === mapId && c.hp > 0 && c.targetId);
  present.sort((a,b)=>Number(selectedIds.has(b.id))-Number(selectedIds.has(a.id)));
  for (const unit of present) {
    const target = {mapId, id:unit.targetId};
    if (selectedMonsterDetails(target,mapId,field)) return target;
  }
  return selectedMonsterDetails(manual,mapId,field) ? manual : null;
}
