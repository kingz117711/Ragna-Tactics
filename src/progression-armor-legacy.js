// Generator-safe legacy progression armor/set definitions. This module must
// not import progression-gear.json so the generator can bootstrap from scratch.
// Ragna Tactics-exclusive rewards use existing art and stable save IDs.
const tiers = [
  { level:90, prefix:'Vanguard', cost:9000, defense:0, bonus:0 },
  { level:115, prefix:'Veteran', cost:14000, defense:5, bonus:1 },
  { level:140, prefix:'Exalted', cost:21000, defense:10, bonus:2 },
];

export const roles = {
  strike: { name:'Ironwind', pieces:['Jacket','Mantle','Greaves'], icons:[[2319,2529,2425],[15353,20734,22079],[15278,480439,22078]], def:[32,12,11],
    stats:i=>[{str:2+i}, {agi:2+i}, {dex:2+i}], bonus:i=>({atkPct:[22,24,22][i], crit:[10,10,12][i]}) },
  critical: { name:'Fangstrike', pieces:['Jackcoat','Shroud','Treads'],
    icons:[[2359,19046,2434],[15047,2589,470123],[15037,20735,470170]], def:[29,12,10],
    stats:i=>[{vit:2+i}, {agi:2+i}, {sp:12+6*i}], bonus:i=>({critDamagePct:[55,55,60][i]}) },
  ranged: { name:'Farstrider', pieces:['Tunic','Mantle','Boots'],
    icons:[[2337,2528,2424],[15354,2576,22080],[450004,20863,470263]], def:[27,13,10],
    stats:i=>[{dex:3+i}, {agi:2+i}, {sp:12+6*i}], bonus:i=>({atkPct:[23,22,21][i], speed:[10,12,14][i]}) },
  arcane: { name:'Spellweave', pieces:['Robe','Mantle','Shoes'], icons:[[2370,2535,2403],[2374,20704,22081],[15279,20728,22012]], def:[26,11,9],
    stats:i=>[{int:3+i}, {sp:16+10*i}, {dex:2+i}], bonus:i=>({matkPct:[23,23,25][i], spPct:[10,12,14][i]}) },
  guard: { name:'Stoneward', pieces:['Plate','Cloak','Sabatons'], icons:[[2317,2503,2429],[15002,2520,2419],[450001,480365,470248]], def:[54,17,15],
    stats:i=>[{hp:60+30*i}, {mdef:4+i}, {vit:2+i}], bonus:i=>({hpPct:[30,30,29][i], defPct:[16,19,20][i]}) },
  support: { name:'Dawnkeeper', pieces:['Vestments','Cloak','Sandals'], icons:[[2327,2521,2420],[2365,2524,2439],[15012,480333,2450]], def:[30,12,10],
    stats:i=>[{sp:25+10*i}, {mdef:6+i}, {vit:2+i}], bonus:i=>({healPct:[55,50,55][i], spRegen:[45,40,45][i]}) },
};

export const accessoryRoles = {
  quickstep:{ name:'Quickstep', icons:[[2795,2603],[490122,490091],[490090,2605]],
    stats:i=>[{agi:2+i},{dex:1+i}], bonus:i=>({speed:[6,9,12][i]}) },
  keenstrike:{ name:'Keenstrike', icons:[[2616,28536],[2945,2608],[28523,28514]],
    stats:i=>[{vit:2+i},{mdef:2+i}], bonus:i=>({crit:[6,9,12][i],skillCritPct:[6,9,12][i],critDamagePct:[2,3,4][i]}) },
  spellburst:{ name:'Spellburst', icons:[[2794,2602],[28377,2607],[490124,490246]],
    stats:i=>[{mdef:2+i},{sp:10+5*i}], bonus:i=>({magicDamagePct:[8,11,15][i]}) },
  ironward:{ name:'Ironward', icons:[[2616,2608],[2949,2936],[490397,28514]],
    stats:i=>[{vit:2+i},{mdef:2+i}], bonus:i=>({hpPct:[5,8,11][i],defPct:[5,8,11][i]}) },
  mercywell:{ name:'Mercywell', icons:[[2794,2603],[2605,490091],[490124,490246]],
    stats:i=>[{int:1+i},{sp:8+4*i}], bonus:i=>({healPct:[5,8,10][i],spRegen:[3,4,5][i]}) },
};
const accessorySlots = ['accessory1','accessory2'];
const accessoryPieces = ['Ring','Pendant'];
const slots = ['armor','garment','footwear'];
export const footwearWalk={strike:[10,17,25],critical:[14,22,32],ranged:[20,32,45],arcane:[8,14,22],guard:[6,10,16],support:[10,16,24]};
export const PROGRESSION_ARMOR_ITEMS = {};
export const PROGRESSION_ARMOR_SHOP = [];
export const PROGRESSION_SETS = [];
export const PROGRESSION_ACCESSORY_SETS = [];
for (const tier of tiers) {
  const { level, prefix, cost, defense, bonus:i } = tier;
  const common = { equipLevel:level, armorLevel:1, weight:35, refineable:true, slots:1 };
  for (const [role, def] of Object.entries(roles)) {
    const id = `progression_${level}_${role}`, name = `${prefix} ${def.name}`;
    const items = slots.map((slot, j) => {
      const key = `${id}_${slot}`;
      PROGRESSION_ARMOR_ITEMS[key] = { ...common, slot, kind:slot, name:`${name} ${def.pieces[j]}`,
        iconRoId:def.icons[i][j], setPieceId:key, progressionPrice:cost, buy:cost,
        def:def.def[j] + (j === 0 ? defense : Math.floor(defense * 0.6)), ...def.stats(i)[j],
        ...(slot==='footwear'?{walkSpeedPct:footwearWalk[role][i]}:{}) };
      return key;
    });
    PROGRESSION_SETS.push({ id, name, items, slots, bonus:def.bonus(i), progression:true,
      requires:[{ on:'BaseLevel', op:'>=', value:level }] });
  }
  // Separate keys require both pieces, never two copies or a mismatched tier.
  for (const [role, def] of Object.entries(accessoryRoles)) {
    const id = `progression_${level}_${role}`, name = `${prefix} ${def.name}`;
    const items = accessorySlots.map((slot,j) => {
      const piece = accessoryPieces[j], key = `${id}_${piece.toLowerCase()}`;
      PROGRESSION_ARMOR_ITEMS[key] = { ...common, slot, kind:piece, name:`${name} ${piece}`,
        iconRoId:def.icons[i][j], setPieceId:key, progressionPrice:cost, buy:cost,
        refineable:false, weight:10, ...def.stats(i)[j] };
      return key;
    });
    const pair = {id, name, items, slots:accessorySlots, bonus:def.bonus(i), progression:true, accessoryPair:true,
      requires:[{on:'BaseLevel',op:'>=',value:level}]};
    PROGRESSION_ACCESSORY_SETS.push(pair);
    PROGRESSION_SETS.push(pair);
  }
  // Outside the set so a second weapon style never needs to sacrifice the bonus.
  for (const [key, item] of Object.entries({
    shield:{ name:'Bulwark', slot:'shield', iconRoId:[2115,2168,460027][i], def:35+defense, mdef:3+i },
    helm:{ name:'Field Helm', slot:'head', iconRoId:[2228,5757,400075][i], def:12+defense, vit:2+i },
    circlet:{ name:'Channeling Circlet', slot:'head', iconRoId:[2230,5268,5897][i], def:8+defense, int:2+i },
    signet:{ name:'Striking Signet', slot:'accessory1', iconRoId:[2616,2945,490397][i], str:2+i, dex:1+i },
    brooch:{ name:'Channeling Brooch', slot:'accessory1', iconRoId:[2605,2794,28377][i], int:2+i, sp:10+5*i },
    rosary:{ name:'Warding Rosary', slot:'accessory1', iconRoId:[2608,2936,28514][i], vit:2+i, mdef:2+i },
  })) {
    PROGRESSION_ARMOR_ITEMS[`progression_${level}_${key}`] = {
      ...common, ...item, name:`${prefix} ${item.name}`, kind:item.slot,
      progressionPrice:cost, buy:cost, refineable:item.slot !== 'accessory1',
    };
  }
}
