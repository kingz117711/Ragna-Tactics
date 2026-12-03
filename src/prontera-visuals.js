import data from './prontera-visual-data.json' with {type:'json'};

const profiles = Object.fromEntries(Object.entries(data).map(([id, p]) => [id,{
  ...p, trees:new Set(p.trees), palms:new Set(p.palms),
  standalone:new Set(p.standalone), walls:new Set(p.walls), hide:new Set(p.hide)
}]));
const originalScenery = {x:1,y:1};
const treeScenery = {x:1.30,y:1.48};
const saplingScenery = {x:1.08,y:1.18};
const palmScenery = {x:1.17,y:1.33};
const buildingScenery = {x:1.20,y:1.27};
const wallScenery = {x:1,y:1.20};
const buildings = new Set(['house_prontera','sanctuary','gate']);
const roofsAndWall = new Set(['bridge']);

export function pronteraVisualProfile(id) { return profiles[id] || null; }
export function propVisualKey(prop) {
  return prop.imported ? `${prop.sheet}:${prop.sourceRect.join(':')}` : prop.authoredKey ?? `${prop.id}:${prop.x}:${prop.y}`;
}

// Source identities and coordinates are kept in shipped data. This is a presentation
// pass: the retained floor, collision, monster sizes and move speeds do not change.
export function pronteraPropVisual(profile, prop) {
  if (!profile) return null;
  const key = propVisualKey(prop);
  if (profile.hide.has(key)) return {hide:true};
  const landmark=profile.groveLandmarks?.[key];
  if(landmark) return landmark;
  const scale = profile.trees.has(key) ? (prop.id==='tree_sapling' ? saplingScenery : treeScenery)
    : profile.palms.has(key) ? palmScenery
    : profile.standalone.has(key) || buildings.has(prop.id) ? buildingScenery
    : profile.walls.has(key) || roofsAndWall.has(prop.id) ? wallScenery
    : originalScenery;
  if(profile===profiles.meadow){
    if(scale===treeScenery)return {scale:{x:1.52,y:1.82},anchor:profile.restore[key]};
    if(scale===buildingScenery)return {scale:{x:1.42,y:1.58},anchor:profile.restore[key]};
  }
  return {scale, anchor:profile.restore[key]};
}

// Projected sprite rectangles share the coordinate system of the renderer draw
// calls. A prop is tested only against humans already behind it in painter order.
export function foregroundOpacity(rect, players, rest = 1) {
  if (!rect || rect.h < 28 || !players.length) return rest;
  for (const player of players) {
    const width = Math.max(0,Math.min(rect.x+rect.w,player.x+player.w)-Math.max(rect.x,player.x));
    const height = Math.max(0,Math.min(rect.y+rect.h,player.y+player.h)-Math.max(rect.y,player.y));
    if (width*height >= player.w*player.h*.16) return .23;
  }
  return rest;
}
