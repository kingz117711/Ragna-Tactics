"""Build the fixed Tavern hair bank for idle, walk and sit from pinned native sources."""
import argparse, base64, hashlib, io, json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from runpy import run_path
from PIL import Image

P=run_path(str(Path(__file__).with_name('prove-tavern-seated-hair.py')))
ROOT,ro,paint,origin=P['ROOT'],P['ro_sprite'],P['paint'],P['ORIGIN']

def atlas(entries):
    # Trim each native frame and pack short horizontal strips. Coordinates, not
    # actor data, are the only arguments sent to the cached browser composer.
    unique=[]; locs={}; slots=[]
    for im in entries:
        l,t,r,b=im.getbbox()
        crop=im.crop((l,t,r,b))
        key=(crop.size,hashlib.sha256(crop.tobytes()).digest())
        if key not in locs:
            locs[key]=len(unique);unique.append(crop)
        slots.append((locs[key],l,t))
    rows=[unique[i:i+8] for i in range(0,len(unique),8)]
    sheet=Image.new('RGBA',(max(sum(im.width for im in row) for row in rows),
                            sum(max(im.height for im in row) for row in rows)))
    y=0;packed=[]
    for row in rows:
        x=0
        for im in row:
            sheet.paste(im,(x,y));packed.append([x,y,im.width,im.height]);x+=im.width
        y+=max(im.height for im in row)
    tiles=[packed[i]+[l,t] for i,l,t in slots]
    buf=io.BytesIO();sheet.save(buf,format='WEBP',lossless=True)
    return dict(src='data:image/webp;base64,'+base64.b64encode(buf.getvalue()).decode(),tiles=tiles)

POSES=(('idle',0),('walk',8),('sit',16))

def main(body_cache,donor_cache):
    room=next((ROOT/'public/assets').glob('tavern-*/room.js'))
    actors=json.loads(next(l for l in room.read_text(encoding='utf8').splitlines() if l.startswith('const CLASS_ACTORS='))
                      .removeprefix('const CLASS_ACTORS=').removesuffix(';'))
    proof=json.loads(room.with_name('outfit-dye-proof.js').read_text(encoding='utf8').strip()
                     .removeprefix('globalThis.tavernDyeProof=').removesuffix(';'))
    table=json.loads((ROOT/'src/outfit-dye-tables.json').read_bytes())['bodies']
    variants=json.loads((ROOT/'src/wardrobe-hair-choices.json').read_bytes())['layered']
    donor_cache.mkdir(exist_ok=True)
    variants={sex:{style:list(range(9)) for style in options} for sex,options in variants.items()}
    tasks=[name for sex,v in variants.items() for style,dyes in v.items()
           for name in [f'{sex}-{style}.act',f'{sex}-{style}.spr',*(f'{sex}-{style}-{d}.pal' for d in dyes)]]
    with ThreadPoolExecutor(max_workers=12) as pool:
        tuple(pool.map(lambda n:P['pinned'](n,donor_cache),tasks))
    pose_slots = [(pose, start, face, n) for pose,start in POSES for face in range(8) for n in range(max(len(a['actions'][pose][str(face)]['rows']) for a in actors.values()))]
    head_index={(pose,face,n):i for i,(pose,start,face,n) in enumerate(pose_slots)}
    heads={}
    for sex,v in variants.items():
        for style,dyes in v.items():
            originals=[P['layers'](sex,style,dye,donor_cache) for dye in dyes]
            tiles=[];sockets=[];signatures={};colors=[[] for _ in dyes]
            for pose,start,face,i in pose_slots:
                layers=[]
                for act,parts in originals:
                    frames=act[start+face];f=frames[min(i,len(frames)-1)]
                    im,x,y=paint(f,*parts);hx,hy=ro.anchor_of(f)
                    layers.append((im,x-origin[0]-hx,y-origin[1]-hy))
                x,y=layers[0][1:]
                assert all((dx,dy)==(x,y) and im.size==layers[0][0].size for im,dx,dy in layers)
                sockets.append([x,y])
                output=[]
                for values in zip(*(im.getdata() for im,_,_ in layers)):
                    if not any(px[3] for px in values):
                        output.append((0,0,0,0));continue
                    assert all(px[3]==values[0][3] for px in values),(sex,style,i,face)
                    sig=tuple((r<<24)|(g<<16)|(b<<8)|a for r,g,b,a in values)
                    if sig not in signatures:
                        signatures[sig]=len(signatures)+1
                        for j,color in enumerate(sig):
                            colors[j].append(color)
                    k=signatures[sig]
                    if k>=65536:raise ValueError('Native palette would exceed index capacity')
                    output.append((k>>8,k&255,0,255))
                indexed=Image.new('RGBA',layers[0][0].size);indexed.putdata(output)
                # Reverse every indexed pixel against each exact donor render
                # before shipping the compact bank. Transparent RGB is irrelevant.
                for j,(original,_,_) in enumerate(layers):
                    for pixel,enc in zip(original.getdata(),indexed.getdata()):
                        if not pixel[3]:
                            assert not enc[3]
                        else:
                            recovered=colors[j][(enc[0]<<8|enc[1])-1]
                            assert recovered==((pixel[0]<<24)|(pixel[1]<<16)|(pixel[2]<<8)|pixel[3])
                tiles.append(indexed)
            heads[f'{sex}:{style}']={**atlas(tiles),'attach':sockets,'dyes':colors}
    bodies={}
    for key,rec in proof.items():
        actor=actors[key]
        inputs=[P['body'](body_cache,route,sha) for route,sha in actor['source'].items()]
        ba=ro.read_act(inputs[0])['actions'];bp=ro.read_spr(inputs[1])
        ha=ro.read_act(inputs[2])['actions'];hp=ro.read_spr(inputs[3])
        raw=base64.b64decode(actor['sprite'].split(',',1)[1])
        assert hashlib.sha256(raw).hexdigest()==rec['pin']
        stock=Image.open(io.BytesIO(raw)).convert('RGBA')
        w,h=actor['tile'];ax,ay=actor['anchor'];tiles=[];sockets=[];rows={};head_refs=[]
        for pose,start in POSES:
            for face in range(8):
                for i,row in enumerate(actor['actions'][pose][str(face)]['rows']):
                    b=ba[start+face][i];hf=ha[start+face];a=hf[min(i,len(hf)-1)]
                    bx,by=ro.anchor_of(b);hx,hy=ro.anchor_of(a)
                    body=P['tile'](paint(b,*bp),w,h,ax,ay)
                    head=P['tile'](paint(a,*hp,(bx-hx,by-hy)),w,h,ax,ay)
                    z=P['Z_ORDER']['back' if face in (2,3,4,5) else 'front']
                    comp=Image.alpha_composite(head,body) if z['body']>z['head'] else Image.alpha_composite(body,head)
                    assert comp.tobytes()==stock.crop((face*w,row*h,(face+1)*w,(row+1)*h)).tobytes(),(key,pose,i,face)
                    rows[str(row*8+face)]=len(tiles)
                    index=head_index[pose,face,i]
                    tiles.append(body);sockets.append([bx+ax,by+ay]);head_refs.append(index)
                    for headkey,layer in heads.items():
                        if not headkey.startswith(actor['sex']+':'):continue
                        _,_,hw,hh,l,t=layer['tiles'][index];x,y=layer['attach'][index]
                        assert 0<=bx+ax+x+l<=w-hw and 0<=by+ay+y+t<=h-hh,(key,headkey,pose,i,face)
        palette=table[f"base-{actor['id']}-{actor['sex']}"]
        bodies[key]={**atlas(tiles),'attach':sockets,'rows':rows,'headRefs':head_refs,'pin':rec['pin'],
                     'colors':palette['colors'],'dyes':palette['variants']}
    bank=room.with_name('seated-hair-bank-v2.js')
    bank.write_text('globalThis.tavernSeatedHairBank='+json.dumps({'heads':heads,'bodies':bodies},
                    separators=(',',':'))+';\n',encoding='utf8',newline='\n')
    print(f'{len(bodies)} exact bodies, {len(heads)} indexed styles × 9 palettes, {len(pose_slots)} source pose slots each; {bank.stat().st_size} bytes')

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('body_cache',type=Path);ap.add_argument('donor_cache',type=Path)
    a=ap.parse_args();main(a.body_cache,a.donor_cache)
