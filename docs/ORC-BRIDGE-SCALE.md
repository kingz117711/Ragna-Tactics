# Orc Village scale proof

This draft tests a 225% terrain and scenery scale in Orc Village, compared
with 150% in the previous regional drafts. This makes the bridge 50% wider
at the same camera zoom. The original mask, actor size, walk speed, combat
radii, level bands, counts, and reward tuning are unchanged.

The bridge had two distinct problems. It was too small next to adventurers,
and the foreground cutaway meant to reveal actors behind trees was also
fading the deck directly under them. Eight verified bridge model instances
remain opaque. Tree and other scenery cutaways are unaffected. This rule is
scoped to the native Orc Village deck; don't add other model indexes without
reviewing the corresponding source and testing the walk lane.

Apply the scale direction to other map layouts only with verified gameplay.
One common starting scale does not supersede map-specific clearance or a
bridge with an already broken floor. The new width does not imply changes
to character or monster sprites.

## Double-size review

This follow-up doubles Orc Village from 225% to 450% of the normalized
map scale, including huts and the full bridge. Actors and movement speed
stay unchanged. Now that the enlarged deck sprites have a taller silhouette,
their surface is drawn with the terrain so the player's feet stay visible.
The rule is limited to the eight reviewed walkable deck pieces; trees and
huts retain their regular depth and cutaway behavior. This is a review
variant, not a decision to double every world area without gameplay tests.

## Reviewed scale

The current Orc Village uses 360% of normalized world dimensions, a 20%
linear reduction from the 450% review. The map bounds, props, relief,
native walk coordinates and the bridge align at that scale. No camera
projection, model rotation or actor size changed.
