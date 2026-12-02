"""Import a deliberately small, byte-identical subset of the owner's existing art.

Initial import resolves main once, then pins every request to that commit. Subsequent
imports use the manifest's commit. --verify is offline and verifies every file.
No image processing, palette changes, or animation regeneration happens here.
"""
import argparse
import concurrent.futures
import hashlib
import json
from pathlib import Path
import urllib.request
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'public' / 'assets'
MANIFEST = DEST / 'provenance.json'
REPO = 'KzeR7/Prontera-Grind'
# Decorative terrain kit: the complete v2 seamless tile set and every anchored billboard.
# Each family exists so one painted technique can dress ten map moods; see
# docs/MAP-RESEARCH.md and ASSET-CREDITS.md. Nothing here is used for collision.
TILES = ['grass_blossom', 'grass_olive', 'grass_forest', 'grass_geffen', 'grass_jade',
         'dirt_path', 'dirt_payon', 'sand', 'sand_dark', 'sand_gold', 'limestone_pale',
         'waste_nifl', 'cliff_rock', 'cliff_sand', 'rock_abyss', 'ruin_cobble',
         'paddy_water', 'riverbank_wall', 'bridge_planks', 'bridge_red',
         'water_frame_0', 'water_frame_1', 'water_dark_0', 'water_dark_1']
PROPS = ['tree_tall_cluster', 'tree_ancient_large', 'tree_ancient_variant', 'tree_dark_gnarled',
         'tree_dead', 'tree_cherry', 'tree_sapling', 'tree_bush_bright', 'bamboo_grove',
         'palm_giant', 'palm_tall', 'palm_double', 'cactus_flower', 'cactus_small',
         'rock_boulder_mossy', 'rock_cliff_crag', 'standing_stone', 'lantern_stone',
         'river_stone_post', 'stalagmite', 'crystal_cluster', 'desert_bone',
         'ruin_pillar', 'ruin_column_fallen', 'ruin_stump', 'ruin_curb', 'tombstone',
         'house_prontera', 'house_ruin', 'tower_geffen', 'shrine_stone', 'torii_gate',
         'bridge_red_arch', 'pier_post']


def fetch(url):
    # raw.githubusercontent.com is unreachable from some sandboxes; the contents
    # API returns the exact same bytes for a pinned ref when asked for raw media.
    headers = {'User-Agent': 'Ragna-Tactics-asset-import'}
    if url.startswith('https://raw.githubusercontent.com/'):
        parts = url.split('/')
        repo, ref, path = parts[3] + '/' + parts[4], parts[5], '/'.join(parts[6:])
        url = f'https://api.github.com/repos/{repo}/contents/{path}?ref={ref}'
        headers['Accept'] = 'application/vnd.github.raw'
    if url.startswith('https://api.github.com/') and shutil.which('gh'):
        return subprocess.check_output(['gh', 'api', url, '-H',
            'Accept: application/vnd.github.raw+json'], timeout=90)
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=60) as response:
        return response.read()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify():
    manifest = json.loads(MANIFEST.read_text(encoding='utf-8'))
    for rec in manifest['files']:
        path = DEST / rec['local']
        assert path.is_relative_to(DEST)
        data = path.read_bytes()
        assert len(data) == rec['bytes'] and digest(data) == rec['sha256'], path
    index = json.loads((DEST / 'index.json').read_text(encoding='utf-8'))
    wardrobe = json.loads((DEST / 'wardrobe/source-catalog.json').read_text(encoding='utf-8'))
    mobs = json.loads((DEST / 'mobs/source-catalog.json').read_text(encoding='utf-8'))
    assert index['anchor'] == wardrobe['anchor'] and index['classes'] == wardrobe['classes']
    assert len(index['wardrobe']) == 40
    roster = json.loads((ROOT / 'src/roster.json').read_text())
    # Field MVPs are imported from the Korean client mirror, not the owner
    # catalog, so only non-MVP roster species have an owner texture here.
    expected = set(['1002', '1007', '1010', '1039', '1001', '1019', '1159', '1015', '1016']) | {
        m['sprite'] for m in roster['monsters'].values() if m['role'] != 'mvp'}
    assert set(index['monsters']) == expected
    recorded = {rec['local'] for rec in manifest['files']}
    assert all('mobs/' + Path(rec['texture']).name in recorded for rec in index['monsters'].values())
    by_local = {rec['local']: rec for rec in manifest['files']}
    for rec in index['monsters'].values():
        assert by_local['mobs/' + Path(rec['texture']).name]['source'] == rec['texture']
    for key, rec in index['wardrobe'].items():
        assert rec == wardrobe['assets'][key], key
    for key, rec in index['monsters'].items():
        assert rec == mobs['monsters'][key], key
    terrain = index.get('terrain', {})
    assert sorted(terrain.get('tiles', {})) == sorted(TILES)
    assert sorted(terrain.get('props', {})) == sorted(PROPS)
    for rec in terrain.get('props', {}).values():
        assert rec['w'] > 0 and rec['h'] > 0 and 0 <= rec['anchorX'] <= rec['w'] and 0 <= rec['anchorY'] <= rec['h']
    print(f"Verified {len(manifest['files'])} original asset files.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    if args.verify:
        return verify()
    DEST.mkdir(parents=True, exist_ok=True)
    if MANIFEST.exists():
        commit = json.loads(MANIFEST.read_text(encoding='utf-8'))['commit']
    else:
        commit = json.loads(fetch(f'https://api.github.com/repos/{REPO}/commits/main'))['sha']
    base = f'https://raw.githubusercontent.com/{REPO}/{commit}/'
    wardrobe_path = 'assets/wardrobe/v5/'
    catalog = json.loads(fetch(base + wardrobe_path + 'catalog.json'))
    ids = [f'base-{job}-{sex}' for job in [*range(13), *range(4008, 4014)] for sex in ['m', 'f']]
    ids += ['hair-m-2-0', 'hair-f-2-0']
    selected = {key: catalog['assets'][key] for key in ids}
    sources = {}
    for rec in selected.values():
        for kind in ['meta', 'image']:
            sources[wardrobe_path + rec[kind]] = ('wardrobe/' + rec[kind], rec[kind + 'Sha256'])
    mob_catalog = json.loads(fetch(base + 'assets/native-fields/v1/mobs.json'))
    roster = json.loads((ROOT / 'src/roster.json').read_text())
    mob_ids = ['1002', '1007', '1010', '1039', '1001', '1019', '1159', '1015', '1016'] + [
        m['sprite'] for m in roster['monsters'].values() if m['role'] != 'mvp']
    monsters = {key: mob_catalog['monsters'][key] for key in mob_ids}
    for key, rec in monsters.items():
        sources[rec['texture']] = ('mobs/' + Path(rec['texture']).name, None)

    # Decorative terrain subset: native ground tiles and anchored scenery props.
    tiles_path = 'Updates/map-sprites-v2/work/tiles/'
    props_path = 'Updates/map-sprites-v2/work/props/'
    anchors = json.loads(fetch(base + props_path + '_anchors.json'))
    for name in TILES:
        sources[tiles_path + name + '.png'] = ('terrain/tiles/' + name + '.png', None)
    for name in PROPS:
        if name not in anchors:
            raise ValueError('Missing source anchor for prop: ' + name)
        sources[props_path + name + '.png'] = ('terrain/props/' + name + '.png', None)
    sources[props_path + '_anchors.json'] = ('terrain/props/source-anchors.json', None)

    cached = {rec['local']: rec for rec in json.loads(MANIFEST.read_text())['files']} if MANIFEST.exists() else {}

    def download(item):
        source, (local, expected) = item
        previous = cached.get(local)
        target = DEST / local
        if previous and previous['source'] == source and target.exists():
            data = target.read_bytes()
            if len(data) == previous['bytes'] and digest(data) == previous['sha256']:
                return previous
        data = fetch(base + source)
        checksum = digest(data)
        if expected and checksum != expected:
            raise ValueError('Source checksum mismatch: ' + source)
        target = DEST / local
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return {'local': local, 'source': source, 'sha256': checksum, 'bytes': len(data)}

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        records = list(pool.map(download, sources.items()))
    # Keep original catalogs as provenance; runtime uses a small derived route index.
    for local, source in [('wardrobe/source-catalog.json', wardrobe_path + 'catalog.json'),
                          ('mobs/source-catalog.json', 'assets/native-fields/v1/mobs.json')]:
        records.append(download((source, (local, None))))
    index = {'anchor': catalog['anchor'], 'classes': catalog['classes'], 'wardrobe': selected,
             'monsters': monsters,
             'terrain': {
                 'tiles': {name: {'file': 'terrain/tiles/' + name + '.png'} for name in TILES},
                 'props': {name: {'file': 'terrain/props/' + name + '.png',
                                  **{key: anchors[name][key] for key in ('w', 'h', 'anchorX', 'anchorY')}}
                           for name in PROPS},
             }}
    # Preserve independently imported class wardrobes, icons and card routing.
    if (DEST / 'index.json').exists():
        index = {**json.loads((DEST / 'index.json').read_text()), **index}
    (DEST / 'index.json').write_text(json.dumps(index, separators=(',', ':')), encoding='utf-8')
    manifest = {'repository': REPO, 'commit': commit,
                'note': 'Original files copied byte-for-byte. Runtime index is a derived subset. '
                        'Reuse does not grant ownership of underlying Ragnarok artwork.',
                'files': sorted(records, key=lambda r: r['local'])}
    MANIFEST.write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    verify()
    print(f"Pinned {commit}; {sum(r['bytes'] for r in records):,} bytes imported.")


if __name__ == '__main__':
    main()
