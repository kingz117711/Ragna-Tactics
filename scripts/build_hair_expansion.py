"""Fit the native expanded hair choices against the pinned #95 body atlases."""
from argparse import ArgumentParser
from functools import lru_cache
import hashlib
import json
from pathlib import Path
from PIL import Image
import import_class_sprites as pack

ROOT=Path(__file__).resolve().parents[1]
ASSETS=ROOT/'public/assets'
OUTPUT=ASSETS/'cosmetic-hair'
DATA=ROOT/'src/wardrobe-expanded.json' # existing verified original fit; never rewritten here
PICKER=ROOT/'src/wardrobe-hair-choices.json'
DONOR=ROOT/'donor/catalog.json'
PINS=Path(__file__).with_name('hair-donor-pins.json')
SEXS='mf'
BASE_STYLES={2,5,12,17,24}
PHASES={'idle':0,'walk':8,'fist':40,'thrust':52,'swing':80,'aimed':88}
DORAM={4218,4308}
SHA=lambda data:hashlib.sha256(data).hexdigest()


def req(test,*error):
    if not test:
        raise ValueError(error)


def raw(path,record):
    data=path.read_bytes()
    req(len(data)==record['bytes'] and SHA(data)==record['sha256'],'wrong source bytes',str(path))
    return data


def collision(im):
    return im.size,im.tobytes()


def crop(bitmap,l):
    return bitmap.crop((l[0],l[1],l[0]+l[2],l[1]+l[3]))


def trim_routes(act,parts,routes):
    @lru_cache(maxsize=None)
    def frame(a,i):
        f=act['actions'][a][i]
        layer=pack.paint(f,*parts)
        req(layer is not None,'blank original head',a,i)
        image,x,y=layer
        hx,hy=pack.ro_sprite.anchor_of(f)
        return image,x-hx,y-hy
    for key,count in routes.items():
        a=PHASES[key[:-1]]+int(key[-1])
        source=act['actions'][a]
        for i in range(count):
            yield key,i,frame(a,min(i,len(source)-1))


def main(native):
    pin=json.loads(PINS.read_bytes()); index=pack.read_json(ASSETS/'index.json')
    prov=pack.read_json(ASSETS/'class-provenance.json')
    base=ASSETS/'wardrobe/classes'; manifest=pack.read_json(DONOR)
    assets={key:rec for key,rec in manifest['assets'].items() if key.startswith('hair-')}
    req(SHA(DONOR.read_bytes())=='8c5cb0c9fc0b709ce32d72c8bcf0daf10bfb9e2c13149772085b4442299eec87','donor catalog hash changed')
    styles={sex:sorted({int(key.split('-')[2]) for key in assets if key.startswith('hair-'+sex+'-')}) for sex in SEXS}
    layered={key:pack.read_json(ASSETS/'wardrobe'/rec['meta']) for key,rec in index['wardrobe'].items() if key.startswith('base-')}
    req(len(layered)==38,'original body coverage changed')
    picker={sex:{} for sex in SEXS}; checked_pose=set()
    for sex in SEXS:
        for style in styles[sex]:
            signatures=set()
            for dye in range(9):
                opts=f'{style}-{dye}'; name=f'hair-{sex}-{opts}'; rec=assets[name]
                m=json.loads(raw(OUTPUT/rec['meta'],{'bytes':rec['metaBytes'],'sha256':rec['metaSha256']}))
                raw(OUTPUT/rec['image'],{'bytes':rec['imageBytes'],'sha256':rec['imageSha256']})
                if (sex,rec['metaSha256']) not in checked_pose:
                    for body,metadata in layered.items():
                        _,job,body_sex=body.split('-')
                        if sex!=body_sex: continue
                        for route,info in metadata['actions'].items():
                            candidate=m['actions'][job+':'+route]
                            req(candidate['delay']==info['delay'] and len(candidate['frames'])==len(info['frames']),
                                'donor timing or pose coverage differs',name,body,route)
                    checked_pose.add((sex,rec['metaSha256']))
                # Identical content hashes prove an exact duplicate while preserving saved dye IDs.
                pair=(rec['metaSha256'],rec['imageSha256'])
                if pair not in signatures:
                    signatures.add(pair);picker[sex].setdefault(str(style),[]).append(dye)

    req(index['anchor']==list(pack.ORIGIN),'origin changed')
    all_routes={sex:{} for sex in SEXS}; checked={}
    for key,rec in index['classWardrobe'].items():
        if not key.startswith('base-'): continue
        _,job,sex=key.split('-')
        if int(job) in DORAM:continue
        meta=pack.read_json(base/rec['meta'])
        req(meta.get('headBaked'),'native head already detached',key)
        for route,info in meta['actions'].items():
            n=1 if route.startswith('idle') else len(info['frames'])
            all_routes[sex][route]=max(n,all_routes[sex].get(route,0))
        checked[key]=(rec,meta)
    def native_image(sex,style,dye=None):
        pre=f'{sex}-{style}'
        act=raw(native/f'{pre}.act',pin['exact'][f'{pre}.act'])
        spr=raw(native/f'{pre}.spr',pin['exact'][f'{pre}.spr'])
        if dye is not None:
            pal=raw(native/f'{pre}-{dye}.pal',pin['exact'][f'{pre}-{dye}.pal'])
            req(len(pal)==1024,'unexpected palette size',sex,style,dye)
            spr=spr[:-1024]+pal
        return pack.ro_sprite.read_act(act),pack.ro_sprite.read_spr(spr)
    ref={}
    for sex in SEXS:
        a,p=native_image(sex,2)
        ref[sex]={(route,i):(im,x,y) for route,i,(im,x,y) in trim_routes(a,p,all_routes[sex])}
    body_refs={}; frames=0; sockets={sex:{} for sex in SEXS}
    for key,(rec,meta) in checked.items():
        sex=key[-1]
        payload=(base/rec['image']).read_bytes()
        md=(base/rec['meta']).read_bytes()
        req(SHA(payload)==rec['imageSha256'] and SHA(md)==rec['metaSha256'],'compiled stock sprite changed',key)
        bmp=Image.open(base/rec['image']).convert('RGBA')
        for route,info in meta['actions'].items():
            for i,pose in enumerate(info['frames'][:1] if route.startswith('idle') else info['frames']):
                heads=[layer for id in meta['poses'][pose] if (layer:=meta['layers'][id])[7]=='head']
                req(len(heads)==1,'missing or multiple original stock head layers',key,route,i)
                row=heads[0]
                original,_,_=ref[sex][route,i]
                req(collision(crop(bmp,row))==collision(original),'stock pixel mismatch',key,route,i)
                req(0<row[4]<pack.CANVAS[0]-row[2] and 0<row[5]<pack.CANVAS[1]-row[3],
                    'clamped stock coordinates',key,route,i)
                sockets[sex].setdefault((route,i),[]).append((row[4],row[5]))
                frames+=1
        body_refs[key]=[rec['meta'],rec['image']]
    req(len(body_refs)%2==0,'one model unexpectedly missing')

    old=pack.read_json(DATA); models={}; rejected=[]
    for sex in SEXS:
        atlas=pack.Atlas()
        variants={}; positions=[]; common={}
        matches=0
        for style in styles[sex]:
            for dye in range(9):
                opts=f'{style}-{dye}'
                if opts=='2-0':continue  # show verified original baked head with no cosmetic texture.
                a,p=native_image(sex,style,dye)
                fitted=[]
                try:
                    native_frames=list(trim_routes(a,p,all_routes[sex]))
                    for route,i,(im,x,y) in native_frames:
                        _,sx,sy=ref[sex][route,i]
                        dx,dy=x-sx,y-sy
                        for px,py in sockets[sex].get((route,i),[]):
                            req(0<=px+dx and 0<=py+dy and px+dx+im.width<=pack.CANVAS[0]
                                and py+dy+im.height<=pack.CANVAS[1],'fitted hair clips canvas',sex,opts,route,i)
                        fitted.append((route,im,dx,dy))
                    donor=assets[f'hair-{sex}-{opts}']
                    other=Image.open(OUTPUT/donor['image']).convert('RGBA')
                    m=pack.read_json(OUTPUT/donor['meta'])
                    donor_glyphs={collision(crop(other,l)) for pose in m['poses'] for l in pose}
                    missing=donor_glyphs-{collision(im) for _,im,_,_ in fitted}
                    req(not missing,'donor palette or frame inference is not exact',sex,opts,len(donor_glyphs),len(missing))
                except (ValueError,IndexError,KeyError) as exc:
                    req(style not in BASE_STYLES,'previously shipped head variant regressed',sex,opts,str(exc))
                    rejected.append([sex,opts,str(exc)])
                    continue
                if style in BASE_STYLES:continue  # existing style users keep the small legacy atlas
                routes={}
                for route,im,dx,dy in fitted:
                    glyph=atlas.add(im)
                    token=(glyph,dx,dy)
                    if token not in common:
                        common[token]=len(positions);positions.append(token)
                    routes.setdefault(route,[]).append(common[token])
                matches+=len(donor_glyphs)
                variants[opts]=routes
        sheet,rects=atlas.finish()
        image=pack.png(sheet)
        digest=SHA(image)
        name=f'hair-expanded-{sex}-{digest[:20]}.png'
        (OUTPUT/name).write_bytes(image)
        model_positions=[]
        for tile,dx,dy in positions:
            u,v=rects[tile]
            w,h=atlas.images[tile].size
            model_positions.append([u,v,w,h,dx,dy])
        models[sex]={'atlas':name,'sha256':digest,'bytes':len(image),'poses':model_positions,'variants':variants}
        print(sex,len(variants),'variants, exact donor tiles:',matches,'native atlas bytes:',len(image))
    descriptors={}
    for sex,m in models.items():
        content=(json.dumps(m,separators=(',',':'))+'\n').encode()
        digest=SHA(content); manifest='hair-fit-'+sex+'-'+digest[:20]+'.json'
        (OUTPUT/manifest).write_bytes(content)
        descriptors[sex]={'fit':manifest,'fitSha256':digest,'fitBytes':len(content),'atlas':m['atlas'],'atlasSha256':m['sha256'],'atlasBytes':m['bytes']}
    additions={key:rec for key,rec in assets.items() if int(key.split('-')[2]) not in BASE_STYLES}
    (OUTPUT/'catalog.json').write_text(json.dumps({'version':1,'donorRevision':pin['donorRevision'],'assets':additions},separators=(',',':'))+'\n')
    baked={}
    for sex in SEXS:
        baked[sex]={}
        for style in styles[sex]:
            # Compare complete baked route position arrays; a dye alias is hidden only
            # if each pose uses the same shared glyph and fitted offset.
            seen=set(); choices=[]
            for dye in range(9):
                table=(old['models'][sex] if style in BASE_STYLES else models[sex])['variants'].get(f'{style}-{dye}')
                if table is None and (style,dye)!=(2,0):continue
                signature=json.dumps(table,sort_keys=True)
                if signature not in seen:seen.add(signature);choices.append(dye)
            if choices:baked[sex][str(style)]=choices
    supported={sex:sorted(models[sex]['variants']) for sex in SEXS}
    PICKER.write_text(json.dumps({'layered':picker,'baked':baked,'supported':supported,'expandedAssets':descriptors},separators=(',',':'))+'\n')
    for row in rejected:print('SKIP_EXPANDED',*row)
    print(len(body_refs),'verified expanded bodies and',frames,'exact stock head placements; lazy fit manifests saved.')


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('native_cache',type=Path,nargs='?')
    cli.add_argument('--verify',action='store_true')
    args=cli.parse_args()
    if args.verify:
        compiled=pack.read_json(DATA)
        index=pack.read_json(ASSETS/'index.json')
        for key,locations in compiled['bodies'].items():
            r=index['classWardrobe'][key]
            req(locations==[r['meta'],r['image']],'compiled body changed',key)
            md=ASSETS/'wardrobe/classes'/r['meta']; im=ASSETS/'wardrobe/classes'/r['image']
            raw(md,{'bytes':r['metaBytes'],'sha256':r['metaSha256']})
            raw(im,{'bytes':r['imageBytes'],'sha256':r['imageSha256']})
        picker=pack.read_json(PICKER)
        for sex,desc in picker['expandedAssets'].items():
            model=json.loads(raw(OUTPUT/desc['fit'],{'bytes':desc['fitBytes'],'sha256':desc['fitSha256']}))
            raw(OUTPUT/desc['atlas'],{'bytes':desc['atlasBytes'],'sha256':desc['atlasSha256']})
            req(sorted(model['variants'])==picker['supported'][sex],'variant coverage differs',sex)

        print(f"Verified {len(compiled['bodies'])} expanded native body pins and both hairstyle atlases.")
    elif args.native_cache:
        main(args.native_cache)
    else:
        cli.error('provide native_cache or --verify')
