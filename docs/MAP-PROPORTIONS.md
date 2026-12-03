# Environment proportions pass

Larger maps now have more room around walls, trees, huts and crossings. This
changes world distances, not camera zoom or character and monster sizes.

- The earlier indoor maps generally use 1.55–1.65 times their previously
  baked dimensions. Outdoor town approaches and broad fields use 1.85–2
  times. Most of the older conversions therefore end up close to 2.4–3.0
  times the original reference. A few long routes get smaller increases so
  the travel and early farming checks continue to pass.
- The newer open Juno, Hugel and Rachel fields in this pass get a smaller
  20% increase. Their more recent caves and indoor boss rooms are unchanged.
- Orc Village and West Prontera stay at their reviewed 3.6 reference scale.
  The seven distinct, authored layouts from the previous draft are unchanged.

Ground, walk cells, elevations, scenery and doors move together. The routes
and original imported source data are not replaced. The character and monster
size, speed, encounter radius, and rewards stay unchanged. A longer path takes
longer to walk because actors do not move faster.

Existing saves move occupied positions to the same part of the corresponding
map once. An older save that never created a field gets its new field at the
new scale directly, with no second coordinate adjustment.
