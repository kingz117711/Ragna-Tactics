import importedFields from './imported-map-data.json' with {type:'json'};

// Source landscapes were fitted to legacy gameplay bounds. Enlarge their
// presentation together, without changing actor pixels or simulation distances.
export const IMPORTED_ENVIRONMENT_SCALE = 1.75;
export function environmentScale(mapId) {
  return Object.hasOwn(importedFields,mapId) ? IMPORTED_ENVIRONMENT_SCALE : 1;
}
export function environmentRect(scene) {
  const scale=scene.imported ? environmentScale(scene.id) : 1;
  return scene.layout.rect.map(value=>value*scale);
}
