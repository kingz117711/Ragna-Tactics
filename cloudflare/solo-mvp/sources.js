import {MAPS} from '../../src/data.js';
import {FIELD_MVP_ENCOUNTERS} from '../../src/field-mvp.js';
import {soloMvpCardSources} from '../../src/mvp-reward-catalog.js';
const fields=Object.values(FIELD_MVP_ENCOUNTERS).filter(x=>x.artReady)
 .map(x=>[x.id,{mapId:x.mapId,kind:x.kind,field:true}]);
const expeditions=Object.values(MAPS).filter(m=>m.boss)
 .map(m=>[m.monster,{mapId:m.id,kind:m.monster,field:false}]);
export const soloSources=Object.freeze(Object.fromEntries([...fields,...expeditions].map(([id,x])=>[id,Object.freeze({...x,newCard:Object.hasOwn(soloMvpCardSources,id)})])));
