"""Verify and compile native seated hairstyle layers without changing the game."""
import argparse, base64, hashlib, io, json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen
from PIL import Image
import ro_sprite
from import_fallen_sprites import source_pins
from import_class_sprites import ORIGIN, Z_ORDER, paint

ROOT = Path(__file__).resolve().parents[1]
BODY_PINS = source_pins()
PINS = json.loads((ROOT/'scripts/hair-donor-pins.json').read_bytes())['exact']

def pinned(name, cache):
    pin = PINS[name]
    path = cache/name
    if path.is_file():
        data = path.read_bytes()
    else:
        with urlopen(pin['url'], timeout=25) as response:
            data = response.read(pin['bytes']+1)
    if len(data) != pin['bytes'] or hashlib.sha256(data).hexdigest() != pin['sha256']:
        raise ValueError(f'Invalid source {name}')
    if not path.exists():
        path.write_bytes(data)
    return data

def body(cache, route, sha):
    pin = BODY_PINS[route]
    name = pin.get('blob') or pin['sha256']
    data = (cache/name).read_bytes()
    if len(data) != pin['bytes'] or hashlib.sha256(data).hexdigest() != sha:
        raise ValueError(f'Invalid class source {name}')
    return data

def layers(sex, style, dye, cache):
    prefix = f'{sex}-{style}'
    act = ro_sprite.read_act(pinned(prefix+'.act', cache))['actions']
    spr = pinned(prefix+'.spr', cache)
    if dye is not None:
        pal = pinned(prefix+f'-{dye}.pal', cache)
        if len(pal) != 1024:
            raise ValueError('Palette size not native')
        spr = spr[:-1024]+pal
    return act,ro_sprite.read_spr(spr)

def tile(pic, w, h, ax, ay):
    data,x,y = pic
    im = Image.new('RGBA',(w,h))
    offsets = x-ORIGIN[0]+ax,y-ORIGIN[1]+ay
    bb = data.getbbox()
    if not bb or not (0 <= offsets[0]+bb[0] < offsets[0]+bb[2] <= w and
                       0 <= offsets[1]+bb[1] < offsets[1]+bb[3] <= h):
        raise ValueError('Native layer would clip')
    im.alpha_composite(data,offsets)
    return im

def main(cache, donor, out):
    path = next((ROOT/'public/assets').glob('tavern-*/room.js'))
    actors = json.loads(next(l for l in path.read_text(encoding='utf8').splitlines()
                             if l.startswith('const CLASS_ACTORS=')).removeprefix('const CLASS_ACTORS=').removesuffix(';'))
    proof_path = path.with_name('outfit-dye-proof.js')
    dye_db = json.loads(proof_path.read_text(encoding='utf8').strip()
                         .removeprefix('globalThis.tavernDyeProof=').removesuffix(';'))
    db = json.loads((ROOT/'src/outfit-dye-tables.json').read_bytes())['bodies']
    cache,donor,out = Path(cache),Path(donor),Path(out)
    donor.mkdir(exist_ok=True)
    out.mkdir(exist_ok=True)
    with ThreadPoolExecutor(max_workers=12) as pool:
        tuple(pool.map(lambda name:pinned(name,donor),(
            f'{sex}-{style}{suffix}' for sex in 'mf' for style in [2,12]
            for suffix in ['.act','.spr']+(['-1.pal','-6.pal'] if style==12 else []))))
    heads = {(sex,mode):layers(sex,2 if mode==0 else 12,None if mode==0 else mode,donor)
             for sex in 'mf' for mode in [0,1,6]}
    rows=[]
    for key,proof in dye_db.items():
        a=actors[key]
        ba,bs,ha,hs=[body(cache,route,sha) for route,sha in a['source'].items()]
        ba=ro_sprite.read_act(ba)['actions'];bp=ro_sprite.read_spr(bs)
        ha=ro_sprite.read_act(ha)['actions'];hp=ro_sprite.read_spr(hs)
        source=base64.b64decode(a['sprite'].split(',',1)[1])
        if hashlib.sha256(source).hexdigest()!=proof['pin']:
            raise ValueError(f'Unverified fallback atlas {key}')
        stock=Image.open(io.BytesIO(source)).convert('RGBA')
        w,h=a['tile'];ax,ay=a['anchor']
        atlas=Image.new('RGBA',(8*w,3*3*h))
        palette=db[f"base-{a['id']}-{a['sex']}"]
        colors=dict(zip([int(c) for c in palette['colors']],palette['variants']['1']))
        for direction in range(8):
            action=16+direction
            front=Z_ORDER['back' if direction in (2,3,4,5) else 'front']['body'] > Z_ORDER['back' if direction in (2,3,4,5) else 'front']['head']
            for i,row in enumerate(a['actions']['sit'][str(direction)]['rows']):
                bf=ba[action][i];fx,fy=ro_sprite.anchor_of(bf)
                bpix=tile(paint(bf,*bp),w,h,ax,ay)
                def flattened(hact,hparts,bpix):
                    hf=hact[action][i];hx,hy=ro_sprite.anchor_of(hf)
                    head=tile(paint(hf,*hparts,(fx-hx,fy-hy)),w,h,ax,ay)
                    return Image.alpha_composite(head,bpix) if front else Image.alpha_composite(bpix,head)
                orig=stock.crop((direction*w,row*h,(direction+1)*w,(row+1)*h))
                assert flattened(ha,hp,bpix).tobytes()==orig.tobytes(),(key,direction,i)
                assert flattened(*heads[a['sex'],0],bpix).tobytes()==orig.tobytes(),(key,direction,i,'donor default')
                atlas.paste(orig,(direction*w,i*h))
                body_dyed=bpix.copy()
                left,top,right,bottom=bpix.getbbox()
                for y in range(top,bottom):
                    for x in range(left,right):
                        r,g,b,al=bpix.getpixel((x,y))
                        to=colors.get(r<<16|g<<8|b)
                        if al and to is not None:
                            body_dyed.putpixel((x,y),(to>>16,(to>>8)&255,to&255,al))
                for dest,mode in enumerate([1,6],start=1):
                    preview=flattened(*heads[a['sex'],mode],body_dyed)
                    assert preview.tobytes()!=orig.tobytes(),(key,direction,i,mode)
                    atlas.paste(preview,(direction*w,(dest*3+i)*h))
        dest=out/(key.replace(':','-')+'.webp')
        atlas.save(dest,lossless=True)
        rows.append((key,dest))
    print(f'{len(rows)} verified actors; stock and source-default match exactly across 8 directions and 3 native seated frames; 2 alternate native dyed hair samples with outfit dye.')

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('body_cache')
    cli.add_argument('donor_cache')
    cli.add_argument('proof_output')
    args = cli.parse_args()
    main(args.body_cache,args.donor_cache,args.proof_output)
