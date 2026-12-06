export const CATALOG_V2_MVP_CARDS=Object.freeze({
  baphomet:[4147,'Baphomet','Weapon'],
  drake:[4137,'Drake','Weapon'],
  eremesMvp:[4359,'Assassin Cross Eremes','Garment'],
  gloomUnderNight:[4408,'Gloom Under Night','Armor'],
  ifrit:[4430,'Ifrit','Accessory'],
  thanatos:[4399,'Memory of Thanatos','Weapon'],
});
const activeStates=new WeakSet();
export function setCatalogV2Rewards(state,enabled){
 if(!state)return;
 if(enabled===true)activeStates.add(state);
 else activeStates.delete(state);
}
export const catalogV2RewardsEnabled=state=>activeStates.has(state);
