import {FIELD_CARD_SIGNATURES} from './field-card-expansion.js';
// A small card-specific adaptation for Ragna Tactics, not imported RO scripts.
// Only the new signatures are unique by card name; old per-copy ATK/DEF is unchanged.
export const CARD_SIGNATURES = Object.freeze({
  pupa: Object.freeze({ hp:24, description:'+24 Max HP' }),
  peco: Object.freeze({ hp:36, description:'+36 Max HP' }),
  mantis: Object.freeze({ atk:2, description:'+2 ATK' }),
  skeleton: Object.freeze({ rangedAtk:3, description:'+3 ATK on a ranged build' }),
  mummy: Object.freeze({ hitScore:5, hitChance:.01, description:'+5 HIT score · up to +1 percentage point hit chance' }),
  ...FIELD_CARD_SIGNATURES,
});

export function cardSignatureBonuses(wornIds, {ranged = false} = {}) {
  const out = { atk:0, hp:0, hitScore:0, hitChance:0 };
  for (const id of new Set(wornIds)) {
    if (!Object.hasOwn(CARD_SIGNATURES,id)) continue;
    const sig = CARD_SIGNATURES[id];
    out.atk += (sig.atk || 0) + (ranged ? sig.rangedAtk || 0 : 0);
    out.hp += sig.hp || 0;
    out.hitScore += sig.hitScore || 0;
    out.hitChance += sig.hitChance || 0;
    for (const key of ['str','agi','vit','int','dex','luk','sp','def','mdef','matk','crit','flee','spRegen','hpRegen']) {
      if (sig[key]) out[key] = (out[key] || 0) + sig[key];
    }
  }
  return out;
}
