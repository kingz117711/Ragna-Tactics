// Inventory rather than an assertion of coverage. Keep catalog intent and
// runtime presentation routes separate: the review gallery is not the field.
import {JOBS,MAPS,MONSTERS,SKILLS,skillCatalog} from '../src/data.js';
import {createGame,stats} from '../src/sim.js';
import {mobProfile} from '../src/mob-ai.js';
import {reviewSkill} from '../src/skill-review-data.js';
import {approvedPronteraFx} from '../src/prontera-fx-selections.js';
import renewal from '../src/renewal-blender-fx-catalog.json' with {type:'json'};
const group=(rows,key)=>rows.reduce((out,row)=>{out[row[key]]=(out[row[key]]??0)+1;return out;},{});
const state=createGame(23);
const fieldRanged=Object.values(state.maps).filter(map=>!MAPS[map.id]?.boss).map(map=>({
  mapId:map.id, ordinaryRanged:[...new Set(map.monsters.filter(m=>!m.isFieldMvp && !m.isMiniBoss && !m.isElite && mobProfile(m,MONSTERS[m.kind],MAPS[map.id]).ranged)
    .map(m=>m.kind))].sort(),
}));
const offense=d=>['strike','area','ground'].includes(d.shape);
const jobRows=Object.keys(JOBS).map(job=>{
  const plain=stats({...state.characters[0],job,buildId:null,skills:{},gear:{}});
  const attacks=skillCatalog(job).filter(([,d])=>offense(d)).map(([id,d])=>({id,shape:d.shape,
    explicitReach:d.renewal?.reach??d.reach??null,
    origin:d.renewal?.origin??d.areaOrigin??null,
  }));
  return {job,baseWeaponReach:plain.range,attacks};
});
const fx=Object.entries(SKILLS).filter(([,d])=>d.shape!=='passive').map(([id,definition])=>{
  const reviewed=reviewSkill(id,definition);
  return {id,job:definition.job,audio:reviewed.audio,reviewVisual:reviewed.visual,
    fieldRoute:Object.hasOwn(renewal,id)?'renewal-composite':approvedPronteraFx(id)?'approved-prontera':reviewed.visual};
});
console.log(JSON.stringify({
  jobs:jobRows.length,fieldMaps:fieldRanged.length,rangedFieldMaps:fieldRanged.filter(r=>r.ordinaryRanged.length).length,
  activeSkills:fx.length,fieldRoutes:group(fx,'fieldRoute'),audio:group(fx,'audio'),
  ...(process.argv.includes('--full')?{jobRows,fieldRanged,fx}:{}),
},null,2));
