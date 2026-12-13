import {CATCH_UP_FIELD_PREFIX} from './job-catch-up-protocol.js';
import {unwrapTavernRow} from './tavern-save-protocol.js';
// Prototype: a writer may retain a negotiated newer row, but never
// create one merely because the caller asks for a newer reader.
export const FIELD_CARD_ROW_PREFIX = 'rt-card-v8:';
export const hasFieldCardPrefix = raw => typeof raw === 'string' && (unwrapTavernRow(raw).startsWith(FIELD_CARD_ROW_PREFIX)||unwrapTavernRow(raw).startsWith(CATCH_UP_FIELD_PREFIX));
export function retainFieldCardGeneration(raw, fallback) {
  return hasFieldCardPrefix(raw) ? FIELD_CARD_ROW_PREFIX : fallback;
}
