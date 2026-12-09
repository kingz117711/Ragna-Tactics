// Tactics signatures for gear already obtainable in the existing reward pools.
// Bonuses are intrinsic to matching equipped pieces, never enchant rolls.
// Same original item ID and sprite; these overrides are game balance, not
// changes to the imported Ragnarok catalog.
export const BOSS_GEAR_BALANCE=Object.freeze({
  jormungand_2020:Object.freeze({matk:310,slots:1}),
});

export const BOSS_GEAR_SETS = [
  {id:'mvp_orclord_bulwark',name:'Warlord’s Bulwark',boss:'orcLord',
    items:['2364','2115'],slots:['armor','shield'],bonus:{defPct:10,hpPct:8}},
  {id:'mvp_darklord_deathguard',name:'Dreadguard',boss:'darkLord',
    items:['2177','2375'],slots:['shield','armor'],bonus:{defPct:14,hpPct:10}},
  {id:'mvp_detale_spellscale',name:'Spellscale',boss:'detardeurus',
    items:['2020','2527'],slots:['weapon','garment'],bonus:{matkPct:18,magicDamagePct:38}},
];
