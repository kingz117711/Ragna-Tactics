"""Build expanded Ragnarok Online world-art props/materials and monster atlases.

Sources (all authentic Ragnarok Online client / Prontera-Grind assets):
1. public/assets/terrain/props/*.png & tiles/*.png (KzeR7/Prontera-Grind)
2. public/assets/mobs/source-catalog.json + KzeR7/Prontera-Grind native-fields/v1/mobs/
3. KzeR7/Prontera-Grind assets/mobs/v1/ (24-action 512x512 APNGs)
4. KzeR7/Prontera-Grind assets/pets/v1/ (native RO species pose atlases)
5. rAthena-Thailand/ClientROThailand Pre-Renewal/data/sprite/몬스터 (.spr/.act)
"""
import base64
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys

from PIL import Image

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE / 'scripts'))
from ro_sprite import read_spr, read_act, paint  # noqa: E402

ASSETS = BASE / 'public/assets'
OUT_MOBS = ASSETS / 'dungeon-mobs'
CACHE = Path('/tmp/ro_overhaul_cache')
PG_REPO = 'KzeR7/Prontera-Grind'
PG_PIN = 'f47bf27e3092c385ba050da1cdb2fde4176f5183'
THAI_REPO = 'rAthena-Thailand/ClientROThailand'

# 1. Starter 9 mobs stay exclusively in public/assets/mobs/ so startup loads only 9 textures.
STARTER_9 = {'1001', '1002', '1007', '1010', '1015', '1016', '1019', '1039', '1159'}
# Keep '1115' key out of dungeon-mobs/catalog.json so tests/roster.test.js loadMonster('1115') -> /assets/mobs/1115.png stays intact;
# expose Eddga under 'eddga' in dungeon-mobs.

# Native-fields v1 mobs to expose in dungeon-mobs:
OWNER_MOBS = {
    '1004': '1004',  # Hornet (kept available if needed, though 'hornet' roster id stays staged)
    '1005': '1005',  # Familiar
    '1008': '1008',  # Pupa
    '1011': '1011',  # Chonchon
    '1013': '1013',  # Wolf
    '1014': '1014',  # Spore
    '1023': '1023',  # Orc Warrior
    '1029': '1029',  # Isis
    '1030': '1030',  # Anacondaq
    '1031': '1031',  # Poporing
    '1033': '1033',  # Elder Willow
    '1036': '1036',  # Ghoul
    '1041': '1041',  # Mummy
    '1044': '1044',  # Obeaune
    '1051': '1051',  # Thief Bug
    '1052': '1052',  # Rocker
    '1055': '1055',  # Muka
    '1060': '1060',  # Bigfoot
    '1063': '1063',  # Lunatic
    '1070': '1070',  # Kukre
    '1073': '1073',  # Crab
    '1076': '1076',  # Skeleton
    '1077': '1077',  # Poison Spore
    '1090': '1090',  # Mastering (Mini-Boss)
    '1094': '1094',  # Ambernite
    '1098': '1098',  # Anubis
    '1106': '1106',  # Desert Wolf
    'deviace': '1108',      # Deviace (mapped from 1108.png)
    'eddga': '1115',        # Eddga (mapped from 1115.png without shadowing '1115')
    '1113': '1113',  # Drops
    '1117': '1117',  # Evil Druid
    '1128': '1128',  # Horn
    '1139': '1139',  # Mantis
    '1141': '1141',  # Marina
    'marinesphere': '1142', # Marine Sphere (mapped from 1142.png)
    '1143': '1143',  # Marionette
    '1144': '1144',  # Marse
    '1149': '1149',  # Minorous
    '1154': '1154',  # Pasana
    '1155': '1155',  # Petite
    '1165': '1165',  # Sandman
    '1166': '1166',  # Savage
    '1167': '1167',  # Savage Babe
    '1177': '1177',  # Zenorc
    '1179': '1179',  # Whisper
    '1180': '1180',  # Nine Tail
    '1189': '1189',  # Orc Archer
    '1192': '1192',  # Wraith
    '1204': '1204',  # Ogretooth
    '1215': '1215',  # Stem Worm
    '1219': '1219',  # Abysmal Knight
    '1264': '1264',  # Merman
    '1268': '1268',  # Bloody Knight
    '1272': '1272',  # Dark Lord
    '1278': '1278',  # Stalactic Golem
    '1302': '1302',  # Dark Illusion
    '1323': '1323',  # Sea Otter
    '1406': '1406',  # Kapha
    '1517': '1517',  # Jing Guai
    '1775': '1775',  # Snowier
    '1836': '1836',  # Magmaring
}

# Already-packed APNG dungeon mobs in public/assets/dungeon-mobs/ (keep byte-identical!):
EXISTING_EXPORT = ('1095', '1145', '1169', '1175', '1269', '1314', '1366', '1376', '1635', '1652', '1708', '1713', '1771')

# Prontera-Grind assets/mobs/v1/ 24-action APNG sets:
PG_APNG_MOBS = ('1634', '1636', '1637', '1638', '1639', '1700', '1702', '1705', '1706', '1707', '1831', '1832', '1833', '1837')

# Prontera-Grind assets/pets/v1/ native RO monsters & Mini-Bosses:
PG_PET_MOBS = ('1056', '1057', '1096', '1101', '1109', '1120', '1170', '1582')

# Official RO .spr/.act monster sprites from ClientROThailand (visually verified!):
RO_SPR_MOBS = {
    'cramp': 'rr_cramp',
    'arclouse': 'rr_arclouse',
    'rsx0806': 'orc_zombie_anniv',
    'drake': 'high_orc_anniv',
    'doppelganger': 'ork_hero_anniv',
    'deleter': 'metal_dragon',
    'migao': 'q_increase_soil',
    'megalodon': 'mh_megalodon',
    'strouf': 'merman_se',
    'angler': 'anglerfish',
    'galapago': 'm_galapago',
    'mobster': 'e_mobster',
    'kingdramoh': 'kraken_baby',
    'coelacanth': 'mh_coelacanth_y_a1',
    'sedora': 'siren',
    'dokebi': 'i_dokebi',
    'wildrose': 'wild_rose2',
    'creamy': 'creamy_fear',
    'wootan': 'q_wootan_fighter',
    'ladytanee': 'mh_lady_tanee',
    'bacsojin': '¹é¼ÒÁø',
    'chunge': 'Ã»ÀÌ',
    'randgris': 'g_wish_maiden',
    'cendrawasih': 'cendrawashi',
    'sidewinder': 'snake_newyear',
    'siroma': 'e_siroma',
    'uzhas': 'i_uzhas',
    'icetitan': 'iro_frost_giant',
    'hatii_babe': 'iro_frost_wolf',
    'hatii': 'iro_moon_slayer',
    'mystcase': 'e_mystcase',
    'banaspaty': 'g_banaspaty',
    'atroce': 'iro_atroce',
    'gloom': 'mh_gloomundernight',
    'rybio': 'libio',
    'phendark': 'pendalk',
    'timeholder': 'timeholder2',
    'khalitzburg': 'm_dark_knight',
    'stormknight': 'm_ice_knight',
    'raydric': 'm_flame_knight',
    'mysteltainn': 'm_stone_knight',
    'draugr': 'iro_draugr',
    'succubus': 'lilith',
    'skeggiold': 'randgris2',
    'beelzebub': 'md_s_beelzebub_',
    'ferus': 'chaos_devil_dragon',
    'horn_scaraba': 'mh_i_horn_scaraba',
    'antler_scaraba': 'mh_i_antler_scaraba',
    'queen_scaraba': 'mh_queen_scaraba',
    'naght_sieger': 'mh_naght_sieger',
    'dragonfly': 'hell_fly',
    'vagabond_wolf': 'guarddog',
    'eclipse': 'domovoi',
    'hode': 'bandit',
    'aqua_elemental': 'mh_phylla',
    'phen': 'tacnu',
    'grand_peco': 'turpeco',
    'vanilmirth': 'vanilmirth',
    'woodie': 'woodie',
    'thanatos_odium': 'thanatos2',
    'medusa': 'echidna',
}


def gh_json(endpoint):
    return json.loads(subprocess.check_output(['gh', 'api', endpoint], timeout=90))


def gh_blob(repo, sha):
    info = gh_json(f'repos/{repo}/git/blobs/{sha}')
    return base64.b64decode(info['content'])


def convert_props_and_materials():
    """Register authentic Prontera-Grind RO props & clean non-volcanic stone tiles into world-art."""
    anchors = json.loads((ASSETS / 'terrain/props/source-anchors.json').read_text())
    props_out = ASSETS / 'world-art/props'
    for name, meta in anchors.items():
        src = ASSETS / 'terrain/props' / f'{name}.png'
        dst = props_out / f'{name}.webp'
        with Image.open(src) as im:
            im = im.convert('RGBA')
            # world-art.js draws props with offset [-w*0.5, -h*0.94]; pad minimally so (anchorX, anchorY) aligns cleanly!
            ax, ay = meta['anchorX'], meta['anchorY']
            half_w = max(ax, im.width - ax)
            new_w = max(1, half_w * 2)
            # target: ay_new / new_h = 0.94 -> if ay > 0.94 * h, add bottom pad; else add top pad
            new_h = max(im.height, round(ay / 0.94), round((im.height - ay) / 0.06))
            new_ay = round(new_h * 0.94)
            top_pad = max(0, new_ay - ay)
            new_h = max(new_h, top_pad + im.height)
            canvas = Image.new('RGBA', (new_w, new_h), (0, 0, 0, 0))
            canvas.paste(im, (half_w - ax, top_pad))
            canvas.save(dst, 'WEBP', quality=92, method=5)

    tile_map = {
        'rock_abyss': 'slate',
        'ruin_cobble': 'cobble',
        'limestone_pale': 'limestone',
        'cliff_sand': 'sandcliff',
        'waste_nifl': 'ashrock',
        'bridge_red': 'lacquer',
        'paddy_water': 'lagoon',
    }
    mats_out = ASSETS / 'world-art/materials'
    for src_name, dst_name in tile_map.items():
        with Image.open(ASSETS / 'terrain/tiles' / f'{src_name}.png') as im:
            im = im.convert('RGB')
            # Tile 2x2 to 512x512 if smaller so WebGL2 mipmaps stay crisp
            if im.width < 512:
                rep = max(1, 512 // im.width)
                tiled = Image.new('RGB', (im.width * rep, im.height * rep))
                for ix in range(rep):
                    for iy in range(rep):
                        tiled.paste(im, (ix * im.width, iy * im.height))
                im = tiled
            im.save(mats_out / f'{dst_name}.webp', 'WEBP', quality=90, method=5)
    print(f'Converted {len(anchors)} RO props and {len(tile_map)} clean terrain materials.')


def pack_frames_to_webp(key, action_frame_lists):
    """Deduplicate RGBA frames anchored on 512x512 (256, 400) and save lossless WebP + metadata."""
    frames, images, actions, known = [], [], [], {}
    for frame_tuples in action_frame_lists:
        action = {'frames': [], 'delays': []}
        for canvas_im, delay_ms in frame_tuples:
            box = canvas_im.getchannel('A').getbbox()
            if not box:
                # Fallback 1x1 transparent pixel at anchor
                cropped = Image.new('RGBA', (1, 1), (0, 0, 0, 0))
                box = (256, 399, 257, 400)
            else:
                box = (max(0, box[0]), max(0, box[1]), min(canvas_im.width, box[2]), min(canvas_im.height, box[3]))
                cropped = canvas_im.crop(box)
            dedup_key = (box, sha256(cropped.tobytes()).digest())
            if dedup_key not in known:
                known[dedup_key] = len(frames)
                images.append(cropped)
                frames.append(dict(left=box[0] - 256, top=box[1] - 400, width=cropped.width, height=cropped.height))
            action['frames'].append(known[dedup_key])
            action['delays'].append(max(25, round(delay_ms)))
        action['delayMs'] = action['delays'][0]
        action['duration'] = sum(action['delays'])
        actions.append(action)

    x = y = line = 0
    atlas_w = 1024
    for f in frames:
        if f['width'] > atlas_w:
            atlas_w = max(atlas_w, f['width'] + 4)
    for f in frames:
        if x + f['width'] > atlas_w:
            x = 0
            y += line + 2
            line = 0
        f.update(x=x, y=y)
        x += f['width'] + 2
        line = max(line, f['height'])
    atlas = Image.new('RGBA', (atlas_w, max(1, y + line)))
    for image, f in zip(images, frames):
        atlas.paste(image, (f['x'], f['y']))
    out_p = OUT_MOBS / f'{key}.webp'
    atlas.save(out_p, lossless=True, method=4)
    if out_p.stat().st_size > 380_000:
        atlas.save(out_p, lossless=False, quality=92, alpha_quality=95, method=4)
    top = min(f['top'] for f in frames)
    bounds = [
        min(f['left'] for f in frames),
        top,
        max(f['left'] + f['width'] for f in frames),
        max(f['top'] + f['height'] for f in frames),
    ]
    idle_h = max(16, max((-frames[i]['top'] for action in actions[:8] for i in action['frames']), default=48))
    return dict(frames=frames, actions=actions, bounds=bounds, idleHeight=idle_h)


def make_portrait(key, rec, sheet_path=None):
    portrait_dir = OUT_MOBS / 'portraits'
    portrait_dir.mkdir(exist_ok=True)
    actions = rec['actions']
    idle = actions['0'] if isinstance(actions, dict) else actions[0]
    f = rec['frames'][idle['frames'][0]]
    src_sheet = sheet_path or (OUT_MOBS / f'{key}.webp')
    with Image.open(src_sheet) as sheet:
        tile = sheet.crop((f['x'], f['y'], f['x'] + f['width'], f['y'] + f['height']))
        tile.thumbnail((96, 88), Image.Resampling.LANCZOS)
        portrait = Image.new('RGBA', (100, 100))
        portrait.paste(tile, ((100 - tile.width) // 2, 96 - tile.height))
        portrait.save(portrait_dir / f'{key}.webp', lossless=True)


def build_mobs():
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT_MOBS.mkdir(parents=True, exist_ok=True)

    existing_cat = json.loads((OUT_MOBS / 'catalog.json').read_text())
    src_cat = json.loads((ASSETS / 'mobs/source-catalog.json').read_text())['monsters']
    records = {}

    # Preserve existing 13 EXPORT records as-is (files already exist in public/assets/dungeon-mobs/)
    for k in EXISTING_EXPORT:
        records[k] = existing_cat[k]

    # 1. OWNER_MOBS from local public/assets/mobs/ or Prontera-Grind native-fields/v1/mobs/
    # Keep original 20 OWNER webp files that were already committed in dungeon-mobs/ untouched;
    # for any other monster that already exists in public/assets/mobs/, reference sharedTexture='mobs/<name>' to avoid duplicating MBs!
    COMMITTED_DM = set(json.loads((OUT_MOBS / 'provenance.json').read_text())['outputs'].keys())
    nf_tree = None
    for out_key, src_id in OWNER_MOBS.items():
        rec = dict(src_cat[src_id])
        tex_name = Path(rec['texture']).name
        dst_webp = OUT_MOBS / f'{out_key}.webp'
        local_mob = ASSETS / 'mobs' / tex_name
        if f'{out_key}.webp' in COMMITTED_DM and dst_webp.exists():
            records[out_key] = rec
            make_portrait(out_key, rec, dst_webp)
        elif local_mob.exists():
            if dst_webp.exists():
                dst_webp.unlink()
            rec['sharedTexture'] = f'mobs/{tex_name}'
            records[out_key] = rec
            make_portrait(out_key, rec, local_mob)
        else:
            if not dst_webp.exists():
                if nf_tree is None:
                    nf_dir = gh_json(f'repos/{PG_REPO}/contents/assets/native-fields/v1/mobs?ref={PG_PIN}')
                    nf_tree = {e['name']: e['sha'] for e in nf_dir}
                raw = gh_blob(PG_REPO, nf_tree[tex_name])
                if tex_name.endswith('.webp'):
                    dst_webp.write_bytes(raw)
                else:
                    with Image.open(BytesIO(raw)) as im:
                        im.save(dst_webp, lossless=True, method=4)
            records[out_key] = rec
            make_portrait(out_key, rec, dst_webp)
    print(f'Packed {len(OWNER_MOBS)} native-fields RO monsters.')

    # 2. PG_APNG_MOBS from Prontera-Grind assets/mobs/v1/
    v1_dir = gh_json(f'repos/{PG_REPO}/contents/assets/mobs/v1')
    v1_sha = {e['name']: e['sha'] for e in v1_dir}
    apng_cache = CACHE / 'pg_apng'
    apng_cache.mkdir(exist_ok=True)
    for mob in PG_APNG_MOBS:
        if (OUT_MOBS / f'{mob}.webp').exists() and mob in existing_cat:
            records[mob] = existing_cat[mob]
            make_portrait(mob, records[mob])
            continue
        def fetch_act_png(act_idx):
            fname = f'{mob}-{act_idx}.png'
            cp = apng_cache / fname
            if not cp.exists():
                cp.write_bytes(gh_blob(PG_REPO, v1_sha[fname]))
            return cp.read_bytes()
        with ThreadPoolExecutor(max_workers=6) as pool:
            blobs = list(pool.map(fetch_act_png, range(24)))
        act_lists = []
        for data in blobs:
            seq = []
            with Image.open(BytesIO(data)) as anim:
                start = int(anim.info.get('default_image', False))
                for i in range(start, getattr(anim, 'n_frames', 1)):
                    anim.seek(i)
                    seq.append((anim.convert('RGBA'), anim.info.get('duration', 100)))
            act_lists.append(seq)
        records[mob] = pack_frames_to_webp(mob, act_lists)
        make_portrait(mob, records[mob])
    print(f'Packed {len(PG_APNG_MOBS)} Prontera-Grind 24-action APNG RO monsters.')

    # 3. PG_PET_MOBS from Prontera-Grind assets/pets/v1/
    pets_dir = gh_json(f'repos/{PG_REPO}/contents/assets/pets/v1')
    pets_sha = {e['name']: e['sha'] for e in pets_dir}
    pets_cat = json.loads(gh_blob(PG_REPO, pets_sha['catalog.json']))
    pets_cache = CACHE / 'pg_pets'
    pets_cache.mkdir(exist_ok=True)

    def pet_file(fname):
        cp = pets_cache / fname
        if not cp.exists():
            cp.write_bytes(gh_blob(PG_REPO, pets_sha[fname]))
        return cp.read_bytes()

    for mob in PG_PET_MOBS:
        act_lists = []
        for stance in ('idle', 'walk', 'attack'):
            rec_info = pets_cat['assets'][f'{mob}-{stance}']
            atlas_im = Image.open(BytesIO(pet_file(rec_info['image']))).convert('RGBA')
            meta = json.loads(pet_file(rec_info['meta']))
            poses = meta['poses']
            for d in range(8):
                act_def = meta['actions'].get(f'{stance}{d}') or next(iter(meta['actions'].values()))
                delay_ms = max(40, round(act_def.get('delay', 4) * 25))
                seq = []
                for p_idx in act_def['frames']:
                    sx, sy, pw, ph, cx, cy = poses[p_idx]
                    sub = atlas_im.crop((sx, sy, sx + pw, sy + ph))
                    canvas = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
                    # Pet anchor is (128, 192) -> shift onto (256, 400)
                    canvas.paste(sub, (256 + (cx - 128), 400 + (cy - 192)))
                    seq.append((canvas, delay_ms))
                act_lists.append(seq)
        records[mob] = pack_frames_to_webp(mob, act_lists)
        make_portrait(mob, records[mob])
    print(f'Packed {len(PG_PET_MOBS)} Prontera-Grind native RO pet/mini-boss species.')

    # 4. RO_SPR_MOBS from ClientROThailand .spr/.act
    parent = gh_json(f'repos/{THAI_REPO}/contents/Client-2025-06-04/Pre-Renewal/data/sprite')
    mon_dir = [d for d in parent if d['type'] == 'dir' and '¸ó' in d['name']][0]
    tree = gh_json(f"repos/{THAI_REPO}/git/trees/{mon_dir['sha']}")['tree']
    sha_map = {e['path'].lower(): e['sha'] for e in tree}
    spr_cache = Path('/tmp/ro_spr_cache')
    spr_cache.mkdir(exist_ok=True)

    for out_key, stem in RO_SPR_MOBS.items():
        low = stem.lower()
        spr_p, act_p = spr_cache / f'{low}.spr', spr_cache / f'{low}.act'
        if not spr_p.exists():
            spr_p.write_bytes(gh_blob(THAI_REPO, sha_map[f'{low}.spr']))
            act_p.write_bytes(gh_blob(THAI_REPO, sha_map[f'{low}.act']))
        indexed, rgba = read_spr(spr_p.read_bytes())
        act_data = read_act(act_p.read_bytes())
        raw_actions = act_data['actions']
        delays = act_data['delays']
        act_lists = []
        # Map actions 0..23 (idle 0..7, walk 8..15, attack 16..23; fallback to modulo if <24 actions)
        for a_idx in range(24):
            src_idx = a_idx if a_idx < len(raw_actions) else (a_idx % len(raw_actions))
            frames_src = raw_actions[src_idx]
            if not frames_src:
                frames_src = raw_actions[0]
            delay_ms = max(45, round((delays[src_idx] if src_idx < len(delays) else 4.0) * 25))
            seq = []
            for fr in frames_src[:12]:
                canvas = paint(fr, indexed, rgba, (512, 512), (256, 400))
                seq.append((canvas, delay_ms))
            act_lists.append(seq)
        records[out_key] = pack_frames_to_webp(out_key, act_lists)
        make_portrait(out_key, records[out_key])
    print(f'Packed {len(RO_SPR_MOBS)} official RO .spr/.act monsters & mini-bosses.')

    (OUT_MOBS / 'catalog.json').write_bytes(json.dumps(records, separators=(',', ':')).encode())
    print(f'Total dungeon-mobs catalog entries: {len(records)}')


if __name__ == '__main__':
    convert_props_and_materials()
    build_mobs()
