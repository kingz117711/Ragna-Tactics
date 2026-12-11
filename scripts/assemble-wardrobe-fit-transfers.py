"""Complete the GX/Ranger catalog with the existing native head and calibrated back layers.
Back offsets are voted from unchanged original poses of 16 known garments. Missing
attack observations use the same-facing closest measured pose, not another angle.
"""
from collections import Counter
from pathlib import Path
import json
S=Path('src')
J=lambda p:json.loads(p.read_bytes())
head=J(S/'wardrobe-head-transfer.json')
back=J(Path('back-corroboration.json'))
direct=J(S/'wardrobe-native-options.json')
opts=J(Path('fitting-current-options.json'))
configs={}
def closest(samples,i):
 eligible=[(abs(k-i),k,x) for k,x in enumerate(samples) if x[1]>=2]
 return min(eligible,default=None)
for key,routes in head.items():
 job,sex=key.split(':')
 core=4012 if job=='4056' else 4013
 votes=back[key]
 t={}
 for route,rows in routes.items():
  d=route[-1];mode=route[:-1];base=mode if mode in ('idle','walk') else 'attack'
  known=votes[base+d]
  t[route]={'head':[],'back':[]}
  for i,h in enumerate(rows):
   nearest=min((k for k,r in enumerate(rows) if r),key=lambda k:abs(k-i),default=None)
   t[route]['head'].append(h if h else rows[nearest] if nearest is not None else None)
   n=closest(known,i)
   refbase=base
   if n is None:n=closest(votes['idle'+d],0);refbase='idle'
   if n is None:raise RuntimeError((key,route,i))
   _,e,row=n
   (dx,dy),support,total=row
   # Same-direction calibration. Retain the native source's local action
   # phase index; don’t freeze its clothing animation at the measured phase.
   t[route]['back'].append([f'{core}:{refbase}{d}',i,dx,dy,0])
 room={}
 for name,v in votes.items():
  room[name]=[]
  for i,row in enumerate(v):
   nearest=closest(v,i)
   if nearest is None:nearest=closest(votes['idle'+name[-1]],0)
   room[name].append(nearest[2][0])
 configs[key]={'field':t,'room':room}
allslots={k:s for s,x in opts.items() for k in x}
result={'jobs':direct['jobs'],'slots':allslots,'actors':configs}
def dump(v):return json.dumps(v,separators=(',',':'))+'\n'
(S/'wardrobe-fit-transfers.json').write_text(dump(result))
print(len(result['slots']), 'total eligible original pieces; fields and room posings available for',list(configs))
