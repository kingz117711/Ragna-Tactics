// Reserved authentic-art MVP identities for the field encounter foundation.
// This registry DOES NOT spawn or enable MVPs. Reward, UI, encounter design and
// five missing native art packs are not yet complete, so activation is unsafe.
export const FIELD_MVP_PROTOTYPES = Object.freeze({
  'forest-ridge':'eddgaBoss',
  'sunken-captain':'drake',
  'glast-churchyard':'darkLord',
  'thor-volcano':'ifrit',
  'rachel-inner':'gloomUnderNight',
});

// An MVP may only be harmed, taunted or given status effects by someone who
// deliberately joined it. Never infer consent from proximity or party farming.
export function fieldMvpAllows(m, c) {
  return !m?.isFieldMvp || Boolean(c && c.mapId === m.mapId && m.mvpParticipants?.includes(c.id));
}
