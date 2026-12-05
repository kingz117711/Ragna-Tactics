"""Build the fixed native Tavern accessory bank from pinned Wardrobe sheets.

Idle/walk use the exact existing native Wardrobe poses. Seated head slots
reuse a directional rigid head fit only if the pixels and layer depth match
every real walking frame and the held idle frame within one integer pixel.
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

def main(cache, donor):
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

    def read(rec,which,kind):
        path=folder/rec[which]
        raw=path.read_bytes()
        assert len(raw)==rec[which+'Bytes'] and sha(raw)==rec[which+'Sha256'],kind
        return raw
    body_sources={}
    for key,proof in proofs.items():
        actor=actors[key]
        assert actor['sha256']==proof['pin'],key
        body_sources[key]=P['ro_sprite'].read_act(P['body'](cache,*next(iter(actor['source'].items()))))['actions']

    fitted={}; counts=Counter()
    for name,slot in allowed.items():
        for sex in 'mf':
            kind=f'piece-{name}-{sex}'
            rec=models.get(kind)
            if not rec:continue
            meta=json.loads(read(rec,'meta',kind))
            png=read(rec,'image',kind)
            image=Image.open(io.BytesIO(png)).convert('RGBA')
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
                        frames.update(staged)
                        if ref:counts[(name,'sit')]+=1
                if any(frames.values()):
                    # Store only draws, not intentional invisibility blanks.
                    phases[key]={k:ls for k,ls in frames.items() if ls}
            if phases:
                image_url='data:image/png;base64,'+base64.b64encode(png).decode()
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
    bank=room.with_name('tavern-accessory-bank-v1.js')
    bank.write_text('globalThis.tavernAccessoryBank='+json.dumps(out,separators=(',',':'))+';\n',
                    encoding='utf8',newline='\n')
    print(len(fitted),'sex/asset variants',len(unique),'unique frame layer lists',bank.stat().st_size,'bytes')
    for name in ['classicHat','hexGlasses','orange','sorcererCape']:
        print(name,{m:counts[(name,m)] for m in ['idle','walk','sit']})

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('body_cache',type=Path);cli.add_argument('donor_cache',type=Path)
    args=cli.parse_args();main(args.body_cache,args.donor_cache)
