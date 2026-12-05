"""Import Ragnarok Online monster card illustrations and consumable/material icons.

Sources:
  - `Althaeas/Data.grf` (`data/texture/<userinterface>/cardbmp/*.bmp` 300x400 card art
    and `data/texture/<userinterface>/item/*.bmp` 24x24 inventory card icon)
  - `nadesh52/ragnarok-asset` (`icon/<roId>.png` 24x24 consumable, ore, and loot icons)

Writes lossless RGBA PNGs into `public/assets/card-art/` and `public/assets/item-icons/`,
records SHA-256 hashes in `public/assets/card-art/provenance.json`, and updates
`public/assets/index.json`.

Run with `--verify` for an offline check of the committed output.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import zlib
import subprocess
import urllib.parse
import urllib.request

from import_skill_icons import convert, read_bmp

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'public' / 'assets' / 'card-art'
ITEM_DEST = ROOT / 'public' / 'assets' / 'item-icons'
MANIFEST = DEST / 'provenance.json'
REPO = 'Althaeas/Data.grf'
ITEM_REPO = 'nadesh52/ragnarok-asset'
COMMIT = '880119b4aeec95a814d62e98c7673a728eeee8bf'
UI_DIR = 'data/texture/%C3%80%C2%AF%C3%80%C3%BA%C3%80%C3%8E%C3%85%C3%8D%C3%86%C3%A4%C3%80%C3%8C%C2%BD%C2%BA'
HAS_GH = shutil.which('gh') is not None

# Official Ragnarok Online card illustrations (rAthena num2cardillustnametable)
CARDS_SOURCE = {
    'peco': {'roId': 4031, 'ko': '페코페코카드.bmp', 'dir': 'cardbmp'},
    'scorpion': {'roId': 4068, 'ko': '스콜피온카드.bmp', 'dir': 'cardbmp'},
    'skeleton': {'roId': 4094, 'ko': '아쳐스켈톤카드.bmp', 'dir': 'cardbmp'},
    'phreeoni': {'roId': 4121, 'ko': '프리오니카드.bmp', 'dir': 'cardbmp'},
    'icon': {'roId': 4001, 'ko': '이름없는카드.bmp', 'dir': 'item'},
}

# Explicit native illustration mappings for the staged monster roster.
CARDS_SOURCE.update(json.loads((ROOT / 'scripts/roster-card-sources.json').read_text(encoding='utf-8')))

# Genuine RO 24x24 icons for consumables, refinement ores, and monster drops
SUPPLY_ICONS = {
    501: 'Red Potion',
    505: 'Blue Potion',
    984: 'Oridecon',
    985: 'Elunium',
    1010: 'Phracon',
    1011: 'Emveretarcon',
    6223: 'Carnium',
    6224: 'Bradium',
    909: 'Jellopy',
    914: 'Fluff',
    907: 'Resin',
    904: 'Scorpion Tail',
    7101: 'Peco Feather',
    932: 'Skel-Bone',
    957: 'Decayed Nail',
    1015: 'Tongue of the Desert',
    923: 'Sanctuary Sigil',
}


def cp949_latin1(text):
    return text.encode('cp949').decode('latin1')


def fetch_api(endpoint, raw=False):
    if HAS_GH:
        cmd = ['gh', 'api', endpoint]
        if raw:
            cmd.extend(['-H', 'Accept: application/vnd.github.raw'])
        return subprocess.check_output(cmd, timeout=60)
    headers = {'User-Agent': 'Ragna-Tactics-asset-import'}
    if raw:
        headers['Accept'] = 'application/vnd.github.raw'
    req = urllib.request.Request(f'https://api.github.com/{endpoint}', headers=headers)
    with urllib.request.urlopen(req, timeout=60) as response:
        return response.read()


def indexed_png(width, height, rows):
    """Encode the exact decoded RGBA colors without quantization."""
    palette = {}
    image = bytearray()
    for row in rows:
        image.append(0)
        for x in range(0, len(row), 4):
            color = bytes(row[x:x + 4])
            idx = palette.setdefault(color, len(palette))
            if idx > 255:
                return None
            image.append(idx)

    def chunk(kind, payload):
        body = kind + payload
        return struct.pack('>I', len(payload)) + body + struct.pack('>I', zlib.crc32(body) & 0xFFFFFFFF)

    alphas = bytes(c[3] for c in palette).rstrip(b'\xff')
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 3, 0, 0, 0))
            + chunk(b'PLTE', b''.join(c[:3] for c in palette)) + (chunk(b'tRNS', alphas) if alphas else b'')
            + chunk(b'IDAT', zlib.compress(image, 9)) + chunk(b'IEND', b''))


def verify():
    manifest = json.loads(MANIFEST.read_text(encoding='utf-8'))
    for rec in manifest['cards']:
        path = DEST / rec['file']
        data = path.read_bytes()
        assert len(data) == rec['pngBytes'], path
        assert hashlib.sha256(data).hexdigest() == rec['pngSha256'], path
    for rec in manifest['supplyIcons']:
        path = ITEM_DEST / rec['file']
        data = path.read_bytes()
        assert len(data) == rec['pngBytes'], path
        assert hashlib.sha256(data).hexdigest() == rec['pngSha256'], path
    index = json.loads((ROOT / 'public/assets/index.json').read_text(encoding='utf-8'))
    assert index.get('cardArt') == manifest['byCardId'], 'index.json cardArt out of sync'
    assert index.get('supplyIcons') == manifest['byRoId'], 'index.json supplyIcons out of sync'
    print(f"Verified {len(manifest['cards'])} card art assets and {len(manifest['supplyIcons'])} supply icons.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    if args.verify:
        return verify()

    DEST.mkdir(parents=True, exist_ok=True)
    ITEM_DEST.mkdir(parents=True, exist_ok=True)
    ui_entries = {e['name']: e['sha'] for e in json.loads(fetch_api(f'repos/{REPO}/contents/{UI_DIR}?ref={COMMIT}'))}
    trees = {}
    for sub in ('cardbmp', 'item'):
        tree = json.loads(fetch_api(f"repos/{REPO}/git/trees/{ui_entries[sub]}"))['tree']
        trees[sub] = {item['path']: item['sha'] for item in tree if item['type'] == 'blob'}

    records = []
    by_card_id = {}
    for key, spec in sorted(CARDS_SOURCE.items()):
        garbled = cp949_latin1(spec['ko'])
        sub_tree = trees[spec['dir']]
        if garbled not in sub_tree:
            raise SystemExit(f"Missing {spec['ko']} ({garbled}) in {spec['dir']}")
        blob_sha = sub_tree[garbled]
        source = fetch_api(f'repos/{REPO}/git/blobs/{blob_sha}', raw=True)
        png = convert(source)
        if spec.get('indexed'):
            smaller = indexed_png(*read_bmp(source))
            if smaller and len(smaller) < len(png):
                png = smaller
        out_name = 'card-icon.png' if key == 'icon' else f'{key}.png'
        (DEST / out_name).write_bytes(png)
        encoded_name = urllib.parse.quote(garbled.encode('utf-8'))
        records.append({
            'id': key,
            'roId': spec['roId'],
            'file': out_name,
            'source': f"{UI_DIR}/{spec['dir']}/{encoded_name}",
            'sourceKoreanName': spec['ko'],
            'sourceSha256': hashlib.sha256(source).hexdigest(),
            'sourceBytes': len(source),
            'pngSha256': hashlib.sha256(png).hexdigest(),
            'pngBytes': len(png),
        })
        by_card_id[key] = f'/assets/card-art/{out_name}'

    supply_records = []
    by_ro_id = {}
    for ro_id, label in sorted(SUPPLY_ICONS.items()):
        png = fetch_api(f'repos/{ITEM_REPO}/contents/icon/{ro_id}.png', raw=True)
        if png[:4] != b'\x89PNG':
            raise ValueError(f'Not a PNG for supply item {ro_id}')
        out_name = f'{ro_id}.png'
        (ITEM_DEST / out_name).write_bytes(png)
        supply_records.append({
            'roId': ro_id,
            'name': label,
            'file': out_name,
            'repository': ITEM_REPO,
            'source': f'icon/{ro_id}.png',
            'pngSha256': hashlib.sha256(png).hexdigest(),
            'pngBytes': len(png),
        })
        by_ro_id[str(ro_id)] = f'/assets/item-icons/{out_name}'

    manifest = {
        'repository': REPO,
        'supplyRepository': ITEM_REPO,
        'ref': COMMIT,
        'note': 'Ragnarok Online client monster card illustrations (300x400 cardbmp), inventory card icon (24x24), '
                'and supply/ore/loot icons (24x24). Conversion/copying does not grant ownership of the underlying artwork.',
        'cards': records,
        'byCardId': by_card_id,
        'supplyIcons': supply_records,
        'byRoId': by_ro_id,
    }
    MANIFEST.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    index_path = ROOT / 'public/assets/index.json'
    index = json.loads(index_path.read_text(encoding='utf-8'))
    index['cardArt'] = by_card_id
    index['supplyIcons'] = by_ro_id
    index_path.write_text(json.dumps(index, separators=(',', ':')), encoding='utf-8')
    verify()
    print(f'Imported {len(records)} card art files and {len(supply_records)} supply icons.')


if __name__ == '__main__':
    main()
