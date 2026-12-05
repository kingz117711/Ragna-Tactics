"""Build the fixed native Tavern accessory bank from pinned Wardrobe sheets.

Idle/walk use the exact existing native Wardrobe poses. Seated head slots
reuse a directional rigid head fit only if the pixels and layer depth match
every real walking frame and the held idle frame within one integer pixel.
Also import byte-pinned Prontera Grind's separate native sit actions (16–23);
seat alignment requires the donor body to be pixel-identical in the seat.
No standing/back silhouette is repurposed as a seated back accessory.
"""
import argparse, base64, hashlib, io, json, re
from collections import Counter
from pathlib import Path
from runpy import run_path
from PIL import Image

P=run_path(str(Path(__file__).with_name('prove-tavern-seated-hair.py')))
ROOT=P['ROOT']
sha=lambda data:hashlib.sha256(data).hexdigest()

def main(cache, donor, seat_source=None):
    assets=ROOT/'public/assets';folder=assets/'cosmetic-wardrobe'
    room=next(assets.glob('tavern-*/room.js'))
    actors=json.loads(next(l for l in room.read_text(encoding='utf8').splitlines() if l.startswith('const CLASS_ACTORS='))
                      .removeprefix('const CLASS_ACTORS=').removesuffix(';'))
    proofs=json.loads(room.with_name('outfit-dye-proof.js').read_text(encoding='utf8').strip()
                      .removeprefix('globalThis.tavernDyeProof=').removesuffix(';'))
    allowed={}
    source=(ROOT/'src/wardrobe.js').read_text(encoding='utf8')
    for slot,table in re.findall(r'\b(Head|Face|Mouth|Back): Object\.freeze\((\{.*?\})\)',source):
        allowed.update({piece:slot for piece in json.loads(table) if slot!='Back' or piece=='sorcererCape'})
    models={}
    for manifest in ['catalog.json','extra-accessories-v1.json']:
        models.update(json.loads((folder/manifest).read_bytes())['assets'])

    stand_folder=folder
    def read(rec,which,kind,base=None):
        path=(base or stand_folder)/rec[which]
        raw=path.read_bytes()
        assert len(raw)==rec[which+'Bytes'] and sha(raw)==rec[which+'Sha256'],kind
        return raw
    seat_assets={}
    if seat_source is not None:
        catalog=(seat_source/'catalog.json').read_bytes()
        assert sha(catalog)=='cafe00359b7f26c3ac5dcebcb915aec9987a89b1a7e8b38f75496fe84e299e99'
        donor_catalog=json.loads(catalog)
        assert donor_catalog['anchor']==list(P['ORIGIN'])
        seat_assets=donor_catalog['assets']
    body_sources={}; proven={}; exact=Counter()
    for key,proof in proofs.items():
        actor=actors[key]
        assert actor['sha256']==proof['pin'],key
        parts=list(actor['source'].items())
        act=P['ro_sprite'].read_act(P['body'](cache,*parts[0]))['actions']
        body_sources[key]=act
        pin=seat_assets.get(f"base-{actor['id']}-{actor['sex']}")
        if not pin:continue
        meta=json.loads(read(pin,'meta',key,seat_source))
        donor_body=Image.open(io.BytesIO(read(pin,'image',key,seat_source))).convert('RGBA')
        native_parts=P['ro_sprite'].read_spr(P['body'](cache,*parts[1]))
        w,h=actor['tile'];ax,ay=actor['anchor'];ox,oy=P['ORIGIN']
        ok={}
        for d in range(8):
            native=actor['actions']['sit'][str(d)]
            action=meta['actions'].get(f'sit{d}')
            if not action or len(action['frames'])!=len(native['rows']) or action['delay']!=native['ms']:continue
            for i,pose in enumerate(action['frames']):
                source_layers=meta['poses'][pose]
                if len(source_layers)!=1 or source_layers[0][-1]!='body':continue
                x,y,sw,sh,dx,dy,_z,_=source_layers[0]
                tile=Image.new('RGBA',(w,h))
                tile.alpha_composite(donor_body.crop((x,y,x+sw,y+sh)),(dx-ox+ax,dy-oy+ay))
                original=P['tile'](P['paint'](act[16+d][i],*native_parts),w,h,ax,ay)
                db,ob=tile.getbbox(),original.getbbox()
                if db and ob:
                    dx,dy=ob[0]-db[0],ob[1]-db[1]
                    # Palettes are allowed to differ; all opaque geometry must
                    # be identical. A measured uniform one-pixel origin shift
                    # is then applied to the donor layer. No scaled fitting.
                    da=tile.crop(db).getchannel('A')
                    oa=original.crop(ob).getchannel('A')
                    if abs(dx)<=1 and abs(dy)<=1 and da.size==oa.size and da.tobytes()==oa.tobytes():
                        ok[(d,i)]=(dx,dy)
        proven[key]=ok
    print('Pixel-aligned donor seat bodies',len(proven),'frame matches',sum(map(len,proven.values())))

    fitted={}; counts=Counter()
    for name,slot in allowed.items():
        for sex in 'mf':
            kind=f'piece-{name}-{sex}'
            rec=models.get(kind)
            if not rec:continue
            meta=json.loads(read(rec,'meta',kind))
            png=read(rec,'image',kind)
            image=Image.open(io.BytesIO(png)).convert('RGBA')
            seated=seat_assets.get(kind)
            sit_meta=json.loads(read(seated,'meta',kind,seat_source)) if seated else None
            sit_sheet=Image.open(io.BytesIO(read(seated,'image',kind,seat_source))).convert('RGBA') if seated else None
            seat_y=image.height
            phases={}
            for key,act in body_sources.items():
                a=actors[key]
                if a['sex']!=sex:continue
                ox,oy=P['ORIGIN'];ax,ay=a['anchor'];tw,th=a['tile']
                job=a['id']; frames={}
                for d in range(8):
                    z=P['Z_ORDER']['back' if d in (2,3,4,5) else 'front']
                    # 0 below body, 1 between body and head, 2 above head.
                    # Preserve order between multiple layers in the same stage.
                    def layers(mode,i):
                        action=meta['actions'][f'{job}:{mode}{d}']
                        pose=meta['poses'][action['frames'][i]]
                        ls=[]
                        for idx in pose:
                            x,y,w,h,dx,dy,order,label=meta['layers'][idx]
                            assert label==name and 0<=x<=image.width-w and 0<=y<=image.height-h
                            pic=image.crop((x,y,x+w,y+h))
                            if not pic.getbbox():continue
                            stage=0 if order<z['body'] else 1 if order<z['head'] else 2
                            ls.append((x,y,w,h,dx,dy,stage,order,sha(pic.tobytes())))
                        return sorted(ls,key=lambda v:v[7])
                    def actual(ls):
                        return [list((x,y,w,h,dx-ox+ax,dy-oy+ay,stage,order)) for x,y,w,h,dx,dy,stage,order,_ in ls]
                    def fit_in_tile(ls):
                        return all(0<=dx<=tw-w and 0<=dy<=th-h for x,y,w,h,dx,dy,*_ in ls)
                    offsets=[]
                    for mode,base in [('idle',0),('walk',8)]:
                        src=a['actions'][mode][str(d)]
                        ids=src['rows'][:1] if mode=='idle' else src['rows']
                        for i,row in enumerate(ids):
                            if f'{job}:{mode}{d}' not in meta['actions']:continue
                            ls=layers(mode,i);pose=actual(ls)
                            if fit_in_tile(pose):
                                frames[str(row*8+d)]=pose
                                if pose:counts[(name,mode)]+=1
                            bx,by=P['ro_sprite'].anchor_of(act[base+d][i])
                            offsets.append([(x,y,w,h,dx-bx,dy-by,stage,order,hsh)
                                            for x,y,w,h,dx,dy,stage,order,hsh in ls])
                    sit_action=sit_meta['actions'].get(f'{job}:sit{d}') if sit_meta else None
                    native=a['actions']['sit'][str(d)]
                    if sit_action and len(sit_action['frames'])==len(native['rows']) and sit_action['delay']==native['ms']:
                        for i,row in enumerate(native['rows']):
                            shift=proven.get(key,{}).get((d,i))
                            if shift is None:continue
                            pos=sit_meta['poses'][sit_action['frames'][i]]
                            ls=[]
                            for idx in pos:
                                x,y,w,h,dx,dy,order,label=sit_meta['layers'][idx]
                                assert label==name and 0<=x<=sit_sheet.width-w and 0<=y<=sit_sheet.height-h
                                if not sit_sheet.crop((x,y,x+w,y+h)).getbbox():continue
                                stage=0 if order<z['body'] else 1 if order<z['head'] else 2
                                ls.append((x,y+seat_y,w,h,dx+shift[0],dy+shift[1],stage,order,''))
                            candidate=actual(sorted(ls,key=lambda v:v[7]))
                            if fit_in_tile(candidate):
                                frames[str(row*8+d)]=candidate
                                if candidate:exact[name]+=1
                    if slot=='Back' or not offsets or not all(len(r)==len(offsets[0]) for r in offsets):
                        continue
                    # Hold an actually used walk fit as the native standing
                    # profile; admit only rigid same-pixel head art with ≤1px
                    # integer variance. Empty reverse-facing poses stay empty.
                    ref=offsets[1] if len(offsets)>1 else offsets[0]
                    if not all(all(a[2:4]==b[2:4] and a[6:]==b[6:] and
                                    abs(a[4]-b[4])<=1 and abs(a[5]-b[5])<=1
                                    for a,b in zip(ref,r)) for r in offsets):continue
                    staged={}
                    for i,row in enumerate(a['actions']['sit'][str(d)]['rows']):
                        bx,by=P['ro_sprite'].anchor_of(act[16+d][i])
                        ls=[(x,y,w,h,dx+bx,dy+by,stage,order,hsh)
                            for x,y,w,h,dx,dy,stage,order,hsh in ref]
                        pose=actual(ls)
                        if not fit_in_tile(pose):break
                        staged[str(row*8+d)]=pose
                    if len(staged)==len(a['actions']['sit'][str(d)]['rows']):
                        for row,pose in staged.items():frames.setdefault(row,pose)
                        if ref:counts[(name,'sit')]+=1
                if any(frames.values()):
                    # Store only draws, not intentional invisibility blanks.
                    phases[key]={k:ls for k,ls in frames.items() if ls}
            if phases:
                if sit_sheet:
                    both=Image.new('RGBA',(max(image.width,sit_sheet.width),seat_y+sit_sheet.height))
                    both.paste(image);both.paste(sit_sheet,(0,seat_y))
                    buf=io.BytesIO();both.save(buf,format='WEBP',lossless=True);png=buf.getvalue()
                image_url=('data:image/webp;base64,' if sit_sheet else 'data:image/png;base64,')+base64.b64encode(png).decode()
                fitted[sex+':'+name]={'src':image_url,'actors':phases}

    # Reuse each identical frame draw list from the flat tables.
    unique=[];lookup={}
    for record in fitted.values():
        for frames in record['actors'].values():
            for row,ls in frames.items():
                k=tuple(map(tuple,ls))
                if k not in lookup:
                    lookup[k]=len(unique);unique.append(ls)
                frames[row]=lookup[k]
    H=run_path(str(Path(__file__).with_name('build-tavern-hair-bank.py')))
    stock={}
    for sex in 'mf':
        actor=next(a for a in actors.values() if a['sex']==sex and a['id']==0)
        sources=list(actor['source'].items())
        act=P['ro_sprite'].read_act(P['body'](cache,*sources[2]))['actions']
        parts=P['ro_sprite'].read_spr(P['body'](cache,*sources[3]))
        da,dp=P['layers'](sex,2,None,donor)
        head_tiles=[];head_sockets=[]
        for pose,start in H['POSES']:
            for face in range(8):
                max_frames=max(len(a['actions'][pose][str(face)]['rows']) for a in actors.values())
                for i in range(max_frames):
                    native=act[start+face];f=native[min(i,len(native)-1)]
                    im,x,y=P['paint'](f,*parts);hx,hy=P['ro_sprite'].anchor_of(f)
                    candidate=da[start+face];g=candidate[min(i,len(candidate)-1)]
                    donor_im,dx,dy=P['paint'](g,*dp);ax,ay=P['ro_sprite'].anchor_of(g)
                    assert (im.size,im.tobytes(),x-hx,y-hy)==(donor_im.size,donor_im.tobytes(),dx-ax,dy-ay)
                    head_tiles.append(im);head_sockets.append([x-P['ORIGIN'][0]-hx,y-P['ORIGIN'][1]-hy])
        stock[sex]={**H['atlas'](head_tiles),'attach':head_sockets}
    out={'pieces':fitted,'layers':unique,'bodyPins':{key:v['pin'] for key,v in proofs.items()},
         'stockHeads':stock}
    bank=room.with_name('tavern-accessory-bank-v2.js')
    bank.write_text('globalThis.tavernAccessoryBank='+json.dumps(out,separators=(',',':'))+';\n',
                    encoding='utf8',newline='\n')
    print(len(fitted),'sex/asset variants',len(unique),'unique frame layer lists',bank.stat().st_size,'bytes')
    for name in ['classicHat','hexGlasses','orange','sorcererCape']:
        print(name,{m:counts[(name,m)] for m in ['idle','walk','sit']}, 'exact native seat frames',exact[name])

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('body_cache',type=Path);cli.add_argument('donor_cache',type=Path)
    cli.add_argument('--prontera-grind-sitting',type=Path)
    args=cli.parse_args();main(args.body_cache,args.donor_cache,args.prontera_grind_sitting)
