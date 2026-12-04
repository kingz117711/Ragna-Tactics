"""Pack and verify the Blender batch; lossless WebP, one 4x4 atlas per cue."""
from pathlib import Path
from PIL import Image, ImageChops
import sys
mapping={
    'warg-mastery':('warg_mastery', .88, 203, 'caster'),
    'cart-tornado':('cart_tornado', 1.05, 269, 'caster'),
    'piercing-shot':('gun_piercing_shot', .72, 243, 'line'),
    'gun-dust':('gun_dust', .73, 240, 'line'),
    'mass-spiral':('rl_mass_spiral', .9, 260, 'line'),
    'anti-material':('rl_anti_material_blast', .84, 263, 'line'),
    'huuma':('nj_huuma', .98, 265, 'line'),
    'ice-spear':('nj_ice_spear', .91, 263, 'line'),
    'wind-blade':('nj_wind_blade', .9, 255, 'line'),
    'kunai-splash':('ko_kunai_splash', .86, 262, 'caster'),
}
root=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
for name,(skill,seconds,size,anchor) in mapping.items():
    atlas=Image.new('RGBA',(768,768)); active=0; prior=None
    for i in range(16):
        frame=Image.open(root/name/f'{i:02}.png')
        assert frame.size==(192,192) and frame.mode=='RGBA',name
        alpha=frame.getchannel('A'); lo,hi=alpha.getextrema()
        assert lo==0,name
        active+=int(hi>25 and alpha.getbbox() is not None)
        atlas.paste(frame,((i%4)*192,(i//4)*192))
    assert active>=8,(name,active)
    file=out/f'{name}.webp';atlas.save(file,format='WEBP',lossless=True,method=6)
    with Image.open(file) as check: assert check.size==(768,768) and check.mode=='RGBA'
    print(skill,name,seconds,size,anchor,file.stat().st_size,active)
