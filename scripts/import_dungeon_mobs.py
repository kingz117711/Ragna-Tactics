"""Build regional encounter atlases from pinned owner textures and native anchored APNGs.
Run with Pillow. --verify only uses the Python standard library and committed files.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from urllib.request import Request, urlopen

BASE = Path(__file__).resolve().parents[1]
ASSETS = BASE / 'public/assets'
OUT = ASSETS / 'dungeon-mobs'
CACHE = BASE / '.cache/dungeon-mobs'
PIN = 'f47bf27e3092c385ba050da1cdb2fde4176f5183'
OWNER = (1051, 1144, 1044, 1076, 1179, 1323, 1029, 1041, 1149, 1154, 1036, 1023, 1189, 1177, 1192, 1219, 1215, 1836, 1278, 1775)
EXPORT = (1175, 1145, 1169, 1314, 1095, 1269, 1376, 1366, 1713, 1708, 1771, 1652, 1635)
PINS = OUT / 'provenance.json'


def fetch(url, filename, pins):
    path = CACHE / filename
    if not path.exists():
        with urlopen(Request(url, headers={'User-Agent': 'Ragna-Tactics-art'}), timeout=45) as response:
            data = response.read()
        if url in pins and sha256(data).hexdigest() != pins[url]:
            raise ValueError('Unexpected upstream bytes: ' + url)
        path.write_bytes(data)
    data = path.read_bytes()
    digest = sha256(data).hexdigest()
    if url in pins and digest != pins[url]:
        raise ValueError('Unexpected cached bytes: ' + url)
    return data, (url, digest)


def export(mob, pins):
    from PIL import Image
    def download(action):
        url = f'https://assets.latam-tools.com.br/image?job={mob}&action={action}&canvas=512x512%2B256%2B400'
        return fetch(url, f'{mob}-{action}.png', pins)
    with ThreadPoolExecutor(max_workers=4) as pool:
        sources = list(pool.map(download, range(24)))
    frames, images, actions, known = [], [], [], {}
    for data, _ in sources:
        action = {'frames': [], 'delays': []}
        with Image.open(BytesIO(data)) as animation:
            assert animation.size == (512, 512)
            for i in range(int(animation.info.get('default_image', False)), animation.n_frames):
                animation.seek(i)
                frame = animation.convert('RGBA')
                box = frame.getchannel('A').getbbox()
                assert box and min(box[:2]) > 0 and max(box[2:]) < 512
                cropped = frame.crop(box)
                key = (box, sha256(cropped.tobytes()).digest())
                if key not in known:
                    known[key] = len(frames)
                    images.append(cropped)
                    frames.append(dict(left=box[0]-256, top=box[1]-400, width=cropped.width, height=cropped.height))
                action['frames'].append(known[key])
                action['delays'].append(max(1,round(animation.info.get('duration', 100))))
        action['delayMs'] = action['delays'][0]
        action['duration'] = sum(action['delays'])
        actions.append(action)
    x = y = line = 0
    for f in frames:
        if x + f['width'] > 1024:
            x = 0
            y += line + 2
            line = 0
        f.update(x=x,y=y)
        x += f['width'] + 2
        line = max(line,f['height'])
    atlas = Image.new('RGBA',(1024,y+line))
    for image,f in zip(images,frames):
        atlas.paste(image,(f['x'],f['y']))
    atlas.save(OUT/f'{mob}.webp',lossless=True,method=5)
    top = min(f['top'] for f in frames)
    bounds = [min(f['left'] for f in frames),top,max(f['left']+f['width'] for f in frames),max(f['top']+f['height'] for f in frames)]
    return dict(frames=frames,actions=actions,bounds=bounds,idleHeight=max(-frames[i]['top'] for action in actions[:8] for i in action['frames'])),dict(rec for _,rec in sources)


def verify():
    pins=json.loads(PINS.read_text())
    for file,digest in pins['outputs'].items():
        assert sha256((OUT/file).read_bytes()).hexdigest()==digest,file
    catalog=json.loads((OUT/'catalog.json').read_text())
    assert {str(i) for i in OWNER+EXPORT}.issubset(set(catalog))
    for mob_id, rec in catalog.items():
        assert (OUT/'portraits'/f'{mob_id}.webp').is_file(), f'missing portrait {mob_id}'
        if 'sharedTexture' in rec:
            assert (ASSETS/rec['sharedTexture']).is_file(), f"missing sharedTexture {rec['sharedTexture']}"
        else:
            assert (OUT/f'{mob_id}.webp').is_file(), f'missing sheet {mob_id}'
        for a in list(rec['actions'].values())[:24] if isinstance(rec['actions'],dict) else rec['actions'][:24]:
            assert a['frames'] and all(0<=i<len(rec['frames']) for i in a['frames'])
    print(f'Verified {len(catalog)} regional monster atlases and native action metadata.')


def build():
    OUT.mkdir(exist_ok=True)
    CACHE.mkdir(parents=True,exist_ok=True)
    pins=json.loads(PINS.read_text())['sources'] if PINS.exists() else {}
    owner=json.loads((ASSETS/'mobs/source-catalog.json').read_text())['monsters']
    records, sources = {}, {}
    for mob in OWNER:
        rec=owner[str(mob)]
        url=f"https://raw.githubusercontent.com/KzeR7/Prontera-Grind/{PIN}/"+rec['texture'].lstrip('/')
        data,(source,digest)=fetch(url,f'{mob}.webp',pins)
        (OUT/f'{mob}.webp').write_bytes(data)
        sources[source]=digest
        records[str(mob)]=rec
    for mob in EXPORT:
        records[str(mob)],entries=export(mob,pins)
        sources.update(entries)
    # The roster, atlas and guide can show thumbnails without decoding every
    # monster action sheet at startup. Take the portrait from the same idle pose.
    from PIL import Image
    portrait_dir=OUT/'portraits'
    portrait_dir.mkdir(exist_ok=True)
    for mob,rec in records.items():
        actions=rec['actions']
        idle=actions['0'] if isinstance(actions,dict) else actions[0]
        f=rec['frames'][idle['frames'][0]]
        with Image.open(OUT/f'{mob}.webp') as sheet:
            tile=sheet.crop((f['x'],f['y'],f['x']+f['width'],f['y']+f['height']))
            tile.thumbnail((96,88),Image.Resampling.LANCZOS)
            portrait=Image.new('RGBA',(100,100))
            portrait.paste(tile,((100-tile.width)//2,96-tile.height))
            portrait.save(portrait_dir/f'{mob}.webp',lossless=True)
    (OUT/'catalog.json').write_bytes(json.dumps(records,separators=(',',':')).encode())
    outputs={p.relative_to(OUT).as_posix():sha256(p.read_bytes()).hexdigest() for p in sorted(OUT.rglob('*')) if p.is_file() and p!=PINS}
    PINS.write_bytes((json.dumps(dict(sources=sources,outputs=outputs),indent=2)+'\n').encode())
    verify()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--verify',action='store_true')
    verify() if parser.parse_args().verify else build()
