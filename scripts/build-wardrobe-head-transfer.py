"""Prove frame-by-frame detached-head matches against the existing accessory fits.
No art or additional texture fetches; apply offsets only to identical native head pixels.
"""
import hashlib,json
from pathlib import Path
from functools import lru_cache
from PIL import Image
R=Path('.');A=R/'public/assets';W=R/'src'
J=lambda p:json.loads(p.read_bytes())
D=lambda v:json.dumps(v,separators=(',',':'))
ix=J(A/'index.json')
scope={4056:4012,4059:4013}
@lru_cache(None)
def load(dir,meta,img):
 m=J(dir/meta)
 if 'layers' in m:m['poses']=[[m['layers'][i] for i in p] for p in m['poses']]
 return m,Image.open(dir/img).convert('RGBA')
def use(key,expanded):
 x=ix['classWardrobe' if expanded else 'wardrobe'][key]
 return load(A/('wardrobe/classes' if expanded else 'wardrobe'),x['meta'],x['image'])
def h(im,l):
 x,y,w,h=l[:4];p=im.crop((x,y,x+w,y+h));v=p.getbbox()
 q=p.crop(v)
 return q.size,hashlib.sha256(q.getchannel('A').tobytes()).hexdigest(),l[4]+v[0],l[5]+v[1],l[6]
data={}
coverage=[]
for jid,did in scope.items():
 for sex in 'mf':
  src,srcimg=use('hair-'+sex+'-2-0',False)
  trg,trgimg=use(f'base-{jid}-{sex}',True)
  datas={}
  for route,a in trg['actions'].items():
   d=route[-1]; std=route[:-1] if route[:-1] in ('idle','walk') else 'attack'
   source=[]
   for mode in dict.fromkeys([std,'idle','walk','attack']):
    rr=f'{did}:{mode}{d}'
    for i,k in enumerate(src['actions'][rr]['frames']):
     p=src['poses'][k][0]
     source.append((rr,i,h(srcimg,p)))
   dest=[]
   for n,i in enumerate(a['frames']):
    v=next(l for l in trg['poses'][i] if l[-1]=='head')
    w=h(trgimg,v)
    options=[(rr,k,w[2]-p[2],w[3]-p[3],w[4]-p[4]) for rr,k,p in source if p[:2]==w[:2]]
    dest.append(options[0] if options else None)
    if options:
     dest[-1]=min(options,key=lambda a:(not a[0].startswith(f'{did}:{std}'),abs(a[1]-n)))
   datas[route]=dest
  data[f'{jid}:{sex}']=datas
  found=sum(sum(d is not None for d in rows) for rows in datas.values())
  count=sum(map(len,datas.values()));coverage.append((jid,sex,found,count))
  assert found>=count*.94,(jid,sex,found,count)
(W/'wardrobe-head-transfer.json').write_text(D(data)+'\n')
print(coverage)
