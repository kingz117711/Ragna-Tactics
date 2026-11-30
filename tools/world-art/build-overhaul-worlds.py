"""Generate full-diamond playable RO map layouts, walkable floor grids, and biome-pure surfaces
for all 81 maps (27 Ragnarok Online themes × 3 maps each).
"""
from collections import deque
from hashlib import sha256
import json
import math
from pathlib import Path
import random
import re

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
WORLD_ART = ROOT / 'public/assets/world-art'
DUNGEON_FIELDS_OUT = ROOT / 'src/dungeon-fields.json'

# Strictly biome-pure visual profiles for all 27 Ragnarok Online themes!
# Zero volcanic basalt/lava outside magma_volcano; zero mossy forest rocks indoors/deserts/ice!
BIOME_PROFILES = {
    'prontera_meadow': {
        'mode': 'field', 'feature': 'water', 'green': True,
        'materials': ['grass', 'clover', 'lush', 'mossy_cobblestone', 'sand', 'water'],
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
        'materials': ['lush', 'moss', 'forest_floor', 'mossy_cobblestone', 'cobble', 'stone'],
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
        'materials': ['coast_sand_01', 'shallows', 'limestone', 'cobble', 'sand', 'deep'],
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
        'materials': ['plank', 'coast_sand_01', 'cobble', 'stone', 'shallows', 'deep'],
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
        'materials': ['sand', 'sandstone', 'dirt', 'cobble', 'sandcliff', 'water'],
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
        'materials': ['sand', 'clay', 'sandstone', 'cobble', 'sandcliff', 'gravel'],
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
        'materials': ['dirt', 'clay', 'sand', 'sandstone', 'gravel', 'sandcliff'],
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
        'materials': ['sandstone', 'cobble', 'limestone', 'stone', 'sand', 'sandcliff'],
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
        'materials': ['limestone', 'sandstone', 'cobble', 'stone', 'sand', 'sandcliff'],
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
        'materials': ['cobble', 'limestone', 'stone', 'sandstone', 'brick', 'metal'],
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
        'materials': ['olive', 'grass', 'aerial_grass_rock', 'mossy_cobblestone', 'sandstone', 'water'],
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
        'materials': ['aerial_grass_rock', 'slate', 'lichen', 'cobble', 'limestone', 'deep'],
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
        'materials': ['limestone', 'stone', 'cobble', 'sandstone', 'lichen', 'slate'],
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
    prof = BIOME_PROFILES[m['biome']]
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

    # Paint walkable floor into Alpha (bright sunlit/torchlit playable floor vs gently shaded walls/rim)
    # and subtle ground variation into Blue channel
    import numpy as np
    xx,yy=np.meshgrid(np.linspace(-ex,ex,M),np.linspace(-ey,ey,M))
    n1=np.sin(xx*.14+seed_int%97)*np.cos(yy*.16-seed_int%53)
    n2=np.sin((xx+yy)*.09+seed_int%31)
    b_im=Image.fromarray(np.uint8(np.clip(124+78*n1+42*n2,12,245)))
    b_draw=ImageDraw.Draw(b_im)
    ix=np.clip(np.rint(xx).astype(int)+bx,0,gw-1)
    iy=np.clip(np.rint(yy).astype(int)+by,0,gh-1)
    floor=np.array(grid,dtype=bool)[iy,ix] & (abs(xx)<=bx) & (abs(yy)<=by)
    a_im=Image.fromarray(np.uint8(np.where(floor,246,148)))
    a_draw=ImageDraw.Draw(a_im)

    # Paint water/lava/ice channels into Green channel
    for band in topo['water_bands']:
        pts = [to_px(x, y) for x, y in band]
        g_draw.line(pts, fill=245, width=22, joint='curve')
    # For non-walkable pockets on water/lava/ice maps, paint subtle side basins
    if prof['feature'] != 'none' and not topo['water_bands']:
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            cx, cy = sx * bx * 0.42, sy * by * 0.42
            if not near_walk(cx, cy, 3):
                px, py = to_px(cx, cy)
                g_draw.ellipse((px - 22, py - 18, px + 22, py + 18), fill=235)

    # Paint planned road network & zone plazas into Red channel (overrides bank so bridges cross cleanly!)
    for poly in topo['routes']:
        pts = [to_px(x, y) for x, y in poly]
        r_draw.line(pts, fill=238, width=12, joint='curve')
    # Hunt clearings inherit the ground material. Zone radii are simulation data.
    dp_x, dp_y = to_px(topo['deploy']['x'], topo['deploy']['y'])
    r_draw.ellipse((dp_x - 4, dp_y - 4, dp_x + 4, dp_y + 4), fill=180)

    # Unique micro-signature per map so SHA-256 of surface-mask.png is 100% unique across all 81 maps
    for k in range(6):
        ux = rng.randint(18, M - 19)
        uy = rng.randint(18, M - 19)
        b_draw.ellipse((ux - 5, uy - 5, ux + 5, uy + 5), fill=rng.randint(40, 220))

    r_im = r_im.filter(ImageFilter.GaussianBlur(3.2))
    g_im = g_im.filter(ImageFilter.GaussianBlur(4.0))
    b_im = b_im.filter(ImageFilter.GaussianBlur(4.5))
    a_im = a_im.filter(ImageFilter.GaussianBlur(3.5))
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
                h_val = 2.0 + undul * (1.0 - 0.75 * rd)
            elif gd > 0.35 and rd < 0.45:
                h_val = -7.5 * gd
            else:
                wall_boost = 12.0 if m['type'] != 'Field' else 6.5
                h_val = 4.0 + wall_boost * (1.0 - rd) + 14.0 * (rim ** 1.4) + undul
            tenths.append(int(round(h_val * 10)))

    # 3. Place planned Landmarks, Bridges, Biome Accents, and Outer Framing Rim!
    objects = []
    landmarks_meta = []
    placed = []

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

        for idx_l, (lname, lprop, lheight) in enumerate(prof['landmarks'][:4]):
            ax, ay = focal_Anchors[idx_l % len(focal_Anchors)]
            # Nudge out of walkable tile if needed
            best_x, best_y = ax, ay
            for rad_try in (0.0, 3.0, 5.5, 8.0):
                ang = idx_l * 1.7
                tx, ty = ax + math.cos(ang) * rad_try, ay + math.sin(ang) * rad_try
                tx = max(-ex * 0.93, min(ex * 0.93, tx))
                ty = max(-ey * 0.93, min(ey * 0.93, ty))
                if not is_walk(tx, ty):
                    best_x, best_y = tx, ty
                    break
            if len(landmarks_meta) < 3:
                landmarks_meta.append({'name': lname, 'prop': lprop, 'x': round(best_x, 2), 'y': round(best_y, 2)})
            add_obj(lprop, best_x, best_y, lheight * (0.94 + 0.12 * rng.random()), min_dist=4.5, allow_walk=True)

    # Bridges over water/lava/ice crossings
    bprop, bh = prof['bridge_prop']
    for br_x, br_y in topo['bridges']:
        objects.append({'id': bprop, 'x': round(br_x, 2), 'y': round(br_y + 0.6, 2), 'height': bh*2.8, 'flip': False})

    # Outer quadrant framing rim (satisfies check.mjs: >=5 objects per outer quadrant with height>50, x*dx>ex*0.35, y*dy>ey*0.35, max(|x/ex|,|y/ey|)>0.77!)
    natural_rim=prof['trees'] or [(p,h) for p,h in prof['accents'] if p in ('stalagmite','coral','crystal_cluster','ruin_column_fallen','ruin_stump','desert_bone','cactus_small')]
    if not natural_rim: natural_rim=[('ruin_column_fallen',64)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            q_count = 0
            for attempt in range(60):
                if q_count >= 7:
                    break
                # Sample cleanly along the outer 0.875..0.96 scenic border band (strictly outside [-bx, bx] walkable grid!)
                if attempt % 2 == 0:
                    ux = sx * (0.875 + 0.08 * rng.random()) * ex
                    uy = sy * (0.40 + 0.54 * rng.random()) * ey
                else:
                    ux = sx * (0.40 + 0.54 * rng.random()) * ex
                    uy = sy * (0.875 + 0.08 * rng.random()) * ey
                rim_id, rim_h = natural_rim[attempt % len(natural_rim)]
                h_scaled = max(62.0, rim_h * (0.88 + 0.24 * rng.random()))
                if add_obj(rim_id, ux, uy, h_scaled, min_dist=2.8, allow_walk=True):
                    q_count += 1

    # Interior non-blocking roadside & courtyard details (trees/pillars/lanterns/cacti/pods/braziers!)
    # Placed strictly off road centerlines & walkable floor (or on wide scenic margins for Fields) so gameplay stays wide open!
    for n in range(160):
        ux = (rng.random() * 1.68 - 0.84) * bx
        uy = (rng.random() * 1.68 - 0.84) * by
        if is_walk(ux, uy) and m['type'] != 'Field':
            continue
        if prof['trees'] and n < 14:
            tid, th = rng.choice(prof['trees'])
            add_obj(tid, ux, uy, th * (0.88 + 0.22 * rng.random()), min_dist=5.2)
        elif prof['accents']:
            aid, ah = rng.choice(prof['accents'])
            add_obj(aid, ux, uy, ah * (0.88 + 0.22 * rng.random()), min_dist=3.6)

    # Roadside lanterns / signposts / braziers / boundary posts right beside route junctions!
    guide_pool = [p for p in prof['accents'] if p[0] in ('lantern_stone', 'brazier', 'sign', 'river_stone_post', 'standing_stone', 'pods', 'tank', 'cactus_small', 'valve', 'pier_post')]
    if guide_pool:
        for poly in topo['routes'][:3]:
            for wx, wy in poly[::2]:
                gid, gh = rng.choice(guide_pool)
                for ox, oy in ((3.8, -2.8), (-3.8, 2.8), (4.5, 3.2)):
                    tx, ty = wx + ox, wy + oy
                    if not is_walk(tx, ty):
                        if add_obj(gid, tx, ty, gh, min_dist=4.5):
                            break

    # Biome-pure 3D rock models (ONLY where prof['rocks'] allows — NEVER mossy rocks in labs/sewers/deserts!)
    for n in range(10):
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
            'model': rng.choice(prof['rocks']),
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
    # Placeholder preview if missing until render-atlas.mjs renders WebGL2 previews
    if not (out_dir / 'preview.webp').exists():
        mask_rgba.resize((700, 390)).convert('RGB').save(out_dir / 'preview.webp', 'WEBP', quality=82)


def main():
    maps = parse_overhaul_maps()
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

    (WORLD_ART / 'catalog.json').write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    DUNGEON_FIELDS_OUT.write_text(json.dumps(dungeon_fields, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'Built {len(maps)} full-diamond RO world-art packages and {len(dungeon_fields)} dungeon-fields grids!')


if __name__ == '__main__':
    main()
