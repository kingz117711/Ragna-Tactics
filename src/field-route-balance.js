import {ACTIVE_CAMPAIGN_FIELDS,ORDINARY_CAMPAIGN_ROWS} from './field-campaign-rows.js';
import {COMBAT_TUNING_ROWS} from './combat-tuning-rows.js';

// Stable species profiles, independent of the incoming player's build. No
// encounter-specific damage units and no changes to the save wire format.
export const FIELD_ROUTE_BALANCE = Object.freeze(Object.fromEntries(
  Object.entries(ORDINARY_CAMPAIGN_ROWS).map(([map, rows])=>[
    map,Object.freeze(Object.fromEntries(Object.entries(rows).map(([kind,row])=>[kind,Object.freeze(row)]))),
  ]),
));
export function fieldRouteBalance(m) {
  if (!m || m.isElite || m.isMiniBoss || m.isFieldMvp ||
      !Object.hasOwn(FIELD_ROUTE_BALANCE, m.mapId)) return null;
  const map = FIELD_ROUTE_BALANCE[m.mapId];
  return Object.hasOwn(map, m.kind) ? map[m.kind] : null;
}

const active=new Set(ACTIVE_CAMPAIGN_FIELDS);
const mapProfiles=Object.fromEntries(ACTIVE_CAMPAIGN_FIELDS.map(id=>{
  const profiles=Object.values(COMBAT_TUNING_ROWS[id]??FIELD_ROUTE_BALANCE[id]);
  const maxHp=Math.max(...profiles.map(([hp])=>hp));
  const maxAtk=Math.max(...profiles.map(([,atk])=>atk));
  const typicalHp=profiles.map(([hp])=>hp).sort((a,b)=>a-b)[1];
  const typicalAtk=profiles.map(([,atk])=>atk).sort((a,b)=>a-b)[1];
  return [id,{maxHp,maxAtk,typicalHp,typicalAtk}];
}));
// Preserve the role of existing elite and roaming named miniboss spawns after
// ordinary packs grow. These are floors, not multipliers on already-tuned
// variants. Dedicated boss rooms and field MVPs never come through here.
export function fieldVariantFloor(m) {
  if(!m||m.isFieldMvp||(!m.isElite&&!m.isMiniBoss)||!active.has(m.mapId))return null;
  const v=mapProfiles[m.mapId];
  const rows=COMBAT_TUNING_ROWS[m.mapId]??FIELD_ROUTE_BALANCE[m.mapId];
  const same=Object.hasOwn(rows,m.kind)?rows[m.kind]:null;
  const [hp,atk]=m.isMiniBoss?[v.maxHp,v.maxAtk]:same??[v.typicalHp,v.typicalAtk];
  return [Math.round(hp*(m.isMiniBoss?1.75:1.30)),atk+Math.max(6,Math.round(atk*(m.isMiniBoss?.12:.08)))];
}
