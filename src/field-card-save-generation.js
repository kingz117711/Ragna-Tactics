import {CATCH_UP_FIELD_PREFIX} from './job-catch-up-protocol.js';
import {TAVERN_ROW_PREFIX} from './tavern-save-protocol.js';
// Prototype: a writer may retain a negotiated newer row, but never
// create one merely because the caller asks for a newer reader.
export const FIELD_CARD_ROW_PREFIX = 'rt-card-v8:';
export const hasFieldCardPrefix = raw => typeof raw === 'string' && (raw.startsWith(FIELD_CARD_ROW_PREFIX)||raw.startsWith(CATCH_UP_FIELD_PREFIX)||raw.startsWith(TAVERN_ROW_PREFIX));
export function retainFieldCardGeneration(raw, fallback) {
  // A Tavern row advertises every generation it carries; never rewrite it
  // back to a plain field, gear or rank marker.
  if (typeof raw === 'string' && raw.startsWith(TAVERN_ROW_PREFIX)) return TAVERN_ROW_PREFIX;
  return hasFieldCardPrefix(raw) ? FIELD_CARD_ROW_PREFIX : fallback;
}
