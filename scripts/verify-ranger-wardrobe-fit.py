"""Verify the exact same original head is used on both fitted native jobs per route.
No body pixels or costume asset data are modified.
"""
from pathlib import Path
from PIL import Image
import json, hashlib,io,base64,sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('public/assets/');ix=json.load(open(root/'index.json'));room=next(root.glob('tavern-*'))
for sex in 'mf':
 body={}
 tav={}
 for id,j in [(4059,'guillotineCross'),(4056,'ranger')]:
  p=root/'wardrobe/classes';r=ix['classWardrobe'][f'base-{id}-{sex}']; m=json.load(open(p/r['meta']));art=Image.open(p/r['image']).convert('RGBA')
  def key(art,xywh):
   x,y,w,h=xywh;return w,h,hashlib.sha256(art.crop((x,y,x+w,y+h)).tobytes()).hexdigest()[:12]
  B={}
  for route,a in m['actions'].items():
   B[route]=[]
   for i in a['frames']:
    layers=[m['layers'][k] for k in m['poses'][i]] if 'layers' in m else m['poses'][i]
    z=next(z for z in layers if z[7]=='head');B[route].append((key(art,z[:4]),z[4:7]))
  body[id]=B
  t=json.loads('{'+(room/f'native-look-{j}-{sex}-v3.js').read_text().split(']={',1)[1].strip().rstrip(';'))
  ta=Image.open(io.BytesIO(base64.b64decode(t['atlas'].split(',',1)[1]))).convert('RGBA')
  T={}
  for mode,dirs in t['actions'].items():
   T[mode]=[]
   for i,direction in enumerate(dirs):
    T[mode].append([])
    for at,frame in enumerate(direction['frames']):
     rect,x,y,z=frame['2:0'][0]
     bank=t['bankHead'][mode][i][at]
     T[mode][i].append((key(ta,t['rectangles'][rect]),[x,y,z],bank))
  tav[id]=T
 for name,x,y in [('field',body[4059],body[4056]),('Tavern',{f'{m}{i}':row for m,g in tav[4059].items() for i,row in enumerate(g)},{f'{m}{i}':row for m,g in tav[4056].items() for i,row in enumerate(g)})]:
  assert x.keys()==y.keys(), (sex,name,'routes')
  for route in x:
   left,right=x[route],y[route]
   assert len(left)==len(right), (sex,name,route,'length')
   for d,s in zip(left,right):
    assert d[0]==s[0] and d[1][2]==s[1][2], (sex,name,route,'native head pixels or depth')
    if name=='Tavern':
     assert d[2][0]==s[2][0] and d[2][3]==s[2][3], (sex,name,route,'seated native head bank')
  print(sex,name,sum(map(len,x.values())),'matching original head frames in',len(x),'routes')
