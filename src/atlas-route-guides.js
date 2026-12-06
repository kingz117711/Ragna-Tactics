import {PYRAMID_SKELETON_MARKER} from './hunt-zone-markers.js';
import { ORDINARY_HUNTS } from './ordinary-hunt-markers.js';

// Advice, not simulation configuration. This list is intentionally small:
// a missing note does not mean that a field is unrewarding or unavailable.
const guide=(label,tip,keywords)=>Object.freeze({label,tip,keywords});
const routes=Object.freeze({
  forest:guide('Early leveling',
    `Try this early route with a melee build. Willows drop Resin. For Mushroom Spore, use ${ORDINARY_HUNTS.forest.label} and select Spore.`,
    'early xp exp experience melee resin willow mushroom spore'),
  'sphinx-hall':guide('Mid-level EXP',
    `An alternative to Pyramid card hunts. Use ${ORDINARY_HUNTS['sphinx-hall'].label} and target Whisper for Fabric, or Mummy for Rotten Bandage.`,
    'mid xp exp experience fabric whisper mummy rotten bandage'),
  'pyramid-1f':guide('Card hunt',
    `Find ${PYRAMID_SKELETON_MARKER} near the entrance, then set Auto-battle to Skeleton for its card and Skel-Bone. Familiar is another card source on this floor.`,
    'card cards skeleton card familiar card skel-bone bat tooth'),
  'rachel-sanctuary':guide('Steadier late farming',
    `If Nave costs too much healing, try the Cloister. Use ${ORDINARY_HUNTS['rachel-sanctuary'].label} and target Wraith for Fabric.`,
    'safe late materials fabric wraith ranged rachel nave hp potions'),
  'forest-bamboo':guide('Material hunt',
    `For Raccoon Leaf, move to Elder Hollow and set Auto-battle to Smokie. For Wooden Gnarl, use ${ORDINARY_HUNTS['forest-bamboo'].label} and target Woodie.`,
    'raccoon leaf elder hollow smokie woodie wooden gnarl early materials'),
  'magma-2f':guide('Oridecon and Burning Heart',
    `Eligible ordinary enemies anywhere on this floor can drop Oridecon. For Burning Heart, use ${ORDINARY_HUNTS['magma-2f'].label} and target Magmaring.`,
    'nogg ore oridecon burning heart magmaring'),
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
