import {CLOUD_KILL_PREVIEW_LEAD,drawRenewalImpact} from './renewal-impact-preview.js';
import {ELEMENT_IMPACT_IDS,drawElementImpact} from './renewal-impact-elements.js';
import {RANGED_VISUAL_LEADS,RANGED_IMPACT_IDS,drawRangedAccent} from './renewal-ranged-accents.js';
import {STAR_SOUL_ACCENT_IDS,starSoulDeliverySeconds,drawStarSoulAccent} from './renewal-star-soul-accents.js';

const approved=['wl_frost_misty','so_cloud_kill','se_solar_explosion'];
const byId=new Map([
  ...approved.map(id=>[id,drawRenewalImpact]),
  ...ELEMENT_IMPACT_IDS.map(id=>[id,drawElementImpact]),
  ...RANGED_IMPACT_IDS.map(id=>[id,drawRangedAccent]),
  ...STAR_SOUL_ACCENT_IDS.map(id=>[id,drawStarSoulAccent])
]);
export const RENEWAL_IMPACT_IDS=Object.freeze([...byId.keys()]);
export const renewalImpactLead=(id,position)=>{
  if(id==='so_cloud_kill')return CLOUD_KILL_PREVIEW_LEAD;
  if(Object.hasOwn(RANGED_VISUAL_LEADS,id)){
    const {from,to}=position;
    return from&&to&&Math.hypot(to.x-from.x,to.y-from.y)>2?RANGED_VISUAL_LEADS[id]:0;
  }
  return starSoulDeliverySeconds(id,position)||0;
};
export function paintRenewalImpact(ctx,id,frame) {
  return byId.get(id)?.(ctx,id,frame)??null;
}
