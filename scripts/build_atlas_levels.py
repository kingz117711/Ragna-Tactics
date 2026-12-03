"""Generate `src/destination-levels.json` from the world atlas.

The atlas (`src/atlas.js`) is the only complete source of recommended level
ranges for all 81 destinations, but it imports `src/data.js`, which needs the
ranges for token pricing. A direct import would be circular and `atlas.js` is not
safe to load before `MAPS` exists, so the ranges are extracted here instead and
consumed as data. `--check` is offline and fails when the table is stale.

Only `destination('id', min, max` calls are read; nothing else in the atlas is
interpreted, so adding a destination cannot silently produce a wrong price: it
either appears here or `--check` fails.
"""
import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ATLAS = ROOT / 'src' / 'atlas.js'
OUTPUT = ROOT / 'src' / 'destination-levels.json'
PATTERN = re.compile(r"destination\(\s*'([^']+)'\s*,\s*(\d+)\s*,\s*(\d+)")


def generate():
    source = ATLAS.read_text(encoding='utf-8')
    table = {}
    for map_id, low, high in PATTERN.findall(source):
        if map_id in table and table[map_id] != [int(low), int(high)]:
            raise SystemExit(f'Conflicting level ranges for {map_id}')
        table[map_id] = [int(low), int(high)]
    if not table:
        raise SystemExit('No destinations found; the atlas format changed')
    payload = {
        'note': 'Generated from src/atlas.js by scripts/build_atlas_levels.py. Do not edit.',
        'levels': dict(sorted(table.items())),
    }
    return json.dumps(payload, indent=2) + '\n', len(table)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    content, count = generate()
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text(encoding='utf-8') != content:
            raise SystemExit(f'Stale generated file: {OUTPUT.relative_to(ROOT)}; run python3 scripts/build_atlas_levels.py')
        print(f'Destination levels current: {count} maps.')
    else:
        OUTPUT.write_text(content, encoding='utf-8')
        print(f'Destination levels: {count} maps.')


if __name__ == '__main__':
    main()
