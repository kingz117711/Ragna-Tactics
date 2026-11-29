"""Generate staged monster data and its documentation. No maps are created.

The spec below is the editable source of truth. Curves are provisional game tuning,
NOT official RO stats. Native sprite IDs/sounds come from the pinned owner catalog.
Run normally to regenerate; --check is offline and rejects stale output.
"""
import argparse
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
# id, display name (working identification), sprite, level, element, material, role
SPECS = [
    ('hornet', 'Hornet', '1004', 7, 'wind', 'Bee Sting', 'field'),
    ('pupa', 'Pupa', '1008', 5, 'earth', 'Chrysalis', 'field'),
    ('obeaune', 'Obeaune', '1044', 25, 'water', 'Mermaid Heart', 'field'),
    ('deviace', 'Deviace', '1108', 31, 'water', 'Deviace Scale', 'elite'),
    ('familiar', 'Familiar', '1005', 32, 'neutral', 'Bat Tooth', 'field'),
    ('stalacticGolem', 'Stalactic Golem', '1278', 40, 'earth', 'Stone Heart', 'elite'),
    ('skeletonSoldier', 'Skeleton', '1076', 20, 'undead', 'Old Hilt', 'field'),
    ('whisper', 'Whisper', '1179', 26, 'ghost', 'Fabric', 'field'),
    ('crab', 'Crab', '1073', 35, 'water', 'Crab Shell', 'field'),
    ('seaOtter', 'Sea Otter', '1323', 43, 'water', 'Otter Fur', 'field'),
    ('horn', 'Horn', '1128', 30, 'earth', 'Horn Shell', 'field'),
    ('mantis', 'Mantis', '1139', 38, 'earth', 'Mantis Scythe', 'field'),
    ('mummy', 'Mummy', '1041', 41, 'undead', 'Rotten Bandage', 'field'),
    ('isis', 'Isis', '1029', 48, 'neutral', 'Shining Scale', 'elite'),
    ('minorous', 'Minorous', '1149', 53, 'fire', 'Nose Ring', 'elite'),
    ('anubis', 'Anubis', '1098', 61, 'undead', 'Anubis Wrapping', 'elite'),
    ('marionette', 'Marionette', '1143', 44, 'ghost', 'Puppet String', 'field'),
    ('evilDruid', 'Evil Druid', '1117', 53, 'undead', 'Torn Robe', 'elite'),
    ('orcWarrior', 'Orc Warrior', '1023', 55, 'earth', 'Orcish Voucher', 'field'),
    ('orcArcher', 'Orc Archer', '1189', 64, 'earth', 'Orcish Bow String', 'ranged'),
    ('zenorc', 'Zenorc', '1177', 66, 'neutral', 'Zenorc Fang', 'field'),
    ('ghoul', 'Ghoul', '1036', 74, 'undead', 'Ghoul Nail', 'field'),
    ('tirfing', 'Ogretooth (Tirfing)', '1204', 76, 'neutral', 'Cursed Sword Fragment', 'elite'),
    ('wraith', 'Wraith', '1192', 84, 'undead', 'Tattered Shroud', 'field'),
    ('abysmalKnight', 'Abysmal Knight', '1219', 89, 'neutral', 'Reins', 'elite'),
    ('darkLord', 'Dark Lord', '1272', 97, 'undead', 'Dark Crown Fragment', 'boss'),
    ('lunatic', 'Lunatic', '1063', 5, 'neutral', 'Soft Fur', 'field'),
    ('chocho', 'Chonchon', '1011', 8, 'earth', 'Chocho Acorn', 'field'),
    ('eddga', 'Eddga', '1115', 105, 'fire', 'Tiger Footskin', 'boss'),
    ('pasana', 'Pasana', '1154', 101, 'fire', 'Torn Desert Cloth', 'field'),
    ('petit', 'Petit', '1155', 116, 'earth', 'Dragon Scale', 'field'),
    ('merman', 'Merman', '1264', 124, 'water', 'Merman Spear Fragment', 'ranged'),
    ('nineTail', 'Nine Tail', '1180', 128, 'fire', 'Nine Tail Fur', 'elite'),
    ('wolf', 'Wolf', '1013', 12, 'earth', 'Wolf Claw', 'field'),
    ('snowier', 'Snowier', '1775', 104, 'water', 'Ice Heart', 'field'),
    ('marineSphere', 'Marine Sphere', '1142', 110, 'water', 'Marine Sphere Shell', 'field'),
    ('kapha', 'Kapha', '1406', 112, 'water', 'Kapha Shell', 'field'),
    ('liMeMangRyang', 'Jing Guai (Li Me Mang Ryang)', '1517', 122, 'ghost', 'Spirit Token', 'elite'),
    ('metaller', 'Metaller', '1052', 25, 'fire', 'Grasshopper Leg', 'field'),
    ('anacondaq', 'Anacondaq', '1030', 32, 'poison', 'Venom Fang', 'field'),
    ('savage', 'Savage', '1166', 36, 'earth', 'Mane', 'field'),
    ('stapo', 'Stapo', '1836', 91, 'earth', 'Stapo Pebble', 'field'),
]
# Candidate assignments, not spawn tables. Late-map fallback art needs owner review:
# no native clockwork, laboratory human opponents or Thanatos boss is in this subset.
DESTINATIONS = {
    'prontera-culvert': ['hornet', 'pupa', 'lunatic', 'chocho'],
    'byalan-dungeon': ['obeaune', 'deviace', 'marineSphere'],
    'mjolnir-dead-pit': ['familiar', 'stalacticGolem'],
    'sunken-ship': ['skeletonSoldier', 'whisper'],
    'turtle-island': ['crab', 'seaOtter', 'kapha'],
    'ant-hell': ['horn', 'mantis'],
    'pyramid-dungeon': ['mummy', 'isis'],
    'sphinx': ['minorous', 'anubis', 'pasana'],
    'geffen-dungeon': ['marionette', 'evilDruid'],
    'orc-village': ['orcWarrior', 'orcArcher', 'wolf'],
    'orc-dungeon': ['zenorc', 'ghoul'],
    'clock-tower': ['tirfing', 'wraith'],
    'glast-heim': ['abysmalKnight', 'darkLord'],
    'juno-field': ['stapo', 'savage', 'metaller', 'anacondaq'],
    'magma-dungeon': ['eddga', 'pasana'],
    'abyss-lake': ['petit', 'merman'],
    'thanatos-tower': ['abysmalKnight', 'wraith', 'nineTail'],
    'ice-dungeon': ['snowier', 'marineSphere'],
    'rachel-sanctuary': ['evilDruid', 'liMeMangRyang'],
    'biolabs-2f': ['marionette', 'orcArcher'],
    'biolabs-3f': ['darkLord', 'abysmalKnight'],
}
REVIEW_DESTINATIONS = {'prontera-culvert', 'ant-hell', 'clock-tower', 'abyss-lake',
                       'thanatos-tower', 'rachel-sanctuary', 'biolabs-2f', 'biolabs-3f'}


def generate():
    catalog = json.loads((ROOT / 'src/gear-catalog.json').read_text(encoding='utf-8'))
    sets = json.loads((ROOT / 'src/gear-sets.json').read_text(encoding='utf-8'))['sets']
    set_pieces = {str(item) for gear_set in sets for item in gear_set['items']}
    mobs = json.loads((ROOT / 'public/assets/mobs/source-catalog.json').read_text(encoding='utf-8'))['monsters']
    card_sources = json.loads((ROOT / 'scripts/roster-card-sources.json').read_text(encoding='utf-8'))
    monsters, cards = {}, {}
    for key, name, sprite, level, element, material, role in SPECS:
        assert sprite in mobs and key not in monsters
        # EXP intentionally uses the FIELD curve, never the multiplied boss HP.
        hp = 35 + level * 18 + level * level * 2
        multiplier = 8 if role == 'boss' else 2 if role == 'elite' else 1
        max_level = min(80, max(5, level))
        eligible = [item for ro_id, item in sorted(catalog.items(), key=lambda pair: int(pair[0]))
                    if ro_id not in set_pieces and item.get('equipLevel', 1) <= max_level
                    and item.get('buy', 0) > 0]
        # Prefer appropriately levelled basic gear; a variety of slots, no fabricated gear/sets.
        eligible.sort(key=lambda item: (-item.get('equipLevel', 1), item['roId']))
        pool, slots = [], set()
        for item in eligible:
            if item['slot'] not in slots:
                pool.append(item['key']); slots.add(item['slot'])
            if len(pool) == 6:
                break
        assert len(pool) >= 4
        monsters[key] = dict(name=name, sprite=sprite, level=level, role=role,
            hp=hp * multiplier, atk=5 + level * 3, **{'def': level // 3},
            exp=(10 + level * 7) * (4 if role == 'boss' else 2 if role == 'elite' else 1),
            jobExp=(7 + level * 4) * (4 if role == 'boss' else 2 if role == 'elite' else 1),
            zeny=(5 + level * 3) * multiplier, material=material,
            speed=1.4 if role == 'boss' else 2, range=7 if role == 'ranged' else 1.8,
            interval=1.8, element=element, cardChance=0.10 if role == 'boss' else 0.02,
            gearDrop={'chance': 0.25 if role == 'boss' else 0.08, 'pool': pool},
            destinations=[dest for dest, ids in DESTINATIONS.items() if key in ids])
        atk, defense = max(1, level // 15), max(1, level // 25)
        card = card_sources[key]
        cards[key] = {'name': card['name'], 'roId': card['roId'], 'atk': atk, 'def': defense,
                      'description': f'+{atk} ATK · +{defense} DEF',
                      'icon': '/assets/card-art/card-icon.png', 'art': f'/assets/card-art/{key}.png',
                      'slotLabel': 'Weapon / Armor · provisional bonus'}
    assert len(monsters) == 42 and len({m['sprite'] for m in monsters.values()}) == 42
    for dest, ids in DESTINATIONS.items():
        assert len(set(ids)) >= 2 and all(key in monsters for key in ids), dest
    # Atlas is JS; read only explicit destination IDs, not any generated output.
    atlas_ids = set(re.findall(r"destination\('([^']+)'", (ROOT / 'src/atlas.js').read_text(encoding='utf-8')))
    assert set(DESTINATIONS) <= atlas_ids
    payload = {'schema': 1, 'note': 'Generated staging content, not official RO balance or live spawns.',
               'monsters': monsters, 'cards': cards, 'destinations': DESTINATIONS}
    rows = ['| ID / working name | Sprite | Lv / role | HP / ATK / DEF | Base / Job EXP | Zeny | Material | Card / prototype bonus | Card % / gear % | Basic gear pool |',
            '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |']
    for key, m in monsters.items():
        rows.append(f"| `{key}` · {m['name']} | {m['sprite']} | {m['level']} / {m['role']} | {m['hp']} / {m['atk']} / {m['def']} | {m['exp']} / {m['jobExp']} | {m['zeny']} | {m['material']} | {cards[key]['name']} · {cards[key]['description']} | {m['cardChance'] * 100:g}% / {m['gearDrop']['chance'] * 100:g}% | {', '.join(m['gearDrop']['pool'])} |")
    rows += ['', '## Candidate coverage (not live placement)', '', '| Atlas destination | Candidates | Review |', '| --- | --- | --- |']
    for dest, ids in DESTINATIONS.items():
        rows.append(f"| `{dest}` | {', '.join(ids)} | {'Fallback art / habitat: replace or approve before placement' if dest in REVIEW_DESTINATIONS else 'Check levels and identity before placement'} |")
    return json.dumps(payload, indent=2, ensure_ascii=False) + '\n', '\n'.join(rows) + '\n'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    roster, table = generate()
    doc_path = ROOT / 'docs/MOB-ROSTER.md'
    doc = doc_path.read_text(encoding='utf-8')
    start, end = '<!-- roster:start -->', '<!-- roster:end -->'
    before, generated = doc.split(start, 1)
    _, after = generated.split(end, 1)
    outputs = {ROOT / 'src/roster.json': roster, doc_path: before + start + '\n' + table + end + after}
    for path, content in outputs.items():
        if args.check:
            if not path.exists() or path.read_text(encoding='utf-8') != content:
                raise SystemExit(f'Stale generated file: {path.relative_to(ROOT)}; run python3 scripts/build_roster.py')
        else:
            path.write_text(content, encoding='utf-8')
    print('Roster current: 42 staged monsters, 42 cards, 21 candidate destinations.')


if __name__ == '__main__':
    main()
