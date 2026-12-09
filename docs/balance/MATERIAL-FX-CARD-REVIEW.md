# Material pacing, original effects, and field-card review
Baseline: live #228, `0d5a43c8674ec2010f38ff235bae2e1bb06215c5`.

## Material farming: keep both recipes
The current costs are **205,000 Flame Mane** for Volcanic and **450,000 Dragon Canine**
for Dragonward, alongside the other listed reagents. Both recipes are close to the
127-hour pacing target for this strong duo. No drop or recipe changes are proposed.

| Recipe | Estimated farming hours | Recommended routes |
| --- | ---: | --- |
| Volcanic | 129–130 | Nogg Road 1F for Mane and Hearts; Thor Volcano Core 3F for Mantles and more Mane. |
| Dragonward | 130–134 | Abyss Dragon Hoard 3F for Canines and Scales; Mjolnir Dead Pit for Teeth. |

Twelve simulations: six routes at seeds 240 and 586. The four main routes ran
60 minutes each per seed; Nogg 2F and Mjolnir ran 30 minutes each per seed.
Fixture: Lv.150 GX and Arch Bishop, both on Materials, GX with dual +20 daggers,
same supply and skill profiles, local radius, mixed species. This is a synthetic
late-game duo, not a full 127-hour playthrough or a five-character result.

| Route | Main yield per hour across two seeds | Associated yield |
| --- | ---: | --- |
| Nogg Road 1F | 1,582–1,590 Flame Mane | 1,576–1,578 Burning Heart |
| Thor Volcano Core 3F | 3,024–3,028 Lava Mantle | 1,546–1,576 Flame Mane |
| Nogg Caldera 2F | 5,052–5,400 Burning Heart | No Mane in this fixture |
| Abyss Dragon Hoard 3F | 3,528–3,878 Dragon Canine | 2,254–2,416 Dragon Scale |
| Abyss Dragon Isle | 3,032–3,066 Dragon Canine | No Scale in this fixture |
| Mjolnir Dead Pit | 1,540–3,272 Dragon Tooth | Extrapolated from a 30-minute sample |

Estimates cover every ingredient from zero stock, combining each seed's
measured routes without double-counting materials. For Volcanic, compute Thor
hours from required Mantles, credit the Mane gathered there, then finish Mane
at Nogg 1F (which already covers the Hearts). For Dragonward, compute Abyss 3F
hours from Canines (which already covers Scales), then add Dead Pit time for
Teeth. Assumes time can be divided among routes; excludes travel and restock.
A longer session, different roster or spot can yield different results.

Reproduce via `node scripts/audit-forge-material-pacing.mjs` or run one sample
with `node scripts/audit-forge-material-pacing.mjs 240 magma-dungeon`.

## Skill effects: preserve the existing Praefatio
Praefatio already uses the approved Prontera Grind **ab_ward** visual in an actual
cast. The regression checks the drawn effect on desktop and mobile, one visual
cast cue, and shields on both party members. It does not substitute a renderer
mock or assign Kyrie a new sound. Oratio and Renovatio remain unchanged.
The [client effect reference](https://github.com/rathena/rathena/blob/master/doc/effect_list.md)
labels a Kyrie visual but does not establish a separate Praefatio animation by
name. This review found no independently verified native Praefatio art or
new sound to add. The existing visual is not being presented as a native client
asset.

## Field-card gaps: no rollout in this bundle
- **Red Ferus and Uzhas:** Still absent from live drops. The separate dormant
  candidate passed active and offline proofs and reran its isolated save-reader
  rehearsal from the #228 baseline. With rollout off, old account saves were
  readable and no new awards were earned. A disposable enabled case checked
  one award, newer saves surviving rollback, and recovery without duplication.
  The candidate is not included here.
- **Woodie:** [rAthena's item database](https://github.com/rathena/rathena/blob/master/db/re/item_db_etc.yml)
  confirms the Woodie Card entry (4558), a garment card with Earth resistance
  and a reactive Kyrie effect. The available collection image was a generic
  placeholder, not verified card illustration; no art, effect, or drop was added.
- **Vanilmirth:** The [official GungHo client guide](https://ragnarokonline-cf.gungho.jp/gameguide/system/pet/images/AI_manual_ver1.pdf)
  identifies it as a homunculus. No official card entry or original card art
  was verified. Third-party custom cards are not an original source. A bespoke
  Tactics card is a separate design decision, not part of this rollout.

This draft adds an audit and a regression check, not a game-rule change. Do not
use it as approval to activate any card or deploy the separate Worker candidate.
