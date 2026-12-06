import {ordinaryCardDetail} from './ordinary-card-effects.js';
import {rankedMvpDescription} from './card-playstyles.js';
import {cardEffectLines} from './card-tuning.js';

export function rankedCardDescription(card,id,stars){
  const ordinary=ordinaryCardDetail(id,stars)?.effect;
  if(ordinary)return ordinary;
  const lines=cardEffectLines(card,id,stars);
  const special=rankedMvpDescription(id,stars);
  if(special)lines.push(special+' Strongest copy only.');
  return lines.join(' · ') || card.description;
}
