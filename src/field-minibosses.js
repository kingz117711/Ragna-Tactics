// Replacement encounters for five MVP lookalikes. These are original named
// variants using existing RO monster art, not claims that they are official RO
// miniboss species. Values are provisional and intentionally authored per fight.
// `previous` also drives the one-time legacy save migration. Each replacement
// retains its predecessor's trophy material so legacy farms do not disappear.
export const FIELD_MINIBOSS_REPLACEMENTS = {
  'sunken-captain': {
    previous: 'drake', kind: 'corsairSpecter',
    monster: { name:'Corsair Specter', sprite:'1179', level:30, miniBoss:true,
      material:'Corsair Sabre', hp:1420, atk:47, def:7, exp:800, jobExp:500, zeny:185,
      speed:2.15, range:2.4, interval:1.7 }, element:'ghost',
  },
  'glast-churchyard': {
    previous: 'darkLord', kind: 'churchyardWraith',
    monster: { name:'Churchyard Wraith', sprite:'draugr', level:95, miniBoss:true,
      material:'Dark Crown Fragment', hp:5700, atk:128, def:25, exp:5200, jobExp:2750, zeny:570,
      speed:1.6, range:2.5, interval:1.8 }, element:'undead',
  },
  'thor-volcano': {
    previous: 'ifrit', kind: 'volcanoSalamander',
    monster: { name:'Volcano Salamander', sprite:'1831', level:115, miniBoss:true,
      material:'Fire Spirit Ring', hp:8100, atk:164, def:34, exp:7500, jobExp:3900, zeny:720,
      speed:2.0, range:2.5, interval:1.85 }, element:'fire',
  },
  'rachel-inner': {
    previous: 'gloomUnderNight', kind: 'chancelSentinel',
    monster: { name:'Chancel Sentinel', sprite:'1700', level:126, miniBoss:true,
      material:'Will of Red Darkness', hp:9150, atk:175, def:38, exp:8650, jobExp:4400, zeny:780,
      speed:1.8, range:2.6, interval:1.9 }, element:'neutral',
  },
};

// Variants retired because the field's real MVP now owns that map. They are not
// placed anywhere, but the species definition is retained so a save that still
// holds one (a living instance, a collection entry, a socketed card, a trophy
// count or a legacy auto-target setting) keeps validating instead of being
// rejected or silently rewritten. `mapId` records where they used to live, and
// `tokenOwner` records which encounter inherits that field's token opportunity.
export const RETIRED_FIELD_MINIBOSSES = {
  'forest-ridge': {
    previous: 'eddgaBoss', kind: 'foothillBigfoot', mapId: 'forest-ridge', tokenOwner: 'eddga',
    monster: { name:'Foothill Bigfoot', sprite:'1060', level:14, miniBoss:true,
      material:'Tiger_Skin', hp:740, atk:27, def:6, exp:240, jobExp:160, zeny:90,
      speed:1.8, range:1.9, interval:1.9 }, element:'earth',
  },
};
