# Character action audit: deployed vs. camp

Review against .pages.dev release #163. The earlier field unlock opened manual
skill training, stats, promotion and wardrobe without removing the separate
camp guards in the skills queue, spellbook, build and gear commands. Verify
both markup and commands; the Character Sheet, legacy modals and Personal Bag
are separate entry points for some of the same actions.

| Action | Tested patch policy |
| --- | --- |
| Auto Skills toggle and automatic skill-point training | Use in the field; configured rotation and automatic point spending are separate. |
| Combo and Auto-Buff slots, assignment, order, clear, auto-fill, presets | Editable on a deployed adventurer with a valid skill; don't change an in-flight cast. |
| Active Build, learned rotation presets, Spellbook, legacy slot configuration | Editable while deployed; an active cast/retreat must finish, field cooldowns never reset. |
| Equip, unequip, Personal Bag recipient equip, Auto Gear, legacy armament | No recall; respect job, level, compatibility, unique gear ownership and the current cast. A swap cannot restore HP/SP. Auto Gear keeps the existing confirmation and protections. |
| Stats (manual or reviewed allocation), train a skill, eligible promotion, wardrobe | Already allowed in field; ordinary eligibility still applies. |
| Manual shortcuts, target and tactics settings | Field controls remain independent of training and gear. |
| Refining, ore exchange, adding/removing equipped card sockets | Camp services remain unchanged. An already-socketed item moves with its cards. |
| Pet bonding/swaps, joining a party, personal Red Potion refill, merchant gear eligibility | Existing camp restrictions unchanged; distinct from changing an owned item. Shared Blue Potion purchases already use a separate path. |
| Card Album deposits; switching party decks | Deposits require all adventurers at camp; affected party must be at camp to change its deck. |
| Fight safety | Party formation needs members on the same map and out of combat; leading, splitting and disbanding have combat restrictions. Revive and retreat are field actions; ordinary Camp recovery is separate. |

The change does not relax sign-in, save protection, selected-character checks,
combat progression or Cloudflare behavior. The gear chip “Skill Power” denotes
the existing flat skill calculation input, not a skill rank or percentage.

Verification: use the normal Character Sheet in a seeded deployed browser
profile at wide and narrow sizes. Actually reorder a rotation, activate a
build, equip a specific +4 rolled copy, confirm Auto Gear, and reload while
still deployed. Command regression tests exercise both allowed actions and
protected camp-only actions.
