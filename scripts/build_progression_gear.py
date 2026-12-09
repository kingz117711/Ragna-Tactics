"""Build the real-item equipment ladder every class farms and buys.

This replaces the first progression pass, which repeated one icon, name and
`Field`-prefixed label across three grades per family and moved ATK by about 10%
per tier. The shipped game instead uses **genuine Ragnarok Online equipment**:
each ladder rung is a different real client item with its own id, name and item
icon, chosen so a class sees a new, visibly stronger weapon every tier.

Design rules encoded here (see docs/EQUIPMENT-PROGRESSION.md):

* One weapon per class family per tier. Every rung is a distinct RO item id and
  name, and its icon is a distinct genuine client PNG. No repeats anywhere.
* Tiers are 10/30/50/80/100/120/140/150, matching what the maps actually offer.
* Power compounds about 45% per tier, and the body and accessory sets sit about
  30% above the same tier's field gear so completing a set is worth farming.
* Weapons are per class family (two-handed and one-handed swords are different
  weapons for different jobs). Body armor is role armor, shared by the classes
  that play that role. Accessories are universal.
* Names stay the real item's own name. Stats are authored for Ragna Tactics from
  the item's real position in the ladder; imported RO numbers are reference only,
  which is also why tier 150 equipment is not pinned to real Lv.150 items: twelve
  of the twenty-four families only have three or fewer of those.

    python3 scripts/build_progression_gear.py            # write the registries
    python3 scripts/build_progression_gear.py --check    # fail if stale
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'db' / 'item_db_equip.yml'
SOURCE_REPO = 'rathena/rathena'
SOURCE_PATH = 'db/re/item_db_equip.yml'
SOURCE_COMMIT = '6b917c1808cc93c65f27f47079b2c58a11df7c6c'
SOURCE_SHA256 = 'a2b53925ad2b6138d5c563ec94f1b3f449e8d33435b00687b2f661ecb5322e01'
ICON_TREE = ROOT / 'db' / 'ragnarok-asset-tree.json'
ICON_REPO = 'nadesh52/ragnarok-asset'
ICON_COMMIT = '6c39ee31639c2fbc8c3eea7bcfaf614dd44f8317'
CATALOG = ROOT / 'src' / 'gear-catalog.json'
OUT = ROOT / 'src' / 'progression-gear.json'
ICON_DIR = ROOT / 'public' / 'assets' / 'equipment-icons'

# The ladder the maps actually support: 10/30/50/80/100/120/140/150. The upper
# band of each rung is where its drops start, so gear is never obsolete on drop.
TIERS = [
    {'level': 10, 'band': (1, 10), 'dropFrom': 5, 'title': 'Initiate'},
    {'level': 30, 'band': (11, 30), 'dropFrom': 25, 'title': 'Guild'},
    {'level': 50, 'band': (31, 50), 'dropFrom': 45, 'title': 'Champion'},
    {'level': 80, 'band': (51, 80), 'dropFrom': 75, 'title': 'Ascendant'},
    {'level': 100, 'band': (81, 99), 'dropFrom': 95, 'title': 'Vanguard'},
    {'level': 120, 'band': (100, 120), 'dropFrom': 115, 'title': 'Veteran'},
    {'level': 140, 'band': (121, 140), 'dropFrom': 130, 'title': 'Exalted'},
    {'level': 150, 'band': (141, 150), 'dropFrom': 145, 'title': 'Mythic'},
]
TIER_LEVELS = [t['level'] for t in TIERS]
DROP_TIER_OVERRIDES = {'biolabs-crucible': 150, 'biolabs-3f': 150}

# About 45% more weapon power per rung, anchored so a Lv.10 weapon is a real
# starter weapon and Lv.150 gear is the strongest thing a class can hold.
WEAPON_ATK = [40, 58, 84, 122, 177, 257, 373, 540]
MAGIC_MULT = 1.55          # rods and staffs trade attack for MATK
# Weapon power relative to the tier's field weapon; the set weapon is the
# strongest single piece a player can own at that tier.
# Base armor/accessory rungs; the set armour sits 30% above the field piece.
ARMOR_DEF = [14, 20, 29, 43, 62, 90, 130, 189]
ARMOR_HP = [60, 87, 126, 183, 265, 384, 557, 808]
# A completed role set is about 30% above the plain field gear of its tier, on
# top of the set effect, so farming a set is a felt upgrade and not a sidegrade.
ARMOR_SET_BONUS = 1.36
# Innate walk speed on set boots. A max Fleet roll (+14%) reaches the 50% cap
# only at the top rung, so early boots cannot make path travel trivial.
WALK_SPEED = {10: 2, 30: 4, 50: 6, 80: 10, 100: 16, 120: 24, 140: 32, 150: 36}
# Item price. Zeny income is small, so the ladder tops out in the tens of
# thousands; this keeps the shop a real decision instead of pocket change.
PRICE = [900, 2600, 6200, 14000, 24000, 36000, 52000, 72000]
# Socket budget: a basic field piece carries one more card slot than the elite
# set piece that replaces it, the RO pattern that keeps both worth owning.
SOCKETS = [3, 3, 2, 2, 2, 1, 1, 1]
SET_SOCKETS = [2, 2, 2, 1, 1, 1, 1, 1]
FILLER_SLOTS = [('head', 'Headgear'), ('shield', 'Shield')]

# ---------------------------------------------------------------- class families
# Hard requirements instead of a sort key, so a tier never falls back to a lower
# one and never reuses an id. `avoid` drops art/progression filler that reads as
# a duplicate of the family's own icon.
FAMILIES = {
    'sword': {
        'label': 'One-Handed Sword', 'subtypes': ['1hSword'], 'range': 1,
        'jobs': ['novice', 'swordsman', 'knight', 'lordKnight', 'runeKnight',
                 'crusader', 'paladin', 'royalGuard', 'merchant', 'blacksmith',
                 'whitesmith', 'mechanic', 'thief', 'rogue', 'stalker',
                 'shadowChaser', 'alchemist', 'creator', 'genetic', 'superNovice'],
    },
    'greatsword': {
        'label': 'Two-Handed Sword', 'subtypes': ['2hSword'], 'range': 1,
        'jobs': ['swordsman', 'knight', 'lordKnight', 'runeKnight'],
    },
    'dagger': {
        'label': 'Dagger', 'subtypes': ['Dagger'], 'range': 1, 'avoid': ['Novice'],
        'jobs': ['thief', 'assassin', 'assassinCross', 'guillotineCross', 'rogue',
                 'stalker', 'shadowChaser', 'superNovice'],
    },
    'spellblade': {
        'label': 'Dagger', 'subtypes': ['Dagger'], 'range': 1, 'hybrid': True,
        'jobs': ['ninja', 'kagerou', 'oboro', 'superNovice', 'sage', 'sorcerer'],
    },
    'katar': {
        'label': 'Katar', 'subtypes': ['Katar'], 'range': 1,
        'jobs': ['assassin', 'assassinCross', 'guillotineCross'],
    },
    'spear': {
        'label': 'Spear', 'subtypes': ['1hSpear', '2hSpear'], 'range': 2,
        'jobs': ['swordsman', 'knight', 'lordKnight', 'runeKnight', 'crusader',
                 'paladin', 'royalGuard'],
    },
    'axe': {
        'label': 'Two-Handed Axe', 'subtypes': ['2hAxe'], 'range': 1,
        'jobs': ['merchant', 'blacksmith', 'whitesmith', 'mechanic'],
    },
    # Class-root ladders are a preference, not a lock: a Mechanic swinging a
    # one-handed axe keeps that weapon when its preset asks for one.
    'cartaxe': {
        'label': 'One-Handed Axe', 'subtypes': ['1hAxe'], 'range': 1,
        'jobs': ['merchant', 'blacksmith', 'whitesmith', 'mechanic', 'alchemist',
                 'creator', 'genetic'],
    },
    'mace': {
        'label': 'Mace', 'subtypes': ['Mace'], 'range': 1,
        'jobs': ['novice', 'superNovice', 'acolyte', 'priest', 'highPriest',
                 'archBishop', 'monk', 'champion', 'sura', 'merchant', 'alchemist',
                 'creator', 'genetic', 'mechanic'],
    },
    'hybridmace': {
        'label': 'Mace', 'subtypes': ['Mace'], 'range': 1, 'hybrid': True,
        'jobs': ['acolyte', 'priest', 'highPriest', 'archBishop'],
    },
    'knuckle': {
        'label': 'Knuckle', 'subtypes': ['Knuckle'], 'range': 1,
        'jobs': ['monk', 'champion', 'sura'],
    },
    'rod': {
        'label': 'Rod', 'subtypes': ['Staff'], 'range': 1, 'magic': True,
        'jobs': ['novice', 'superNovice', 'mage', 'wizard', 'highWizard', 'warlock',
                 'sage', 'professor', 'sorcerer', 'acolyte', 'priest', 'highPriest',
                 'archBishop', 'soulLinker', 'soulReaper'],
    },
    'staff': {
        'label': 'Two-Handed Rod', 'subtypes': ['2hStaff'], 'range': 1, 'magic': True,
        # The battle-exorcist priest presets wield a two-handed rod for holy
        # damage, so the acolyte caster line is on this ladder too.
        'jobs': ['mage', 'wizard', 'highWizard', 'warlock', 'sage', 'professor',
                 'sorcerer', 'superNovice', 'acolyte', 'priest', 'highPriest',
                 'archBishop', 'soulLinker', 'soulReaper'],
    },
    'book': {
        'label': 'Book', 'subtypes': ['Book'], 'range': 1, 'magic': True,
        'jobs': ['sage', 'professor', 'sorcerer'],
    },
    'starbook': {
        'label': 'Book', 'subtypes': ['Book'], 'range': 1,
        'jobs': ['starGladiator', 'starEmperor'],
    },
    'bow': {
        'label': 'Bow', 'subtypes': ['Bow'], 'range': 5,
        'jobs': ['archer', 'hunter', 'sniper', 'ranger', 'rogue', 'stalker',
                 'shadowChaser', 'bard', 'clown', 'minstrel', 'dancer', 'gypsy',
                 'wanderer'],
    },
    'instrument': {
        # The runtime's ranged-kind set and the authored presets both say
        # "Musical Instrument", so the ladder uses that exact kind.
        'label': 'Musical Instrument', 'subtypes': ['Musical'], 'range': 4,
        'jobs': ['bard', 'clown', 'minstrel'],
    },
    'whip': {
        'label': 'Whip', 'subtypes': ['Whip'], 'range': 4,
        'jobs': ['dancer', 'gypsy', 'wanderer'],
    },
    'revolver': {
        'label': 'Revolver', 'subtypes': ['Revolver'], 'range': 7,
        'jobs': ['gunslinger', 'rebellion'],
    },
    'rifle': {
        'label': 'Rifle', 'subtypes': ['Rifle'], 'range': 9,
        'jobs': ['gunslinger', 'rebellion'],
    },
    'shotgun': {
        'label': 'Shotgun', 'subtypes': ['Shotgun'], 'range': 6,
        'jobs': ['gunslinger', 'rebellion'],
    },
    'gatling': {
        'label': 'Gatling Gun', 'subtypes': ['Gatling'], 'range': 8,
        'jobs': ['gunslinger', 'rebellion'],
    },
    'grenade': {
        'label': 'Grenade Launcher', 'subtypes': ['Grenade'], 'range': 8,
        'jobs': ['gunslinger', 'rebellion'],
    },
    'huuma': {
        'label': 'Huuma Shuriken', 'subtypes': ['Huuma'], 'range': 1,
        'jobs': ['ninja', 'kagerou', 'oboro'],
    },
}

# Set bonuses grow with the rung, not just the raw DEF/HP, so wearing the next
# tier's three pieces is felt as an upgrade instead of a sideways swap. The
# Lv.150 values are the numbers the design targets are quoted at.
BODY_BONUS_LADDER = {
    'strike': [{'atkPct': 6, 'crit': 4}, {'atkPct': 6, 'crit': 4}, {'atkPct': 7, 'crit': 3},
               {'atkPct': 7, 'crit': 4}, {'atkPct': 8, 'crit': 3}, {'atkPct': 8, 'crit': 4},
               {'atkPct': 9, 'crit': 4}, {'atkPct': 10, 'crit': 5}],
    'critical': [{'critDamagePct': 10, 'atkPct': 3}, {'critDamagePct': 12, 'atkPct': 3},
                 {'critDamagePct': 14, 'atkPct': 3}, {'critDamagePct': 15, 'atkPct': 4},
                 {'critDamagePct': 17, 'atkPct': 4}, {'critDamagePct': 18, 'atkPct': 4},
                 {'critDamagePct': 20, 'atkPct': 5}, {'critDamagePct': 23, 'atkPct': 5}],
    'ranged': [{'atkPct': 6, 'speed': 4}, {'atkPct': 6, 'speed': 4}, {'atkPct': 6, 'speed': 4},
               {'atkPct': 7, 'speed': 4}, {'atkPct': 7, 'speed': 4}, {'atkPct': 7, 'speed': 5},
               {'atkPct': 8, 'speed': 5}, {'atkPct': 8, 'speed': 6}],
    'arcane': [{'matkPct': 6, 'spPct': 4}, {'matkPct': 7, 'spPct': 4}, {'matkPct': 8, 'spPct': 5},
               {'matkPct': 8, 'spPct': 5}, {'matkPct': 9, 'spPct': 6}, {'matkPct': 9, 'spPct': 7},
               {'matkPct': 10, 'spPct': 8}, {'matkPct': 12, 'spPct': 9}],
    'guard': [{'hpPct': 6, 'defPct': 4}, {'hpPct': 7, 'defPct': 4}, {'hpPct': 8, 'defPct': 5},
              {'hpPct': 9, 'defPct': 5}, {'hpPct': 10, 'defPct': 6}, {'hpPct': 10, 'defPct': 7},
              {'hpPct': 12, 'defPct': 8}, {'hpPct': 14, 'defPct': 9}],
    'support': [{'healPct': 6, 'spRegen': 4}, {'healPct': 7, 'spRegen': 4},
                {'healPct': 8, 'spRegen': 5}, {'healPct': 9, 'spRegen': 5},
                {'healPct': 10, 'spRegen': 6}, {'healPct': 10, 'spRegen': 7},
                {'healPct': 12, 'spRegen': 8}, {'healPct': 14, 'spRegen': 9}],
}

# Body armor is role armor: one set per role, worn by every class that plays it.
# Real RO names, and every piece is a different real item.
ROLES = {
    'strike': {
        'name': 'Ironwind', 'jobs': ['swordsman', 'knight', 'lordKnight', 'runeKnight',
                                     'crusader', 'paladin', 'royalGuard', 'merchant',
                                     'blacksmith', 'whitesmith', 'mechanic'],
        'pieces': [('armor', 'Plate'), ('garment', 'Manteau'), ('footwear', 'Greaves')],
        'stats': [{}, {'agi': 2, 'vit': 2}, {'str': 3, 'vit': 2}],
        'bonus': {'atkPct': 9, 'crit': 4},
    },
    'critical': {
        'name': 'Fangstrike', 'jobs': ['thief', 'assassin', 'assassinCross',
                                       'guillotineCross', 'rogue', 'stalker',
                                       'shadowChaser'],
        'pieces': [('armor', 'Coat'), ('garment', 'Hood'), ('footwear', 'Boots')],
        'stats': [{}, {'agi': 3, 'luk': 2}, {'agi': 2, 'luk': 3}],
        'bonus': {'critDamagePct': 20, 'atkPct': 5},
    },
    'ranged': {
        'name': 'Farstrider', 'jobs': ['archer', 'hunter', 'sniper', 'ranger', 'bard',
                                       'clown', 'minstrel', 'dancer', 'gypsy', 'wanderer',
                                       'gunslinger', 'rebellion', 'ninja', 'kagerou', 'oboro'],
        'pieces': [('armor', 'Tunic'), ('garment', 'Muffler'), ('footwear', 'Shoes')],
        'stats': [{}, {'agi': 3, 'dex': 2}, {'dex': 3, 'agi': 2}],
        'bonus': {'atkPct': 7, 'speed': 5},
    },
    'arcane': {
        'name': 'Spellweave', 'jobs': ['mage', 'wizard', 'highWizard', 'warlock', 'sage',
                                       'professor', 'sorcerer', 'acolyte', 'priest',
                                       'highPriest', 'archBishop', 'soulLinker',
                                       'soulReaper', 'superNovice'],
        'pieces': [('armor', 'Robe'), ('garment', 'Mantle'), ('footwear', 'Sandals')],
        'stats': [{}, {'int': 3, 'dex': 2}, {'int': 3, 'sp': 40}],
        'bonus': {'matkPct': 10, 'spPct': 8},
    },
    'guard': {
        'name': 'Stoneward', 'jobs': ['swordsman', 'knight', 'lordKnight', 'crusader',
                                      'paladin', 'royalGuard', 'taekwon', 'starGladiator',
                                      'starEmperor'],
        'pieces': [('armor', 'Armor'), ('garment', 'Cloak'), ('footwear', 'Sabatons')],
        'stats': [{}, {'vit': 3, 'mdef': 4}, {'vit': 3, 'hp': 250}],
        'bonus': {'hpPct': 12, 'defPct': 8},
    },
    'support': {
        'name': 'Dawnkeeper', 'jobs': ['acolyte', 'priest', 'highPriest', 'archBishop',
                                       'monk', 'champion', 'sura', 'soulLinker'],
        'pieces': [('armor', 'Vestment'), ('garment', 'Shawl'), ('footwear', 'Slippers')],
        'stats': [{}, {'int': 2, 'sp': 60}, {'vit': 2, 'mdef': 5}],
        'bonus': {'healPct': 12, 'spRegen': 8},
    },
}
ARMOR_ROLE_STATS = {
    'armor': {'def': 1.0},
    'garment': {'def': 0.42},
    'footwear': {'def': 0.36},
}
# Accessories are universal pieces: two per tier, and either can go in either
# accessory slot. They are loot or set gear, never merchant stock.
# Universal trinkets. Either piece fits either accessory slot, so the two rungs
# are simply an offensive and a caster-flavoured trinket.
ACCESSORIES = [
    ('trinket1', {'str': 3, 'atk': 8}),
    ('trinket2', {'int': 3, 'matk': 10}),
]
ACCESSORY_MAX = {'str': 9, 'int': 9, 'atk': 26, 'matk': 32}
# Forge-only trinkets. These are the pieces that need the cumulative v7 save
# reader, so they are rolled only when the caller opts in (`forgeGear`), and a
# save that has never seen one keeps the older, smaller item catalogue.
ACCESSORY_FORGE_TIERS = (100, 120, 140)
ACCESSORY_FORGE = [
    ('forge1', {'str': 4, 'atk': 12, 'crit': 2}),
    ('forge2', {'int': 4, 'matk': 14, 'mdef': 2}),
]
# A completed trinket pair is the universal critical-investment slot: it pays
# basic CRIT, skill CRIT and a small ATK/MATK share. Higher tiers grow it, but
# the caps keep the pair well under a full body set.
# Tier-by-tier pair bonus, one value per rung, so an upgrade is felt at every
# step instead of flatlining after the mid game.
ACCESSORY_BONUS_LADDER = {
    'atkPct': [4, 4, 5, 6, 7, 8, 8, 9],
    'matkPct': [4, 4, 5, 6, 7, 8, 8, 9],
    'crit': [3, 3, 4, 4, 5, 5, 6, 6],
    'skillCritPct': [4, 4, 5, 5, 6, 7, 8, 8],
    'speed': [2, 2, 3, 3, 4, 4, 5, 5],
}

# Badge / filler names that would read as a duplicate or a placeholder next to
# the family's own art, plus things that must not appear in a shop.
REJECT = re.compile(
    r'\[|\bnot for sale\b|\bbooster\b|\bparadise\b|\beden\b|\bunity\b|\btrial\b|'
    r'\bt e woe\b|\bte woe\b|\bglorious\b|\bbrave\b|\bvalorous\b|\bupg\b|\bupgrade\b|'
    r'\bevent\b|\btest\b|\bidtest\b|\bcostume\b|\brefined\b|\bpatent\b|\billusion\b|\bvellum\b|'
    r'\bshadow\b|\bcursed\b|\bblessed\b|\brental\b|\bnew year\b|\bwinter\b|\bsummer\b|'
    r'\bte\b|\bpantie\b|\bundershirt\b|\btowel\b|\bswimsuit\b|\bbikini\b|\bbaby\b|'
    r'\bdoll\b|\bfigure\b|\btoy\b|\bjoke\b|\bxmas\b|\bhalloween\b|\bvalentine\b|'
    r'\banniversary\b|\bneptune\b|\b\d+(?:st|nd|rd|th)\b',
    re.I)
NAME_OK = re.compile(r"^[A-Za-z0-9'’()\-.,&+ ]+$")

# Real client items that are admin/GM, god or joke gear. They have art and a
# name, but they are not things an adventurer is meant to farm at Lv. 10.
ADMIN_GEAR = re.compile(
    r'angra manyu|idtest|sleipnir|brisingamen|mjolnir|ganbantein|megingjard|'
    r'\bgod\b|\bgm\b|\bdq\b|\bfish\b|\bmeat\b|\bfeather\s*&', re.I)

# Names that read as a broken duplicate next to the family art.
PER_TIER_AVOID = {
    10: [r'^arrow$', r'^staff$', r'^mace$', r'^rod$', r'^book$', r'^katar$'],
}

# Pin the merchant and elite rungs where the real pool is thin, so a class never
# gets an arbitrary filler item at its most important tier.
PINS = {
    'rifle':       {10: 'Branch', 30: 'Cyclone'},
    'grenade':     {10: 'Inferno', 30: 'Destroyer'},
    'gatling':     {10: 'Drifter', 30: 'Butcher'},
    'shotgun':     {10: 'Roaring Shotgun'},
    'staff':       {10: 'Bone Wand', 30: 'Holy Stick'},
    'spear':       {10: 'Jackal Spear'},
    'katar':       {10: 'Specialty Jur'},
}


def fetch(url):
    request = urllib.request.Request(url, headers={
        'User-Agent': 'Ragna-Tactics-progression-import',
        'Accept': 'application/vnd.github.raw'})
    with urllib.request.urlopen(request, timeout=180) as response:
        return response.read()


def ensure_source():
    if SOURCE.exists():
        if SOURCE_SHA256 and hashlib.sha256(SOURCE.read_bytes()).hexdigest() != SOURCE_SHA256:
            raise SystemExit('pinned rAthena item database does not match its hash')
        return
    url = f'https://api.github.com/repos/{SOURCE_REPO}/contents/{SOURCE_PATH}?ref={SOURCE_COMMIT}'
    data = fetch(url)
    if hashlib.sha256(data).hexdigest() != SOURCE_SHA256:
        raise SystemExit('downloaded rAthena item database does not match its hash')
    SOURCE.parent.mkdir(parents=True, exist_ok=True)
    SOURCE.write_bytes(data)


def ensure_icon_tree():
    if ICON_TREE.exists():
        return {entry['path'] for entry in json.loads(ICON_TREE.read_text())['tree']}
    url = f'https://api.github.com/repos/{ICON_REPO}/git/trees/{ICON_COMMIT}?recursive=1'
    tree = json.loads(fetch(url))
    ICON_TREE.parent.mkdir(parents=True, exist_ok=True)
    ICON_TREE.write_text(json.dumps(tree))
    return {entry['path'] for entry in tree['tree']}


def scalar(value):
    value = value.strip()
    if value.startswith('"') and value.endswith('"'):
        return value[1:-1]
    if re.fullmatch(r'-?\d+', value):
        return int(value)
    return value


def parse(text):
    """Minimal reader for the flat item-block format rAthena uses."""
    entries, current, nested = [], None, None
    for raw in text.split('\n'):
        if raw.startswith('  - Id: '):
            if current:
                entries.append(current)
            current = {'Id': int(raw.split(':', 1)[1])}
            nested = None
            continue
        if current is None or not raw.strip() or raw.lstrip().startswith('#'):
            continue
        if raw.startswith('    ') and not raw.startswith('      '):
            key, _, value = raw.strip().partition(':')
            nested = None
            if value.strip():
                current[key] = scalar(value)
            else:
                nested = key
                current[key] = {}
        elif raw.startswith('      ') and nested:
            key, _, value = raw.strip().partition(':')
            current[nested][key] = value.strip()
    if current:
        entries.append(current)
    return entries


def clean_name(name):
    name = str(name or '').strip()
    if not (2 <= len(name) <= 34):
        return False
    if REJECT.search(name) or not NAME_OK.match(name):
        return False
    return True


def equip_level(record):
    return record.get('EquipLevelMin') or 1


def build_pool(records, catalog_ids, icon_paths):
    """Real weapon and armor records a player could actually be handed."""
    weapons = {}
    armor = {slot: [] for slot in ('armor', 'garment', 'footwear', 'head', 'shield', 'accessory')}
    location_priority = [('Right_Hand', 'weapon'), ('Both_Hand', 'weapon')]
    armor_priority = [('Armor', 'armor'), ('Garment', 'garment'), ('Shoes', 'footwear'),
                      ('Head_Top', 'head'), ('Head_Mid', 'head'), ('Head_Low', 'head'),
                      ('Left_Hand', 'shield'), ('Both_Accessory', 'accessory'),
                      ('Right_Accessory', 'accessory'), ('Left_Accessory', 'accessory')]
    for record in records:
        item_id = record['Id']
        if f'icon/{item_id}.png' not in icon_paths:
            continue
        locations = record.get('Locations') or {}
        if any(key.startswith('Costume_') for key in locations):
            continue
        level = equip_level(record)
        if level > 150:
            continue
        name = record.get('Name')
        if not clean_name(name):
            continue
        if record.get('Type') == 'Weapon':
            subtype = record.get('SubType')
            if not any(key in locations for key, _ in location_priority):
                continue
            weapons.setdefault(subtype, []).append({
                'id': item_id, 'name': name, 'level': level,
                'atk': record.get('Attack') or 0, 'matk': record.get('MagicAttack') or 0,
                'weight': record.get('Weight') or 0, 'weaponLevel': record.get('WeaponLevel') or 1,
                'inCatalog': str(item_id) in catalog_ids,
            })
            continue
        if record.get('Type') != 'Armor':
            continue
        slot = next((slot for key, slot in armor_priority if key in locations), None)
        if not slot:
            continue
        armor[slot].append({
            'id': item_id, 'name': name, 'level': level,
            'def': record.get('Defense') or 0, 'mdef': record.get('MagicDefense') or 0,
            'weight': record.get('Weight') or 0, 'inCatalog': str(item_id) in catalog_ids,
        })
    for pool in weapons.values():
        pool.sort(key=lambda row: (row['level'], row['atk'] or row['matk'], row['id']))
    for pool in armor.values():
        pool.sort(key=lambda row: (row['level'], row['def'], row['id']))
    return weapons, armor


def tier_window(tier):
    row = next(row for row in TIERS if row['level'] == tier)
    return row['band']


# The real pool mixes combat gear with seasonal, joke and event pieces that have
# genuine art but no business on a progression rung. Rather than blocklisting
# every joke one by one, an armour rung must name the kind of thing it is.
SLOT_NOUNS = {
    'armor': r'armor|armour|plate|mail|suit|coat|robe|gown|dress|clothes|cloth|vest|'
             r'jacket|shirt|tunic|guard|scale|cardigan|cuirass|breastplate|habergeon',
    'garment': r'manteau|mantle|cloak|cape|muffler|scarf|shawl|hood|wing|cardigan',
    'footwear': r'boots|boot|shoes|shoe|greave|sandal|slipper|sabaton|footguard|heels',
    'head': r'helm|hat|hats|crown|cap|circlet|headset|diadem|tiara|hood|mask|ears|'
            r'horns?|headgear|band|beret|coif',
    'shield': r'shield|buckler|guard|defender|barrier',
    'accessory': r'ring|brooch|pendant|necklace|earring|amulet|clip|glove|rosary|'
                 r'talisman|charm|belt|sash|seal|emblem|bracelet|bandana|ear',
}
# Season, joke and event pieces that slip past the noun test.
COMEDY = re.compile(
    r'christmas|santa|xmas|pumpkin|bunny|rabbit|halloween|wedding|beach|swim|bikini|'
    r'heels|racing|rwc\d*|mackerel|fish|cake|candy|cookie|ice cream|balloon|pillow|'
    r'pacifier|ribbon|cat\b|dog\b|puppy|kitty|chick|penguin|bear\b|mushroom|shark|frog|'
    r'umbrella|oxygen tank|poring|drops\b|marin\b|deviling|high fashion|doram|air ?ship|'
    r'flower|ghost|skull|navel|neptune|anniversary', re.I)
# Headgear is ranked so a combat ladder hands out helms and crowns before novelty
# caps; the real pool decides which of those each band contains.
HEAD_PREFERENCE = ['helm', 'crown', 'circlet', 'diadem', 'tiara', 'coif', 'mask',
                   'hood', 'cap', 'hat', 'ears', 'horns', 'headset', 'band']


def slot_named(candidates, slot):
    """Best available set of names that actually read as this slot."""
    pattern = SLOT_NOUNS.get(slot)
    if not pattern:
        return candidates
    clean = [row for row in candidates if not COMEDY.search(row['name'])]
    if slot == 'head':
        for noun in HEAD_PREFERENCE:
            tier = [row for row in clean if re.search(noun, row['name'], re.I)]
            if tier:
                return tier
    named = [row for row in clean if re.search(pattern, row['name'], re.I)]
    if named:
        return named
    if clean:
        return clean
    loose = [row for row in candidates if re.search(pattern, row['name'], re.I)]
    return loose or candidates


# Role-flavoured armour names, so a thief is not handed a temple robe and a
# caster is not handed plate. This is a preference, never a hard filter: the
# real pool decides which of these names each band actually contains.
ROLE_KEYWORDS = {
    'strike': r'plate|mail|armor|scale|guard|jacket|coat',
    'critical': r'leather|jacket|coat|suit|tunic|shirt|clothes|cloak',
    'ranged': r'tunic|suit|coat|jacket|shirt|scale|cloak|vest',
    'arcane': r'robe|gown|mantle|dress|clothes|coat|suit',
    'guard': r'plate|armor|mail|scale|guard|shield|coat|suit',
    'support': r'robe|gown|vestment|dress|clothes|suit|coat',
}


def role_preferred(candidates, role):
    pattern = ROLE_KEYWORDS.get(role)
    if not pattern:
        return candidates
    flavoured = [row for row in candidates if re.search(pattern, row['name'], re.I)]
    return flavoured or candidates


def ranked_choice(candidates, magic, pin=None):
    """Pick a rung by the item's own RO power, not the biggest name in the band.

    Each band only holds level-appropriate gear, so the choice inside it is about
    flavour as much as numbers: taking the *median* power item avoids putting a
    legendary weapon like Excalibur on the Lv.10 rung while the modest starter
    weapons sit further up the ladder.
    """
    if pin:
        pinned = [row for row in candidates if row['name'] == pin]
        if pinned:
            return pinned[0]
    key = (lambda row: (row.get('matk') or 0 if magic else row.get('atk') or 0, row['id']))
    ordered = sorted(candidates, key=key)
    return ordered[len(ordered) // 2]


def gather(pool, tier, used, floor_level=None):
    low, high = tier_window(tier)
    usable = [row for row in pool
              if row['id'] not in used['ids'] and row['name'] not in used['names']
              and not ADMIN_GEAR.search(row['name'])]
    # Seasonal, joke and event pieces only ever appear if a band holds nothing
    # else at all, which the widening below makes very unlikely.
    usable = [row for row in usable if not COMEDY.search(row['name'])] or usable
    inside = [row for row in usable if low <= row['level'] <= high]
    if inside:
        return inside
    near = [row for row in usable if low - 20 <= row['level'] <= high + 10]
    if near:
        return near
    # Last resort: the unused items closest to this rung's own level, so a thin
    # pool still yields a plausible piece instead of a random endgame weapon.
    usable.sort(key=lambda row: (abs(row['level'] - tier), row['id']))
    return usable[:20]


def pick_weapon(family, tier, pool, used):
    subtypes = FAMILIES[family]['subtypes']
    merged = [row for subtype in subtypes for row in pool.get(subtype, [])]
    candidates = gather(merged, tier, used)
    if not candidates:
        raise SystemExit(f'{family} tier {tier}: no unused real weapon near that level')
    avoid = PER_TIER_AVOID.get(tier, [])
    preferred = [row for row in candidates
                 if not any(re.search(pattern, row['name'], re.I) for pattern in avoid)]
    finalists = preferred or candidates
    # Foxtail and Stick weapons are real Staff-subtype art but read as summoner
    # gear, so a caster's ladder prefers the staff and wand names.
    if FAMILIES[family].get('magic'):
        cleaner = [row for row in finalists
                   if not re.search(r'foxtail|stick|toy|broom', row['name'], re.I)]
        finalists = cleaner or finalists
    generic = FAMILIES[family]['label'].lower().split()[-1]
    specific = [row for row in finalists if row['name'].lower() != generic]
    return ranked_choice(specific or finalists, FAMILIES[family].get('magic'),
                         PINS.get(family, {}).get(tier))


def pick_armor(slot, tier, pool, used, role=None):
    candidates = gather(pool[slot], tier, used)
    if not candidates:
        raise SystemExit(f'{slot} tier {tier}: no unused real armor near that level')
    # Seasonal and joke pieces are the last thing to accept, never the default.
    sober = [row for row in candidates if not COMEDY.search(row['name'])]
    candidates = sober or candidates
    # The noun test is a hard rule: a rung must read as the slot it fills.
    named = slot_named(candidates, slot)
    return ranked_choice(role_preferred(named, role), False)


def scale(value, factor):
    return max(1, int(round(value * factor)))

def build():
    ensure_source()
    icon_paths = ensure_icon_tree()
    records = parse(SOURCE.read_text(encoding='utf-8'))
    catalog_ids = set(json.loads(CATALOG.read_text(encoding='utf-8')))
    weapons, armor = build_pool(records, catalog_ids, icon_paths)
    used = {'ids': set(), 'names': set()}
    items = {}

    def place(row):
        if row['id'] in used['ids'] or row['name'] in used['names']:
            raise SystemExit(f'repeated progression item {row["id"]} / {row["name"]}')
        used['ids'].add(row['id'])
        used['names'].add(row['name'])

    # The `armory_` namespace is deliberate: the first progression pass owned the
    # `progression_` ids, and those records are kept as equip-only legacy gear so
    # an existing save's item never silently becomes a different item.

    # ---- weapons: exactly one real weapon per class family per tier. A rung is
    # a different item with a different name and a different icon, so a class
    # always has a visible upgrade waiting at the next tier.
    for family, definition in FAMILIES.items():
        for index, tier in enumerate(TIER_LEVELS):
            chosen = pick_weapon(family, tier, weapons, used)
            place(chosen)
            value = WEAPON_ATK[index]
            entry = {
                'name': chosen['name'],
                'kind': definition['label'],
                'range': definition['range'],
                'slot': 'weapon',
                'classes': sorted(set(definition['jobs'])),
                'iconRoId': chosen['id'],
                'progressionFamily': family,
                'armoryTier': tier,
                'equipLevel': tier,
                'tier': tier,
                'grade': 'field',
                'sources': ['merchant', 'field'] if tier <= 80 else ['field'],
                'weaponLevel': 4 if index >= 5 else 3 if index >= 3 else 2 if index >= 1 else 1,
                'refineable': True,
                'weight': chosen['weight'] or 400,
                'slots': SOCKETS[index],
                'progressionPrice': PRICE[index],
                'buy': PRICE[index],
            }
            if definition.get('magic'):
                entry['atk'] = max(1, int(round(value / 2.6)))
                entry['matk'] = int(round(value * MAGIC_MULT))
            elif definition.get('hybrid'):
                entry['atk'] = int(round(value * 0.72))
                entry['matk'] = int(round(value * 0.95))
            else:
                entry['atk'] = value
            items[f'armory_weapon_{family}_{tier}'] = entry

    # ---- body armour: one three-piece role set per tier, shared by every class
    # that plays the role, so armour is reused across classes instead of being
    # duplicated. Set pieces are farm-only and never merchant stock.
    sets = []
    for index, tier in enumerate(TIER_LEVELS):
        for role, definition in ROLES.items():
            set_items = []
            for piece_index, (slot, _piece) in enumerate(definition['pieces']):
                chosen = pick_armor(slot, tier, armor, used, role)
                place(chosen)
                share = ARMOR_ROLE_STATS[slot]['def']
                item_id = f'armory_set_{tier}_{role}_{slot}'
                entry = {
                    'name': chosen['name'],
                    'kind': 'Armor',
                    'slot': slot,
                    'iconRoId': chosen['id'],
                    'equipLevel': tier,
                    'tier': tier,
                    'grade': 'set',
                    'sources': ['field'],
                    'armorLevel': 1,
                    'progressionRole': role,
                    'armoryTier': tier,
                    'setPieceId': item_id,
                    **({'walkSpeedPct': WALK_SPEED[tier]} if slot == 'footwear' else {}),
                    'refineable': True,
                    'weight': chosen['weight'] or 350,
                    'def': scale(ARMOR_DEF[index], share * ARMOR_SET_BONUS),
                    'hp': int(round(ARMOR_HP[index] * share * ARMOR_SET_BONUS)),
                    'slots': SET_SOCKETS[index],
                    'progressionPrice': PRICE[index],
                }
                entry.update(definition['stats'][piece_index])
                items[item_id] = entry
                set_items.append(item_id)
            sets.append({
                'id': f'armory_{tier}_{role}',
                'name': f"{TIERS[index]['title']} {definition['name']}",
                'items': set_items,
                'slots': [slot for slot, _ in definition['pieces']],
                'bonus': BODY_BONUS_LADDER[role][index],
                'progression': True,
                'requires': [{'on': 'BaseLevel', 'op': '>=', 'value': tier}],
            })

    # ---- plain field armour. Two jobs: it fills the slots a role set does not
    # cover (head, shield), and it gives every body slot a plain, farmable rung
    # so the set pieces are measured against real same-slot competition rather
    # than against a legacy item. Plain pieces get no set bonus, which is where
    # the ~30% set advantage comes from.
    for index, tier in enumerate(TIER_LEVELS):
        for slot in ('armor', 'garment', 'footwear'):
            chosen = pick_armor(slot, tier, armor, used)
            place(chosen)
            share = ARMOR_ROLE_STATS[slot]['def']
            items[f'armory_field_{tier}_{slot}'] = {
                'name': chosen['name'],
                'kind': 'Armor',
                'slot': slot,
                'iconRoId': chosen['id'],
                'equipLevel': tier,
                'tier': tier,
                'grade': 'field',
                'sources': ['merchant', 'field'] if tier <= 80 else ['field'],
                'armoryTier': tier,
                'armorLevel': 1,
                'refineable': True,
                'weight': chosen['weight'] or 350,
                'def': scale(ARMOR_DEF[index], share),
                'hp': int(round(ARMOR_HP[index] * share)),
                'slots': SOCKETS[index],
                'progressionPrice': PRICE[index],
                'buy': PRICE[index],
            }
        for slot, kind in FILLER_SLOTS:
            chosen = pick_armor(slot, tier, armor, used)
            place(chosen)
            entry = {
                'name': chosen['name'],
                'kind': kind,
                'slot': slot,
                'iconRoId': chosen['id'],
                'equipLevel': tier,
                'tier': tier,
                'grade': 'field',
                'sources': ['merchant', 'field'] if tier <= 80 else ['field'],
                'armoryTier': tier,
                'armorLevel': 1,
                'refineable': slot != 'accessory',
                'weight': chosen['weight'] or 300,
                'def': scale(ARMOR_DEF[index] * 0.55, 1.0),
                'mdef': scale(ARMOR_HP[index] * 0.02, 1.0),
                'slots': SOCKETS[index],
                'progressionPrice': PRICE[index],
                'buy': PRICE[index],
            }
            items[f'armory_field_{tier}_{slot}'] = entry

    # ---- universal accessories: any class can wear them, either slot. Each rung
    # is one real accessory, and the two rungs form a farm-only pair bonus.
    accessories = []
    for index, tier in enumerate(TIER_LEVELS):
        pair = []
        for slot_name, stats in ACCESSORIES:
            chosen = pick_armor('accessory', tier, armor, used)
            place(chosen)
            item_id = f'armory_trinket_{tier}_{slot_name}'
            entry = {
                'name': chosen['name'],
                'kind': 'Accessory',
                'slot': 'accessory1',
                'iconRoId': chosen['id'],
                'equipLevel': tier,
                'tier': tier,
                'grade': 'field',
                'sources': ['field'],
                'armoryTier': tier,
                'armorLevel': 1,
                'refineable': False,
                'weight': 10,
                'slots': 1,
                'progressionPrice': PRICE[index],
                # Trinkets carry a set piece id like body armour, so the game's
                # existing set matcher recognises the pair in either slot.
                'setPieceId': item_id,
            }
            for stat, cap in ACCESSORY_MAX.items():
                if stat in stats:
                    entry[stat] = min(cap, int(round(stats[stat] * (1 + 0.16 * index))))
            items[item_id] = entry
            pair.append(item_id)
        if tier in ACCESSORY_FORGE_TIERS:
            template = items[pair[0]]
            for forge_name, forge_stats in ACCESSORY_FORGE:
                forge_choice = pick_armor('accessory', tier, armor, used)
                place(forge_choice)
                forge_id = f'armory_trinket_{tier}_{forge_name}'
                forge_entry = dict(template, name=forge_choice['name'],
                                   iconRoId=forge_choice['id'],
                                   weight=forge_choice['weight'] or 10,
                                   forgeGear=True, setPieceId=None)
                for stat in list(forge_entry):
                    if stat in ACCESSORY_MAX:
                        del forge_entry[stat]
                for stat, value in forge_stats.items():
                    forge_entry[stat] = min(ACCESSORY_MAX.get(stat, 99),
                                            int(round(value * (1 + 0.16 * index))))
                items[forge_id] = forge_entry
        accessories.append({
            'id': f'armory_{tier}_trinkets',
            'name': f"{TIERS[index]['title']} Trinkets",
            'items': pair,
            'slots': ['accessory1', 'accessory2'],
            'bonus': {key: values[index] for key, values in ACCESSORY_BONUS_LADDER.items()},
            'progression': True,
            'accessoryPair': True,
            'requires': [{'on': 'BaseLevel', 'op': '>=', 'value': tier}],
        })

    return {
        'source': 'Real Ragnarok Online equipment chosen by scripts/build_progression_gear.py; '
                  'stats authored for Ragna Tactics.',
        'tiers': [{'level': row['level'], 'title': row['title'], 'dropFrom': row['dropFrom'],
                   'band': list(row['band'])} for row in TIERS],
        'dropTierOverrides': DROP_TIER_OVERRIDES,
        'counts': {str(tier): sum(1 for item in items.values() if item['tier'] == tier)
                   for tier in TIER_LEVELS},
        'items': dict(sorted(items.items())),
        'sets': sets,
        'accessorySets': accessories,
    }, used


def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data, used = build()
    text = json.dumps(data, indent=1, sort_keys=False) + '\n'
    if args.check:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            raise SystemExit('src/progression-gear.json is stale: run scripts/build_progression_gear.py')
        print(f'progression gear up to date ({len(data["items"])} real items, '
              f'{len(used["ids"])} distinct ids).')
        return
    OUT.write_text(text, encoding='utf-8')
    print(f'wrote {len(data["items"])} real progression items from {len(used["ids"])} distinct RO ids, '
          f'{len(data["sets"])} role sets, {len(data["accessorySets"])} accessory pairs.')


if __name__ == '__main__':
    main()
