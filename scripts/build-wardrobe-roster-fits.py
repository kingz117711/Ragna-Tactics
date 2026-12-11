"""Fit original accessory frames to the remaining native bodies without duplicating art.

Every fit is local to the same facing. Head placements use the original frame's
detached-head pixels (or the nearest same-facing native head). Back pieces attach
at the neck/upper back rather than using fixed screen coordinates. These are
calibrated transfers, not imported class-authored accessory tracks.
"""
import json, re, hashlib, subprocess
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

p=R/'native-look-index-v1.js'
src,i,j,raw=pose_data(p,'globalThis.ragnaTavernNativeLookIndex=')
for key in roster:
  for sex in 'mf':
    cfg=raw[key+':'+sex]
    cfg.update(accessories=names,selectedAssets=True,transferFrom='assassinCross:'+sex,calibrated=True)
put(p,src[:i]+D(raw)+src[j:])
p=S/'tavern-native-look-catalog.js'
src,i,j,groups=pose_data(p,'const lists=')
_,k,l,app=pose_data(p,'const raw=')
group=next((i for i,value in enumerate(groups) if value==names),len(groups))
for key in roster:
  for sex in 'mf':
    app[key+':'+sex].update(accessories=group,selectedAssets=True)
if group==len(groups):groups.append(names)
put(p,src[:i]+D(groups)+src[j:k]+D(app)+src[l:])
print(f'{len(roster)} jobs / {len(roster)*2} models',dict(stats))

# Both the parent document and the sandboxed room must load the same catalog.
room_index=R/'native-look-index-v1.js'
fingerprint=hashlib.sha256(room_index.read_bytes()+(R/'native-look-render-v1.js').read_bytes()).hexdigest()[:16]
for path,query in [(S/'tavern.js','nativeLooks'),(R/'map-v1.html','coverage')]:
    text=path.read_text()
    result,count=re.subn(r'('+query+r'=)[a-f0-9]{16}',lambda m:m[1]+fingerprint,text)
    assert count>0,(path,query)
    put(path,result)
