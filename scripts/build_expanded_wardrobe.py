"""Build exact native hair overlays for supported expanded human class sprites.

Input: verified ACT/SPR/PAL cache from pins. No proprietary bytes are fetched
implicitly, no body atlas is modified, and only shown body poses participate.
"""
from argparse import ArgumentParser
from functools import lru_cache
import hashlib
import json
from pathlib import Path
from PIL import Image
import import_class_sprites as pack

ROOT=Path(__file__).resolve().parents[1]
ASSETS=ROOT/'public/assets'
OUTPUT=ASSETS/'cosmetic-wardrobe'
DATA=ROOT/'src/wardrobe-expanded.json'
PINS=Path(__file__).with_name('expanded-wardrobe-pins.json')
SEXS='mf'
STYLES=(2,5,12,17,24)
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
    base=ASSETS/'wardrobe/classes'; manifest=pack.read_json(OUTPUT/'catalog.json')
    assets=manifest['assets']
    req(pin['donorRevision']==manifest['source']['revision'],'donor revision changed')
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
    body_refs={}; frames=0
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
                frames+=1
        body_refs[key]=[rec['meta'],rec['image']]
    req(len(body_refs)%2==0,'one model unexpectedly missing')

    models={}
    for sex in SEXS:
        atlas=pack.Atlas()
        variants={}; positions=[]; common={}
        matches=0
        for style in STYLES:
            for dye in range(9):
                opts=f'{style}-{dye}'
                if opts=='2-0':continue  # show verified original baked head with no cosmetic texture.
                a,p=native_image(sex,style,dye)
                routes={}; variant_glyphs=set()
                for route,i,(im,x,y) in trim_routes(a,p,all_routes[sex]):
                    _,sx,sy=ref[sex][route,i]
                    glyph=atlas.add(im)
                    variant_glyphs.add(collision(im))
                    token=(glyph,x-sx,y-sy)
                    if token not in common:
                        common[token]=len(positions);positions.append(token)
                    routes.setdefault(route,[]).append(common[token])
                donor=assets[f'hair-{sex}-{opts}']
                other=Image.open(OUTPUT/donor['image']).convert('RGBA')
                raw(OUTPUT/donor['image'],{'bytes':donor['imageBytes'],'sha256':donor['imageSha256']})
                m=json.loads(raw(OUTPUT/donor['meta'],{'bytes':donor['metaBytes'],'sha256':donor['metaSha256']}))
                donor_glyphs={collision(crop(other,l)) for pose in m['poses'] for l in pose}
                missing=donor_glyphs-variant_glyphs
                req(not missing,'donor palette or frame inference is not exact',sex,opts,len(donor_glyphs),len(missing))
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
    output={'version':1,'verifiedFrames':frames,'bodies':body_refs,'models':models,
            'donorRevision':pin['donorRevision'],'stockClassRevision':prov['commit']}
    DATA.write_bytes((json.dumps(output,separators=(',',':'))+'\n').encode())
    print(len(body_refs),'verified expanded bodies and',frames,'exact stock head placements.',DATA.stat().st_size,'manifest bytes')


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
        for row in compiled['models'].values():raw(OUTPUT/row['atlas'],row)
        print(f"Verified {len(compiled['bodies'])} expanded native body pins and both hairstyle atlases.")
    elif args.native_cache:
        main(args.native_cache)
    else:
        cli.error('provide native_cache or --verify')
