"""Fetch the genuine client icons used by the real-item progression ladder.

`scripts/build_progression_gear.py` picks 336 real Ragnarok Online items, one per
ladder rung, so every rung has its own icon. This script copies exactly those
icons out of the same id-keyed client mirror the rest of the equipment catalog
uses, so the repository carries a few hundred small PNGs instead of the whole
150 MB mirror, and records their provenance the same way.

It runs *after* the generator, because the generator is what decides which items
are on the ladder. Nothing here invents art: an icon that the mirror does not
carry is a hard failure, not a placeholder.

    python scripts/import_progression_icons.py            # fetch missing icons
    python scripts/import_progression_icons.py --verify   # offline integrity check
"""
from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GEAR = ROOT / 'src' / 'progression-gear.json'
DEST = ROOT / 'public' / 'assets' / 'equipment-icons'
MANIFEST = DEST / 'progression-provenance.json'
REPO = 'nadesh52/ragnarok-asset'
COMMIT = '6c39ee31639c2fbc8c3eea7bcfaf614dd44f8317'
TREE = ROOT / 'db' / 'ragnarok-asset-tree.json'


def fetch(url):
    request = urllib.request.Request(url, headers={
        'User-Agent': 'Ragna-Tactics-asset-import',
        'Accept': 'application/vnd.github.raw'})
    with urllib.request.urlopen(request, timeout=90) as response:
        return response.read()


def ladder_ids():
    data = json.loads(GEAR.read_text(encoding='utf-8'))
    return {int(item['iconRoId']) for item in data['items'].values()}


def available_ids():
    if not TREE.exists():
        url = f'https://api.github.com/repos/{REPO}/git/trees/{COMMIT}?recursive=1'
        TREE.parent.mkdir(parents=True, exist_ok=True)
        TREE.write_text(json.dumps(json.loads(fetch(url))))
    tree = json.loads(TREE.read_text())
    return {int(entry['path'][5:-4]) for entry in tree['tree']
            if entry['path'].startswith('icon/') and entry['path'].endswith('.png')}


def verify():
    manifest = json.loads(MANIFEST.read_text(encoding='utf-8'))
    wanted = ladder_ids()
    listed = {int(record['roId']) for record in manifest['icons']}
    assert listed == wanted, 'progression icon manifest is out of step with the ladder'
    for record in manifest['icons']:
        data = (DEST / record['file']).read_bytes()
        assert len(data) == record['pngBytes'], record['file']
        assert hashlib.sha256(data).hexdigest() == record['pngSha256'], record['file']
        assert data[:8] == b'\x89PNG\r\n\x1a\n', record['file']
    print(f'Verified {len(manifest["icons"])} progression icons.')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    if args.verify:
        return verify()
    wanted = ladder_ids()
    missing = sorted(set(wanted) - available_ids())
    if missing:
        raise SystemExit(f'the client mirror has no icon for {missing[:8]}')
    # Keep any icon the shipped catalog already imported: it is the same file.
    existing = {record['file'] for record in
                json.loads((DEST / 'provenance.json').read_text(encoding='utf-8'))['icons']}
    DEST.mkdir(parents=True, exist_ok=True)

    def job(item_id):
        name = f'{item_id}.png'
        if name in existing and (DEST / name).exists():
            payload = (DEST / name).read_bytes()
        else:
            payload = fetch(f'https://api.github.com/repos/{REPO}/contents/icon/{item_id}.png?ref={COMMIT}')
            if payload[:4] != b'\x89PNG':
                raise ValueError(f'Not a PNG for item {item_id}')
            (DEST / name).write_bytes(payload)
        return {'roId': item_id, 'file': name,
                'source': f'icon/{item_id}.png',
                'pngSha256': hashlib.sha256(payload).hexdigest(),
                'pngBytes': len(payload)}

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        icons = sorted(pool.map(job, wanted), key=lambda record: record['roId'])
    manifest = {
        'repository': REPO, 'ref': COMMIT,
        'note': 'Ragnarok Online client item icons for the real-item progression ladder, '
                'keyed by item id and copied unmodified as PNG. The mirror does not grant '
                'ownership of the underlying artwork.',
        'icons': icons,
    }
    MANIFEST.write_text(json.dumps(manifest, indent=1) + '\n', encoding='utf-8')
    verify()
    print(f'Imported {len(icons)} progression icons from {REPO}@{COMMIT}.')


if __name__ == '__main__':
    main()
