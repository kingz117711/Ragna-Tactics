// Equipment has its base combat stats, fixed footwear movement, and applied
// refinements/cards/enchants. Only named boss sets add a set effect. The
// underlying catalogs and saved rolls are retained for rollback and history.
import {FOOTWEAR_WALK_CAP_PCT} from './footwear-walking.js';

const EXTRA_KEYS = ['str','agi','vit','int','dex','luk','sp','crit','blindRes'];
const ARMORY_WALK = Object.freeze({10:2,30:4,50:6,80:10,100:16,120:24,140:32,150:36});

export function equipmentWithBaseStats(item) {
  const current={...item};
  for(const key of EXTRA_KEYS)delete current[key];
  if(current.slot!=='weapon'){delete current.atk;delete current.matk;}
  if(current.slot==='footwear'){
    const speed=Number.isFinite(current.walkSpeedPct)&&current.walkSpeedPct>0
      ? current.walkSpeedPct : ARMORY_WALK[current.armoryTier]??2;
    current.walkSpeedPct=Math.min(FOOTWEAR_WALK_CAP_PCT,speed);
  }else delete current.walkSpeedPct;
  return current;
}
