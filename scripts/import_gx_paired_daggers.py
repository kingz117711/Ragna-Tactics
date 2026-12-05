"""Fit the GX paired-dagger native attack to the shipped body (assets supplied separately)."""
import sys
from pathlib import Path

import import_class_sprites as pack
from PIL import Image

# Near-hand guard -> grip on native attack3 recovery, in the same body-local
# 120 x 130 reference frame. The four paired facings share body drawings.
GRIPS = {
 'm': {
  4: [(1,75,66,72,62),(0,25,62,35,54),(1,95,62,85,54),(0,45,66,48,62)],
  5: [(1,75,64,73,61),(0,26,63,35,54),(1,94,63,85,54),(0,45,64,47,61)],
  6: [(1,62,60,65,49),(0,40,53,43,49),(1,80,53,77,49),(0,58,60,55,49)],
  7: [(1,63,57,65,48),(0,42,52,44,49),(1,78,52,76,49),(0,57,57,55,48)]},
 'f': {
  4: [(1,44,77,56,74),(1,75,51,72,51),(0,44,51,49,51),(0,75,77,64,74)],
  5: [(1,41,76,56,74),(1,74,52,72,51),(0,46,52,49,51),(0,78,76,64,74)],
  6: [(0,20,74,28,66),(0,25,42,34,42),(0,94,42,86,42),(0,99,74,92,66)],
  7: [(0,25,74,29,66),(0,27,43,35,42),(0,92,43,85,42),(0,94,74,91,66)]}}
FAR_M6 = [(50,28,45,25),(87,40,81,38),(33,40,39,38),(70,28,75,25)]
SIZE, ORIGIN = (120,130), (60,100)

def parts(im):
    a = im.getchannel('A')
    box=a.getbbox()
    rem = {(x,y) for y in range(box[1],box[3]) for x in range(box[0],box[2]) if a.getpixel((x,y))} if box else set()
    out=[]
    while rem:
        points=[rem.pop()]
        for x,y in points:
            for dx,dy in ((x+u,y+v) for u in (-1,0,1) for v in (-1,0,1)):
                if (dx,dy) in rem:
                    rem.remove((dx,dy))
                    points.append((dx,dy))
        out.append(points)
    return sorted(out,key=min)

def read(stem):
    return pack.ro_sprite.read_act(stem.with_suffix('.act').read_bytes()),pack.ro_sprite.read_spr(stem.with_suffix('.spr').read_bytes())

def render(body,weapon,sex,direction,frame,bb,wb):
    stock = pack.ro_sprite.paint(wb,*weapon[1],SIZE,ORIGIN)
    base = pack.ro_sprite.paint(bb,*body[1],SIZE,ORIGIN)
    bits = parts(stock)
    art = [Image.new('RGBA',SIZE),Image.new('RGBA',SIZE)]
    guide = GRIPS[sex].get(frame)
    near = guide[direction//2] if guide else None
    for i,points in enumerate(bits):
        dx=dy=0
        # Not every pose exposes both blades. No invented head-attached or
        # mirrored dagger if the native ACT omits or occludes one.
        behind = direction in (2,3,4,5)
        fit = None
        if near and i==near[0]:
            fit=near[1:]
            behind=False
        elif near:
            if sex=='f' and frame in (4,5) and direction in (0,1,6,7):
                continue
            behind=True
            if sex=='m' and frame==6:
                fit=FAR_M6[direction//2]
                behind=direction in (0,1,6,7)
        if fit:
            gx,gy,x,y=fit
            assert min((u-gx)**2+(v-gy)**2 for u,v in points)<=9
            assert any(base.getpixel((x+u,y+v))[3] for u in (-2,-1,0,1,2) for v in (-2,-1,0,1,2))
            dx,dy=x-gx,y-gy
        for x,y in points:
            if 0<=x+dx<SIZE[0] and 0<=y+dy<SIZE[1]:
                art[not behind].putpixel((x+dx,y+dy),stock.getpixel((x,y)))
    return art

def main(sources):
    banner='길로틴크로스'
    files,entries = {},{}
    index=pack.read_json(pack.INDEX)
    manifest=pack.read_json(pack.MANIFEST)
    source_hashes={}
    for sex,mark in [('m','남'),('f','여')]:
        bs,ws=sources/f'body_{mark}',sources/f'{banner}_{mark}_단검_단검'
        body,weapon=read(bs),read(ws)
        a = pack.Atlas()
        actions = {}
        br=index['classWardrobe'][f'base-4059-{sex}']
        shipped=pack.read_json(pack.OUT/br['meta'])['actions']
        for stem in (bs,ws):
            for ext in ('.act','.spr'):
                p=stem.with_suffix(ext)
                source_hashes[f'{sex}-{stem.name}{ext}']=pack.digest(p.read_bytes())
        for direction in range(8):
            act=88+direction
            bf,wf=body[0]['actions'][act],weapon[0]['actions'][act]
            route=f'aimed{direction}'
            delay=int(round(body[0]['delays'][act]*25)) or 100
            assert len(bf)==len(wf)==len(shipped[route]['frames'])
            assert delay==shipped[route]['delay']
            rows=[]
            for i,(bb,wb) in enumerate(zip(bf,wf)):
                layers=[]
                for t,im in enumerate(render(body,weapon,sex,direction,i,bb,wb)):
                    box=im.getbbox()
                    if box:
                        x,y=box[:2]
                        layers.append((a.add(im.crop(box)),x-ORIGIN[0]+pack.ORIGIN[0],y-ORIGIN[1]+pack.ORIGIN[1],(5000,24000)[t],'weapon'))
                rows.append(layers)
            actions[route]={'delay':delay,'frames':rows}
        meta,sheet=pack.finish(a,actions)
        meta['headBaked']=False
        entries[f'weapon-4059-{sex}-pairedDagger']=pack.add_record(files,meta,pack.png(sheet))
    for name,b in files.items():
        (pack.OUT/name).write_bytes(b)
    index['classWardrobe'].update(entries)
    pack.INDEX.write_bytes(pack.dump(index))
    manifest['gxPairedDaggerSourceSha256']=source_hashes
    for entry in entries.values():
        for attr in ('meta','image'):
            manifest['outputs'][entry[attr]]=pack.digest(files[entry[attr]])
    manifest['index'].update({k:{'meta':v['meta'],'image':v['image']} for k,v in entries.items()})
    import json
    pack.MANIFEST.write_bytes((json.dumps(manifest,ensure_ascii=True,indent=1)+'\n').encode('utf-8'))
    print('Paired dagger bytes:',sum(map(len,files.values())))

if __name__=='__main__':
    main(Path(sys.argv[1]))
