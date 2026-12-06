export const NEW_CARD_CATALOG_IDS=Object.freeze(['baphomet','drake','eremesMvp','gloomUnderNight','ifrit','thanatos']);
export const isNewCatalogCard=id=>NEW_CARD_CATALOG_IDS.includes(id);
const keyed=record=>!!record&&typeof record==='object'&&Object.keys(record).some(isNewCatalogCard);
const legacySocketed=record=>!!record&&typeof record==='object'&&Object.keys(record).some(key=>isNewCatalogCard(key.split('/')[1]));
const equipment=item=>Array.isArray(item?.cards)&&item.cards.some(isNewCatalogCard);
export function hasNewCatalogCards(state) {
  const stock=state?.inventory, album=stock?.cardAlbum;
  return keyed(stock?.cards)||keyed(stock?.rankedCards)||keyed(state?.collection?.cards)
    ||legacySocketed(stock?.socketed)||legacySocketed(stock?.rankedSocketed)||keyed(album?.deposits)
    ||Object.values(album?.decks||{}).some(keyed)
    ||(Array.isArray(stock?.gearItems)&&stock.gearItems.some(equipment))
    ||(Array.isArray(state?.characters)&&state.characters.some(unit=>isNewCatalogCard(unit?.card)||Object.values(unit?.gear||{}).some(equipment)));
}
