"""Measure original rigid garment offsets using unchanged native costume pixels."""
from collections import Counter
from functools import lru_cache
from pathlib import Path
from PIL import Image
import json,hashlib,base64,io
A=Path('public/assets'); R=next(A.glob('tavern-*'))
P=Path('../donor/fourth-pack'); Q=Path('../donor/sitting-pack')
K=A/'cosmetic-wardrobe'
J=lambda p:json.loads(p.read_bytes())
F=J(P/'catalog.json')['assets'];S=J(Q/'catalog.json')['assets']
L={**J(K/'catalog.json')['assets'],**J(K/'extra-accessories-v1.json')['assets']}
result={}
shared=['wings','mechanicWings','blueCupidWings','angelFeathers','twilightWings','ribbonWings','leticiaWings','sandalphonWings','fairyEden','mysteryWings','evilScythe','bearBag','shuriken','poisonSpider','mainspringScrew','sorcererCape']
@lru_cache(None)
def read(dir,met,im):
 m=J(dir/met)
 if 'layers' in m:m['poses']=[[m['layers'][i] for i in x] for x in m['poses']]
 return m,Image.open(dir/im).convert('RGBA')
def asset(dir,cat,key):r=cat[key];return read(dir,r['meta'],r['image'])
def shape(im,l):
 x,y,w,h=l[:4];p=im.crop((x,y,x+w,y+h));b=p.getbbox()
 return (None,0,0) if not b else (hashlib.sha256(p.crop(b).tobytes()).digest(),l[4]+b[0],l[5]+b[1])
def pieces(store,path,k,phase,i):
 m,im=asset(path,store,k)
 a=m['actions'].get(phase)
 if a is None:return []
 ls=m['poses'][a['frames'][min(i,len(a['frames'])-1)]]
 return [shape(im,l) for l in ls]
def vote(a,b,i,sex,phase):
 p,c=(P,F) if not phase.startswith('sit') else (Q,S)
 q,d=(K,L) if not phase.startswith('sit') else (Q,S)
 shifts=[]
 for name in shared:
  key=f'piece-{name}-{sex}'
  lhs=pieces(c,p,key,f'{a}:{phase}',i)
  rhs=pieces(d,q,key,f'{b}:{phase}',i)
  matches={(x-i,y-j) for h,x,y in lhs for k,i,j in rhs if h is not None and h==k}
  if len(matches)==1:shifts.extend(matches)
 if not shifts:return [None,0,0]
 delta,n=Counter(shifts).most_common(1)[0]
 return [delta,n,len(shifts)]
for job,donor in [(4056,4012),(4059,4013)]:
 for sex in 'mf':
  stats={}
  for mode,n in [('idle',3),('walk',8),('attack',8),('sit',3)]:
   subsets={f'{mode}{d}':[vote(job,donor,i,sex,f'{mode}{d}') for i in range(n)] for d in range(8)}
   result.setdefault(f'{job}:{sex}',{}).update(subsets)
   z=[r for v in subsets.values() for r in v]; stats[mode]={'known':sum(v[1]>=2 for v in z),'single':sum(v[1]==1 for v in z),'none':sum(v[1]==0 for v in z),'all':len(z)}
  print(job,sex,stats)
Path('back-corroboration.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
