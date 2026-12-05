"""Verify and rebuild only exact native sword/rod overlays for Super Novice."""
import hashlib
import json
from pathlib import Path
import import_class_sprites as pack

PINS = Path(__file__).with_name('super-novice-weapon-pins.json')
SOURCE = 'linhan85/rAthenaCN_LeeClient'
REF = 'bc268afe2d9686a8d61c87d1821e0c75d1b6431d'


def main():
    pins=json.loads(PINS.read_text())
    p=pack.read_json(pack.MANIFEST)
    sources=[dict(name=f'weapon/{name}',path=path,blob=blob,sha256=digest,bytes=size,
                  repo=SOURCE,ref=REF) for name,path,blob,digest,size in pins]
    recorded={r['name']:r for r in sources}
    for sex in ('m','f'):
        key=f'body/23_{sex}.act'
        sources.append(dict(p['files'][key],name=key,ref=p['commit']))
    pack.ensure(sources)
    for row in sources:
        data=(pack.CACHE/row['name']).read_bytes()
        assert len(data)==row['bytes'] and pack.digest(data)==row['sha256']
        assert not row['blob'] or hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()==row['blob']

    real_pins=pack.weapon_pins_table()
    for name in recorded:
        stem=name.removeprefix('weapon/').rsplit('.',1)[0]
        real_pins[stem]={'files':{ext:recorded[f'weapon/{stem}.{ext}'] for ext in ('act','spr')}}
    pack.weapon_pins_table=lambda:real_pins
    read=pack.ro_sprite.read_act
    assets,files={},{}
    for sex,local,motion in [('m','남',88),('f','여',80)]:
        body=read((pack.CACHE/f'body/23_{sex}.act').read_bytes())
        for family,suffix in [('sword','검'),('rod','롯드')]:
            stem=f'슈퍼노비스_{local}_{suffix}'
            weapon=read((pack.CACHE/f'weapon/{stem}.act').read_bytes())
            for id in range(motion,motion+8):
                attached=weapon['actions'][id]
                assert len(attached)==len(body['actions'][id])
                assert weapon['delays'][id]==body['delays'][id]
                assert all(pack.ro_sprite.anchor_of(frame)==(0,0) for frame in attached)
                assert any(layer['spr']>=0 for f in attached for layer in f['layers'])
            meta,img=pack.build_weapon(23,stem,sex,motion,origin_when_unanchored=True)
            assets[f'weapon-23-{sex}-{family}']=pack.add_record(files,meta,pack.png(img))
    for name,data in files.items():
        (pack.OUT/name).write_bytes(data)
    keep=pack.merge_index(assets)
    p['files'].update({name:{k:v for k,v in entry.items() if k!='name'} for name,entry in recorded.items()})
    p['outputs'].update({n:pack.digest(data) for n,data in files.items()})
    p['index']={key:{'meta':v['meta'],'image':v['image']} for key,v in keep.items()}
    pack.MANIFEST.write_text(json.dumps(p,indent=1)+'\n')
    print(f'Added {len(assets)} native Super Novice weapon routes ({sum(map(len,files.values()))} bytes).')


if __name__=='__main__':
    main()
