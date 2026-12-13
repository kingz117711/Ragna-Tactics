import {ownedRoster} from './tavern-save-protocol.js';
// This transport capability indicates a client can preserve ranked cards, album and deck progress.
export const CARD_SAVE_PROTOCOL = 1;
export const isCardSaveMutation = type => type === 'card-upgrade' || (typeof type === 'string' && type.startsWith('album-'));

const hasEntries = value => !!value && typeof value === 'object' && Object.keys(value).length > 0;
const hasRank = gear => Array.isArray(gear?.cardStars) && gear.cardStars.some(stars => stars > 0);

export function hasProtectedCardProgress(state) {
  const stock = state?.inventory;
  if (hasEntries(stock?.rankedCards) || hasEntries(stock?.rankedSocketed)
    || hasEntries(stock?.cardAlbum?.deposits) || hasEntries(stock?.cardAlbum?.decks)) return true;
  if (Array.isArray(stock?.gearItems) && stock.gearItems.some(hasRank)) return true;
  if (Array.isArray(state?.parties) && state.parties.some(party => party?.cardDeck != null)) return true;
  return ownedRoster(state).some(unit =>
    unit?.cardStars > 0 || Object.values(unit?.gear || {}).some(hasRank));
}
