import {scaledCardEffect} from './card-stars.js';
import {FIELD_CARD_SIGNATURES} from './field-card-expansion.js';
// A small card-specific adaptation for Ragna Tactics, not imported RO scripts.
// Signatures remain unique by card name; only the highest socketed copy applies.
export const CARD_SIGNATURES = Object.freeze({
  pupa: Object.freeze({ hp:24, description:'+24 Max HP' }),
  peco: Object.freeze({ hp:36, description:'+36 Max HP' }),
  mantis: Object.freeze({ atk:2, description:'+2 ATK' }),
  skeleton: Object.freeze({ rangedAtk:3, description:'+3 ATK on a ranged build' }),
  mummy: Object.freeze({ hitScore:5, hitChance:.01, description:'+5 HIT score · up to +1 percentage point hit chance' }),
  ...FIELD_CARD_SIGNATURES,
});

const SIGNATURE_LABELS = Object.freeze({
  atk:'ATK', rangedAtk:'ATK on ranged builds', hp:'Max HP', sp:'Max SP',
  hitScore:'HIT score', hitChance:'percentage points of hit chance (99% cap)',
  str:'STR', agi:'AGI', vit:'VIT', int:'INT', dex:'DEX', luk:'LUK',
  def:'DEF', mdef:'MDEF', matk:'MATK', crit:'percentage points of crit chance',
  flee:'percentage points of dodge chance (65% cap)',
  spRegen:'SP/sec on field', hpRegen:'HP/sec on field (recovery cap applies)',
});
const PERCENTAGE_POINTS = new Set(['hitChance','crit','flee']);
const cardValueText = (value,label) => `${value > 0 ? '+' : ''}${Number(value.toFixed(4))} ${label}`;

export function cardEffectLines(card, id, stars) {
  const base = ['atk','def'].filter(key => card[key]).map(key => cardValueText(scaledCardEffect(card[key],stars),SIGNATURE_LABELS[key]));
  const sig = CARD_SIGNATURES[id];
  const signature = Object.entries(sig || {}).filter(([key,value]) => Number.isFinite(value) && SIGNATURE_LABELS[key])
    .map(([key,value]) => cardValueText(scaledCardEffect(value,stars) * (PERCENTAGE_POINTS.has(key) ? 100 : 1),SIGNATURE_LABELS[key]));
  return [...base, ...(signature.length ? [`Signature (strongest copy only): ${signature.join(' · ')}`] : [])];
}

export function cardSignatureBonuses(wornIds, {ranged = false, bestStars = null} = {}) {
  const out = { atk:0, hp:0, hitScore:0, hitChance:0 };
  for (const id of new Set(wornIds)) {
    if (!Object.hasOwn(CARD_SIGNATURES,id)) continue;
    const sig = CARD_SIGNATURES[id];
    const stars = bestStars?.get(id) || 0;
    const value = key => bestStars ? scaledCardEffect(sig[key],stars) : sig[key] || 0;
    out.atk += value('atk') + (ranged ? value('rangedAtk') : 0);
    out.hp += value('hp');
    out.hitScore += value('hitScore');
    out.hitChance += value('hitChance');
    for (const key of ['str','agi','vit','int','dex','luk','sp','def','mdef','matk','crit','flee','spRegen','hpRegen']) {
      if (sig[key]) out[key] = (out[key] || 0) + value(key);
    }
  }
  return out;
}
