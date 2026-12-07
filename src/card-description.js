import {FUTURE_MVP_CARDS,futureMvpDescription} from './mvp-card-effects.js';
import {ordinaryCardDetail} from './ordinary-card-effects.js';
import {rankedMvpDescription} from './card-playstyles.js';
import {cardEffectLines} from './card-tuning.js';

// Presentation only: whole percentages are easier to scan; keep small chances exact.
const displayCardEffects = text => text.replace(/([+-]?)(\d+\.\d+)%/g,(match,sign,magnitude)=>{
  const value=Number(magnitude);
  if(value<1)return match;
  const rounded=Math.round(value);
  return (value===rounded?'':'≈')+sign+rounded+'%';
}).replace(/\bvs (Small|Medium|Large)(?= ·|$)/g,'vs. $1-sized monsters');

export function rankedCardDescription(card,id,stars){
  if(Object.hasOwn(FUTURE_MVP_CARDS,id))return displayCardEffects(futureMvpDescription(id,stars));
  const ordinary=ordinaryCardDetail(id,stars)?.effect;
  if(ordinary)return displayCardEffects(ordinary);
  const lines=cardEffectLines(card,id,stars);
  const special=rankedMvpDescription(id,stars);
  if(special)lines.push(special+' Strongest copy only.');
  return displayCardEffects(lines.join(' · ') || card.description || '');
}
