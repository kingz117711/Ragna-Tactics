"""Pack and verify transparent row-major Blender sprites. Use Python with Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw
import hashlib, json, sys
src=Path(sys.argv[1] if len(sys.argv)>1 else 'frames')
out=Path(sys.argv[2] if len(sys.argv)>2 else 'sheets');out.mkdir(exist_ok=True,parents=True)
info={
'wl_summon_fire_ball':('Summon Fire Ball','caster',117,.82),
'wl_summon_water_ball':('Summon Water Ball','caster',117,.82),
'wl_summon_lightning_ball':('Summon Lightning Ball','caster',117,.82),
'wl_summon_stone':('Summon Stone','caster',117,.82),
'wl_hell_inferno':('Hell Inferno','target',150,.95),
'wl_earth_strain':('Earth Strain','directional-center',231,1.06),
'rg_shield_press':('Shield Press','target',125,.65),
'boost_knuckle':('Boost Knuckle','directional-center',191,.72),
'flame_launcher':('Flame Launcher','directional-center',192,.83),
'cold_slower':('Cold Slower','directional-center',192,.88),
'mado_repair':('Repair','caster',133,.94),
}
contact=Image.new('RGB',(3*216,4*226),'#192633')
d=ImageDraw.Draw(contact)
manifest={}
for index,(id,(name,stage,size,duration)) in enumerate(info.items()):
    paths=sorted((src/id).glob('*.png'))
    assert len(paths)==16,(id,len(paths))
    frames=[Image.open(p).convert('RGBA') for p in paths]
    board=Image.new('RGBA',(768,768))
    bboxes=[]
    for i,frame in enumerate(frames):
        assert frame.size==(192,192)
        alpha=frame.getchannel('A')
        b=alpha.point(lambda x:255 if x>=14 else 0).getbbox()
        assert b,(id,i)
        bboxes.append(b)
        board.paste(frame,((i%4)*192,(i//4)*192))
    p=out/(id+'.webp')
    board.save(p,lossless=True,method=6,exact=True)
    loaded=Image.open(p).convert('RGBA')
    assert loaded.size==(768,768) and loaded.tobytes()==board.tobytes(),id
    u=(min(b[0] for b in bboxes),min(b[1] for b in bboxes),max(b[2] for b in bboxes),max(b[3] for b in bboxes))
    print(f'{id:25s} {u} {p.stat().st_size:7d}')
    if not (u[0]>0 and u[1]>0 and u[2]<192 and u[3]<192):print('   EDGE CONTACT')
    x=(index%3)*216;y=(index//3)*226
    midpoint=frames[7]
    contact.paste(midpoint,(x+12,y+8),midpoint)
    d.text((x+12,y+200),name,fill='#e2eeff')
    manifest[id]={'name':name,'file':p.name,'stage':stage,'size':size,'duration':duration,
        'columns':4,'rows':4,'frames':16,'tileSize':192,'anchorX':96,'anchorY':109,'sizeBytes':p.stat().st_size,
        'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
contact.save('contact.png')
