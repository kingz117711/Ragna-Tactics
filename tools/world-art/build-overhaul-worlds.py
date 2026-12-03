"""Generate full-diamond playable RO map layouts, walkable floor grids, and biome-pure surfaces
for all 81 maps (27 Ragnarok Online themes × 3 maps each).
"""
import argparse
from collections import deque
from hashlib import sha256
import json
import math
from pathlib import Path
import random
import re

from PIL import Image, ImageDraw, ImageFilter
from signature_maps import SIGNATURES, motif_mask

ROOT = Path(__file__).resolve().parents[2]
WORLD_ART = ROOT / 'public/assets/world-art'
DUNGEON_FIELDS_OUT = ROOT / 'src/dungeon-fields.json'

# Destinations whose focal landmarks were reviewed against their hunt pockets.
# A landmark on a pocket's floor hides the monsters it exists to frame, so those
# maps place theirs on the built-up shoulder instead. Review each destination
# before adding it here: the moved anchor reshuffles that map's framing props.
LANDMARK_CLEAR_OF_HUNTS = {'prontera-culvert-2f'}

# Strictly biome-pure visual profiles for all 27 Ragnarok Online themes!
# Zero volcanic basalt/lava outside magma_volcano; zero mossy forest rocks indoors/deserts/ice!
BIOME_PROFILES = {
    'prontera_meadow': {
        'mode': 'field', 'feature': 'water', 'green': True,
        'materials': ['grass', 'clover', 'lush', 'dirt', 'sand', 'water'],
        'landmarks': [
            ('Grand Prontera Gate', 'gate', 235),
            ('Prontera Sanctuary Wing', 'sanctuary', 175),
            ('Homestead Cottage', 'house_prontera', 152),
            ('Crossroads Well', 'well', 112),
        ],
        'trees': [('oak', 148), ('birch', 142), ('tree_ancient_large', 156), ('tree_sapling', 96), ('willow', 146)],
        'accents': [('flower', 26), ('tree_bush_bright', 54), ('sign', 64), ('cart', 98), ('lantern_stone', 76), ('river_stone_post', 62)],
        'rim': [('oak', 162), ('tree_ancient_large', 168), ('pine', 154), ('rock_boulder_mossy', 78)],
        'rocks': ['rock_moss_set_02-1', 'rock_moss_set_02-4', 'rock_09'],
        'bridge_prop': ('bridge', 132),
        'grass_clumps': 26,
    },
    'prontera_culvert': {
        'mode': 'crypt', 'feature': 'water', 'green': False,
        'materials': ['brick', 'cobble', 'slate', 'stone', 'moss', 'water'],
        'landmarks': [
            ('North Intake Sluice', 'sluice', 188),
            ('Iron Floodgate', 'grate', 168),
            ('Main Spillway Valve', 'valve', 126),
            ('Maintenance Arch', 'arch', 158),
        ],
        'trees': [],
        'accents': [('valve', 92), ('crate', 68), ('brazier', 88), ('lantern_stone', 76), ('river_stone_post', 68)],
        'rim': [('sluice', 168), ('grate', 158), ('arch', 152), ('ruin_pillar', 142)],
        'rocks': [],  # Indoor brick aqueduct: NO forest moss boulders!
        'bridge_prop': ('bridge', 124),
        'grass_clumps': 0,
    },
    'labyrinth_forest': {
        'mode': 'crypt', 'feature': 'none', 'green': True,
        'materials': ['lush', 'moss', 'forest_floor', 'dirt', 'mossy_cobblestone', 'stone'],
        'landmarks': [
            ('Baphomet Ritual Altar', 'altar', 196),
            ('Hidden Temple Arch', 'gothic', 182),
            ('Waystone Monolith', 'standing_stone', 152),
            ('Ancient Hedge Portal', 'arch', 164),
        ],
        'trees': [('tree_ancient_large', 166), ('tree_dark_gnarled', 152), ('oak', 156), ('willow', 148)],
        'accents': [('fern', 38), ('flower', 26), ('standing_stone', 118), ('ruin_stump', 74), ('lantern_stone', 78)],
        'rim': [('tree_ancient_large', 176), ('tree_dark_gnarled', 162), ('arch', 156), ('rock_boulder_mossy', 82)],
        'rocks': ['rock_moss_set_02-1', 'rock_moss_set_02-4'],
        'bridge_prop': ('bridge', 128),
        'grass_clumps': 22,
    },
    'byalan_reef': {
        'mode': 'reef', 'feature': 'water', 'green': False,
        'materials': ['coast_sand_01', 'shallows', 'limestone', 'sand', 'cobble', 'deep'],
        'landmarks': [
            ('Sunken Sea Colonnade', 'arch', 184),
            ('Tide Sanctum Shrine', 'pavilion', 192),
            ('Coral Reef Spire', 'coral', 154),
            ('Ancient Anchor Ruin', 'ship', 178),
        ],
        'trees': [('coral', 124), ('crystal_cluster', 108)],
        'accents': [('coral', 78), ('crystal_cluster', 74), ('ruin_pillar', 126), ('ruin_column_fallen', 64), ('pier_post', 72)],
        'rim': [('coral', 138), ('crystal_cluster', 118), ('ruin_pillar', 148), ('rock_cliff_crag', 92)],
        'rocks': ['rock_09'],
        'bridge_prop': ('bridge', 126),
        'grass_clumps': 0,
    },
    'mjolnir_mine': {
        'mode': 'mine', 'feature': 'none', 'green': False,
        'materials': ['rocky_terrain_02', 'gravel', 'dirt', 'plank', 'clay', 'slate'],
        'landmarks': [
            ('Main Timber Headframe', 'mine', 198),
            ('Central Ore Hoist', 'gears', 168),
            ('Loaded Ore Tram', 'minecart', 118),
            ('Smelter Ventilation Gate', 'grate', 162),
        ],
        'trees': [('stalagmite', 132), ('crystal_cluster', 106)],
        'accents': [('minecart', 92), ('crate', 68), ('brazier', 88), ('sign', 66), ('stalagmite', 96)],
        'rim': [('mine', 178), ('stalagmite', 148), ('rock_cliff_crag', 104), ('crystal_cluster', 114)],
        'rocks': ['rock_09'],
        'bridge_prop': ('bridge', 124),
        'grass_clumps': 0,
    },
    'payon_forest': {
        'mode': 'payon', 'feature': 'water', 'green': True,
        'materials': ['lush', 'olive', 'moss', 'dirt', 'sand', 'lagoon'],
        'landmarks': [
            ('Payon Mountain Shrine', 'shrine_stone', 186),
            ('Vermilion Torii Gate', 'torii', 182),
            ('Cherry Blossom Pavilion', 'torii_gate', 172),
            ('Eastern Village Well', 'well', 112),
        ],
        'trees': [('bamboo', 152), ('bamboo_grove', 136), ('tree_cherry', 162), ('pine', 154), ('willow', 148)],
        'accents': [('lantern_stone', 84), ('fern', 36), ('flower', 26), ('sign', 64), ('rock_boulder_mossy', 68)],
        'rim': [('bamboo', 164), ('tree_cherry', 168), ('pine', 162), ('shrine_stone', 154)],
        'rocks': ['rock_moss_set_02-1', 'rock_moss_set_02-4'],
        'bridge_prop': ('bridge_red_arch', 136),
        'grass_clumps': 22,
    },
    'payon_cave': {
        'mode': 'crypt', 'feature': 'none', 'green': False,
        'materials': ['cobble', 'slate', 'dirt', 'stone', 'ashrock', 'limestone'],
        'landmarks': [
            ('Ancestral Cave Shrine', 'shrine_stone', 188),
            ('Subterranean Torii', 'torii_gate', 176),
            ('Sacred Bell Altar', 'altar', 174),
            ('Ruined Shrine House', 'house_ruin', 158),
        ],
        'trees': [('stalagmite', 138), ('crystal_cluster', 106)],
        'accents': [('brazier', 94), ('lantern_stone', 86), ('tombstone', 78), ('stalagmite', 96), ('ruin_curb', 54)],
        'rim': [('stalagmite', 152), ('shrine_stone', 158), ('torii_gate', 156), ('rock_cliff_crag', 98)],
        'rocks': ['rock_09'],
        'bridge_prop': ('bridge_red_arch', 128),
        'grass_clumps': 0,
    },
    'sunken_ship': {
        'mode': 'reef', 'feature': 'water', 'green': False,
        'materials': ['plank', 'coast_sand_01', 'cobble', 'coast_sand_01', 'shallows', 'deep'],
        'landmarks': [
            ('Galleon Stern Hull', 'ship', 212),
            ('Corsair Quarterdeck', 'ship', 186),
            ('Flooded Cargo Crane', 'gears', 154),
            ('Barnacle Sea Arch', 'arch', 164),
        ],
        'trees': [('coral', 118)],
        'accents': [('crate', 74), ('pier_post', 78), ('brazier', 88), ('coral', 72), ('cart', 92)],
        'rim': [('ship', 188), ('coral', 134), ('arch', 154), ('rock_cliff_crag', 96)],
        'rocks': [],  # Ship decks & atolls: NO forest moss boulders!
        'bridge_prop': ('bridge', 128),
        'grass_clumps': 0,
    },
    'turtle_island': {
        'mode': 'payon', 'feature': 'water', 'green': True,
        'materials': ['grass', 'lush', 'coast_sand_01', 'cobble', 'shallows', 'water'],
        'landmarks': [
            ('Great Stone Turtle', 'turtle', 204),
            ('Island Fortress Shrine', 'shrine_stone', 182),
            ('Eastern Harbor Torii', 'torii', 178),
            ('Shell Watch Pavilion', 'cottage', 156),
        ],
        'trees': [('palm', 158), ('palm_double', 154), ('bamboo', 148), ('tree_cherry', 156)],
        'accents': [('lantern_stone', 82), ('pier_post', 74), ('fern', 38), ('flower', 28), ('rock_boulder_mossy', 72)],
        'rim': [('palm_giant', 172), ('turtle', 168), ('bamboo', 158), ('rock_boulder_mossy', 86)],
        'rocks': ['rock_moss_set_02-1', 'rock_09'],
        'bridge_prop': ('bridge_red_arch', 134),
        'grass_clumps': 20,
    },
    'sograt_desert': {
        'mode': 'dunes', 'feature': 'water', 'green': False,
        'materials': ['sand', 'sandstone', 'dirt', 'sandcliff', 'cobble', 'water'],
        'landmarks': [
            ('Morroc Oasis Obelisk', 'obelisk', 194),
            ('Sandstone Caravan Arch', 'arch', 172),
            ('Desert Wind Mesa', 'mound', 178),
            ('Merchant Caravan Post', 'cart', 128),
        ],
        'trees': [('cactus_flower', 118), ('cactus_small', 88), ('palm_tall', 162), ('palm_double', 152)],
        'accents': [('desert_bone', 62), ('cactus_small', 76), ('ruin_pillar', 134), ('ruin_column_fallen', 58), ('ruin_stump', 72), ('sign', 66)],
        'rim': [('mound', 174), ('palm_giant', 168), ('cactus_flower', 124), ('rock_cliff_crag', 102)],
        'rocks': ['rock_09'],  # Warm desert sandstone tint via mode='dunes'; ZERO basalt lava stones!
        'bridge_prop': ('bridge', 124),
        'grass_clumps': 0,
    },
    'sograt_rift': {
        'mode': 'dunes', 'feature': 'none', 'green': False,
        'materials': ['sand', 'clay', 'sandstone', 'sandcliff', 'cobble', 'gravel'],
        'landmarks': [
            ('Phreeoni Sinkhole Obelisk', 'obelisk', 206),
            ('Half-Buried Sphinx', 'sphinx', 196),
            ('Shattered Sandstone Mesa', 'mound', 184),
            ('Ruined Caravan Camp', 'cart', 128),
        ],
        'trees': [('cactus_flower', 116), ('tree_dead', 148)],
        'accents': [('desert_bone', 68), ('ruin_pillar', 138), ('ruin_column_fallen', 62), ('ruin_curb', 54), ('brazier', 92)],
        'rim': [('mound', 182), ('obelisk', 178), ('ruin_pillar', 152), ('rock_cliff_crag', 108)],
        'rocks': ['rock_09'],
        'bridge_prop': ('bridge', 124),
        'grass_clumps': 0,
    },
    'ant_hell': {
        'mode': 'dunes', 'feature': 'none', 'green': False,
        'materials': ['dirt', 'clay', 'sand', 'sandcliff', 'sandstone', 'gravel'],
        'landmarks': [
            ('Royal Brood Mound', 'mound', 202),
            ('Soldier Termite Spire', 'mound', 176),
            ('Crystalline Hive Cluster', 'crystal_cluster', 146),
            ('Excavation Timber Support', 'mine', 168),
        ],
        'trees': [('mound', 144), ('stalagmite', 128)],
        'accents': [('crystal_cluster', 88), ('desert_bone', 58), ('stalagmite', 92), ('rock_cliff_crag', 78)],
        'rim': [('mound', 178), ('stalagmite', 148), ('rock_cliff_crag', 106), ('crystal_cluster', 118)],
        'rocks': ['rock_09'],  # Earthen burrow: ZERO volcanic lava basalt!
        'bridge_prop': ('bridge', 122),
        'grass_clumps': 0,
    },
    'morroc_pyramid': {
        'mode': 'dunes', 'feature': 'none', 'green': False,
        'materials': ['sandstone', 'sand', 'limestone', 'cobble', 'stone', 'sandcliff'],
        'landmarks': [
            ('Grand Stepped Pyramid', 'pyramid', 218),
            ('Pharaoh Sun Obelisk', 'obelisk', 196),
            ('Sarcophagus Portal', 'arch', 172),
            ('Guardian Jackal Statue', 'sphinx', 184),
        ],
        'trees': [],
        'accents': [('brazier', 98), ('ruin_pillar', 144), ('ruin_column_fallen', 62), ('ruin_stump', 78), ('ruin_curb', 54), ('crate', 66)],
        'rim': [('pyramid', 188), ('obelisk', 184), ('ruin_pillar', 156), ('arch', 162)],
        'rocks': [],  # Sandstone temple interior: ZERO forest boulders!
        'bridge_prop': ('bridge', 124),
        'grass_clumps': 0,
    },
    'morroc_sphinx': {
        'mode': 'dunes', 'feature': 'none', 'green': False,
        'materials': ['sandstone', 'limestone', 'cobble', 'sand', 'stone', 'sandcliff'],
        'landmarks': [
            ('Great Guardian Sphinx', 'sphinx', 224),
            ('Hypostyle Sun Obelisk', 'obelisk', 202),
            ('Pharaoh’s Judgment Altar', 'altar', 182),
            ('Sandstone Sanctuary Dome', 'pyramid', 192),
        ],
        'trees': [],
        'accents': [('brazier', 102), ('ruin_pillar', 148), ('ruin_column_fallen', 64), ('ruin_stump', 82), ('obelisk', 146)],
        'rim': [('sphinx', 192), ('obelisk', 186), ('ruin_pillar', 162), ('arch', 164)],
        'rocks': [],  # Monumental temple: ZERO basalt magma stones or moss rocks!
        'bridge_prop': ('bridge', 126),
        'grass_clumps': 0,
    },
    'geffen_dungeon': {
        'mode': 'crypt', 'feature': 'none', 'green': False,
        'materials': ['lichen', 'slate', 'cobble', 'mossy_cobblestone', 'stone', 'ashrock'],
        'landmarks': [
            ('Geffen Arcane Spire', 'tower_geffen', 228),
            ('Geffenia Gothic Portal', 'gothic', 188),
            ('Cursed Rune Altar', 'altar', 178),
            ('Fallen Mage Tower', 'spire', 192),
        ],
        'trees': [('tree_dead', 148), ('tree_dark_gnarled', 144)],
        'accents': [('standing_stone', 124), ('brazier', 94), ('tombstone', 82), ('ruin_pillar', 136), ('house_ruin', 142)],
        'rim': [('tower_geffen', 204), ('gothic', 174), ('standing_stone', 148), ('tree_dead', 156)],
        'rocks': [],
        'bridge_prop': ('bridge', 126),
        'grass_clumps': 0,
    },
    'orc_village': {
        'mode': 'field', 'feature': 'water', 'green': True,
        'materials': ['olive', 'grass', 'dirt', 'plank', 'mud', 'water'],
        'landmarks': [
            ('Chieftain War Longhouse', 'longhouse', 206),
            ('Horned Skull War-Gate', 'skullgate', 194),
            ('Eastern Kraal Lodge', 'longhouse', 182),
            ('Camp Supply Wagon', 'cart', 124),
        ],
        'trees': [('pine', 156), ('oak', 148), ('tree_tall_cluster', 164), ('tree_ancient_variant', 152)],
        'accents': [('brazier', 96), ('crate', 72), ('sign', 68), ('skullgate', 138), ('rock_boulder_mossy', 74)],
        'rim': [('pine', 168), ('tree_tall_cluster', 174), ('longhouse', 172), ('skullgate', 164)],
        'rocks': ['rock_moss_set_02-1', 'rock_09'],
        'bridge_prop': ('bridge', 128),
        'grass_clumps': 18,
    },
    'orc_dungeon': {
        'mode': 'cave', 'feature': 'none', 'green': False,
        'materials': ['rocky_terrain_02', 'dirt', 'slate', 'plank', 'gravel', 'ashrock'],
        'landmarks': [
            ('Underground Skull Gate', 'skullgate', 196),
            ('Subterranean War Lodge', 'longhouse', 184),
            ('Warlord Anvil Hoist', 'mine', 182),
            ('Bone Ossuary Pile', 'dragon', 164),
        ],
        'trees': [('stalagmite', 138)],
        'accents': [('brazier', 98), ('crate', 72), ('minecart', 92), ('stalagmite', 98), ('tombstone', 78)],
        'rim': [('skullgate', 172), ('stalagmite', 152), ('rock_cliff_crag', 104), ('mine', 168)],
        'rocks': ['rock_09'],
        'bridge_prop': ('bridge', 124),
        'grass_clumps': 0,
    },
    'clock_tower': {
        'mode': 'crypt', 'feature': 'none', 'green': False,
        'materials': ['cobble', 'stone', 'limestone', 'brick', 'sandstone', 'metal'],
        'landmarks': [
            ('Grand Al De Baran Clockface', 'clock', 226),
            ('Mainspring Escapement', 'gears', 186),
            ('Chronometer Belfry Spire', 'spire', 194),
            ('Sealed Vault Gate', 'grate', 168),
        ],
        'trees': [],
        'accents': [('gears', 118), ('brazier', 94), ('valve', 88), ('ruin_pillar', 138), ('lantern_stone', 82)],
        'rim': [('clock', 196), ('gears', 168), ('arch', 162), ('spire', 178)],
        'rocks': [],  # Clockwork hall: ZERO forest boulders or lava cracks!
        'bridge_prop': ('bridge', 128),
        'grass_clumps': 0,
    },
    'glast_heim': {
        'mode': 'crypt', 'feature': 'none', 'green': False,
        'materials': ['slate', 'mossy_cobblestone', 'cobble', 'stone', 'ashrock', 'lichen'],
        'landmarks': [
            ('Glast Heim Dark Citadel', 'darktower', 228),
            ('Shattered Cathedral Rose', 'gothic', 198),
            ('Chivalry Cursed Altar', 'altar', 182),
            ('Fallen Abbey Ruin', 'house_ruin', 166),
        ],
        'trees': [('tree_dead', 156), ('tree_dark_gnarled', 152)],
        'accents': [('tombstone', 84), ('brazier', 96), ('ruin_pillar', 142), ('ruin_column_fallen', 64), ('standing_stone', 124)],
        'rim': [('darktower', 202), ('gothic', 182), ('tree_dead', 164), ('arch', 164)],
        'rocks': [],
        'bridge_prop': ('bridge', 128),
        'grass_clumps': 0,
    },
    'juno_plateau': {
        'mode': 'field', 'feature': 'water', 'green': True,
        'materials': ['olive', 'grass', 'aerial_grass_rock', 'dirt', 'sandstone', 'water'],
        'landmarks': [
            ('Sage Sky Pavilion', 'pavilion', 214),
            ('Juno Observatory Spire', 'spire', 202),
            ('Odin Rune Monolith', 'standing_stone', 164),
            ('Highland Wind Arch', 'arch', 168),
        ],
        'trees': [('birch', 154), ('pine', 158), ('oak', 148), ('tree_sapling', 98)],
        'accents': [('standing_stone', 122), ('flower', 28), ('sign', 66), ('ruin_pillar', 132), ('river_stone_post', 66)],
        'rim': [('pavilion', 184), ('pine', 168), ('birch', 162), ('rock_cliff_crag', 102)],
        'rocks': ['rock_09', 'rock_moss_set_02-1'],
        'bridge_prop': ('bridge', 134),
        'grass_clumps': 18,
    },
    'magma_volcano': {
        'mode': 'cave', 'feature': 'lava', 'green': False,
        'materials': ['basalt', 'ashrock', 'rocky_terrain_02', 'slate', 'clay', 'lava'],
        'landmarks': [
            ('Erupting Caldera Vent', 'volcano', 216),
            ('Blazing Magma Spire', 'basalt', 188),
            ('Thor Core Blast Gate', 'skullgate', 184),
            ('Elder Wyrm Skeleton', 'dragon', 178),
        ],
        'trees': [('basalt', 142), ('stalagmite', 136)],
        'accents': [('basalt', 98), ('brazier', 96), ('volcano', 138), ('rock_cliff_crag', 86)],
        'rim': [('volcano', 186), ('basalt', 164), ('stalagmite', 152), ('rock_cliff_crag', 108)],
        'rocks': ['rock_09'],  # Authentic volcanic biome: basalt & lava belong ONLY here!
        'bridge_prop': ('bridge', 126),
        'grass_clumps': 0,
    },
    'abyss_lake': {
        'mode': 'crypt', 'feature': 'water', 'green': False,
        'materials': ['slate', 'aerial_grass_rock', 'lichen', 'cobble', 'limestone', 'deep'],
        'landmarks': [
            ('Ancient Dragon Skeleton', 'dragon', 218),
            ('Abyss Dragon Seal', 'altar', 188),
            ('Sealed Wyrm Monolith', 'standing_stone', 168),
            ('Crater Ruin Arch', 'arch', 172),
        ],
        'trees': [('crystal_cluster', 126), ('stalagmite', 136), ('pine', 152)],
        'accents': [('dragon', 138), ('crystal_cluster', 88), ('ruin_pillar', 142), ('ruin_column_fallen', 64), ('brazier', 94)],
        'rim': [('dragon', 184), ('standing_stone', 158), ('crystal_cluster', 128), ('rock_cliff_crag', 106)],
        'rocks': ['rock_09'],
        'bridge_prop': ('bridge', 128),
        'grass_clumps': 0,
    },
    'thanatos_tower': {
        'mode': 'frost', 'feature': 'none', 'green': False,
        'materials': ['limestone', 'lichen', 'cobble', 'stone', 'slate', 'sandstone'],
        'landmarks': [
            ('Thanatos Sky Citadel', 'darktower', 232),
            ('Floating Angelic Pavilion', 'pavilion', 208),
            ('Summit Seal Altar', 'altar', 192),
            ('Celestial Choir Arch', 'gothic', 188),
        ],
        'trees': [('standing_stone', 148)],
        'accents': [('brazier', 98), ('ruin_pillar', 146), ('ruin_column_fallen', 64), ('standing_stone', 124), ('arch', 148)],
        'rim': [('darktower', 204), ('pavilion', 188), ('gothic', 178), ('standing_stone', 156)],
        'rocks': [],
        'bridge_prop': ('bridge', 132),
        'grass_clumps': 0,
    },
    'ice_dungeon': {
        'mode': 'frost', 'feature': 'ice', 'green': False,
        'materials': ['ice', 'slush', 'limestone', 'stone', 'slate', 'shallows'],
        'landmarks': [
            ('Towering Glacier Wall', 'glacier', 218),
            ('Permafrost Ice Monolith', 'ice', 196),
            ('Crystal Cavern Cluster', 'crystal_cluster', 156),
            ('Frozen Cavern Arch', 'arch', 168),
        ],
        'trees': [('ice', 148), ('glacier', 156), ('crystal_cluster', 124)],
        'accents': [('ice', 98), ('crystal_cluster', 86), ('glacier', 118), ('stalagmite', 96)],
        'rim': [('glacier', 188), ('ice', 174), ('crystal_cluster', 134), ('stalagmite', 146)],
        'rocks': [],  # Pure glacier & crystal cave: ZERO magma basalt stones!
        'bridge_prop': ('bridge', 126),
        'grass_clumps': 0,
    },
    'rachel_sanctuary': {
        'mode': 'frost', 'feature': 'water', 'green': False,
        'materials': ['limestone', 'stone', 'lacquer', 'cobble', 'sandstone', 'water'],
        'landmarks': [
            ('Grand Temple of Freya', 'sanctuary', 224),
            ('Cheshrumnir Astral Spire', 'spire', 204),
            ('Crimson Inner Altar', 'altar', 184),
            ('Sacred Cloister Pavilion', 'pavilion', 188),
        ],
        'trees': [],
        'accents': [('brazier', 102), ('ruin_pillar', 146), ('lantern_stone', 86), ('arch', 152), ('river_stone_post', 68)],
        'rim': [('sanctuary', 194), ('spire', 186), ('pavilion', 178), ('arch', 166)],
        'rocks': [],
        'bridge_prop': ('bridge', 128),
        'grass_clumps': 0,
    },
    'biolabs_wing': {
        'mode': 'crypt', 'feature': 'water', 'green': False,
        'materials': ['metal', 'slate', 'stone', 'brick', 'cobble', 'lagoon'],
        'landmarks': [
            ('Somatology Reactor Dome', 'lab', 216),
            ('Clone Stasis Pod Array', 'pods', 184),
            ('Mutagen Specimen Tank', 'tank', 182),
            ('Containment Bulkhead', 'grate', 168),
        ],
        'trees': [],
        'accents': [('pods', 128), ('tank', 132), ('valve', 92), ('gears', 108), ('crate', 68)],
        'rim': [('lab', 192), ('pods', 168), ('tank', 168), ('grate', 162)],
        'rocks': [],  # High-tech Rekenber lab: ZERO mossy forest rocks or lava cracks!
        'bridge_prop': ('bridge', 126),
        'grass_clumps': 0,
    },
    'biolabs_core': {
        'mode': 'crypt', 'feature': 'none', 'green': False,
        'materials': ['metal', 'slate', 'brick', 'stone', 'cobble', 'lichen'],
        'landmarks': [
            ('Central Containment Core', 'lab', 228),
            ('Transcendent Stasis Pods', 'pods', 194),
            ('Bio-Specimen Main Tank', 'tank', 192),
            ('Core Pressure Turbine', 'gears', 174),
        ],
        'trees': [],
        'accents': [('pods', 136), ('tank', 138), ('valve', 96), ('gears', 114), ('brazier', 92)],
        'rim': [('lab', 198), ('pods', 174), ('tank', 174), ('gears', 164)],
        'rocks': [],
        'bridge_prop': ('bridge', 128),
        'grass_clumps': 0,
    },
}

LEGACY_SIX = {
    'meadow': (42, 32),
    'forest': (32, 27),
    'payon': (29, 27),
    'morroc': (33, 27),
    'arena': (22, 20),
    'lair': (25, 23),
}



# Props that must never be used as scattered scenery: these are whole set
# pieces (a floating sky island, a galleon, a wizard tower). They belong as the
# one landmark the map is built around, not as trees.
SCENERY_BANNED = {'pavilion', 'ship', 'darktower', 'volcano', 'pyramid', 'sphinx',
                  'sanctuary', 'tower_geffen', 'lab', 'glacier', 'ice', 'turtle',
                  'dragon', 'spire', 'gothic', 'skullgate', 'mine'}



# One species repeated hundreds of times reads as a picket fence, not a
# treeline. Each biome gets a small supporting cast that belongs to it.
BIOME_VARIETY = {
    'sunken_ship': [('coral', 118), ('pier_post', 96), ('ruin_column_fallen', 66), ('arch', 164)],
    'thanatos_tower': [('standing_stone', 124), ('tree_dead', 148), ('ruin_column_fallen', 64),
                       ('tombstone', 82), ('ruin_pillar', 138)],
    'juno_plateau': [('pine', 158), ('birch', 150), ('rock_cliff_crag', 96), ('tree_sapling', 94)],
    'byalan_reef': [('coral', 122), ('crystal_cluster', 104), ('ruin_pillar', 126), ('pier_post', 78)],
    'mjolnir_mine': [('stalagmite', 132), ('crystal_cluster', 106), ('rock_cliff_crag', 84)],
    'sograt_desert': [('cactus_small', 88), ('palm_tall', 162), ('cactus_flower', 112),
                      ('ruin_column_fallen', 60)],
    'glast_heim': [('tree_dead', 156), ('standing_stone', 120), ('ruin_pillar', 140),
                   ('ruin_column_fallen', 62), ('brazier', 96)],
    'ice_dungeon': [('glacier', 0), ('stalagmite', 130), ('ruin_column_fallen', 62), ('lichen', 0)],
}


def clean_profile(prof, biome=None):
    """Drop forbidden set pieces and de-duplicate, widening height spread."""
    def unique(items):
        seen = {}
        for pid, h in items:
            if pid in SCENERY_BANNED:
                continue
            if pid in seen:
                # Same prop twice: keep the taller role only, and nudge it so the
                # two uses don't tile into an obvious repeated wall.
                seen[pid] = max(seen[pid], h)
                continue
            seen[pid] = h
        return sorted(seen.items(), key=lambda kv: -kv[1])
    out = dict(prof)
    for key in ('trees', 'accents', 'rim'):
        out[key] = unique(prof.get(key, []))
    extra = BIOME_VARIETY.get(biome, []) if biome else []
    extra = [(pid, h) for pid, h in extra if h > 0 and pid not in SCENERY_BANNED]
    if extra:
        out['trees'] = unique(list(out['trees']) + extra)
    if not out['trees'] and out['accents']:
        out['trees'] = out['accents'][:2]
    return out


def parse_overhaul_maps():
    """Parse OVERHAUL_MAPS and ATLAS_REGIONS directly from JS modules."""
    content_js = (ROOT / 'src/overhaul-content.js').read_text(encoding='utf-8')
    atlas_js = (ROOT / 'src/atlas.js').read_text(encoding='utf-8')

    region_names = {}
    for m in re.finditer(r"id:\s*'([^']+)',\s*name:\s*'([^']+)'", atlas_js):
        region_names[m.group(1)] = m.group(2)

    # Extract each map object block inside OVERHAUL_MAPS
    arr_start = content_js.index('export const OVERHAUL_MAPS = [')
    arr_end = content_js.index('export const OVERHAUL_MAP_BY_ID')
    body = content_js[arr_start:arr_end]

    maps = []
    for block in re.findall(r'\{[^{}]*?id:\s*\'[^\']+\'[^{}]*?\}', body, flags=re.S):
        def s(field, default=''):
            m = re.search(rf"{field}:\s*'([^']*)'", block)
            return m.group(1) if m else default

        def iv(field, default=0):
            m = re.search(rf"{field}:\s*(\d+)", block)
            return int(m.group(1)) if m else default

        lv_m = re.search(r'levels:\s*\[\s*(\d+)\s*,\s*(\d+)\s*\]', block)
        sp_m = re.search(r'species:\s*\[([^\]]+)\]', block)
        species = [x.strip().strip("'") for x in sp_m.group(1).split(',') if x.strip()]
        reg = s('region')
        maps.append({
            'id': s('id'),
            'region': reg,
            'regionName': region_names.get(reg, reg),
            'theme': s('theme'),
            'variant': iv('variant'),
            'name': s('name'),
            'roCode': s('roCode'),
            'type': s('type'),
            'levels': [int(lv_m.group(1)), int(lv_m.group(2))],
            'color': s('color'),
            'note': s('note'),
            'subtitle': s('subtitle'),
            'species': species,
            'miniBoss': s('miniBoss') or None,
            'count': iv('count', 9),
            'archetype': s('archetype'),
            'biome': s('biome'),
        })
    assert len(maps) == 81, f'Expected 81 maps, parsed {len(maps)}'
    return maps


# Keep the old coordinates available for provenance and save migration.
import importlib.util
_spec=importlib.util.spec_from_file_location('regional_topology',Path(__file__).with_name('regional-topology.py'))
_topology=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_topology)
def make_topology(m,rng):
    bounds=LEGACY_SIX.get(m['id'],(38+(m['variant']%3)*2,30+(m['variant']%2)*2))
    return _topology.make_topology(m,rng,bounds)

def build_world_package(m, topo):
    """Build layout.json, surface.json, and unique biome-pure surface-mask.png for one map."""
    signature = SIGNATURES.get(m['id'])
    prof = clean_profile({**BIOME_PROFILES[m['biome']], **(signature or {})}, None if signature else m['biome'])
    seed_int = int.from_bytes(sha256(m['id'].encode()).digest()[:4], 'little')
    rng = random.Random(seed_int)

    bx, by = topo['bounds']['x'], topo['bounds']['y']
    # Tight scenic frame (1.15x bounds) so ~76%+ of the visible diamond is playable floor!
    ex, ey = round(bx * 1.15, 2), round(by * 1.15, 2)
    grid = topo['grid']
    gw, gh = bx * 2 + 1, by * 2 + 1

    def is_walk(wx, wy):
        ix, iy = round(wx) + bx, round(wy) + by
        if 0 <= ix < gw and 0 <= iy < gh:
            return grid[iy][ix]
        return False

    def near_walk(wx, wy, rad=2):
        ix, iy = round(wx) + bx, round(wy) + by
        for dy in range(-rad, rad + 1):
            for dx in range(-rad, rad + 1):
                if 0 <= ix + dx < gw and 0 <= iy + dy < gh and grid[iy + dy][ix + dx]:
                    return True
        return False

    # 1. Paint 320x320 RGBA surface-mask.png:
    # R = roads & plazas, G = rivers/canals/lava/ice channels, B = biome ground variation, A = lighting
    M = 512
    r_im = Image.new('L', (M, M), 0)
    g_im = Image.new('L', (M, M), 0)
    b_im = Image.new('L', (M, M), 118)
    a_im = Image.new('L', (M, M), 162)

    r_draw = ImageDraw.Draw(r_im)
    g_draw = ImageDraw.Draw(g_im)
    b_draw = ImageDraw.Draw(b_im)
    a_draw = ImageDraw.Draw(a_im)

    def to_px(wx, wy):
        return (
            round((wx / (2 * ex) + 0.5) * (M - 1)),
            round((wy / (2 * ey) + 0.5) * (M - 1)),
        )

    # ---------------------------------------------------------------------
    # Control fields. Roads, water and district floors are *authored shapes*
    # with crisp edges; only banks and ground drifts are soft. Painting the
    # mask with thin PIL lines plus a 3-4 px blur produced a single washed-out
    # material across the whole diamond, which is what made every map read as
    # an over-detailed blur.
    # ---------------------------------------------------------------------
    import numpy as np
    xx,yy=np.meshgrid(np.linspace(-ex,ex,M),np.linspace(-ey,ey,M))
    brush=2*ex/(M-1)          # world units per mask pixel
    seedf=float(seed_int%1000)

    def poly_dist(pts):
        d=np.full((M,M),1e9,dtype=np.float64)
        for (ax_,ay_),(bx_,by_) in zip(pts,pts[1:]):
            dx,dy=bx_-ax_,by_-ay_
            l2=dx*dx+dy*dy or 1e-6
            t=np.clip(((xx-ax_)*dx+(yy-ay_)*dy)/l2,0,1)
            d=np.minimum(d,np.hypot(xx-(ax_+dx*t),yy-(ay_+dy*t)))
        return d

    route_dist=np.full((M,M),1e9,dtype=np.float64)
    for poly in topo['routes']:
        route_dist=np.minimum(route_dist,poly_dist(poly))
    # Hunt clearings belong to the road network: a wide bare clearing per pocket.
    # Hunt pockets are open ground: they add a faint worn threshold at the edge
    # of the clearing, never a paved disc. Painted discs read as coins on grass.
    worn=np.zeros((M,M),dtype=np.float64)
    for z in topo['zones']:
        k=np.clip(1-(np.hypot(xx-z['x'],yy-z['y'])-z['r']*0.78)/2.4,0,1)
        worn=np.maximum(worn,k*0.30)
    # Route polylines are only two or three points long, so bend them before
    # sampling: a lane should wander like a footpath, not join dots with rulers.
    def catmull(pts, per_seg=10):
        if len(pts) < 3:
            return pts
        out=[]
        ext=[pts[0]]+list(pts)+[pts[-1]]
        for i in range(1,len(ext)-2):
            p0,p1,p2,p3=ext[i-1],ext[i],ext[i+1],ext[i+2]
            for k in range(per_seg):
                t=k/per_seg; t2=t*t; t3=t2*t
                out.append(tuple(0.5*((2*p1[j])+(-p0[j]+p2[j])*t+
                    (2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2+
                    (-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t3) for j in range(2)))
        out.append(pts[-1])
        return out
    route_dist=np.full((M,M),1e9,dtype=np.float64)
    for poly in topo['routes']:
        route_dist=np.minimum(route_dist,poly_dist(catmull(poly)))
    # Slight noise on the lane edge so roads meander instead of reading as tubes.
    road_d=route_dist+0.42*np.sin(xx*.37+yy*.29+seedf*.07)+0.26*np.sin(yy*.61-seedf*.11)

    # World-space widths so every map reads the same on screen: a ~7 unit lane
    # is roughly four character strides, close to RO's path width.
    path_half=2.5
    road_field=np.maximum(np.clip(1-(road_d-path_half)/brush,0,1),worn)
    bank_d=np.full((M,M),1e9,dtype=np.float64)
    for band in topo['water_bands']:
        bank_d=np.minimum(bank_d,poly_dist(band))
    water_half=6.0
    water_field=np.clip(1-(bank_d-water_half)/brush,0,1)
    # Trodden shoulder so the shoreline has a readable band of bare ground.
    r_field=np.maximum(road_field,np.clip(1-(bank_d-water_half-1.6)/brush,0,1)*0.5)

    # ---------------------------------------------------------------------
    # Ground variation: broad authored drifts, not a full-map checkerboard.
    # ---------------------------------------------------------------------
    drift=(np.sin(xx*.115+seedf*.11)*np.cos(yy*.093-seedf*.07)
           +.55*np.sin(xx*.21+yy*.17+seedf*.21)
           +.32*np.cos(xx*.33-yy*.27+seedf*.13))/1.87
    noise=np.sin(xx*.71+yy*.53+seedf)*np.cos(xx*.48-yy*.62+seedf*.3)
    b_field=.50+.42*drift+.09*noise
    # Clearings and roads are packed, paler ground: flatten the drift there.
    b_field=b_field*(1-.80*np.clip(1-(road_d-path_half-2.5)/6.0,0,1))
    b_field=np.clip(b_field,.06,.995)

    r_im=Image.fromarray(np.uint8(np.clip(r_field,0,1)*238))
    g_im=Image.fromarray(np.uint8(np.clip(water_field,0,1)*255))
    b_im=Image.fromarray(np.uint8(np.clip(b_field,0,1)*246))

    # ---------------------------------------------------------------------
    # Lighting: composed, not uniform. Walkable floor full bright, scenic
    # shoulders darker, outer rim darkest, with a subtle dapple.
    # ---------------------------------------------------------------------
    ix=np.clip(np.rint(xx).astype(int)+bx,0,gw-1)
    iy=np.clip(np.rint(yy).astype(int)+by,0,gh-1)
    floor=np.array(grid,dtype=bool)[iy,ix] & (abs(xx)<=bx) & (abs(yy)<=by)
    radius=np.maximum(abs(xx)/ex,abs(yy)/ey)
    shoulder=np.clip((radius-.78)/.22,0,1)
    light_field=np.where(floor,1.0,np.where(radius<1.0,.80,.62))
    light_field=light_field*(1.0-.08*np.clip(yy/ey,0,1))-.07*shoulder
    macro=(0.045*np.sin(xx*.16+yy*.11+seedf*.7)
           +0.035*np.sin(xx*.09-yy*.19+seedf*.31)
           +0.028*np.sin(yy*.27+seedf*.53))
    light_field=light_field*(1.0+0.035*np.sin(xx*.61+yy*.43+seedf))+macro
    a_im=Image.fromarray(np.uint8(np.clip(light_field,0,1)*255))

    # ---------------------------------------------------------------------
    # Boss halls get a wide stone apron so the arena reads as built ground
    # inside a wild landscape instead of more grass.
    # ---------------------------------------------------------------------
    stone = Image.new('L',(M,M),0)
    stone_draw=ImageDraw.Draw(stone)
    if m['type']=='Boss':
        z=topo['zones'][-1]
        cx,cy=to_px(z['x'],z['y'])
        rr=min(z['r'],12)*0.72*M/(2*ex)
        stone_draw.ellipse((cx-rr,cy-rr*0.7,cx+rr,cy+rr*0.7),fill=120)
        nx,ny=to_px(*topo['routes'][0][-2])
        stone_draw.line([(nx,ny),(cx,cy)],fill=105,width=7)
    # A small worn apron at the arrival portal, not a plaza.
    dx_,dy_=to_px(topo['deploy']['x'],topo['deploy']['y'])
    stone_draw.ellipse((dx_-14,dy_-9,dx_+14,dy_+9),fill=96)
    stone=stone.filter(ImageFilter.GaussianBlur(2.5))
    stone_a=np.array(stone).astype(np.float64)/255.0
    # The apron uses the same road material as the lanes: a worn, packed centre.
    r_im=Image.fromarray(np.uint8(np.maximum(np.array(r_im).astype(np.float64)*(1-0.25*stone_a),stone_a*215)))
    # Packed ground is even: flatten the wild drift under it.
    b_im=Image.fromarray(np.uint8(np.array(b_im).astype(np.float64)*(1-.50*stone_a)+140*.50*stone_a))

    if signature:
        # Stamp the new district floors into the actual renderer mask, never
        # into the navigation grid. Keep channels non-walkable and untouched.
        stamps = np.zeros_like(floor)
        for z in topo['zones']:
            stamps |= motif_mask(np, signature['motif'], xx, yy, z['x'], z['y'], min(z['r'],12))
        stamps &= floor & (water_field<.1)
        r_im=Image.fromarray(np.where(stamps,np.maximum(np.array(r_im),212),np.array(r_im)).astype(np.uint8))
        b_im=Image.fromarray(np.where(stamps,164,np.array(b_im)).astype(np.uint8))

    # ---------------------------------------------------------------------
    # Soften borders only: a 1 px blur hides the pixel staircase without
    # erasing the authored edges.
    # ---------------------------------------------------------------------
    r_im=r_im.filter(ImageFilter.GaussianBlur(1.1))
    g_im=g_im.filter(ImageFilter.GaussianBlur(1.1))
    b_im=b_im.filter(ImageFilter.GaussianBlur(1.7))
    a_im=a_im.filter(ImageFilter.GaussianBlur(1.2))
    mask_rgba = Image.merge('RGBA', (r_im, g_im, b_im, a_im))

    # 2. Build smooth 65x65 elevation relief grid:
    # Flat/gentle along walkable roads & plazas, depressed in water/lava channels, elevated on scenic cliffs/walls!
    nx = ny = 129
    tenths = []
    for j in range(ny):
        wy = ey * (2 * j / (ny - 1) - 1)
        for i in range(nx):
            wx = ex * (2 * i / (nx - 1) - 1)
            px = min(M - 1, max(0, round((wx / (2 * ex) + 0.5) * (M - 1))))
            py = min(M - 1, max(0, round((wy / (2 * ey) + 0.5) * (M - 1))))
            rd = r_im.getpixel((px, py)) / 255.0
            gd = g_im.getpixel((px, py)) / 255.0
            rim = max(0.0, max(abs(wx / ex), abs(wy / ey)) - 0.80) / 0.20
            undul = 2.4 * math.sin(wx * 0.13 + (seed_int % 19)) * math.cos(wy * 0.15 + (seed_int % 23))
            if is_walk(wx, wy):
                # Walkable floor breathes gently; roads stay nearly flat so the
                # camera never looks at a wobbling path.
                h_val = 1.6 + undul * (1.0 - 0.80 * rd)
            elif gd > 0.35 and rd < 0.45:
                h_val = -8.5 * gd
            else:
                # Scenic shoulders lift clearly above the floor (2-4 character
                # heights) so treelines and cliffs frame the play space.
                wall_boost = 15.0 if m['type'] != 'Field' else 8.5
                h_val = 3.0 + wall_boost * (1.0 - rd) + 17.0 * (rim ** 1.4) + undul
            tenths.append(int(round(h_val * 10)))

    # 3. Place planned Landmarks, Bridges, Biome Accents, and Outer Framing Rim!
    objects = []
    landmarks_meta = []
    placed = []

    def road_hit(wx, wy, radius):
        for poly in topo['routes']:
            for (ax_, ay_), (bx_, by_) in zip(poly, poly[1:]):
                dx, dy = bx_ - ax_, by_ - ay_
                l2 = dx * dx + dy * dy or 1e-6
                t = max(0.0, min(1.0, ((wx - ax_) * dx + (wy - ay_) * dy) / l2))
                if math.hypot(wx - (ax_ + dx * t), wy - (ay_ + dy * t)) < radius:
                    return True
        for z in topo['zones']:
            if math.hypot(wx - z['x'], wy - z['y']) < z['r'] * 0.92:
                return True
        return False

    def can_place(wx, wy, min_dist=4.2, allow_walk=False):
        if not allow_walk and is_walk(wx, wy):
            # Allow placing on wide open Field shoulders if not blocking route centerlines/deploy/zones
            if m['type'] != 'Field':
                return False
            if math.hypot(wx - topo['deploy']['x'], wy - topo['deploy']['y']) < 7.5:
                return False
            for z in topo['zones']:
                if math.hypot(wx - z['x'], wy - z['y']) < 6.5:
                    return False
            for poly in topo['routes']:
                for rx_p, ry_p in poly:
                    if math.hypot(wx - rx_p, wy - ry_p) < 4.5:
                        return False
        for ox, oy, od in placed:
            if math.hypot(wx - ox, wy - oy) < max(min_dist, od):
                return False
        return True

    def add_obj(prop_id, wx, wy, height, min_dist=4.0, flip=None, allow_walk=False):
        if not can_place(wx, wy, min_dist, allow_walk=allow_walk):
            return False
        architecture={'gate':3.0,'sanctuary':3.2,'house_prontera':3.5,'cottage':3.4,
                      'bridge':2.8,'bridge_red_arch':2.8,'mine':2.7,'ship':3.0,
                      'longhouse':2.8,'lab':2.5,'clock':2.4}
        height*=architecture.get(prop_id,1.35 if prop_id in ('oak','pine','birch','bamboo','willow','palm','tree_ancient_large') else 1)
        placed.append((wx, wy, min_dist))
        objects.append({
            'id': prop_id,
            'x': round(wx, 2),
            'y': round(wy, 2),
            'height': round(height, 1),
            'flip': rng.random() < 0.5 if flip is None else bool(flip),
        })
        return True

    # Special signature composition for South Prontera Gate (meadow · prt_fild08)!
    if m['id'] == 'meadow':
        # Commanding Prontera South Gate Complex at North apex of Royal Highway!
        landmarks_meta.append({'name': 'Prontera South Gate', 'prop': 'gate', 'x': 0.0, 'y': round(-by - 2.2, 2)})
        add_obj('gate', 0.0, -by - 2.2, 242, min_dist=6.5, flip=False, allow_walk=True)
        add_obj('sanctuary', -11.5, -by - 1.5, 178, min_dist=5.5, flip=False, allow_walk=True)
        add_obj('sanctuary', 11.5, -by - 1.5, 178, min_dist=5.5, flip=True, allow_walk=True)
        add_obj('house_prontera', -21.5, -by + 0.5, 156, min_dist=5.0, flip=False, allow_walk=True)
        add_obj('house_prontera', 21.5, -by + 0.5, 156, min_dist=5.0, flip=True, allow_walk=True)
        add_obj('lantern_stone', -4.8, -by + 2.8, 84, min_dist=2.5, flip=False, allow_walk=True)
        add_obj('lantern_stone', 4.8, -by + 2.8, 84, min_dist=2.5, flip=True, allow_walk=True)
        add_obj('cart', -8.5, -by + 4.5, 108, min_dist=3.2, flip=False, allow_walk=True)
        add_obj('sign', 5.2, -12.5, 72, min_dist=2.5, flip=False, allow_walk=True)
        # Homestead farm & Pilgrim Well in East & West meadows
        landmarks_meta.append({'name': 'Orchard Homestead', 'prop': 'cottage', 'x': 31.0, 'y': -13.5})
        add_obj('cottage', 31.0, -13.5, 168, min_dist=5.5, flip=False, allow_walk=True)
        landmarks_meta.append({'name': 'Royal Road Well', 'prop': 'well', 'x': -13.5, 'y': -12.5})
        add_obj('well', -13.5, -12.5, 118, min_dist=4.0, flip=False, allow_walk=True)
    else:
        # Planned focal landmarks in N, W, E, S overlooks!
        focal_Anchors = [
            (0.0, -by * 0.92),
            (-bx * 0.88, -by * 0.25),
            (bx * 0.88, -by * 0.25),
            (0.0, by * 0.92),
        ]
        if m['variant'] == 1:
            focal_Anchors = [(-bx * 0.84, -by * 0.74), (bx * 0.84, -by * 0.74), (0.0, by * 0.90), (-bx * 0.86, by * 0.35)]
        elif m['variant'] == 2:
            focal_Anchors = [(0.0, -by * 0.92), (-bx * 0.86, by * 0.68), (bx * 0.86, by * 0.68), (bx * 0.88, -by * 0.22)]

        # A landmark must not stand on a hunt pocket's floor: the pocket is a
        # combat area, and a tall silhouette inside it hides the monsters the
        # pocket exists to farm. This is a placement rule, not a scale change.
        # Applied only to destinations reviewed for it, because moving an anchor
        # also reshuffles that map's framing props; un-reviewed maps keep their
        # committed art untouched.
        landmark_gate = bool(signature) or m['id'] in LANDMARK_CLEAR_OF_HUNTS

        def near_hunt(px, py):
            return landmark_gate and any(
                math.hypot(px - z['x'], py - z['y']) < z['r'] + 2.0 for z in topo['zones'])

        for idx_l, (lname, lprop, lheight) in enumerate(prof['landmarks'][:4]):
            ax, ay = focal_Anchors[idx_l % len(focal_Anchors)]

            def clear(px, py):
                return not is_walk(px, py) and not near_hunt(px, py)

            # Nudge out of walkable tile if needed. An anchor that lands inside a
            # walkable pocket is rejected outright: previously `is_walk` was false
            # on the notch between two lobes of the floor, so a sluice or grate
            # could be accepted on the combat floor itself.
            best_x, best_y = ax, ay
            for rad_try in (0.0, 3.0, 5.5, 8.0):
                ang = idx_l * 1.7
                tx, ty = ax + math.cos(ang) * rad_try, ay + math.sin(ang) * rad_try
                tx = max(-ex * 0.93, min(ex * 0.93, tx))
                ty = max(-ey * 0.93, min(ey * 0.93, ty))
                if clear(tx, ty):
                    best_x, best_y = tx, ty
                    break
            else:
                # No clear shoulder on the anchor rings: walk outward from the
                # focal point and take the first built-up cell that is off the
                # floor and outside every pocket. Only gated destinations do
                # this, and only when the anchor would actually stand inside a
                # pocket; elsewhere the anchor itself is kept, as before.
                for step in range(1, 71 if signature else 41) if signature or near_hunt(ax, ay) else ():
                    radius = step * 0.5
                    found = False
                    for k in range(16):
                        ang = idx_l * 1.7 + k * math.pi / 8
                        tx = max(-ex * 0.93, min(ex * 0.93, ax + math.cos(ang) * radius))
                        ty = max(-ey * 0.93, min(ey * 0.93, ay + math.sin(ang) * radius))
                        if clear(tx, ty):
                            best_x, best_y = tx, ty
                            found = True
                            break
                    if found:
                        break
            if signature and not clear(best_x, best_y):
                continue
            if len(landmarks_meta) < 3:
                landmarks_meta.append({'name': lname, 'prop': lprop, 'x': round(best_x, 2), 'y': round(best_y, 2)})
            add_obj(lprop, best_x, best_y, lheight * (0.94 + 0.12 * rng.random()), min_dist=4.5, allow_walk=True)

    # Bridges over water/lava/ice crossings
    bprop, bh = prof['bridge_prop']
    for br_x, br_y in topo['bridges']:
        objects.append({'id': bprop, 'x': round(br_x, 2), 'y': round(br_y + 0.6, 2), 'height': bh*2.8, 'flip': False})

    # ---------------------------------------------------------------------
    # Framing. The field must read as a place cut out of a larger landscape:
    # a dense treeline rim, groves and hedgerows inside it, and only a handful
    # of deliberate small details. Scattering 300 singles produced the confetti
    # look, so every prop below belongs to a group (groves, walls, lantern rows)
    # and groups keep their own spacing scheme.
    # ---------------------------------------------------------------------
    def rim_props():
        picks = prof['trees'] or [(p, h) for p, h in prof['accents']
                                  if p in ('stalagmite', 'coral', 'crystal_cluster',
                                           'ruin_column_fallen', 'ruin_stump',
                                           'desert_bone', 'cactus_small')]
        return picks or [('ruin_column_fallen', 64)]

    natural_rim = rim_props()
    canopies = [p for p in natural_rim if p[0] in
                ('oak', 'birch', 'tree_ancient_large', 'pine', 'bamboo', 'bamboo_grove',
                 'tree_cherry', 'willow', 'palm', 'palm_giant', 'palm_double', 'palm_tall',
                 'tree_tall_cluster', 'tree_ancient_variant', 'tree_dark_gnarled',
                 'tree_dead', 'longhouse')] or natural_rim

    # 3a. The rim. One dense treeline built mostly from large canopies with a
    #     smaller understorey between them, and - crucially - almost no small
    #     accents. Scattering flowers and bushes along the edge turned the map
    #     into a flower fence; the edge should read as forest extending past the
    #     playable floor.
    # Understorey is rocks / crystals / fallen columns only. Flowering props are
    # large and saturated; ringing the map with them read as a flower fence.
    under = [(p, h) for p, h in (prof['accents'] + prof['trees'])
             if p in ('tree_sapling', 'stalagmite', 'crystal_cluster', 'coral',
                      'pods', 'ruin_column_fallen', 'desert_bone',
                      'rock_boulder_mossy', 'cactus_small')]
    # 3a. Treeline. The play field is a rectangle in world space, so the edge is
    #     walked as a perimeter, not a radius: props sit at a wobbly offset from
    #     each of the four sides. Density swells into copses and thins into
    #     clearings, and the offset wanders so no straight run of sprites shows.
    ph1, ph2, ph3 = (rng.random() * 6.28 for _ in range(3))

    def side_offset(t, side):
        # Two low frequencies per side: rolling depth plus a slow bend.
        return (1.7 * math.sin(9.1 * t + ph1 + side * 1.7)
                + 2.6 * math.sin(2.3 * t + ph2 + side * 0.8)
                + 1.1 * math.sin(15.7 * t + ph3 + side * 2.9))

    def rim_density(t, side):
        return 0.62 + 0.38 * max(0.0, math.sin(3.1 * t + ph3 + side * 0.9)) ** 1.3

    for side in range(4):
        along = (bx, by)[side % 2]
        steps = max(24, int(along / 1.55))
        for i in range(steps):
            t = (i + rng.random() * 0.9) / steps
            if rng.random() > rim_density(t, side):
                continue
            depth = abs(side_offset(t, side))
            if side == 0:      # north edge
                x, y = -bx + t * 2 * bx, -by - depth
            elif side == 1:    # east
                x, y = bx + depth, -by + t * 2 * by
            elif side == 2:    # south
                x, y = bx - t * 2 * bx, by + depth
            else:              # west
                x, y = -bx - depth, by - t * 2 * by
            if abs(x) > ex - 1.5 or abs(y) > ey - 1.5:
                continue
            push = min(1.0, depth / 5.0)
            if under and rng.random() < 0.14:
                pid, ph = under[int(rng.random() * len(under)) % len(under)]
                add_obj(pid, x, y, 44 + rng.random() * 38, min_dist=3.2, allow_walk=True)
            else:
                pid, ph = canopies[int(rng.random() * len(canopies)) % len(canopies)]
                add_obj(pid, x, y, ph * (0.98 + 0.30 * push) * (0.92 + rng.random() * 0.24),
                        min_dist=3.6, allow_walk=True)

    # Second row, further back and taller, so the horizon closes behind the
    # first rank instead of showing sky through the trees.
    for side in range(4):
        along = (bx, by)[side % 2]
        steps = max(16, int(along / 2.2))
        for i in range(steps):
            t = (i + rng.random() * 0.9) / steps
            depth = 7.0 + 5.4 * (0.5 + 0.5 * math.sin(4.7 * t + ph2 + side))
            if side == 0:
                x, y = -bx + t * 2 * bx, -by - depth
            elif side == 1:
                x, y = bx + depth, -by + t * 2 * by
            elif side == 2:
                x, y = bx - t * 2 * bx, by + depth
            else:
                x, y = -bx - depth, by - t * 2 * by
            if abs(x) > ex - 2.0 or abs(y) > ey - 2.0:
                continue
            pid, ph = canopies[int(rng.random() * len(canopies)) % len(canopies)]
            add_obj(pid, x, y, ph * (1.18 + rng.random() * 0.30), min_dist=4.4, allow_walk=True)

    # A few free-standing outriders inside the treeline, so the transition is
    # not a hard seam between "trees" and "field".
    for i in range(9):
        ang = rng.random() * math.tau
        ca, sa = math.cos(ang), math.sin(ang)
        edge = 1.0 / (abs(ca) / bx + abs(sa) / by) if bx and by else 0
        rad = edge * (0.88 + rng.random() * 0.10)
        x, y = ca * rad, sa * rad
        if not canopies:
            continue
        pid, ph = canopies[int(rng.random() * len(canopies)) % len(canopies)]
        add_obj(pid, x, y, ph * (0.86 + rng.random() * 0.22), min_dist=5.0, allow_walk=True)

    # 3b. Interior groves: the landscape's "rooms". Each theme scatters trees
    #     inside the playable bounds in clumps, leaving the lanes open.
    interior_ok = m['type'] == 'Field' or prof['mode'] in ('crypt', 'reef', 'cave', 'mine')
    if interior_ok and canopies:
        groves = 4 if m['type'] == 'Field' else 2
        for g in range(groves):
            ang = (g / max(1, groves)) * math.tau + (seed_int % 31) * 0.07
            gx = math.cos(ang) * bx * (0.46 + 0.20 * rng.random())
            gy = math.sin(ang) * by * (0.46 + 0.20 * rng.random())
            gr = (5.5 + rng.random() * 4.5)
            count = 5 + int(rng.random() * 5)
            for _ in range(count):
                for _try in range(8):
                    a2 = rng.random() * math.tau
                    r2 = math.sqrt(rng.random()) * gr
                    x, y = gx + math.cos(a2) * r2, gy + math.sin(a2) * r2 * 0.78
                    if m['type'] == 'Field' and is_walk(x, y) and road_hit(x, y, 3.2):
                        continue
                    pid, ph = canopies[int(rng.random() * len(canopies)) % len(canopies)]
                    if add_obj(pid, x, y, ph * (1.0 + rng.random() * 0.30),
                               min_dist=3.0, allow_walk=m['type'] == 'Field'):
                        break

    # 3c. Hedgerows / rock walls along the outer third of the routes: a line of
    #     low props that frames the road without crowding it.
    hedge_ids = [p for p, h in (prof['accents'] + prof['trees'])
                 if p in ('tree_bush_bright', 'fern', 'flower', 'rock_boulder_mossy',
                          'stalagmite', 'coral', 'crystal_cluster', 'desert_bone',
                          'ruin_curb', 'pier_post', 'pods', 'cactus_small')]
    if hedge_ids:
        for poly in topo['routes']:
            for (ax_, ay_), (bx_, by_) in zip(poly, poly[1:]):
                seg = math.hypot(bx_ - ax_, by_ - ay_)
                if seg < 6:
                    continue
                steps = max(1, int(seg / 2.6))
                for k in range(steps):
                    if rng.random() > 0.42:
                        continue
                    t = (k + 0.5) / steps
                    px, py = ax_ + (bx_ - ax_) * t, ay_ + (by_ - ay_) * t
                    nrm_x, nrm_y = -(by_ - ay_) / seg, (bx_ - ax_) / seg
                    side = 1 if rng.random() < 0.5 else -1
                    off = 5.0 + rng.random() * 3.4
                    x, y = px + nrm_x * off * side, py + nrm_y * off * side
                    if is_walk(x, y) and m['type'] != 'Field':
                        continue
                    pid = hedge_ids[int(rng.random() * len(hedge_ids)) % len(hedge_ids)]
                    base = 34 if pid in ('flower', 'fern', 'ruin_curb', 'cactus_small') else 78
                    add_obj(pid, x, y, base * (0.85 + rng.random() * 0.4),
                            min_dist=2.4, allow_walk=True)

    # 3d. A short lantern row marking the arrival apron: orientation, not clutter.
    guide_pool = [p for p in prof['accents'] if p[0] in
                  ('lantern_stone', 'brazier', 'sign', 'river_stone_post', 'standing_stone',
                   'pods', 'tank', 'valve', 'pier_post', 'skullgate')]
    if guide_pool:
        entry_route = topo['routes'][0]
        for k in (1, 2, 3):
            if k >= len(entry_route):
                break
            wx, wy = entry_route[k]
            gid, gh = guide_pool[k % len(guide_pool)]
            for ang in (0.6, 2.2):
                x, y = wx + math.cos(ang) * 4.4, wy + math.sin(ang) * 3.2
                if not is_walk(x, y) and add_obj(gid, x, y, gh, min_dist=4.0):
                    break

    # 3e. A few - not hundreds - of loose accents in the open, each placed on
    #     ground the player walks past rather than carpeting the whole field.
    if prof['accents']:
        for underfoot in range(14):
            x = (rng.random() * 1.5 - 0.75) * bx
            y = (rng.random() * 1.5 - 0.75) * by
            if road_hit(x, y, 2.2):
                continue
            pid, ph = prof['accents'][int(rng.random() * len(prof['accents'])) % len(prof['accents'])]
            base = 26 if pid in ('flower', 'fern', 'sign', 'desert_bone', 'ruin_curb') else 62
            add_obj(pid, x, y, base * (0.9 + rng.random() * 0.3), min_dist=5.0,
                    allow_walk=m['type'] == 'Field')

    # 3f. Rubble / rock outcrops on the scenic shoulders (never on the floor).
    for n in range(6):
        if not prof['rocks']:
            break
        ux = (rng.random() * 1.72 - 0.86) * bx
        uy = (rng.random() * 1.72 - 0.86) * by
        if is_walk(ux, uy):
            continue
        if not can_place(ux, uy, 3.4):
            continue
        placed.append((ux, uy, 3.4))
        objects.append({
            'model': prof['rocks'][int(rng.random() * len(prof['rocks'])) % len(prof['rocks'])],
            'turn': rng.randrange(8),
            'x': round(ux, 2),
            'y': round(uy, 2),
            'height': round(32 + rng.random() * 24, 1),
        })

    # Ground-cover grass clumps ONLY on outdoor grassy biomes!
    for n in range(prof['grass_clumps']):
        ux = (rng.random() * 1.76 - 0.88) * bx
        uy = (rng.random() * 1.76 - 0.88) * by
        objects.append({
            'model': 'grass_medium_01' if n % 2 == 0 else 'grass_medium_01-3',
            'turn': rng.randrange(8),
            'x': round(ux, 2),
            'y': round(uy, 2),
            'height': round(15 + rng.random() * 12, 2),
        })

    # Terrain shoulders carry geological silhouettes. Galleries stay open.
    if m['biome'] in ('mjolnir_mine','payon_cave','ant_hell','magma_volcano','ice_dungeon'):
        for wy in range(-by+4,by-3,5):
            for wx in range(-bx+4,bx-3,5):
                if is_walk(wx,wy) or not near_walk(wx,wy,4) or rng.random()<.4:continue
                if not can_place(wx,wy,4.5):continue
                placed.append((wx,wy,4.5))
                objects.append(dict(model='rock_face_02',turn=rng.randrange(8),x=wx,y=wy,height=rng.uniform(65,145)))
    # Fence segments along Poring/Fabre pastures in Prontera fields & Orc kraals
    structures = []
    if m['biome']=='mjolnir_mine':
        for route in topo['routes']:
            for a,b in zip(route,route[1:]):
                dx,dy=b[0]-a[0],b[1]-a[1]; length=math.hypot(dx,dy); angle=math.atan2(dy,dx)
                steps=math.ceil(length/2.4)
                for k in range(steps):
                    t=(k+.5)/steps; wx=a[0]+dx*t;wy=a[1]+dy*t
                    structures.append(dict(kind='track',x=wx,y=wy,length=length/steps+.08,angle=angle,seed=k))
                    if k%7==3:structures.append(dict(kind='pit-frame',x=wx,y=wy,length=5.8,angle=angle,seed=k))
    if m['biome'] in ('prontera_meadow', 'orc_village'):
        for z in topo['zones'][:2]:
            for k in range(-1, 2):
                fx = z['x'] + k * 3.4
                fy = z['y'] - z['r'] * 0.72
                if not is_walk(fx, fy) or m['type'] == 'Field':
                    structures.append({
                        'kind': 'fence',
                        'x': round(fx, 2),
                        'y': round(fy, 2),
                        'angle': round(0.08 * k, 3),
                        'length': 3.2,
                        'seed': (seed_int + k * 977) & 0xFFFF,
                    })

    # Ripples on water features
    ripples = []
    if prof['feature'] == 'water':
        for band in topo['water_bands']:
            for wx, wy in band[1:-1]:
                ripples.append({'x': round(wx, 2), 'y': round(wy, 2)})
        if not ripples:
            ripples = [{'x': round(-bx * 0.35, 2), 'y': round(-by * 0.35, 2)}, {'x': round(bx * 0.35, 2), 'y': round(by * 0.35, 2)}]

    layout = {
        'version': 1,
        'id': m['id'],
        'name': m['name'],
        'roCode': m['roCode'],
        'region': m['regionName'],
        'levels': m['levels'],
        'bounds': topo['bounds'],
        'entry': topo['deploy'],
        'exit': {'x': topo['zones'][-1]['x'], 'y': topo['zones'][-1]['y']},
        'routes': topo['routes'],
        'hunts': [
            {
                'kind': (m['species'][1 + (i % max(1, len(m['species']) - 1))] if m['type'] == 'Boss' else m['species'][i % len(m['species'])]),
                'x': z['x'],
                'y': z['y'],
                'r': z['r'],
                'label': z['label'],
            }
            for i, z in enumerate(topo['zones'])
        ],
        'landmarks': landmarks_meta,
        'props': [o for o in objects if o.get('id') and not o.get('model')][:24],
        'rect': [-round((ex + ey) * 22), -round((ex + ey) * 11), round((ex + ey) * 44), round((ex + ey) * 22)],
        'relief': {'nx': nx, 'ny': ny, 'extent': [ex, ey], 'tenths': tenths},
        'ripples': ripples,
        'foreground': [],
        'encounterCandidates': m['species'],
        'accentMaterial': prof['materials'][5],
    }

    surface = {
        'mode': prof['mode'],
        'relief': {'nx': nx, 'ny': ny, 'extent': [ex, ey], 'tenths': tenths},
        'structures': structures,
        'materials': prof['materials'],
        'feature': prof['feature'],
        'seed': seed_int & 0xFFFF,
        'green': prof['green'],
        'objects': objects,
        **({'signature': signature['name']} if signature else {}),
    }

    out_dir = WORLD_ART / m['id']
    out_dir.mkdir(parents=True, exist_ok=True)
    # Remove any obsolete heavy ground.webp / overview.webp / detail/ directories
    for stale in ('ground.webp', 'overview.webp'):
        sp = out_dir / stale
        if sp.exists():
            sp.unlink()
    (out_dir / 'layout.json').write_text(json.dumps(layout, separators=(',', ':')), encoding='utf-8')
    (out_dir / 'surface.json').write_text(json.dumps(surface, separators=(',', ':')), encoding='utf-8')
    mask_rgba.save(out_dir / 'surface-mask.png', optimize=True)
    # Card art. render-atlas.mjs still owns the live WebGL capture when a browser
    # is present; this is the deterministic offline fallback, so it has to sell
    # the map composition on its own.
    render_card(m, topo, prof, objects, ex, ey, mask_rgba, out_dir / 'preview.webp')


# --------------------------------------------------------------------------
# offline card art
# --------------------------------------------------------------------------
CARD_TINT = {
    'prontera_meadow': ((92, 128, 64), (150, 128, 84), (66, 122, 134)),
    'prontera_culvert': ((96, 88, 74), (128, 106, 78), (54, 100, 108)),
    'labyrinth_forest': ((64, 96, 58), (118, 100, 70), (58, 102, 108)),
    'byalan_reef': ((198, 184, 140), (182, 162, 116), (62, 140, 150)),
    'mjolnir_mine': ((98, 88, 74), (120, 98, 74), (60, 96, 104)),
    'payon_forest': ((58, 96, 52), (116, 86, 58), (66, 114, 118)),
    'payon_cave': ((84, 76, 92), (112, 94, 78), (62, 90, 110)),
    'sunken_ship': ((116, 106, 84), (140, 114, 80), (56, 122, 132)),
    'turtle_island': ((166, 176, 120), (152, 138, 98), (70, 134, 142)),
    'sograt_desert': ((210, 184, 126), (188, 156, 106), (92, 158, 164)),
    'sograt_rift': ((198, 166, 114), (172, 138, 94), (86, 144, 152)),
    'ant_hell': ((174, 144, 98), (154, 118, 80), (74, 118, 120)),
    'morroc_pyramid': ((190, 164, 114), (166, 136, 94), (72, 126, 132)),
    'morroc_sphinx': ((198, 170, 118), (174, 142, 98), (74, 128, 134)),
    'geffen_dungeon': ((88, 82, 100), (108, 94, 86), (58, 92, 114)),
    'orc_village': ((88, 118, 68), (116, 98, 66), (70, 118, 124)),
    'orc_dungeon': ((94, 84, 72), (118, 96, 72), (60, 96, 104)),
    'clock_tower': ((106, 92, 74), (128, 104, 78), (66, 104, 112)),
    'glast_heim': ((88, 88, 86), (108, 98, 86), (58, 96, 106)),
    'juno_plateau': ((94, 128, 70), (126, 118, 78), (68, 116, 126)),
    'magma_volcano': ((86, 70, 64), (108, 80, 64), (182, 80, 46)),
    'abyss_lake': ((64, 84, 74), (96, 92, 74), (40, 78, 92)),
    'thanatos_tower': ((74, 76, 84), (96, 90, 84), (56, 88, 102)),
    'ice_dungeon': ((176, 192, 200), (150, 160, 172), (86, 138, 160)),
    'rachel_sanctuary': ((166, 162, 148), (146, 134, 118), (74, 118, 130)),
    'biolabs_wing': ((138, 144, 142), (120, 130, 132), (64, 118, 128)),
    'biolabs_core': ((130, 136, 138), (114, 124, 128), (62, 116, 128)),
}


def render_card(m, topo, prof, objects, ex, ey, mask, out_path):
    """One full-bleed isometric card drawn from the same plan the game runs."""
    import numpy as np
    W, H = 700, 390
    ground, road_c, water_c = CARD_TINT.get(m['biome'], ((96, 116, 78), (128, 108, 78), (64, 120, 128)))
    # Scale so the playable diamond overflows the card: a card shows the place,
    # not a floor plan floating in a void.
    scale = max((W + 60) / ((ex + ey) * 44), (H + 40) / ((ex + ey) * 22))
    cx, cy = W / 2, H / 2 + 18

    def P(x, y, h=0.0):
        return (cx + (x - y) * 22 * scale, cy + (x + y) * 11 * scale - h * scale)

    img = Image.new('RGBA', (W, H), tuple(int(v * 0.42) for v in ground) + (255,))
    size = 640
    card_rng = random.Random(sum(ord(c) for c in m['id']) * 977)

    def tile(name, tint, repeats=6):
        base = WORLD_ART / 'materials' / (name + '.webp')
        if '_' in name:
            base = WORLD_ART.parent / 'world-materials' / (name + '.webp')
        palette = np.array(tint, np.float32)
        try:
            tex = Image.open(base).convert('RGB').resize((256, 256), Image.LANCZOS)
            arr = np.array(tex).astype(np.float32)
            reps = max(1, int(round(repeats)))
            arr = np.tile(arr, (reps, reps, 1))
            arr = np.array(Image.fromarray(np.uint8(arr)).resize((size, size), Image.LANCZOS)).astype(np.float32)
        except Exception:
            arr = np.broadcast_to(palette, (size, size, 3)).copy()
        # Keep the tile's own grain and hue, nudge it toward the biome palette.
        return np.clip(arr * 0.74 + palette * 0.26, 0, 255)

    mats = list(prof['materials'])
    while len(mats) < 6:
        mats.append(mats[-1])
    # Match the live shader's texel density (world*.136 => ~26 tiles per map).
    g_tex = tile(mats[0], ground, 9)
    # Clearings are trodden versions of the same floor, not a different material
    # dropped on top: mixing them toward the ground keeps interiors cohesive.
    road_tex = np.clip(tile(mats[3], road_c, 3) * (0.80 if m['type'] != 'Field' else 0.94), 0, 255)
    water_tex = tile(mats[5], water_c, 7)

    wpx = np.array(mask.convert('RGB').resize((size, size), Image.LANCZOS)).astype(np.float32) / 255.0
    r_ch, g_ch, b_ch = wpx[..., 0], wpx[..., 1], wpx[..., 2]
    col = g_tex * (0.90 + 0.24 * (b_ch[..., None] - 0.5))
    road_a = np.clip(r_ch * 0.94, 0, 1)[..., None]
    col = col * (1 - road_a) + road_tex * road_a
    col = col * (1 - g_ch[..., None] * 0.88) + water_tex * (g_ch[..., None] * 0.88)
    # The diamond's outer edge is scenery, not play space: darken it so the eye
    # stays on the field and the treeline has a shadow to sit in.
    yy_, xx_ = np.mgrid[0:size, 0:size].astype(np.float32) / (size - 1)
    edge = np.clip((np.maximum(abs(xx_ * 2 - 1), abs(yy_ * 2 - 1)) - 0.70) / 0.30, 0, 1)
    col *= (1.0 - 0.42 * edge[..., None])

    lit = Image.fromarray(np.uint8(np.clip(col, 0, 255))).convert('RGBA')
    big = int(size * 1.45)
    canvas = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    canvas.paste(lit, ((big - size) // 2, (big - size) // 2))
    rot = canvas.rotate(45, resample=Image.BICUBIC, expand=False)

    # Warm backdrop first, so anything outside the diamond is haze, never a void.
    sky = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sky)
    top = tuple(int(min(255, v * 0.92 + 20)) for v in ground)
    bottom = tuple(int(v * 0.26) for v in ground)
    for row in range(H):
        t = row / (H - 1)
        c = tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3))
        sd.line([(0, row), (W, row)], fill=c + (255,))
    img = Image.alpha_composite(img, sky).convert('RGBA')

    # Match the plate exactly to the projection P() used for the props. Using a
    # separate "nice looking" size here is what left props hovering in the sky.
    plate_w = int((ex + ey) * 2 * 22 * scale)
    plate_h = int((ex + ey) * 2 * 11 * scale)
    rot = rot.resize((plate_w, plate_h), Image.LANCZOS)
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse(
        [cx - plate_w * 0.42, cy + plate_h * 0.22, cx + plate_w * 0.42, cy + plate_h * 0.44],
        fill=(10, 16, 14, 120))
    shadow = shadow.filter(ImageFilter.GaussianBlur(12))
    # Land continues past the play field. Blow the same plate up, blur it and
    # desaturate it to stand in for distant country; composite it onto the haze
    # so the frame is opaque ground edge to edge.
    far = rot.resize((int(plate_w * 1.75), int(plate_h * 1.75)), Image.BICUBIC)
    far = far.filter(ImageFilter.GaussianBlur(15))
    grey = far.convert('LA').convert('RGBA')
    far = Image.blend(far, grey, 0.34)
    backdrop = sky.copy()
    backdrop.paste(far, (int(cx - far.width / 2), int(cy - far.height / 2)), far)
    img = Image.alpha_composite(img, shadow)
    img = Image.alpha_composite(img, backdrop)
    img.paste(rot, (int(cx - plate_w / 2), int(cy - plate_h / 2)), rot)
    # Drift shadows: broad, soft, low-contrast patches of shade travelling over
    # the field. They are what stops a large floor reading as a flat plate, and
    # RO's outdoor maps all have them.
    shadows = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sdw = ImageDraw.Draw(shadows)
    for i in range(4):
        sx = W * (0.16 + 0.26 * i) + card_rng.uniform(-40, 40)
        sy = H * (0.30 + 0.20 * ((i * 7) % 3)) + card_rng.uniform(-30, 30)
        rw, rh = card_rng.uniform(150, 250), card_rng.uniform(80, 140)
        sdw.ellipse([sx - rw, sy - rh, sx + rw, sy + rh], fill=(8, 14, 12, 34))
    shadows = shadows.filter(ImageFilter.GaussianBlur(46))
    img = Image.alpha_composite(img, shadows)
    draw = ImageDraw.Draw(img)

    try:
        catalog = json.loads((WORLD_ART / 'props.json').read_text())
    except Exception:
        catalog = {}
    # Draw back-to-front. Only props inside the frame are attempted.
    for obj in sorted([o for o in objects if o.get('id')], key=lambda o: o['x'] + o['y']):
        if obj['id'] not in catalog:
            continue
        pid, ph = obj['id'], obj['height']
        hgt = ph * scale * 1.04
        wdt = hgt * (catalog[pid]['width'] / max(1, catalog[pid]['height']))
        px, py = P(obj['x'], obj['y'])
        if px + wdt < -40 or px - wdt > W + 40 or py + 20 < -40 or py - hgt > H + 40:
            continue
        path = WORLD_ART / 'props' / f'{pid}.webp'
        if not path.exists():
            continue
        try:
            sprite = Image.open(path).convert('RGBA')
        except Exception:
            continue
        sprite = sprite.resize((max(1, int(wdt)), max(1, int(hgt))), Image.LANCZOS)
        if obj.get('flip'):
            sprite = sprite.transpose(Image.FLIP_LEFT_RIGHT)
        # A whisper of aerial perspective only: enough to sit the treeline back,
        # not enough to turn the trees into ghosts.
        radial = max(abs(obj['x']) / ex, abs(obj['y']) / ey)
        if radial > 0.90:
            k = min(1.0, (radial - 0.90) / 0.50)
            grey = sprite.convert('LA').convert('RGBA')
            sprite = Image.blend(sprite, grey, 0.10 * k)
        draw.ellipse([px - wdt * 0.33, py - wdt * 0.08, px + wdt * 0.33, py + wdt * 0.10],
                     fill=(10, 18, 14, 66))
        img.alpha_composite(sprite, (int(px - wdt / 2), int(py - hgt * 0.93)))
        draw = ImageDraw.Draw(img)

    # Atmosphere: a soft key light from the upper left and haze in the far corners.
    grad = Image.new('L', (W, H), 0)
    gd = ImageDraw.Draw(grad)
    for r in range(46, 0, -1):
        k = r / 46
        gd.ellipse([-W * 0.72 + k * W * 0.42, -H * 0.55 + k * H * 0.42,
                    W * 0.10 + k * W * 0.98, H * 0.42 + k * H * 0.86],
                   fill=int(3 + (1 - k) * 2))
    warm = Image.new('RGBA', (W, H), (255, 245, 208, 255))
    warm.putalpha(grad)
    img = Image.alpha_composite(img, warm)
    fog = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fog)
    haze = tuple(int(v * 0.66 + 18) for v in ground)
    for corner in ((0, 0), (W, 0), (0, H), (W, H)):
        fd.ellipse([corner[0] - 210, corner[1] - 150, corner[0] + 210, corner[1] + 150], fill=haze + (52,))
    fog = fog.filter(ImageFilter.GaussianBlur(30))
    img = Image.alpha_composite(img, fog)
    img.convert('RGB').save(out_path, 'WEBP', quality=88, method=4)


def main():
    maps = parse_overhaul_maps()
    parser = argparse.ArgumentParser()
    parser.add_argument('--map', action='append', choices=[m['id'] for m in maps],
                        help='Regenerate only these art packages; keep navigation and catalog untouched')
    args = parser.parse_args()
    if args.map:
        maps = [m for m in maps if m['id'] in args.map]
    dungeon_fields = {}
    catalog = []

    for m in maps:
        rng = random.Random(int.from_bytes(sha256(m['id'].encode()).digest()[:4], 'little'))
        topo = make_topology(m, rng)
        build_world_package(m, topo)

        catalog.append({
            'id': m['id'],
            'name': m['name'],
            'region': m['region'],
            'regionName': m['regionName'],
            'type': m['type'],
            'min': m['levels'][0],
            'max': m['levels'][1],
            'color': m['color'],
            'note': m['note'],
        })

        if True:
            dungeon_fields[m['id']] = {
                'name': m['name'],
                'geometryVersion': 2,
                'region': m['regionName'],
                'levels': m['levels'],
                'bounds': topo['bounds'],
                'deploy': topo['deploy'],
                'road': topo['routes'],
                'zones': topo['zones'],
                'walk': topo['walk'],
            }

    if args.map:
        print(f'Rebuilt {len(maps)} requested world-art packages without rewriting navigation or catalog.')
        return
    (WORLD_ART / 'catalog.json').write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    DUNGEON_FIELDS_OUT.write_text(json.dumps(dungeon_fields, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'Built {len(maps)} full-diamond RO world-art packages and {len(dungeon_fields)} dungeon-fields grids!')


if __name__ == '__main__':
    main()
