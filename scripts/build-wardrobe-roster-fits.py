"""Fit original accessory frames to the remaining native bodies without duplicating art.

Every fit is local to the same facing. Head placements use the original frame's
detached-head pixels (or the nearest same-facing native head). Back pieces attach
at the neck/upper back rather than using fixed screen coordinates. These are
calibrated transfers, not imported class-authored accessory tracks.
"""
import base64, io, json, re, hashlib, subprocess
from statistics import median
from collections import Counter
from pathlib import Path
from functools import lru_cache
from PIL import Image

A = Path('public/assets')
R = next(A.glob('tavern-*'))
S = Path('src')
J = lambda p: json.loads(p.read_bytes())
D = lambda data: json.dumps(data, separators=(',', ':'))
def put(path, data):
    p = path.with_name(path.name + '.tmp')
    p.write_text(data)
    p.replace(path)
def pose_data(path, token):
    src = path.read_text()
    i = src.index(token)+len(token)
    value,n = json.JSONDecoder().raw_decode(src[i:])
    return src, i, i+n, value

roster=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {JOBS,jobIsSelectable} from './src/data.js';
import {usesLayeredWardrobeHair} from './src/wardrobe.js';
import exact from './src/wardrobe-native-options.json' with {type:'json'};
console.log(JSON.stringify(Object.fromEntries(Object.entries(JOBS).filter(
([k,v])=>jobIsSelectable(k)&&!usesLayeredWardrobeHair(v.native)&&!exact.jobs.includes(v.native)
).map(([k,v])=>[k,v.native]))));
"""]))
assert len(roster)==36, roster
fits={'calibrated':list(roster.values()),'actors':{},'poses':[]}
pose_index={}
modes={'idle':0,'walk':1,'attack':2}
def pack(row):
    route,*offset=row
    value=(modes[route.split(':')[1][:-1]],*offset)
    if value not in pose_index:
        pose_index[value]=len(fits['poses']);fits['poses'].append(value)
    return pose_index[value]
index = J(A/'index.json')
opts=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {FREE_ACCESSORIES} from './src/wardrobe.js'; console.log(JSON.stringify(FREE_ACCESSORIES))"]))
fits['pins']={}
names = [n for items in opts.values() for n in items]
assert len(names)==98
@lru_cache(None)
def load(key,expanded):
    entry=index['classWardrobe' if expanded else 'wardrobe'][key]
    directory=A/('wardrobe/classes' if expanded else 'wardrobe')
    m=J(directory/entry['meta'])
    if 'layers' in m:m['poses']=[[m['layers'][i] for i in p] for p in m['poses']]
    return m,Image.open(directory/entry['image']).convert('RGBA')
def head(pose,role):
    return next((l for l in pose if l[7]==role),None)
def anchor(image,layer):
    if layer is None:return None
    x,y,w,h,u,v,z,_=layer
    mask=image.crop((x,y,x+w,y+h)).getchannel('A')
    box=mask.getbbox()
    if not box:return None
    l,t,r,b=box
    # Use the bottom-center visible pixel band as a neck anchor. The exact
    # silhouette is preferred for facial accessories, irrespective of palette.
    return ((r-l,b-t,hashlib.sha256(mask.crop(box).tobytes()).digest()),u+l,v+t,z,u+(l+r)//2,v+b)
def closest(rows,i):
    return min((abs(j-i),j,x) for j,x in enumerate(rows) if x)[2]
stats=Counter()
for key,job in roster.items():
  for sex in 'mf':
    body=f'base-{job}-{sex}'
    pin=index['classWardrobe'][body]
    fits['pins'][body]=[pin['meta'],pin['image']]
    m,im=load(body,True)
    src,si=load('hair-'+sex+'-2-0',False)
    fitting={}
    for route,a in m['actions'].items():
      facing=route[-1]
      assert facing in '01234567',route
      mode=route[:-1] if route[:-1] in ('idle','walk') else 'attack'
      routes=list(dict.fromkeys([f'4013:{x}{facing}' for x in [mode,'idle','walk','attack']]))
      sources=[(r,i,anchor(si,head(src['poses'][f], 'hair'))) for r in routes for i,f in enumerate(src['actions'][r]['frames'])]
      targets=[anchor(im,head(m['poses'][f],'head')) for f in a['frames']]
      if not any(targets):
        targets=[anchor(im,head(m['poses'][m['actions']['idle'+facing]['frames'][0]],'head'))]*len(targets)
      bank={'head':[],'back':[]}
      for i,original in enumerate(targets):
        t=original or closest(targets,i)
        exact=[x for x in sources if x[2] and x[2][0]==t[0]]
        if exact:stats['exact head']+=1
        else:stats['same-facing head fallback']+=1
        r,j,d=min(exact or [x for x in sources if x[2]],key=lambda x:(x[0]!=routes[0],abs(i-x[1])))
        bank['head'].append([r,j,t[1]-d[1],t[2]-d[2],t[3]-d[3]])
        br,bj,bd=min((x for x in sources if x[2]),key=lambda x:(x[0]!=routes[0],abs(i-x[1])))
        bank['back'].append([br,bj,t[4]-bd[4],t[5]-bd[5],0])
      fitting[route]=[[pack(row) for row in bank[k]] for k in ('head','back')]
    fits['actors'][f'{job}:{sex}']=fitting
put(S/'wardrobe-roster-fits.json',D(fits)+'\n')

def torso(masks,nx,ny):
    # Sample only the central shoulder band of the native body. Limbs, hair,
    # the widest robe edges, and weapons outside the neck region cannot move it.
    samples=[]
    for sy in range(ny+3,ny+13):
        occupied=set()
        for mask,u,v in masks:
            if not v<=sy<v+mask.height:continue
            for sx in range(max(u,nx-11),min(u+mask.width,nx+12)):
                if mask.getpixel((sx-u,sy-v))>127:occupied.add(sx)
        if len(occupied)>=6:
            samples.append((int(median(occupied)),sy))
    if not samples:return nx,ny+7
    band=samples[:5]
    return int(median([x[0] for x in band])),int(median([x[1] for x in band]))

@lru_cache(None)
def room_training(script):
    text=(R/script).read_text()
    offset=text.index(']={')+2
    actor=json.JSONDecoder().raw_decode(text[offset:])[0]
    image=Image.open(io.BytesIO(base64.b64decode(actor['atlas'].split(',',1)[1]))).convert('RGBA')
    @lru_cache(None)
    def raster(r):
        x,y,w,h=actor['rectangles'][r]
        return image.crop((x,y,x+w,y+h)).getchannel('A')
    tracks={}
    for mode,dirs in actor['actions'].items():
        for d,route in enumerate(dirs):
            anchors=[]
            for i,f in enumerate(route['frames']):
                _,nx,ny,_=actor['bankHead'][mode][d][i]
                anchors.append(torso([(raster(r),u,v) for r,u,v,_ in f['body']],nx,ny))
            tracks[mode+str(d)]=anchors
    return tracks

p=R/'native-look-index-v1.js'
src,room_start,room_end,raw=pose_data(p,'globalThis.ragnaTavernNativeLookIndex=')
for key in roster:
  for sex in 'mf':
    cfg=raw[key+':'+sex]
    reference='assassinCross:'+sex
    donor=room_training(raw[reference]['script'])
    target=room_training(cfg['script'])
    shifts={}
    for phase,anchor in target.items():
        matched=donor[phase]
        shifts[phase]=[[x-matched[min(i,len(matched)-1)][0],y-matched[min(i,len(matched)-1)][1]]
                       for i,(x,y) in enumerate(anchor)]
    cfg.update(accessories=names,selectedAssets=True,transferFrom=reference,calibrated=True,
               garments=list(opts['Back']),garmentShift=shifts)
for key,cfg in raw.items():
    if 'blackThunder' not in cfg['accessories']:
        cfg['accessories'].append('blackThunder')
        cfg['borrowBlack']=True
classic_source=pose_data(R/'room.js','const CLASS_ACTORS=')[3]
classic_bank=pose_data(R/'seated-hair-bank-v2.js','globalThis.tavernSeatedHairBank=')[3]['bodies']
legacy_back={'sorcererCape','himmelmezSword','fourSoulDualSwords','twinEdge','samuraiTwinSword','dragonWing',
             'wingsOfUriel','blueMoonLoliRuri','himmelmezSpear','bookOfSkulls','archangelMovingWings'}
legacy={'items':['blackThunder',*[n for n in opts['Back'] if n not in legacy_back]],'actors':{}}
for key,body in classic_bank.items():
    if key in raw or key not in classic_source:continue
    actor=classic_source[key]
    assert actor['sha256']==body['pin'],key
    reference='assassinCross:'+key[-1]
    donor=room_training(raw[reference]['script'])
    image=Image.open(io.BytesIO(base64.b64decode(body['src'].split(',',1)[1]))).convert('RGBA')
    tracks={}
    for mode,directions in actor['actions'].items():
        for direction,route in directions.items():
            track=mode+direction;d=int(direction)
            for i,row in enumerate(route['rows']):
                frame=row*8+d;t=body['rows'][str(frame)]
                x,y,w,h,u,v=body['tiles'][t]
                nx,ny=body['attach'][t]
                tx,ty=torso([(image.crop((x,y,x+w,y+h)).getchannel('A'),u,v)],nx,ny)
                dx,dy=donor[track][min(i,len(donor[track])-1)]
                tracks[frame]=[mode,i,tx-dx,ty-dy]
    legacy['actors'][key]={**{n:actor[n] for n in ('tile','anchor','sha256','actions')}, 'tracks':tracks}
assert len(legacy['actors'])==26
assert len(legacy['items'])==16
put(R/'tavern-classic-accessory-fits-v1.js','globalThis.ragnaTavernClassicAccessoryFits='+D(legacy)+';\n')
put(p,src[:room_start]+D(raw)+src[room_end:])
p=S/'tavern-native-look-catalog.js'
src,i,j,groups=pose_data(p,'const lists=')
_,k,l,app=pose_data(p,'const raw=')
group=next((i for i,value in enumerate(groups) if value==names),len(groups))
for key in roster:
  for sex in 'mf':
    app[key+':'+sex].update(accessories=group,selectedAssets=True)
if group==len(groups):groups.append(names)
for key,row in app.items():
    if 'blackThunder' not in groups[row['accessories']]:
        names_for_job=raw[key]['accessories']
        next_group=next((i for i,value in enumerate(groups) if value==names_for_job),len(groups))
        if next_group==len(groups):groups.append(names_for_job)
        row['accessories']=next_group
put(p,src[:i]+D(groups)+src[j:k]+D(app)+src[l:])
print(f'{len(roster)} jobs / {len(roster)*2} models',dict(stats))

# Both the parent document and the sandboxed room must load the same catalog.
room_index=R/'native-look-index-v1.js'
fingerprint=hashlib.sha256(b''.join((R/name).read_bytes() for name in (
 'native-look-index-v1.js','native-look-render-v1.js','tavern-classic-accessory-fits-v1.js','tavern-accessory-render-v2.js','seated-hair-render-v2.js'
))).hexdigest()[:16]
for path,query in [(S/'tavern.js','nativeLooks'),(R/'map-v1.html','coverage')]:
    text=path.read_text()
    result,count=re.subn(r'('+query+r'=)[a-f0-9]{16}',lambda m:m[1]+fingerprint,text)
    assert count>0,(path,query)
    put(path,result)
