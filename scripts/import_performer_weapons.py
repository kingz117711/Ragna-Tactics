"""Import only the Bard/Clown male weapon whose native ACT sockets match byte-for-byte."""
import hashlib
import json
import import_class_sprites as common

SOURCE = 'linhan85/rAthenaCN_LeeClient'
REF = 'bc268afe2d9686a8d61c87d1821e0c75d1b6431d'
STEM = '바드_남_악기'
MIRROR = 'data/sprite/牢埃练/官靛/官靛_巢_厩扁'
JOBS = (19, 4020)
PINS = {
    'act':('eb815bc8cf411542ca6cfd9d4e90195ed4aa83db',
           '880df65bb1745c067c29a3119a374fbf79b1fcca19b860797bc784d30f950f2d',42900),
    'spr':('9012e6c73fda6db48c1f29fb9b3fda36a4b0822e',
           'dab61ffa07341a8ae344a0d0262e9fb37d42d9af33298f2d9276333844c66cc1',10149),
}


def compare_motion(body, instrument):
    # Fighting with the original instrument uses the second swing. No parenting
    # guesses: the source anchors, frame counts and delays must agree in every pose.
    for action in range(80,88):
        left,right=(sequence['actions'][action] for sequence in (body,instrument))
        assert left and len(left)==len(right)
        assert body['delays'][action]==instrument['delays'][action]
        for a,b in zip(left,right):
            assert common.ro_sprite.anchor_of(a)==common.ro_sprite.anchor_of(b)


def main():
    provenance=common.read_json(common.MANIFEST)
    recorded = {
        ext:{'repo':SOURCE,'ref':REF,'path':f'{MIRROR}.{ext}','blob':blob,'sha256':sha,'bytes':size}
        for ext,(blob,sha,size) in PINS.items()
    }
    sources=[dict(data,name=f'weapon/{STEM}.{ext}') for ext,data in recorded.items()]
    for job in JOBS:
        key=f'body/{job}_m.act'
        sources.append(dict(provenance['files'][key],name=key,ref=provenance['commit']))
    common.ensure(sources)
    for row in sources:
        data=(common.CACHE/row['name']).read_bytes()
        assert len(data)==row['bytes'] and common.digest(data)==row['sha256']
        assert hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()==row['blob']

    prim = common.weapon_pins_table
    common.weapon_pins_table = lambda:{**prim(),STEM:{'files':recorded}}
    assets,files={},{}
    pin=common.ro_sprite.read_act((common.CACHE/f'weapon/{STEM}.act').read_bytes())
    for job in JOBS:
        body=common.ro_sprite.read_act((common.CACHE/f'body/{job}_m.act').read_bytes())
        compare_motion(body,pin)
        meta,image=common.build_weapon(job,STEM,'m',80)
        assert set(meta['actions'])=={f'swing{direction}' for direction in range(8)}
        for pose in meta['actions'].values():
            assert any(meta['poses'][frame] for frame in pose['frames'])
        assets[f'weapon-{job}-m-instrument']=common.add_record(files,meta,common.png(image))

    for name,data in files.items():
        (common.OUT/name).write_bytes(data)
    kept=common.merge_index(assets)
    provenance['files'].update({f'weapon/{STEM}.{ext}':data for ext,data in recorded.items()})
    provenance['outputs'].update({key:common.digest(data) for key,data in files.items()})
    provenance['index']={key:{'meta':row['meta'],'image':row['image']} for key,row in kept.items()}
    common.MANIFEST.write_text(json.dumps(provenance,indent=1)+'\n',encoding='utf-8')
    print(f'Added {len(assets)} verified male instrument routes in {len(files)} files ({sum(map(len,files.values()))} bytes).')


if __name__=='__main__':
    main()
