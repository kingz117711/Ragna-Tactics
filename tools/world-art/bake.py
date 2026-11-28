"""Make composition studies in artifacts/world-blockouts from the authored plans. Run from the repository root.
Requires Python 3, Pillow, NumPy and the same Node version used by the game.
"""
import json
import math
import random
import subprocess
import zlib
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path('public/assets/world-art')
BLOCKOUT = Path('artifacts/world-blockouts')
BLOCKOUT.mkdir(parents=True, exist_ok=True)
PROPS = json.loads((ROOT / 'props.json').read_text())
N = 1344
CELLS = 49
DIRECTIONS = Path(__file__).with_name('art-direction.txt')
catalog = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import {MAPS} from './src/data.js';import {ATLAS_REGIONS} from './src/atlas.js';console.log(JSON.stringify(ATLAS_REGIONS.flatMap(r=>r.destinations.map(d=>({...d,region:r.name,sim:MAPS[d.id]})))))"], encoding='utf-8'))
SIZES = dict(flower=28, fern=42, sign=54, crate=60, valve=60, brazier=68, oak=146,
             pine=136, willow=146, bamboo=150, palm=135, ice=82, basalt=65, obelisk=92,
             birch=136, coral=80, tank=105, arch=102, mound=84, gears=86)
BUILDINGS = {'sunken-ship','prontera-culvert','rachel-sanctuary','biolabs-2f','biolabs-3f',
             'pyramid-dungeon','clock-tower','sphinx','thanatos-tower','glast-heim'}
MATERIALS = {p.stem: Image.open(p).convert('RGB') for p in sorted((ROOT/'materials').glob('*.webp'))}

def smooth(points):
    for _ in range(2):
        out = [points[0]]
        for a,b in zip(points, points[1:]):
            out.extend([[round(x * t + y * (1-t), 3) for x,y in zip(a,b)] for t in (.75,.25)])
        points = out + [points[-1]]
    return points

def distance(x,y,lines):
    d = np.full(np.broadcast_shapes(np.shape(x),np.shape(y)),1e4,dtype=np.float32)
    for line in lines:
        for (ax,ay),(bx,by) in zip(line,line[1:]):
            dx,dy = bx-ax,by-ay
            t = np.clip(((x-ax)*dx+(y-ay)*dy)/max(.001,dx*dx+dy*dy),0,1)
            d = np.minimum(d,(x-ax-t*dx)**2+(y-ay-t*dy)**2)
    return np.sqrt(d)

def saturate(v): return np.clip(v,0,1)
def ramp(v):
    t = saturate(v)
    return t*t*(3-2*t)

def bilinear(grid,x,y):
    x=np.clip(x,0,grid.shape[1]-1.001); y=np.clip(y,0,grid.shape[0]-1.001)
    ix=x.astype(int); iy=y.astype(int); fx=x-ix; fy=y-iy
    return ((grid[iy,ix]*(1-fx)+grid[iy,ix+1]*fx)*(1-fy)
            +(grid[iy+1,ix]*(1-fx)+grid[iy+1,ix+1]*fx)*fy)

def material(name,span,seed):
    # Mirrored samples join continuously. Two rotated scales and macro masks break repetition.
    image=MATERIALS[name]
    indices=np.arange(N)
    def tile(size,turn,dx,dy):
        swatch=np.asarray(image.rotate(turn).resize((size,size),Image.Resampling.LANCZOS))
        def fold(n):
            n=n%(2*size)
            return np.minimum(n,2*size-n-1)
        return swatch[fold(indices+dy)[:,None],fold(indices+dx)[None,:]]
    return Image.blend(Image.fromarray(tile(span,0,seed%149,seed%227)),
                       Image.fromarray(tile(int(span*1.61),90,seed%119,seed%87)),.29)

def mask(values):
    return Image.fromarray((saturate(values)*255).astype('uint8'))

def bake(spec, data):
    key,recipe,route,feature,markers,scatter,patches,pockets = spec
    base,road,band,accent=recipe.split()
    sim=data.get('sim',{})
    bounds=sim.get('bounds',{'x':38,'y':32})
    bx,by=bounds['x'],bounds['y']
    ex,ey=bx+9,by+9
    seed=zlib.crc32(key.encode()); rng=random.Random(seed); noise=np.random.default_rng(seed)
    def world(token):
        return [round((int(token[0])/4-1)*bx*.92,2),round((int(token[1])/4-1)*by*.92,2)]
    def lines(text):
        return [[world(t) for t in branch.split()] for branch in text.split('/')]
    roads=sim.get('road') or lines(route)
    if key not in BUILDINGS: roads=[smooth(line) for line in roads]
    streams=lines(feature)
    if key not in BUILDINGS: streams=[smooth(line) for line in streams]
    centers=[world(t) for t in patches.split()]
    wet=band=='water'
    lake=streams[0][len(streams[0])//2]
    def bank(x,y):
        channel=distance(x,y,streams)-(1.05 if key in BUILDINGS else 1.65)
        if wet and key not in BUILDINGS:
            pool=(np.sqrt(((x-lake[0])/6.5)**2+((y-lake[1])/4.1)**2)-1)*4.1
            channel=np.minimum(channel,pool)
        return channel
    # Height is projected vertical pixels at world zoom 1. The grid is also sampled by the live camera.
    def field(n):
        return np.linspace(-ex,ex,n,dtype='f')[None,:],np.linspace(-ey,ey,n,dtype='f')[:,None]
    hx,hy=field(CELLS)
    height=np.zeros((CELLS,CELLS),dtype='f')
    for cx,cy in centers[::2]:
        height+=(7 if key in BUILDINGS else 34)*np.exp(-((hx-cx)/9.5)**2-((hy-cy)/8.3)**2)
    if wet:
        shore=ramp((bank(hx,hy)+.5)/5.6)
        height=(height+15)*shore-10
    height=np.round(height,1)
    def sample_height(x,y):
        return bilinear(height,(x+ex)/(2*ex)*(CELLS-1),(y+ey)/(2*ey)*(CELLS-1))
    x,y=field(N)
    def variation(cells):
        small=Image.fromarray(noise.integers(15,241,(cells,cells),dtype='uint8'))
        return np.asarray(small.resize((N,N),Image.Resampling.BICUBIC),dtype='f')/255
    macro=variation(8); mid=variation(24); fine=variation(95)
    jitter=(mid-.5)*1.25+(fine-.5)*.48
    rd=distance(x,y,roads)+jitter*.65
    shore=bank(x,y)+jitter*.6
    if key.startswith('biolabs'): base,road,accent='metal','stone','brick'
    if key in ('pyramid-dungeon','sphinx','rachel-sanctuary'): road='sandstone'
    if key=='prontera-culvert': base='brick'
    floor=material(base,180,seed)
    def blend(name,amount,span=175):
        nonlocal floor
        floor=Image.composite(material(name,span,seed),floor,mask(amount))
    blend(accent,ramp((macro*.66+mid*.34-.34)*2.8)*.69,235)
    if base in ('grass','moss'):
        blend('lush',ramp((.6-macro)*2.8)*.75)
        blend('olive',ramp((mid-.36)*2.3)*.67)
        blend('straw',ramp((macro-.49)*3.4)*.65)
        blend('clover',ramp((mid*.64+fine*.36-.53)*4)*.72,143)
        blend('worn',ramp((3.1-rd)/2.5)*.93)
    if base=='sand':
        blend('clay',ramp((macro-.46)*2.7)*.56)
        blend('gravel',ramp((mid-.52)*3.4)*.4)
    if wet:
        blend('mud',ramp((2.3-shore)/2.5)*.84)
        blend('shallows',ramp((.55-shore)/1.15))
        blend('water',ramp((-.42-shore)/1.25)*.77)
        blend('deep',ramp((-1.1-shore)/1.45)*.9)
    else:
        blend(band,ramp((.65-shore)/1.25)*.93)
    # At water crossings the path becomes a planked causeway.
    width=1.65 if key in BUILDINGS else 1.4
    blend(road,ramp((width+.6-rd)/1.08))
    if wet: blend('plank',ramp((width+.18-rd)/.4)*ramp((1.25-shore)/.7),135)
    elevation=sample_height(x,y)
    gy,gx=np.gradient(elevation,2*ey/(N-1),2*ex/(N-1))
    lighting=np.clip(1+(gx*.034+gy*.044)+(macro-.5)*.105,.72,1.23)
    floor=np.asarray(floor,dtype='f')*lighting[:,:,None]
    fade=ramp(np.minimum(ex-np.abs(x),ey-np.abs(y))/5.5)
    floor=Image.fromarray(np.uint8(np.clip(floor,0,255))).convert('RGBA')
    floor.putalpha(mask(fade))
    halfw=(ex+ey)*22; halfh=(ex+ey)*11+45
    width=2560; scale=width/(2*halfw); out_h=round(halfh*2*scale)
    # Inverse-map the height-displaced diamond; same fixed-point inverse as the runtime.
    sx=(np.arange(width,dtype='f')[None,:]+.5)/scale-halfw
    sy=(np.arange(out_h,dtype='f')[:,None]+.5)/scale-halfh
    flat=sy
    for _ in range(5):
        wx=(sx/22+flat/11)/2; wy=(flat/11-sx/22)/2
        flat=sy+sample_height(wx,wy)
    ix=np.rint((wx+ex)/(2*ex)*(N-1)).astype(int); iy=np.rint((wy+ey)/(2*ey)*(N-1)).astype(int)
    projected=np.asarray(floor)[np.clip(iy,0,N-1),np.clip(ix,0,N-1)].copy()
    projected[(ix<0)|(ix>=N)|(iy<0)|(iy>=N)]=0
    ground=Image.fromarray(projected); directory=BLOCKOUT/key; directory.mkdir(exist_ok=True)
    ground.resize((768,round(out_h*768/width)),Image.Resampling.LANCZOS).save(directory/'overview.webp',quality=85)
    # Single high-detail plate per field, asynchronously decoded only for the viewed field.
    ground.save(directory/'ground.webp',quality=88,method=4)
    props=[]; landmarks=[]
    def prop(id,point,size):
        props.append(dict(id=id,x=round(point[0],2),y=round(point[1],2),height=round(size,1)))
    for text in markers.split(';'):
        id,pos,label=text.strip().split(' ',2); point=world(pos)
        if key=='meadow' and id=='cottage': point=[-37,27]
        landmarks.append(dict(name=label,prop=id,x=point[0],y=point[1]))
        prop(id,point,168 if id not in ('well','valve','brazier','crate','minecart','bridge') else 86)
    for cx,cy in centers:
        species=scatter.split()
        for j in range(13):
            px=cx+rng.uniform(-4.5,4.5); py=cy+rng.uniform(-3.5,3.5)
            if abs(px)>ex-2 or abs(py)>ey-2 or distance(px,py,roads)<2.3:continue
            if wet and bank(px,py)<.1 and key not in ('byalan-dungeon','abyss-lake'):continue
            if any(math.hypot(px-p['x'],py-p['y'])<1.8 for p in props):continue
            id=species[j%len(species)]
            prop(id,[px,py],SIZES.get(id,100)*rng.uniform(.56,.96))
    if base in ('moss','grass'):
        for _ in range(110):
            px,py=rng.uniform(-bx,bx),rng.uniform(-by,by)
            if distance(px,py,roads)>1.6 and (not wet or bank(px,py)>.7):
                prop(rng.choice(['flower','fern']),[px,py],rng.uniform(11,26))
    props.sort(key=lambda p:p['x']+p['y'])
    entry=sim.get('deploy') or dict(zip(('x','y'),roads[0][0]))
    hunts=sim.get('zones') or [dict(label=name.strip(),x=p[0],y=p[1],r=5) for name,p in zip(pockets.split(';'),[roads[0][len(roads[0])//2],roads[0][-1]])]
    layout=dict(version=1,id=key,name=data['name'],region=data['region'],levels=[data['min'],data['max']],
                bounds=bounds,entry=entry,exit=dict(zip(('x','y'),roads[0][-1])),routes=roads,feature=dict(material=band,lines=streams),
                hunts=hunts,landmarks=landmarks,props=props,rect=[-halfw,-halfh,2*halfw,2*halfh],
                relief=dict(nx=CELLS,ny=CELLS,extent=[ex,ey],tenths=np.rint(height*10).astype(int).flatten().tolist()))
    (directory/'layout.json').write_text(json.dumps(layout,separators=(',',':'))+'\n')
    preview=ground.resize((1100,round(out_h*1100/width)),Image.Resampling.LANCZOS)
    ratio=1100/(2*halfw)
    for p in props:
        px,py=p['x'],p['y']
        u=((px-py)*22+halfw)*ratio; v=((px+py)*11-float(sample_height(np.array(px),np.array(py)))+halfh)*ratio
        rec=PROPS[p['id']]; h=max(2,round(p['height']*ratio)); w=max(2,round(h*rec['width']/rec['height']))
        with Image.open(ROOT/'props'/(p['id']+'.webp')) as sprite:
            preview.alpha_composite(sprite.convert('RGBA').resize((w,h),Image.Resampling.LANCZOS),(round(u-w*.5),round(v-h*.94)))
    preview.save(directory/'preview.webp',quality=89)
    return dict(id=key,name=data['name'],region=data['region'],levels=layout['levels'],props=len(props))

if __name__=='__main__':
    source={row.split('|')[0]:row.split('|') for row in DIRECTIONS.read_text().splitlines() if row and not row.startswith('#')}
    assert set(source)=={d['id'] for d in catalog}
    summaries=[]
    for data in catalog:
        print(data['id'],flush=True); summaries.append(bake(source[data['id']],data))
    (BLOCKOUT/'catalog.json').write_text(json.dumps(summaries,indent=2)+'\n')
