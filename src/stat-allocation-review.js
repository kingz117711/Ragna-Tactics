import { attributeCapForLevel } from './advanced-stat-caps.js';
import { ATTRIBUTES } from './data.js';
import { autoAllocationPlan, availablePoints, statAllocationFocus, statRangeCost } from './sim.js';

// Build exactly the same single allocation that the Stats pane would commit.
// Points staged manually stay first; opening or dismissing a review changes nobody.
export function statAllocationReview(c, draft = {}) {
  if (!c || c.status === 'down') return null;
  if (Object.keys(draft).some(id => !Object.hasOwn(ATTRIBUTES, id))) return null;
  const planned = { ...c.attributes }, attrs = Object.keys(ATTRIBUTES);
  const current = attrs.map(id => planned[id] || 0);
  const manual = attrs.map(id => draft[id] ?? 0);
  if (manual.some((n, i) => !Number.isSafeInteger(n) || n < 0 || (n > 0 && n + current[i] > attributeCapForLevel(c.level)))) return null;
  const available = availablePoints(c);
  for (const [i, id] of attrs.entries()) planned[id] = current[i] + manual[i];
  const postDraft = availablePoints({ ...c, attributes: planned });
  if (postDraft < 0) return null;
  const auto = autoAllocationPlan({ ...c, attributes: planned }, postDraft);
  if (!Object.keys(auto).length && !manual.some(Boolean)) return null;
  const points = {}, rows = [];
  for (const [i, id] of attrs.entries()) {
    const automatic = auto[id] ?? 0, added = manual[i] + automatic;
    if (!added) continue;
    points[id] = added;
    rows.push({ id, before: current[i] + 1, after: current[i] + added + 1, manual: manual[i], automatic, cost: statRangeCost(current[i], added) });
  }
  const cost = rows.reduce((n, row) => n + row.cost, 0);
  const focus = statAllocationFocus(c);
  const key = JSON.stringify([c.id, c.job, c.buildId, c.skillTrainingPreset, focus.key, c.level, available, current, manual, points]);
  return { key, points, rows, cost, available, remaining: available - cost, buildName: focus.buildName, priorities: focus.priorities };
}
