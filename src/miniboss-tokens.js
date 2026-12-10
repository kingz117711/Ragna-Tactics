// Field miniboss and field MVP token exchange.
//
// The rule this replaces was one flat price (20 tokens) for four armaments, on
// any field with a miniboss. That had three problems the roadmap called out:
//
//   1. It was not practical. Only 34 of 77 non-boss fields contain a miniboss at
//      all, one token drops per miniboss kill, and a miniboss respawns on a
//      22-30s timer. The first armament was a few minutes of farming, but the
//      *same* price bought a late-game relic, so price carried no information.
//   2. It ignored where the tokens came from. A meadow token and an Abyss Lake
//      token were interchangeable, which made the whole regional structure and
//      the MVP token inheritance meaningless.
//   3. It could not express the MVP inheritance honestly: Eddga pays forest-ridge
//      tokens, but those tokens are worth more than a Poring-field token, and
//      nothing about the old table said so.
//
// The model below keeps the save format (a per-field integer count) and makes
// the price a pure function of the field's own difficulty band, so old saves and
// old tokens keep working unchanged.

// Bands are keyed on the field's recommended level range. A field with no
// declared levels is placed in the first band rather than given a free ride.
export const TOKEN_TIERS = Object.freeze([
  Object.freeze({ id: 'early', label: 'Early field', minLevel: 0, price: 12,
    items: Object.freeze([]) }),
  Object.freeze({ id: 'mid', label: 'Mid field', minLevel: 31, price: 20,
    items: Object.freeze(['dune', 'reliquary']) }),
  Object.freeze({ id: 'late', label: 'Late field', minLevel: 71, price: 34,
    items: Object.freeze(['dune', 'reliquary']) }),
  Object.freeze({ id: 'endgame', label: 'Endgame field', minLevel: 111, price: 52,
    items: Object.freeze(['reliquary']) }),
]);

// MVP encounters pay their inherited field's tokens in a batch, so the reward is
// worth reading rather than a trickle. One token still equals one miniboss kill
// in value; an MVP simply pays a batch of them, which is why its price is not
// separate from the band it lands in.
export const MVP_TOKEN_BATCH = 20;

// A field's level range lives in three possible places depending on how old the
// map is: `MAPS[id].levels` on expansion maps, the atlas destination on legacy
// fields, and `tier` text as a last resort. Resolving all three here keeps the
// pricing honest for the 34 miniboss fields that never declared `levels`.
export const TOKEN_LEVEL_SOURCES = { resolver: null };

// data.js owns the level ranges and installs the lookup here, so this module can
// price a field without importing the map table (and without a cycle).
export function setTokenLevelResolver(resolver) {
  TOKEN_LEVEL_SOURCES.resolver = resolver;
}

function levelsOf(input) {
  if (Array.isArray(input)) return input;
  if (typeof input === 'string') return TOKEN_LEVEL_SOURCES.resolver ? TOKEN_LEVEL_SOURCES.resolver(input) : [];
  // A map definition was passed instead of its id or its levels.
  if (!input || typeof input !== 'object') return [];
  return input.levels || (TOKEN_LEVEL_SOURCES.resolver ? TOKEN_LEVEL_SOURCES.resolver(input.id) : []);
}

// Resolve the band a field sits in from its own data, never from a map id list,
// so a newly placed field is priced correctly without editing this table.
export function tokenTierFor(levels) {
  levels = levelsOf(levels);
  const high = Array.isArray(levels) && levels.length ? Math.max(...levels) : 0;
  let chosen = TOKEN_TIERS[0];
  for (const tier of TOKEN_TIERS) if (high >= tier.minLevel) chosen = tier;
  return chosen;
}

// The exchange table for one field. Pass a map id; a levels array is accepted
// for tests that want to price a band directly.
export function tokenExchangeFor(field) {
  const tier = tokenTierFor(field);
  return { tier: tier.id, label: tier.label, price: tier.price,
    items: tier.items.map(key => ({ key, price: tier.price })) };
}

// Validate one exchange request without touching the save. Returns an error
// string or null, mirroring every other `command()` guard.
export function tokenExchangeError(field, held, itemKey) {
  const table = tokenExchangeFor(field);
  const entry = table.items.find(option => option.key === itemKey);
  if (!entry) return `That armament is not sold in the ${table.label.toLowerCase()} band.`;
  if (!Number.isFinite(held) || held < entry.price) return `Gather ${entry.price} tokens from this field.`;
  return null;
}

// What the player can afford right now, used by the Vault to explain the board
// instead of showing four permanently disabled buttons.
export function tokenExchangeBoard(field, held) {
  const table = tokenExchangeFor(field);
  const count = Number.isFinite(held) ? Math.max(0, Math.trunc(held)) : 0;
  return {
    ...table,
    held: count,
    affordable: table.items.filter(option => count >= option.price).map(option => option.key),
    // Kills still needed for the cheapest option, so the UI can say "3 more".
    missing: table.items.length ? Math.max(0, Math.min(...table.items.map(option => option.price)) - count) : null,
  };
}
