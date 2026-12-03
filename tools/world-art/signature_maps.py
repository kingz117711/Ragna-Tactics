"""Map-specific scenery and floor treatments for the six authored destinations."""

SIGNATURES = {
    'arena': {
        'name': 'Jade Moon Shrine', 'mode': 'crypt', 'feature': 'none', 'green': True,
        'materials': ['forest_floor','lush','moss','mossy_cobblestone','slate','stone'],
        'landmarks': [('Horned Shrine Gate','gothic',174),('Jade Waystone','standing_stone',144),
                      ('Moon Altar','altar',174),('Rootbound Arch','arch',154)],
        'trees': [('tree_dark_gnarled',168),('tree_ancient_large',162),('tree_ancient_variant',145)],
        'accents': [('lantern_stone',72),('ruin_curb',38),('fern',42),('tombstone',66)],
        'motif': 'shrine', 'rim': [('tree_dark_gnarled',174)], 'rocks': ['rock_moss_set_02-1'],
        'grass_clumps': 9,
    },
    'ant-hell-hive': {
        'name': 'Amber Broodcomb', 'mode': 'dunes', 'feature': 'none', 'green': False,
        'materials': ['clay','sandstone','sand','limestone','sandcliff','gravel'],
        'landmarks': [('Queen’s Brood Mound','mound',166),('Amber Brood Tower','stalagmite',156),
                      ('Vault Mouth','arch',164),('Fossil Gallery','desert_bone',115)],
        'trees': [('stalagmite',128),('rock_cliff_crag',104),('mound',126)],
        'accents': [('mound',82),('desert_bone',75),('brazier',64),('ruin_column_fallen',52)],
        'motif': 'hive', 'rim': [('stalagmite',144)], 'rocks': ['rock_09'], 'grass_clumps': 0,
    },
    'orc-altar': {
        'name': 'Ember Anvil Works', 'mode': 'mine', 'feature': 'none', 'green': False,
        'materials': ['slate','ashrock','gravel','brick','metal','worn'],
        'landmarks': [('Warlord’s Skull Gate','skullgate',170),('Ember Forge','gears',150),
                      ('Ore Hoist','mine',140),('War Table','altar',146)],
        'trees': [('rock_cliff_crag',112),('tree_dead',112)],
        'accents': [('brazier',90),('crate',60),('minecart',82),('grate',78),('pier_post',58)],
        'motif': 'forge', 'rim': [('rock_cliff_crag',128)], 'rocks': ['rock_09'],
        'grass_clumps': 0,
    },
    'biolabs-arcane': {
        'name': 'Arcane Coolant Laboratory', 'mode': 'crypt', 'feature': 'water', 'green': False,
        'materials': ['slate','metal','limestone','lacquer','stone','lagoon'],
        'landmarks': [('Arcane Containment','tank',182),('Twin Culture Banks','pods',154),
                      ('Coolant Transfer','valve',130),('Observation Gate','grate',134)],
        'trees': [('ruin_pillar',118),('pods',114)],
        'accents': [('pods',84),('tank',90),('valve',70),('pier_post',55)],
        'motif': 'arcane', 'rim': [('ruin_pillar',132)], 'rocks': [], 'grass_clumps': 0,
    },
    'biolabs-vanguard': {
        'name': 'Vanguard Armored Foundry', 'mode': 'crypt', 'feature': 'none', 'green': False,
        'materials': ['brick','metal','slate','limestone','cobble','worn'],
        'landmarks': [('Vanguard Blast Door','grate',176),('Foundry Assembly','gears',162),
                      ('Pressure Vat','tank',138),('Airlock Frame','arch',150)],
        'trees': [('ruin_pillar',128),('grate',114)],
        'accents': [('crate',68),('grate',90),('gears',73),('pier_post',66)],
        'motif': 'vanguard', 'rim': [('ruin_pillar',134)], 'rocks': [], 'grass_clumps': 0,
    },
    'biolabs-crucible': {
        'name': 'Twin-Edge Proving Ring', 'mode': 'crypt', 'feature': 'none', 'green': False,
        'materials': ['limestone','slate','cobble','metal','stone','lacquer'],
        'landmarks': [('Calibration Spire','spire',150),('Ballistics Station','gears',142),
                      ('Twin-Edge Dais','altar',148),('North Observer Pillar','obelisk',144)],
        'trees': [('ruin_pillar',118),('obelisk',119)],
        'accents': [('lantern_stone',69),('ruin_curb',44),('crystal_cluster',70),('grate',68)],
        'motif': 'crucible', 'rim': [('ruin_pillar',132)], 'rocks': [], 'grass_clumps': 0,
    },
}


def motif_mask(np, key, x, y, cx, cy, r):
    """Distinct district paving, clipped to walkable ground by the caller."""
    dx, dy = (x-cx)/r, (y-cy)/r
    dist = np.hypot(dx, dy)
    if key == 'shrine':
        # Broken octagonal processional ring with cardinal approaches.
        d = np.maximum(np.maximum(abs(dx), abs(dy)), .72*(abs(dx)+abs(dy)))
        return ((abs(d-.63)<.09) | ((np.minimum(abs(dx),abs(dy))<.105)&(d<.9)))
    if key == 'hive':
        # Adjacent honeycomb chambers rather than generic circular plazas.
        mark=np.zeros_like(x,dtype=bool)
        for sx,sy in ((0,0),(-.39,.24),(.39,.24),(0,-.47)):
            u,v=abs(dx-sx),abs(dy-sy)
            hexagon=np.maximum(u,.5*u+.87*v)
            mark |= abs(hexagon-.225)<.055
        return mark & (dist<.98)
    if key == 'forge':
        # Long anvil slab and two brick hearth strips.
        beam=(abs(dx)<.57)&(abs(dy)<.51)
        return beam & ((abs(dx)<.24)|(abs(dy)<.12)|(abs(abs(dx)-.47)<.08))
    if key == 'arcane':
        # Paired coolant aisles with a service spine and terminal bars.
        return ((abs(abs(dx)-.39)<.095)&(abs(dy)<.7)) | ((abs(dy)<.12)&(abs(dx)<.48)) | ((abs(abs(dy)-.6)<.065)&(abs(dx)<.49))
    if key == 'vanguard':
        # Armored square pads with transverse pressure-plate lines.
        return (np.maximum(abs(dx),abs(dy))<.68)&((abs(dx)<.23)|(abs(abs(dy)-.49)<.09)|(abs(dy)<.1))
    if key == 'crucible':
        # Concentric trial rings, visually distinct from the other corridors.
        return (abs(dist-.72)<.095)|(abs(dist-.34)<.06)|((dist<.84)&(np.minimum(abs(dx),abs(dy))<.07))
    raise ValueError(key)
