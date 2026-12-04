# Original Renewal effects

There is a distinct Blender 4.3+ (Cycles) effect for every unmatched active Renewal review entry. No donor artwork is used in these sheets. The gallery defaults those rows to **Use original Blender FX**; switch it off to see the earlier style. When a row has a combat replay, the effect starts from its real cast event. Otherwise it is explicitly an isolated art sample and does not invent damage, buff uptime, a companion actor, or a proc. Verified matched visuals and the two sets of submitted picks are separate.

Art format: 16 transparent 192×192 frames in one lossless 4×4 WebP, read row-major. Ground anchor: (96,109). The per-skill catalog documents duration, stage sizing and caster/target/line placement. For a ranged effect the line rotates toward the actual preview target and fits the visible span; it isn't a second cast. Reduced motion shows a representative frame. Assets are fetched only when played, and the original RGBA intermediates are not shipped.

Rebuild with Blender 4.3+ and Python 3/Pillow. Individual scripts document arguments:

- `renewal-fx.py` and `pack-renewal-fx.py`: Frost Misty, Cloud Kill and Solar Explosion.
- `batches/render-warlock-mado.py` and `batches/pack-warlock-mado.py`: Warlock orbs, Royal Guard contact and Madogear effects.
- `batches/render-ranged.py` and `batches/pack-ranged.py`: Gunslinger, Rebellion, Ninja, Kagerou, Warg and Cart.
- `batches/star-soul/render.py`, `clips.json` and `pack.py`: Star Emperor, Soul Linker and Soul Reaper. The optional Falling Stars proc study is separate from its enable cue and not wired into the cast preview.

Frost Misty, Cloud Kill, and Solar Explosion were rebuilt after review. Their active sources are in `revision-2/`; each script documents the Blender invocation. Pass the directory holding numbered PNG frames and the desired WebP output to `revision-2/pack.py`. The versioned output names prevent older CDN/browser-cached atlases from appearing during the new review.
