"""Import native player death ACT action 64..71, without altering existing packs.

Inputs: pinned client body/head SPR+ACT files; output is a separate lazy-loaded
atlas for each native job/sex. Run without arguments to rebuild from pinned
sources (GitHub access on cache miss), or --verify to validate the shipped pack.
"""
import argparse
import base64
import concurrent.futures
import hashlib
import io
import json
import os
import subprocess
from pathlib import Path
from urllib.parse import quote

from PIL import Image
import ro_sprite
from import_class_sprites import Atlas, ORIGIN, Z_ORDER, paint, finish, add_record

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/assets/fallen'
CACHE = Path(os.environ.get('RT_FALLEN_CACHE', '/tmp/ragna-fallen-sources'))
PINNED_COMMIT = '96690f5eddee595f88d15299ead2350ee8cea7ef'

def load(path): return json.loads(path.read_text(encoding='utf8'))
def digest(b): return hashlib.sha256(b).hexdigest()
def git_blob(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()

def source_pins():
    records = load(ROOT/'scripts/fallen-original-pins.json')
    old = load(ROOT/'public/assets/class-provenance.json')['files']
    records.update({k:v for k,v in old.items() if k.startswith(('body/', 'head/'))})
    return records

def source_bytes(name, record):
    target=CACHE/name
    if not target.exists():
        target.parent.mkdir(parents=True,exist_ok=True)
        repo=record['repo']; blob=record.get('blob')
        endpoint = (f'repos/{repo}/git/blobs/{blob}' if blob else
                    f"repos/{repo}/contents/{quote(record['path'])}?ref={PINNED_COMMIT}")
        content = subprocess.check_output(['gh','api',endpoint,'--jq','.content'],timeout=120)
        data=base64.b64decode(content)
        if blob and git_blob(data)!=blob: raise ValueError(f'bad git blob {name}')
        if record.get('sha256') and digest(data)!=record['sha256']: raise ValueError(f'bad sha256 {name}')
        target.write_bytes(data)
    data=target.read_bytes()
    if len(data)!=record['bytes'] or (record.get('blob') and git_blob(data)!=record['blob']) or (record.get('sha256') and digest(data)!=record['sha256']):
        raise ValueError(f'cached source mismatch {name}')
    return data

def build():
    pins=source_pins()
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        blobs=dict(zip(pins, pool.map(lambda name: source_bytes(name,pins[name]), pins)))
    bodyfiles=sorted(name for name in blobs if name.startswith('body/') and name.endswith('.act'))
    files,assets={},{}
    for name in bodyfiles:
        jobsex=name.split('/')[1][:-4];job,sex=jobsex.rsplit('_',1)
        race='도람족' if int(job) in (4218,4308) else '인간족'
        head=f'head/{race}-{1 if race == "도람족" else 2}_{sex}'
        ba=ro_sprite.read_act(blobs[name]); bi,br=ro_sprite.read_spr(blobs[f'body/{jobsex}.spr'])
        ha=ro_sprite.read_act(blobs[head+'.act']); hi,hr=ro_sprite.read_spr(blobs[head+'.spr'])
        atlas,actions=Atlas(),{}
        for direction in range(8):
            action=64+direction
            if action>=len(ba['actions']) or action>=len(ha['actions']) or len(ba['actions'][action])!=1 or len(ha['actions'][action])!=1:
                raise ValueError(f'unsupported native death action {jobsex}/{direction}')
            frame=ba['actions'][action][0]; headframe=ha['actions'][action][0]
            base=ro_sprite.anchor_of(frame); ha_anchor=ro_sprite.anchor_of(headframe)
            z=Z_ORDER['back' if direction in (2,3,4,5) else 'front'];layers=[]
            body=paint(frame,bi,br)
            if body: layers.append((atlas.add(body[0]),body[1],body[2],z['body'],'body'))
            hair=paint(headframe,hi,hr,(base[0]-ha_anchor[0],base[1]-ha_anchor[1]))
            if hair: layers.append((atlas.add(hair[0]),hair[1],hair[2],z['head'],'head'))
            if not layers: raise ValueError(f'empty death action {jobsex}/{direction}')
            actions['dead'+str(direction)]={'delay':int(round(ba['delays'][action]*25)) or 100,'frames':[layers]}
        meta,sheet=finish(atlas,actions); data=io.BytesIO();sheet.save(data,format='PNG',optimize=True)
        assets[f'base-{job}-{sex}']=add_record(files,meta,data.getvalue())
    OUT.mkdir(parents=True,exist_ok=True)
    for name,data in files.items(): (OUT/name).write_bytes(data)
    catalog={'version':1,'sourceAction':64,'assets':assets}
    (OUT/'catalog.json').write_text(json.dumps(catalog,separators=(',',':'))+'\n')
    provenance={'note':'Native RO player ACT death actions 64–71; body/head composed at client attachment points.',
        'sources':{k:{**v,'sha256':digest(blobs[k])} for k,v in pins.items()},
        'outputs':{name:digest(data) for name,data in files.items()},'catalogSha256':digest((OUT/'catalog.json').read_bytes())}
    (OUT/'provenance.json').write_text(json.dumps(provenance,ensure_ascii=False,indent=1)+'\n')
    verify()

def verify():
    cat=load(OUT/'catalog.json'); prov=load(OUT/'provenance.json'); index=load(ROOT/'public/assets/index.json')
    expected={k for section in ('wardrobe','classWardrobe') for k in index[section] if k.startswith('base-')}
    assert set(cat['assets'])==expected and cat['sourceAction']==64
    assert digest((OUT/'catalog.json').read_bytes())==prov['catalogSha256']
    for name,sha in prov['outputs'].items(): assert digest((OUT/name).read_bytes())==sha, name
    for key,entry in cat['assets'].items():
        meta=load(OUT/entry['meta']); assert meta['headBaked']
        assert set(meta['actions'])=={f'dead{d}' for d in range(8)},key
        assert all(len(a['frames'])==1 for a in meta['actions'].values()),key
        assert digest((OUT/entry['meta']).read_bytes())==entry['metaSha256']
        assert digest((OUT/entry['image']).read_bytes())==entry['imageSha256']
        with Image.open(OUT/entry['image']) as im: assert im.size==(entry['width'],entry['height'])
    print(f"Verified {len(cat['assets'])} native fallen class/sex sprites.")

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--verify',action='store_true');a=p.parse_args()
    verify() if a.verify else build()
