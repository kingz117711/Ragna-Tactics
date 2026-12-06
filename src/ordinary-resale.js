// Leave inexpensive gear and curated set pieces alone. Reduce only the
// high part of an ordinary gear's existing resale, retaining its value ladder.
export function ordinaryResalePrice(currentPrice,isCuratedSet){
  if(isCuratedSet||currentPrice<=5000)return currentPrice;
  return 5000+Math.floor((currentPrice-5000)*.35);
}
