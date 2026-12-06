// Advice, not simulation configuration. This list is intentionally small:
// a missing note does not mean that a field is unrewarding or unavailable.
const guide=(label,tip,keywords)=>Object.freeze({label,tip,keywords});
const routes=Object.freeze({
  forest:guide('Early leveling',
    'Try this early route with a melee build. Willows drop Resin.',
    'early xp exp experience melee resin willow'),
  'sphinx-hall':guide('Mid-level EXP',
    'An alternative to Pyramid card hunts. Target Whisper for Fabric or Mummy for Rotten Bandage.',
    'mid xp exp experience fabric whisper mummy rotten bandage'),
  'pyramid-1f':guide('Card hunt',
    'Hunt Skeleton for its card and Skel-Bone. Familiar is another card source on this floor.',
    'card cards skeleton card familiar card skel-bone bat tooth'),
  'rachel-sanctuary':guide('Steadier late farming',
    'If Nave costs too much healing, try the Cloister. Hunt Wraith for Fabric.',
    'safe late materials fabric wraith ranged rachel nave hp potions'),
  'forest-bamboo':guide('Material hunt',
    'For Raccoon Leaf, move to Elder Hollow and set Auto-battle to Smokie. Hunt Woodie when you need Wooden Gnarl.',
    'raccoon leaf elder hollow smokie woodie wooden gnarl early materials'),
});
export const atlasRouteGuide=mapId=>Object.hasOwn(routes,mapId)?routes[mapId]:null;
export function atlasRouteSearchText(mapId){
  const hint=atlasRouteGuide(mapId);
  return hint?[hint.label,hint.tip,hint.keywords].join(' '):'';
}

// Smokie can appear in more than one habitat. Show the tested Bamboo option
// separately; never change the habitat, statistics, or ordinary field link.
const smokieGuide=Object.freeze({
  mapId:'forest-bamboo',location:'Elder Hollow',target:'Smokie',material:'Raccoon Leaf',
  caption:'Raccoon Leaf route · Payon Bamboo Grove: move to Elder Hollow and set Auto-battle to Smokie.',
});
export const atlasMonsterRoute=monsterId=>monsterId==='smokie'?smokieGuide:null;
