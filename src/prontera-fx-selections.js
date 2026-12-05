// Visual-only approvals from the two saved galleries; no labels guessed.
import {MATCHES} from './preview/prontera/matches.js';
import {SELECTED_FX} from './skill-review-preset.js';
import {RENEWAL_FX_PICKS} from './skill-review-renewal-picks.js';
import {renewalReviewEntries} from './skill-review-renewal.js';
import {SKILLS} from './data.js';

const matches=Object.fromEntries(renewalReviewEntries(SKILLS).map(({id,match})=>[id,match]));
const selected=(choices,donors)=>Object.entries(choices).flatMap(([id,pick])=>
  pick==='prontera'&&donors[id]?.id?[[id,donors[id].id]]:[]);
export const APPROVED_PRONTERA_FX=Object.freeze(Object.fromEntries([
  ...selected(SELECTED_FX,MATCHES),...selected(RENEWAL_FX_PICKS,matches)
]));
const caster=new Set([
  'gunslinger_desperado','rolling_cutter','meteor_assault_cross','ignition_break','grand_cross','sacrifice_paladin',
  'wl_jack_frost','rk_wind_cutter','rg_overbrand','unlimit','duple_light','praefatio','sr_rising_dragon','sr_rampage_blaster'
]);
const path=new Set([
  'slinging_arrow','aimed_bolt','focused_arrow_strike','hundred_spear','chain_lightning','bowling_bash','cross_impact',
  'triangle_shot','rg_banishing_point','so_varetyr_spear','vulcan_arm','sr_knuckle_arrow','ko_kunai_explosion',
  'ko_swirling_petal','rl_fire_dance'
]);
export const PRONTERA_FX_WINDOW=3.1;
export function approvedPronteraFx(id){
  if(!Object.hasOwn(APPROVED_PRONTERA_FX,id))return null;
  const anchor=path.has(id)?'path':caster.has(id)||SKILLS[id]?.shape==='buff'?'caster':'target';
  return {donor:APPROVED_PRONTERA_FX[id],anchor};
}
