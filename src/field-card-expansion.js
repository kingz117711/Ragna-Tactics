import roster from './field-card-roster.json' with { type:'json' };
const staged = new Set(roster.cards.filter(card=>card.staged===true).map(card=>card.id));
const rows = [
 ['poring',4001,'Poring','포링','Armor',{luk:1},'+1 LUK'],
 ['fabre',4002,'Fabre','파브르','Weapon',{vit:1,hp:12},'+1 VIT · +12 Max HP'],
 ['drops',4004,'Drops','드롭프스','Weapon',{dex:1,hitScore:3,hitChance:.004},'+1 DEX · +3 HIT score · up to +0.4 percentage points hit chance'],
 ['willow',4010,'Willow','윌로우','Headgear',{sp:16},'+16 Max SP'],
 ['thiefBug',4016,'Thief Bug','도둑벌레','Armor',{agi:1},'+1 AGI'],
 ['savageBabe',4017,'Savage Babe','새비지베베','Weapon',{atk:2,crit:.005},'+2 ATK · +0.5 percentage points crit chance'],
 ['rocker',4021,'Rocker','로커','Armor',{dex:1,atk:2},'+1 DEX · +2 ATK'],
 ['spore',4022,'Spore','스포아','Accessory',{vit:2},'+2 VIT'],
 ['tarou',4028,'Tarou','타로우','Accessory',{str:2},'+2 STR'],
 ['poporing',4033,'Poporing','포포링','Accessory',{sp:6,spRegen:.08},'+6 Max SP · +0.08 SP recovered per second on field'],
 ['zombie',4038,'Zombie','좀비','Footgear',{hpRegen:.12},'+0.12 HP recovered per second below the field recovery cap'],
 ['smokie',4044,'Smokie','스모키','Accessory',{flee:.012},'Up to +1.2 percentage points dodge chance'],
 ['martin',4046,'Martin','마르틴','Headgear',{def:2},'+2 DEF'],
 ['elderWillow',4052,'Elder Willow','엘더윌로우','Headgear',{int:1},'+1 INT'],
 ['bigfoot',4074,'Bigfoot','빅풋','Shield',{def:1,hp:16},'+1 DEF · +16 Max HP'],
 ['skeletonWorker',4092,'Skeleton Worker','스켈워커','Weapon',{atk:4},'+4 ATK'],
 ['marse',4095,'Marse','마르스','Garment',{mdef:2,sp:6},'+2 MDEF · +6 Max SP'],
 ['dokebi',4098,'Dokebi','도깨비','Armor',{mdef:3},'+3 MDEF'],
];
for (const card of roster.cards) {
  const name = card.cardName.replace(/ Card$/,'');
  const slotLabel = card.nativeSlot.map(slot=>slot.replace(/_/g,' ')).join(' / ') || 'Equipment';
  rows.push([card.id,card.roItemId,name,null,slotLabel,card.effect,card.effectText]);
}
export const CARD_DROP_CHANCE = Object.freeze({normal:.001,elite:.015,miniboss:.01,mvp:.01});
// Tune per card ID after resolving monster aliases. The class of the enemy
// still matters: these tiers only touch normal and elite field mobs.
const chase = ['abysmalKnight','raydric','cecil','kathryne','chungE','sedora','sidewinder','salamander'];
const build = ['peco','skeleton','sohee','obeaune','harpy','phendark','fireImp','siroma'];
export const FIELD_CARD_RARITY = Object.freeze(Object.fromEntries([
  ...chase.map(id=>[id,'chase']), ...build.map(id=>[id,'build']),
]));
export const FIELD_CARD_RATES = Object.freeze({
  chase:Object.freeze({normal:.00004,elite:.0005}),
  build:Object.freeze({normal:.0005,elite:.006}),
});
export function encounterCardRate({cardId,isElite=false,isMiniBoss=false,isFieldMvp=false,isDedicatedBoss=false}={}) {
  if (isFieldMvp || isDedicatedBoss) return CARD_DROP_CHANCE.mvp;
  if (isMiniBoss) return CARD_DROP_CHANCE.miniboss;
  const kind=isElite?'elite':'normal';
  const tier=Object.hasOwn(FIELD_CARD_RARITY,cardId)?FIELD_CARD_RARITY[cardId]:null;
  return tier?FIELD_CARD_RATES[tier][kind]:CARD_DROP_CHANCE[kind];
}
export function fieldCardDropOdds({cardId,isMvp=false,isMiniBoss=false,hasElite=false}={}) {
  const fmt = flags => `${Number((100*encounterCardRate({cardId,...flags})).toFixed(3))}%`;
  if(isMvp)return `${fmt({isFieldMvp:true})} on eligible defeats`;
  if(isMiniBoss)return `${fmt({isMiniBoss:true})} per miniboss defeat`;
  return `${fmt({})} per normal defeat`+(hasElite?` · ${fmt({isElite:true})} per elite defeat`:'');
}
export const FIELD_CARD_ALIASES = Object.freeze(roster.aliases);
export const cardForMonster = id => id==='eddgaBoss' ? 'eddga' : Object.hasOwn(FIELD_CARD_ALIASES,id) ? FIELD_CARD_ALIASES[id] : id;
export const FIELD_CARDS = Object.freeze(Object.fromEntries(rows.map(([id,roId,label,,slotLabel])=>[id,Object.freeze({name:label+' Card',roId,art:'/assets/card-art/'+id+'.png',icon:'/assets/card-art/card-icon.png',slotLabel,...(staged.has(id)?{staged:true}:{}),description:'Field card',atk:0,def:0})])));
export const FIELD_CARD_SIGNATURES = Object.freeze(Object.fromEntries(rows.map(([id,,,,,value,description])=>[id,Object.freeze({...value,description})])));
export const FIELD_CARD_SOURCES = Object.freeze(Object.fromEntries(rows.filter(row=>row[3]).map(([id,roId,label,korean])=>[id,{roId,ko:korean+'카드.bmp',dir:'cardbmp',name:label+' Card'}])));
export function fieldCardDropRoll(seed, monsterId) {
  let mixed=Math.imul((seed ^ Number(monsterId.slice(1)))>>>0,0x85ebca6b);
  mixed=Math.imul(mixed^(mixed>>>13),0xc2b2ae35);
  return ((mixed^(mixed>>>16))>>>0)/4294967296;
}
