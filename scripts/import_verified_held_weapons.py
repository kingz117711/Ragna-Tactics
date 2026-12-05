"""Import only audited native weapons with compatible body attack frames."""
from argparse import ArgumentParser
import hashlib,json
from pathlib import Path
from urllib.request import Request,urlopen
import import_class_sprites as pack

PINS=Path(__file__).with_name('verified-held-weapon-pins.json')
REF='https://github.com/MrAntares/roBrowserLegacy/tree/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Jobs'


def verify_source(cache,name,row):
    path=cache/name
    if not path.is_file():
        path.parent.mkdir(parents=True,exist_ok=True)
        response=pack.blob_file(row['repo'],row['blob']) if row.get('blob') else urlopen(
            Request(row['url'],headers={'User-Agent':'Ragna Tactics native asset importer'}),timeout=25).read()
        if len(response)!=row['bytes'] or pack.digest(response)!=row['sha256']:
            raise ValueError(f'Native source changed: {name}')
        path.write_bytes(response)
    source=path.read_bytes()
    if len(source)!=row['bytes'] or pack.digest(source)!=row['sha256']:
        raise ValueError(f'Native source differs from pin: {name}')
    if row.get('blob') and hashlib.sha1(f'blob {len(source)}\0'.encode()+source).hexdigest()!=row['blob']:
        raise ValueError(f'Client source blob did not match: {name}')
    return source


def main(cache):
    pack.CACHE=cache
    pins=pack.read_json(PINS)
    prov=pack.read_json(pack.MANIFEST)
    read=pack.ro_sprite.read_act
    table=pack.weapon_pins_table()
    pack.weapon_pins_table=lambda:table
    files,entries={},{}
    for row in pins['routes']:
        job,sex,family,stem,motion=[row[k] for k in ('job','sex','family','stem','motion')]
        key=f'weapon-{job}-{sex}-{family}'
        name='weapon/'+stem
        head=pins['sources']
        body_name=f'body/{job}_{sex}.act'
        body=read(verify_source(cache,body_name,head[body_name]))
        weapon=read(verify_source(cache,name+'.act',head[name+'.act']))
        verify_source(cache,name+'.spr',head[name+'.spr'])
        table[stem]={'files':{ext:head[name+'.'+ext] for ext in ('act','spr')}}
        largest=0
        for action in range(motion,motion+8):
            w,b=weapon['actions'][action],body['actions'][action]
            if len(w)!=len(b) or weapon['delays'][action]!=body['delays'][action]:
                raise ValueError(f'Native motion does not match {key}/{action}')
            visible=[(x,y) for x,y in zip(w,b) if any(layer['spr']>=0 for layer in x['layers'])]
            if not visible:raise ValueError(f'Empty native attack: {key}/{action}')
            for x,y in visible:
                wax,way=pack.ro_sprite.anchor_of(x)
                bax,bay=pack.ro_sprite.anchor_of(y)
                if (wax,way)==(0,0):
                    if not row.get('bodyLocal'):
                        raise ValueError(f'Undeclared body-local weapon origin: {key}')
                else:
                    largest=max(largest,abs(wax-bax)+abs(way-bay))
        if largest>row['maxAnchorDelta']:
            raise ValueError(f'Anchor movement is outside the reviewed body/socket pair: {key} {largest}')
        meta,atlas=pack.build_weapon(job,stem,sex,motion,origin_when_unanchored=row.get('bodyLocal',False))
        entries[key]=pack.add_record(files,meta,pack.png(atlas))
        print(key, 'native motion',motion, 'socket delta',largest)
    for path,data in files.items():
        (pack.OUT/path).write_bytes(data)
    merged=pack.merge_index(entries)
    for _,entry in entries.items():
        for attr in ('meta','image'):prov['outputs'][entry[attr]]=pack.digest(files[entry[attr]])
    prov['index']={key:{'meta':rec['meta'],'image':rec['image']} for key,rec in merged.items()}
    prov['heldWeaponSourceReference']=REF
    prov['files'].update({name:source for name,source in pins['sources'].items() if name.startswith('weapon/')})
    pack.MANIFEST.write_text(json.dumps(prov,ensure_ascii=True,indent=1)+'\n')
    print(f'{len(entries)} audited held-weapon routes, {sum(map(len,files.values()))} bytes')


if __name__=='__main__':
    p=ArgumentParser();p.add_argument('verified_source_cache',type=Path)
    main(p.parse_args().verified_source_cache.resolve())
