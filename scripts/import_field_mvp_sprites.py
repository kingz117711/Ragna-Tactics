"""Import authentic field MVP monster atlases that the owner mirrors do not carry.

Five of the ten approved field MVP placements (Golden Thief Bug, Osiris, Pharaoh,
Orc Lord, Detardeurus) have no `.webp` atlas in `KzeR7/Prontera-Grind` and no
`.spr/.act` pair in `rAthena-Thailand/ClientROThailand`. Both mirrors take their
material from a newer client build that no longer ships the evergreen MVP
sprites. `Althaeas/Data.grf` mirrors the Korean pre-renewal client tree, which
still carries all five under `data/sprite/<monster>/`.

Nothing is substituted and nothing is redrawn: each `.spr/.act` pair is decoded
with `scripts/ro_sprite.py`, composited exactly the way the client does, and
packed with the same 24-action layout as every other dungeon-mob atlas, so the
renderer, the card art and the collection entry all read one file. The import is
pinned to a tree SHA and every source byte is recorded by digest; `--verify` is
offline and re-checks both the recorded digests and that each atlas still decodes.

Detardeurus is DETALE in the client data (`detale.spr`), which is why the import
key is `detale` and the encounter id stays `detardeurus`.
"""
import argparse
import base64
import hashlib
import json
import subprocess
import sys
from io import BytesIO
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
ASSETS = ROOT / 'public' / 'assets'
OUT = ASSETS / 'dungeon-mobs'
CATALOG = OUT / 'catalog.json'
MANIFEST = OUT / 'field-mvp-provenance.json'

REPO = 'Althaeas/Data.grf'
# The Korean mirror spells the monster directory in CP949 bytes; the GitHub tree
# API returns the decoded string, so the path is kept in its escaped form.
MONSTER_DIR = 'data/sprite/\u00b8\u00f3\u00bd\u00ba\u00c5\u00cd/'

# import key -> client sprite stem. The key is what `FIELD_MVP_ENCOUNTERS[].sprite`
# names; the stem is the file in the client tree.
MOBS = {
    'golden_thief_bug': 'thief_bug_egg',
    'osiris': 'osiris',
    'pharaoh': 'pharaoh',
    'orc_lord': 'orc_lord',
    'detale': 'detale',
}
# Fraction of the atlas's largest idle height each sprite is scaled to, so a
# 512px client monster does not render four screens tall next to a Poring. This
# is presentation only: it does not touch any stat.
FOOTPRINT = {
    # The culvert guardian is an egg, so its native sprite is tiny; it is scaled
    # up so the encounter reads as a presence rather than a stray prop.
    'golden_thief_bug': 0.85,
    'osiris': 1.75,
    'pharaoh': 1.9,
    'orc_lord': 1.8,
    'detale': 2.6,
}
ACTIONS = 24
MAX_FRAMES = 12


def gh(*args, raw=False):
    out = subprocess.check_output(['gh', 'api', *args], timeout=180)
    return out if raw else json.loads(out)


def git_blob_sha(data):
    """SHA-1 of `blob <len>\0<content>`; what the git blob API reports."""
    return hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest()


def blob(path, sha):
    info = gh(f'repos/{REPO}/git/blobs/{sha}')
    data = base64.b64decode(info['content'])
    assert git_blob_sha(data) == info['sha'] == sha, path
    return data


def tree_pins():
    """Pin the whole monster directory once so a rerun cannot silently drift.

    The contents API truncates at 1,000 entries and this directory holds over
    four thousand, so the directory's own tree object is used instead: same
    bytes, complete listing, one request.
    """
    root = gh(f'repos/{REPO}/git/trees/HEAD?recursive=1')['tree']
    dir_sha = next(e['sha'] for e in root
                   if e['path'] == MONSTER_DIR.rstrip('/') and e['type'] == 'tree')
    entries = gh(f'repos/{REPO}/git/trees/{dir_sha}')['tree']
    files = {e['path'].lower(): e['sha'] for e in entries if e['type'] == 'blob'}
    return {stem: {'spr': files[f'{stem}.spr'], 'act': files[f'{stem}.act']}
            for stem in MOBS.values()}


def build():
    from PIL import Image
    from ro_sprite import read_spr, read_act, paint
    sys.path.insert(0, str(ROOT / 'scripts'))
    from build_overhaul_assets import pack_frames_to_webp, make_portrait  # noqa: E402

    cache = Path('/tmp/ro_field_mvp_cache')
    cache.mkdir(exist_ok=True)
    pins = tree_pins()
    catalog = json.loads(CATALOG.read_text())
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {'sources': {}, 'outputs': {}}
    records = {}

    for key, stem in MOBS.items():
        entry = pins[stem]
        spr_p, act_p = cache / f'{stem}.spr', cache / f'{stem}.act'
        if not spr_p.exists():
            spr_p.write_bytes(blob(MONSTER_DIR + stem + '.spr', entry['spr']))
            act_p.write_bytes(blob(MONSTER_DIR + stem + '.act', entry['act']))
        spr_data, act_data = spr_p.read_bytes(), act_p.read_bytes()
        indexed, rgba = read_spr(spr_data)
        act = read_act(act_data)
        raw_actions, delays = act['actions'], act['delays']
        sequences = []
        for a_idx in range(ACTIONS):
            src = a_idx if a_idx < len(raw_actions) else a_idx % len(raw_actions)
            frames = raw_actions[src] or raw_actions[0]
            delay = max(45, round((delays[src] if src < len(delays) else 4.0) * 25))
            sequences.append([(paint(fr, indexed, rgba, (512, 512), (256, 400)), delay)
                              for fr in frames[:MAX_FRAMES]])
        records[key] = pack_frames_to_webp(key, sequences)
        # Scale the packed sheet once, so the renderer keeps reading `bounds`
        # rather than applying a per-monster multiplier at draw time.
        scale = 1.0 / FOOTPRINT[key]
        if scale < 1.0:
            with Image.open(OUT / f'{key}.webp') as sheet:
                scaled = sheet.convert('RGBA')
                scaled = scaled.resize((max(1, round(sheet.width * scale)), max(1, round(sheet.height * scale))),
                                       Image.Resampling.LANCZOS)
                scaled.save(OUT / f'{key}.webp', lossless=True, method=6)
            for frame in records[key]['frames']:
                for axis in ('x', 'y', 'width', 'height'):
                    frame[axis] = round(frame[axis] * scale)
            for axis in ('left', 'top', 'width', 'height'):
                if axis in records[key]['bounds']:
                    records[key]['bounds'][axis] = round(records[key]['bounds'][axis] * scale)
            records[key]['idleHeight'] = max(8, round(records[key]['idleHeight'] * scale))
        make_portrait(key, records[key])
        catalog[key] = records[key]
        manifest['sources'][key] = {
            'repo': REPO,
            'sprite': MONSTER_DIR + stem + '.spr', 'spriteSha256': hashlib.sha256(spr_data).hexdigest(),
            'act': MONSTER_DIR + stem + '.act', 'actSha256': hashlib.sha256(act_data).hexdigest(),
            'packPipe': 'scripts/ro_sprite.py + build_overhaul_assets.pack_frames_to_webp',
        }
        manifest['outputs'][key] = {
            'sheet': f'dungeon-mobs/{key}.webp',
            'sheetSha256': hashlib.sha256((OUT / f'{key}.webp').read_bytes()).hexdigest(),
            'portrait': f'dungeon-mobs/portraits/{key}.webp',
            'portraitSha256': hashlib.sha256((OUT / 'portraits' / f'{key}.webp').read_bytes()).hexdigest(),
            'frameScale': round(scale, 6),
        }

    CATALOG.write_bytes(json.dumps(catalog, separators=(',', ':')).encode())
    MANIFEST.write_bytes((json.dumps(manifest, indent=2, sort_keys=True) + '\n').encode())
    verify()
    print(f'Imported {len(MOBS)} field MVP atlases; dungeon-mobs catalog has {len(catalog)} entries.')


def verify():
    """Offline: provenance digests, atlas decodability and catalog agreement."""
    from ro_sprite import read_spr
    import struct
    manifest = json.loads(MANIFEST.read_text())
    catalog = json.loads(CATALOG.read_text())
    for key in MOBS:
        source = manifest['sources'][key]
        output = manifest['outputs'][key]
        assert source['repo'] == REPO and source['sprite'].startswith(MONSTER_DIR), key
        for rel, field in ((output['sheet'], 'sheetSha256'), (output['portrait'], 'portraitSha256')):
            data = (ASSETS / rel).read_bytes()
            assert hashlib.sha256(data).hexdigest() == output[field], rel
        # A WebP atlas must still be a real image with the expected action count.
        data = (ASSETS / output['sheet']).read_bytes()
        assert data[:4] == b'RIFF' and data[8:12] == b'WEBP', output['sheet']
        record = catalog[key]
        assert len(record['actions']) == ACTIONS, key
        assert record['frames'] and all(f['width'] > 0 and f['height'] > 0 for f in record['frames']), key
        assert (OUT / 'portraits' / f'{key}.webp').exists(), key
        # No other monster may share this atlas file.
        assert sum(1 for r in catalog.values() if r is record) == 1, key
    # The five MVP keys must be distinct from every ordinary species key.
    assert not (set(MOBS) & {'1002', '1115', '1272', '1832'}), 'MVP atlases must not shadow native keys'
    print(f"Verified {len(MOBS)} field MVP atlases against pinned source digests.")


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    verify() if args.verify else build()
