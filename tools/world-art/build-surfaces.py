"""Build editable field recipes and world-UV blend masks. No finished scene images are inputs."""
import json
import math
import random
import zlib
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'public/assets/world-art'
DESIGN = Path(__file__).parent
POLYGONS = json.loads((DESIGN/'dungeon-walkways.json').read_text())
REGISTRATION = json.loads((DESIGN/'registration.json').read_text())
SIZES = dict(oak=304, willow=270, pine=295, bamboo=208, palm=248, birch=230,
             flower=23, fern=39, crate=60, sign=64, coral=87, arch=146, ice=91,
             grate=52, valve=82, basalt=75, brazier=76, mound=89, obelisk=122,
             gears=81, longhouse=175, minecart=68, skullgate=135)
SCAN = dict(dirt='forest_floor', mud='brown_mud', stone='mossy_cobblestone',
            moss='aerial_grass_rock', gravel='forest_ground_04', sand='coast_sand_01')

def ramp(x):
    t=np.clip(x,0,1)
    return t*t*(3-2*t)

def distance(x,y,lines):
    result=np.full_like(x,1.e5)
    for line in lines:
        for (ax,ay),(bx,by) in zip(line,line[1:]):
            dx,dy=bx-ax,by-ay
            t=np.clip(((x-ax)*dx+(y-ay)*dy)/max(.001,dx*dx+dy*dy),0,1)
            result=np.minimum(result,(x-ax-t*dx)**2+(y-ay-t*dy)**2)
    return np.sqrt(result)

def polygon_mask(u,v,polygons):
    union=np.zeros_like(u,dtype=bool)
    for polygon in polygons:
        inside=np.zeros_like(union)
        for (ax,ay),(bx,by) in zip(polygon,polygon[1:]+polygon[:1]):
            if ay!=by: inside ^= ((ay>v)!=(by>v)) & (u < (bx-ax)*(v-ay)/(by-ay)+ax)
        union |= inside
    return union

def build(row):
    key,recipe,_,feature,_,scatter,clusters,_=row.split('|')
    path=ART/key
    layout=json.loads((path/'layout.json').read_text())
    base,road,band,accent=recipe.split()
    bx,by=layout['bounds'].values()
    def world(t): return ((int(t[0])/4-1)*bx*.92,(int(t[1])/4-1)*by*.92)
    # Extend the original height samples on their native lattice. The outer
    # districts have their own topography and blend map in the same units as
    # the hunting floor. No texture row is extruded to fill the overview.
    core=layout['relief']; ex,ey=core['extent']; nx,ny=core['nx'],core['ny']
    pad_x,pad_y=round((nx-1)*.39),round((ny-1)*.39)
    dx,dy=2*ex/(nx-1),2*ey/(ny-1)
    ex+=dx*pad_x; ey+=dy*pad_y
    gx,gy=np.meshgrid(np.linspace(-ex,ex,nx+2*pad_x),np.linspace(-ey,ey,ny+2*pad_y))
    edge_dist=np.hypot(np.maximum(abs(gx)-core['extent'][0],0),np.maximum(abs(gy)-core['extent'][1],0))
    transition=ramp(edge_dist/12)
    phase=(zlib.crc32(key.encode())%71)*.38
    ridge=(.5+.5*np.sin(gx*.103+np.sin(gy*.113+phase)*1.8+phase))**2
    outer=90+ridge*300+120*np.cos(gy*.109+gx*.04+phase)
    heights=np.pad(np.array(core['tenths']).reshape(ny,nx),((pad_y,pad_y),(pad_x,pad_x)),mode='edge')
    layout['relief']={**core,'extent':[ex,ey],'nx':gx.shape[1],'ny':gy.shape[0],
                     'tenths':np.rint(heights*(1-transition)+outer*transition).astype(int).flatten().tolist()}
    n=448
    x,y=np.meshgrid(np.linspace(-ex,ex,n),np.linspace(-ey,ey,n))
    left,top,w,h=layout['rect']
    u,v=((x-y)*22-left)/w*100,((x+y)*11-top)/h*100
    seed=zlib.crc32(key.encode()); rng=random.Random(seed)
    def noise(size):
        vals=bytes(rng.randrange(256) for _ in range(size*size))
        return np.asarray(Image.frombytes('L',(size,size),vals).resize((n,n),Image.Resampling.BICUBIC),dtype=float)/255
    macro,grain=noise(12),noise(47)
    routes=list(layout['routes'])
    regional=key not in {'meadow','forest','arena','payon','morroc','lair',*POLYGONS}
    # Join the authored entry and hunting clearings to their nearest road segment.
    # The same continuous footprint determines both visible crossings and traversal.
    if regional:
        for point in [layout['entry'],*layout['hunts']]:
            p=np.array([point['x'],point['y']])
            candidates=[]
            for line in layout['routes']:
                for a,b in zip(line,line[1:]):
                    a=np.array(a); delta=np.array(b)-a
                    candidates.append(a+delta*np.clip(np.dot(p-a,delta)/max(.001,np.dot(delta,delta)),0,1))
            near=min(candidates,key=lambda q:np.linalg.norm(q-p))
            routes.append([p,near])
    dist=distance(x,y,routes)
    path_weight=ramp((2.05-dist+(grain-.5)*.94+(macro-.5)*.8)/1.12)
    feature_lines=[[world(t) for t in branch.split()] for branch in feature.split('/')]
    band_weight=ramp((2.15-distance(x,y,feature_lines)+(grain-.5)*.7)/1.4)
    if band=='water':
        pools=REGISTRATION.get(key,{}).get('pools',[])
        if pools:
            band_weight=np.zeros_like(x)
            for cx,cy,rx,ry in pools:
                radius=np.hypot((u-cx)/rx,(v-cy)/ry)+.11*np.sin(u*.52+v*.37)+.07*np.sin(v*.83)
                band_weight=np.maximum(band_weight,ramp((1.25-radius+(grain-.5)*.07)/.54))
    if key in POLYGONS:
        relief=layout['relief']
        heights=Image.fromarray(np.array(relief['tenths'],dtype='float32').reshape(relief['ny'],relief['nx'])/10)
        heights=np.asarray(heights.resize((n,n),Image.Resampling.BILINEAR))
        floor=polygon_mask(u,v-heights/h*100,POLYGONS[key])
        # Soften the edge across the bank but keep the walkable centre of each corridor.
        edge=Image.fromarray(np.uint8(floor)*255).filter(ImageFilter.GaussianBlur(3.1))
        band_weight=1-np.asarray(edge,dtype=float)/255
        path_weight*=floor
    if base=='water':
        base='sand'
        band='water'
        band_weight=ramp((dist-2.2+(macro-.5)*2)/2.6)
    kind='water' if band=='water' else 'lava' if band=='lava' else 'dry'
    path_weight*=1-band_weight if key in POLYGONS else 1
    greens=base in ('grass','moss')
    layers=[('grass' if greens else SCAN.get(base,base)),
            ('forrest_ground_01' if greens else SCAN.get(accent,accent)),
            ('lush' if greens else ('rocky_terrain_02' if base=='basalt' else 'gravel')),
            SCAN.get(road,road),('mud' if kind=='water' else 'brown_mud'),
            ('water' if kind=='water' else SCAN.get(band,band))]
    if key=='prontera-culvert': layers[:3]=['mossy_cobblestone','stone','brick']
    if key=='mjolnir-dead-pit': layers[:3]=['basalt','rocky_terrain_02','gravel']
    mode={'byalan-dungeon':'reef','mjolnir-dead-pit':'mine','prontera-culvert':'sluice'}.get(key,'field')
    if mode=='reef':
        # This entire dungeon is submerged. The old navigation edge follows a reef
        # shelf; diffuse sand and caustics continue over it on both sides.
        kind='reef'
        shelf=np.asarray(Image.fromarray(np.uint8(255*band_weight)).filter(ImageFilter.GaussianBlur(8.5)),dtype=float)/255
        shelf=ramp(.58*shelf+.42*macro)
        sandbar=.5+.5*np.sin(.126*x+.087*y+2*np.sin(.081*y)+macro*2)
        band_weight=ramp(.49*shelf+.30*macro+.21*sandbar)
        layers=['coast_sand_01','sand','gravel','coast_sand_01','coast_sand_01','rocky_terrain_02']
        path_weight*=.25
    if mode=='mine':
        layers=['rocky_terrain_02','gravel','basalt','brown_mud','basalt','rocky_terrain_02']
        broad=np.asarray(Image.fromarray(np.uint8(255*band_weight)).filter(ImageFilter.GaussianBlur(9)),dtype=float)/255
        band_weight=ramp(.72*broad+.28*macro)
    if mode=='sluice':
        layers=['mossy_cobblestone','stone','mossy_cobblestone','plank','mossy_cobblestone','water']
    temples={'pyramid-dungeon','sphinx','rachel-sanctuary','geffen-dungeon','thanatos-tower','glast-heim'}
    workshops={'clock-tower','biolabs-2f','biolabs-3f'}
    if key in temples:
        mode='hall'
        layers[0]='sandstone' if key in ('pyramid-dungeon','sphinx','rachel-sanctuary') else 'mossy_cobblestone'
        greens=False
        layers[2]='stone'
    if key in workshops:
        mode='works'
        layers[0]='plank' if key=='clock-tower' else 'metal'
        layers[1]='stone'
    if key in ('morroc','lair','ant-hell'):
        mode='dunes'
        layers[:3]=['sand','coast_sand_01','sandstone']
    if key in ('sunken-ship','abyss-lake'):
        # Wide deck sections and islands surround hunt areas. Their playable
        # approaches stay connected by the authored bridges.
        dry=1-band_weight
        for j,q in enumerate([layout['entry'],*layout['hunts']]):
            px,py=q['x'],q['y']
            dx,dy=x-px,y-py
            if key=='sunken-ship':
                u0=.87*dx+.49*dy; v0=-.49*dx+.87*dy
                radius=(abs(u0/(10+j*1.9))**2.6+abs(v0/(4.6+j*.45))**2.6)**(1/2.6)
            else:radius=np.hypot(dx/(6.2+j*1.8),dy/(5+j*1.25))+(macro-.5)*.32
            dry=np.maximum(dry,ramp((1.2-radius)/.4))
        band_weight=1-dry
        if key=='sunken-ship':layers[:3]=['plank','plank','brown_mud']
        else:layers[:3]=['grass','moss','coast_sand_01']
    if regional:
        clearance=dist-2.4
        for point in [layout['entry'],*layout['hunts']]:
            clearance=np.minimum(clearance,np.hypot(x-point['x'],y-point['y'])-point.get('r',3)-1.5)
        if kind in ('water','lava'):
            band_weight*=ramp((clearance+.65)/1.35)
    variant=np.clip(.55*macro+.45*grain,0,1)
    mask=np.uint8(np.stack([path_weight,band_weight,variant],axis=-1)*255)

    def sample(a,px,py):
        return a[round(np.clip((py/ey+1)*.5,0,1)*(n-1)),round(np.clip((px/ex+1)*.5,0,1)*(n-1))]
    props=[]
    def put(id,px,py,height,flip=False):
        props.append(dict(id=id,x=round(px,2),y=round(py,2),height=round(height,1),flip=flip))
    for mark in layout['landmarks']:
        put(mark['prop'],mark['x'],mark['y'],rng.uniform(205,285) if mark['prop']!='well' else 102)
    for p in layout['props']: put(p['id'],p['x'],p['y'],p['height'])
    families=[id for id in scatter.split() if id not in ('sign','longhouse','sluice','obelisk','skullgate','minecart','arch','valve','grate')]
    if not families: families=['crate','fern']
    tree_ids={'oak','pine','willow','palm','birch','bamboo'}
    structures=[]
    def structure(kind,px,py,angle,length):
        structures.append(dict(kind=kind,x=round(px,2),y=round(py,2),angle=round(angle,3),length=round(length,2),seed=rng.randrange(65535)))
    # Low fences leave breaks at intersections and keep camps visible.
    # Procedural rails, sleepers and kerbs share the road tangent and field elevation.
    for k,line in enumerate(layout['routes']):
        carry=0.
        for (ax,ay),(bx2,by2) in zip(line,line[1:]):
            dx,dy=bx2-ax,by2-ay
            length=math.hypot(dx,dy)
            if length<.001: continue
            angle=math.atan2(dy,dx)
            interval=1.65 if key=='mjolnir-dead-pit' else 3.35
            t=carry
            while t<length:
                px,py=ax+dx*t/length,ay+dy*t/length
                if key=='mjolnir-dead-pit' and sample(band_weight,px,py)<.4:
                    structure('track',px,py,angle,interval+.05)
                elif key=='prontera-culvert' and sample(band_weight,px,py)<.35 and rng.random()<.80:
                    structure('parapet',px-dy/length*2.3,py+dx/length*2.3,angle,interval-.12)
                elif greens and k==0 and 1.3<abs(px/9)%3<2.45:
                    structure('fence',px-dy/length*2.9,py+dx/length*2.9,angle,interval+.07)
                t+=interval
            carry=t-length
    for _ in range(430):
        px,py=rng.uniform(-ex,ex),rng.uniform(-ey,ey)
        wetness=sample(band_weight,px,py)
        if sample(path_weight,px,py)>.2: continue
        if (.12<wetness<.66 or (rng.random()<.11 and sample(variant,px,py)>.41)):
            for j in range(rng.randint(2,5)):
                structure('boulder',px+rng.gauss(0,.6),py+rng.gauss(0,.5),rng.random()*6.28,rng.uniform(.28,1.36)*(1.65 if j==0 else 1))
    for landmark in layout['landmarks']:
        if landmark['prop']=='cottage':
            put('cart',landmark['x']+3.3,landmark['y']-1.7,114)
            put('crate',landmark['x']+3.1,landmark['y']+1.3,48)
    for token in clusters.split():
        cx,cy=world(token)
        for j in range(19):
            px,py=cx+rng.gauss(0,4.5),cy+rng.gauss(0,4.)
            if abs(px)>ex or abs(py)>ey: continue
            id=rng.choice(families)
            if id in tree_ids and (j>9 or sample(path_weight,px,py)>.06): continue
            height=SIZES.get(id,110)*rng.uniform(.59,1.16)
            if sample(path_weight,px,py)>.26 or sample(band_weight,px,py)>.5: continue
            if height>80 and any(math.hypot(p['x']-px,p['y']-py)<4.8 for p in props if p['height']>80): continue
            if height>80 and any(math.hypot(k['x']-px,k['y']-py)<8 for k in [layout['entry'],*layout['hunts']]): continue
            put(id,px,py,height,rng.random()<.48)
    if greens:
        # Small vegetation follows the meadow edges. Keep open space around unit feet.
        for _ in range(210):
            px,py=rng.uniform(-ex,ex),rng.uniform(-ey,ey)
            if sample(path_weight,px,py)>.44 or sample(band_weight,px,py)>.25: continue
            if sample(variant,px,py)<.53: continue
            for j in range(rng.randint(2,6)):
                put('flower' if j<2 else 'fern',px+rng.gauss(0,.65),py+rng.gauss(0,.5),rng.uniform(17,34),rng.random()<.5)
    # The depressed bed is sampled by the GPU mesh, sprite feet and screen picking alike.
    original=layout['relief']; dims=(original['nx'],original['ny'])
    depression=Image.fromarray(np.float32(band_weight*(1-path_weight))).resize(dims,Image.Resampling.BILINEAR)
    heights=np.array(original['tenths']).reshape(dims[1],dims[0])
    if kind=='water' or key=='mjolnir-dead-pit': heights=heights-np.asarray(depression)*145
    relief={**original,'tenths':np.rint(heights).astype(int).flatten().tolist()}
    def model(id,px,py,size,turn=None):
        props.append(dict(model=id,x=round(px,2),y=round(py,2),height=round(size,2),turn=rng.randrange(8) if turn is None else turn))
    retained=[]
    for item in props:
        id=item['id']
        if mode=='reef' and id in ('ice','fern','obelisk'): continue
        if mode=='mine' and id in ('crate','brazier','basalt') and rng.random()<.78: continue
        if mode=='sluice' and id in ('crate','fern') and rng.random()<.7: continue
        replacement=({'oak':'tree_small_02','willow':'tree_small_02','fern':'fern_02'}.get(id))
        if replacement:
            retained.append(dict(model=replacement,x=item['x'],y=item['y'],turn=rng.randrange(8),height=item['height']*(1.28 if id in ('oak','willow') else 1.1)))
        else: retained.append(item)
    props=retained
    stones=[o for o in structures if o['kind']=='boulder']
    structures=[o for o in structures if o['kind']!='boulder']
    for o in stones:
        model(rng.choice(['rock_09','rock_moss_set_02-1','rock_moss_set_02-4']),o['x'],o['y'],o['length']*42)
    if greens or mode=='reef':
        for _ in range(220 if greens else 74):
            px,py=rng.uniform(-ex,ex),rng.uniform(-ey,ey)
            if sample(path_weight,px,py)>.34 or (greens and sample(band_weight,px,py)>.4):continue
            for j in range(rng.randint(4,12)):
                model(rng.choice(['grass_medium_01','grass_medium_01-3']),px+rng.gauss(0,1.1),py+rng.gauss(0,.81),rng.uniform(12,30))
    if mode in ('mine','reef','sluice'):
        for _ in range(260):
            px,py=rng.uniform(-ex,ex),rng.uniform(-ey,ey)
            weight=sample(band_weight,px,py)
            if not .38<weight<.74 or sample(path_weight,px,py)>.24:continue
            if any(math.hypot(px-q['x'],py-q['y'])<5 for q in [layout['entry'],*layout['hunts']]):continue
            model('rock_face_02',px,py,rng.uniform(76,173) if mode!='sluice' else rng.uniform(55,90))
    if mode=='reef':
        # Two coral gardens define the patrol shelf. Keep the middle of each arena open.
        for q in layout['hunts']:
            for j in range(12):
                angle=j*.43; radius=rng.uniform(5.2,9.7)
                px=q['x']+math.cos(angle)*radius;py=q['y']+math.sin(angle)*radius
                model('rock_moss_set_02-1',px,py,rng.uniform(39,84))
                if j%3==0: put('coral',px+.55,py+.28,rng.uniform(53,97),j%2==0)
    if mode=='mine':
        for q in layout['hunts']:
            for j in range(3):
                px=q['x']+4+j*1.3;py=q['y']-3.6
                put('crate',px,py,rng.uniform(38,56))
            put('minecart',q['x']+4.2,q['y']-1.4,93)
            put('brazier',q['x']+6.6,q['y']-3.8,68)
    if key=='meadow':
        # The approach to Prontera has a wide sunlit cart track and a working
        # croft. These placements are composed around the actual starting fight.
        props=[p for p in props if not(p.get('id') in ('cottage','cart','crate') or
               (p.get('model','').startswith('tree') and math.hypot(p['x']+23,p['y']-16)<17))]
        put('cottage',-34,13,245)
        put('cart',-29.5,15.8,129)
        put('crate',-31.3,16.2,54)
        put('crate',-32.5,17.1,42)
        for px,py,size,turn in [(-33,4,346,2),(-30,1,277,6),(-20,-1,310,4),(-18,1,238,1),
                                  (-29,32,325,0),(-26,34,261,5),(-8,18,313,1),(-5,15,275,4)]:
            model('island_tree_02',px,py,size,turn)
        for q in props:
            if q.get('model')=='tree_small_02' and rng.random()<.58:q['model']='island_tree_02'
        for cx,cy in [(-32,17),(-30,12),(-31,6),(-10,16),(-11,18),(-19,2),(-28,30)]:
            for j in range(16):
                px=cx+rng.gauss(0,1.25);py=cy+rng.gauss(0,.9)
                put('flower',px,py,rng.uniform(18,35),bool(j%2))
                if j%4==0:model('fern_02',px-.5,py+.2,rng.uniform(35,54))
        # A wider dusty shoulder at the croft blends the wagon approach into the road.
        yard=np.exp(-((x+31)/6.3)**2-((y-15.6)/4.5)**2)
        path_weight=np.maximum(ramp((2.95-dist+(grain-.5)*1.48+(macro-.5)*1.8)/2.55),yard*.92)
        mask[:,:,0]=np.uint8(path_weight*255)
    if mode=='sluice':
        # March the authored floor boundary in world space. Build a stone quay
        # along the canal, including corners where two walkway polygons meet.
        step=2.25
        for ax in np.arange(-ex,ex-step,step):
            for ay in np.arange(-ey,ey-step,step):
                square=[(ax,ay),(ax+step,ay),(ax+step,ay+step),(ax,ay+step)]
                cuts=[]
                for start,end in zip(square,square[1:]+square[:1]):
                    v0=sample(band_weight,*start);v1=sample(band_weight,*end)
                    if (v0>.5)==(v1>.5):continue
                    t=(.5-v0)/(v1-v0)
                    cuts.append((start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t))
                for a,b in zip(cuts[::2],cuts[1::2]):
                    dx,dy=b[0]-a[0],b[1]-a[1]
                    length=math.hypot(dx,dy)
                    if length>.12:structure('quay',(a[0]+b[0])/2,(a[1]+b[1])/2,math.atan2(dy,dx),length+.08)
        for q in layout['hunts']:
            px,py=q['x'],q['y']
            structure('stone-arch',px-6,py-3,-.22,5.4)
            put('sluice',px-9,py-6,220)
            put('brazier',px-3.4,py-4.2,70)
    if mode=='mine':
        for q in layout['hunts']:
            px,py=q['x'],q['y']
            for j in range(3):
                structure('pit-frame',px-5-j*1.6,py-4-j*2.0,-.57,5.5)
            put('mine',px-10.2,py-10.5,235)
    if mode=='reef':
        props=[p for p in props if not(p.get('id')=='coral' and p['height']<115 and rng.random()<.46)]
        for q in layout['hunts']:
            structure('stone-arch',q['x']-6.1,q['y']-7.3,-.43,5.9)
    if mode in ('hall','works'):
        for k,route in enumerate(layout['routes']):
            previous=None
            for px,py in route:
                if previous:
                    dx,dy=px-previous[0],py-previous[1]
                    if math.hypot(dx,dy)<8:continue
                    length=math.hypot(dx,dy);theta=math.atan2(dy,dx)
                    for side in [-1,1]:
                        xx=px-dy/length*4.4*side;yy=py+dx/length*4.4*side
                        structure('pillar' if mode=='hall' else 'pit-frame',xx,yy,theta+.33,2.45 if mode=='hall' else 3.05)
                    if k==0 and mode=='hall':structure('quay',(px+previous[0])/2-dy/length*5.6,(py+previous[1])/2+dx/length*5.6,theta,length)
                previous=(px,py)
        for q in layout['hunts']:
            if mode=='hall':structure('stone-arch',q['x']-5,q['y']-4,-.3,6.65)
            else:put('clock' if key=='clock-tower' else 'tank',q['x']-6,q['y']-4,188)
    if mode=='dunes':
        # Long low ridges change horizon and light at management zoom.
        hx,hy=np.meshgrid(np.linspace(-ex,ex,dims[0]),np.linspace(-ey,ey,dims[1]))
        dunes=12*(np.sin(hx*.18+hy*.077+np.sin(hy*.13))*.5+.5)**2
        relief['tenths']=(np.asarray(relief['tenths']).reshape(dims[1],dims[0])+dunes*10).astype(int).flatten().tolist()
    # Compose the apron on all four sides. Each stretch has a large silhouette,
    # a lower cluster and breathing room. Water, doors and hunting lanes stay open.
    rim_palette={
        'meadow':('island_tree_02','flower'), 'forest':('pine','bamboo'),
        'arena':('pine','basalt'), 'payon':('rock_face_02','brazier'),
        'morroc':('palm','basalt'), 'lair':('rock_face_02','mound'),
        'prontera-culvert':('rock_face_02','grate'), 'byalan-dungeon':('coral','rock_moss_set_02-1'),
        'mjolnir-dead-pit':('rock_face_02','basalt'), 'sunken-ship':('rock_face_02','coral'),
        'turtle-island':('palm','fern_02'), 'ant-hell':('mound','basalt'),
        'pyramid-dungeon':('obelisk','basalt'), 'sphinx':('rock_face_02','obelisk'),
        'geffen-dungeon':('rock_face_02','brazier'), 'orc-village':('pine','fern_02'),
        'orc-dungeon':('rock_face_02','basalt'), 'clock-tower':('gears','crate'),
        'glast-heim':('rock_face_02','birch'), 'juno-field':('birch','rock_moss_set_02-1'),
        'magma-dungeon':('rock_face_02','basalt'), 'abyss-lake':('coral','rock_face_02'),
        'thanatos-tower':('obelisk','basalt'), 'ice-dungeon':('ice','rock_face_02'),
        'rachel-sanctuary':('obelisk','brazier'), 'biolabs-2f':('tank','crate'),
        'biolabs-3f':('gears','tank')}
    for belt in range(2):
      for side in range(4):
        for bay in range(9):
            reach=.73 if belt==0 else .96
            along=reach*(-1+(bay+rng.uniform(.1,.9))*2/9)
            across=(reach-rng.uniform(.02,.12))*(1 if side<2 else -1)
            ax,ay=(across,along) if side%2==0 else (along,across)
            cx,cy=ax*ex,ay*ey
            # Shape groves, outcrops and reefs into staggered spurs with gaps,
            # secondary growth and a dominant silhouette chosen per site.
            radius=rng.uniform(2.1,5.6)
            bearing=rng.uniform(0,math.tau)
            density=rng.randrange(4,17)
            feature_site=rng.random()<.43
            for j in range(density):
                along=rng.gauss(0,radius)
                cross=rng.gauss(0,radius*.42)
                px=cx+along*math.cos(bearing)-cross*math.sin(bearing)
                py=cy+along*math.sin(bearing)+cross*math.cos(bearing)
                if abs(px)>ex-.6 or abs(py)>ey-.6 or sample(path_weight,px,py)>.28: continue
                if any(math.hypot(px-q['x'],py-q['y'])<5 for q in [layout['entry'],*layout['hunts']]): continue
                item=rim_palette[key][0 if j<3 else 1]
                size=rng.uniform(125,245) if j<3 else rng.uniform(36,86)
                if mode=='reef':
                    item=rng.choice(['rock_moss_set_02-4','rock_moss_set_02-1','rock_09','coral'] if feature_site else ['rock_moss_set_02-1','rock_09'])
                    size*=.51 if item=='coral' else rng.uniform(.62,1.25)
                elif mode=='dunes':
                    # Wind-eroded scree, sparse date palms and long open sand
                    # channels. Keep volcanic crystal props in their own biome.
                    item=rng.choice(['rock_09','rock_moss_set_02-4','rock_moss_set_02-1'])
                    size*=rng.uniform(.46,.85) if feature_site else rng.uniform(.24,.54)
                    if key=='morroc' and sample(band_weight,px,py)>.1: item='palm'
                elif greens and not feature_site and j<3:
                    item=rng.choice(['tree_small_02','rock_09','fern_02'])
                    size*=rng.uniform(.55,.93)
                elif mode in ('works','hall') and not feature_site:
                    item=rng.choice(['rock_face_02','rock_09','crate'] if mode=='works' else ['rock_face_02','basalt','rock_09'])
                if item in ('island_tree_02','tree_small_02','rock_09','rock_moss_set_02-1','rock_moss_set_02-4','rock_face_02','fern_02'):
                    model(item,px,py,size)
                else: put(item,px,py,size,rng.random()<.5)
    # Broad contact darkening under independent scenery; the canopy silhouette
    # and its direction are still drawn from the actual model in the live view.
    darkness=np.zeros_like(x)
    for obj in props:
        size=obj['height']
        if size<46: continue
        radius=min(5.5,size/52)
        px,py=obj['x'],obj['y']
        # Only texels within three Gaussian radii can change an 8-bit channel.
        ix=round((px/ex+1)*.5*(n-1)); iy=round((py/ey+1)*.5*(n-1))
        rx=math.ceil(3*(radius*.64+.24)*n/(2*ex))+1; ry=math.ceil(3*(radius*.75+.3)*n/(2*ey))+1
        area=np.s_[max(0,iy-ry):min(n,iy+ry+1),max(0,ix-rx):min(n,ix+rx+1)]
        local=np.exp(-((x[area]-px)/(radius*.64+.24))**2-((y[area]-py)/(radius*.75+.3))**2)
        darkness[area]=np.maximum(darkness[area],local*(.44 if size>140 else .29))
    occlusion=np.uint8((1-darkness)*255)
    Image.fromarray(np.dstack((mask,occlusion))).save(path/'surface-mask.png',optimize=True)
    data=dict(mode=mode,relief=relief,structures=structures,materials=layers,feature=kind,seed=seed%8191,green=greens,objects=props)
    (path/'surface.json').write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf8')
    if regional:
        # Preserve generous open districts outdoors. Interior rooms follow the
        # authored clearings and routes, with impassable water/lava off crossings.
        outdoor=key in ('orc-village','juno-field','turtle-island')
        walk=[]
        for py in range(-by,by+1):
            row=''
            for px in range(-bx,bx+1):
                hazard=kind in ('water','lava') and sample(band_weight,px,py)>.52
                room=outdoor or sample(clearance,px,py)<(3.2+sample(macro,px,py)*4.6)
                row+='.' if room and not hazard else '#'
            walk.append(row)
        return walk

if __name__=='__main__':
    regional_floors={}
    for row in (DESIGN/'art-direction.txt').read_text(encoding='utf8').splitlines():
        if row and not row.startswith('#'):
            walk=build(row)
            if walk: regional_floors[row.split('|')[0]]=walk
    (DESIGN/'regional-floors.json').write_text(json.dumps(regional_floors,indent=2)+'\n',encoding='utf8')
