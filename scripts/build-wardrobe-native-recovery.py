"""Import byte-pinned Prontera Grind fourth-job costume routes into Tactics' native bodies.
The frame offsets are transferred only against identical opaque body geometry (or
identical native heads for head-mounted pieces on alternate attack routes).
"""
from pathlib import Path
from PIL import Image
from functools import lru_cache
import base64, hashlib, io, json, sys
R=Path('.'); A=R/'public/assets'; Room=next(A.glob('tavern-*'))
F,S=map(Path,sys.argv[1:3]); rev=sys.argv[3]
def read(path):return json.loads(path.read_bytes())
fcat,scat=read(F/'catalog.json'),read(S/'catalog.json')
ix=read(A/'index.json'); catalog=read(R/'fitting-current-options.json')
native={4056:'ranger',4059:'guillotineCross'}
slots={n:k for k,items in catalog.items() for n in items if all(f'piece-{n}-{x}' in fcat['assets'] and f'piece-{n}-{x}' in scat['assets'] for x in 'mf')}
assert len(slots)==51
def jsdata(path):return json.JSONDecoder().raw_decode('{'+path.read_text().split(']={',1)[1])[0]
@lru_cache(None)
def asset(dir,meta,image):
 o=read(dir/meta)
 if 'layers' in o:o['poses']=[[o['layers'][i] for i in p] for p in o['poses']]
 return o,Image.open(dir/image).convert('RGBA')
def from_cat(dir,cat,k):
 a=cat['assets'][k];return asset(dir,a['meta'],a['image'])
def one(o,route,i,typ):
 a=o['actions'][route]['frames'];return next(l for l in o['poses'][a[i]] if l[-1]==typ)
def role(o,route,i,typ):
 return one(o,route,min(i,len(o['actions'][route]['frames'])-1),typ)
def rgb(im,l):x,y,w,h=l[:4];return im.crop((x,y,x+w,y+h))
def witness(im,l,mode):
 p=rgb(im,l)
 if mode=='body':p=p.getchannel('A')
 t=p.getbbox()
 return ((p.crop(t).size,hashlib.sha256(p.crop(t).tobytes()).hexdigest()),(l[4]+t[0],l[5]+t[1])) if t else (None,(0,0))
def match(target, donors, at):
 key,xy=target
 matches=[(i,xy[0]-p[0],xy[1]-p[1]) for i,(k,p) in enumerate(donors) if k and k==key]
 return min(matches,key=lambda d:abs(d[0]-at),default=None)
def put(path,s):
 if not isinstance(s,bytes):s=s.encode()
 p=path.with_name(path.name+'.tmp');p.write_bytes(s);p.replace(path)
def compact(v):return json.dumps(v,separators=(',',':'),ensure_ascii=True)
out=A/'wardrobe-native-recovery';out.mkdir(exist_ok=True)
manifest={'revision':rev,'field':{},'room':{},'items':sorted(slots),'coverage':{}}
put(R/'src/wardrobe-native-options.json',compact({'jobs':list(native),'slots':slots})+'\n')
for sex in 'mf':
 field={}; tavern={}; stamps={}; tiles=[]; rows={}
 def tile(im,l):
  pic=rgb(im,l); stamp=(pic.size,hashlib.sha256(pic.tobytes()).hexdigest())
  if stamp not in stamps:stamps[stamp]=len(tiles);tiles.append(pic)
  return stamps[stamp]
 for n,key in native.items():
  ck=f'base-{n}-{sex}'
  src,srcimg=from_cat(F,fcat,ck)
  seat,seatimg=from_cat(S,scat,ck)
  trg,trgimg=from_cat(A/'wardrobe/classes',ix|{'assets':ix['classWardrobe']},ck)
  dh,dhimg=from_cat(F,fcat,f'hair-{sex}-2-0')
  actor=jsdata(Room/f'native-look-{key}-{sex}-v3.js')
  aim=Image.open(io.BytesIO(base64.b64decode(actor['atlas'].split(',')[1]))).convert('RGBA')
  targets={}; head_targets={}; room_targets={}
  for route,a in trg['actions'].items():
   donor=route if route.startswith(('idle','walk')) else 'attack'+route[-1]
   bd=[witness(srcimg,one(src,donor,i,'body'),'body') for i in range(len(src['actions'][donor]['frames']))]
   heads=[witness(dhimg,role(dh,f'{n}:{donor}',i,'hair'),'head') for i in range(len(bd))]
   targets[route]=(donor,[match(witness(trgimg,one(trg,route,i,'body'),'body'),bd,i) for i in range(len(a['frames']))])
   head_targets[route]=(donor,[match(witness(trgimg,one(trg,route,i,'head'),'head'),heads,i) for i in range(len(a['frames']))])
   if route.startswith(('idle','walk','aimed')):assert all(targets[route][1]),(ck,route)
  for mode,bank in actor['actions'].items():
   room_targets[mode]=[]
   for d,x in enumerate(bank):
    source=seat if mode=='sit' else src
    simg=seatimg if mode=='sit' else srcimg
    donor=f'{mode}{d}'
    bd=[witness(simg,one(source,donor,i,'body'),'body') for i in range(len(source['actions'][donor]['frames']))]
    frames=[]
    for i,f in enumerate(x['frames']):
     t,px,py,z=f['body'][0]
     y=match(witness(aim,actor['rectangles'][t]+[px,py,z,'body'],'body'),bd,i)
     assert y is not None,(ck,mode,d,i)
     frames.append(y)
    room_targets[mode].append(frames)
  manifest['coverage'][ck]={'bodyMatchedFieldFrames':sum(sum(x is not None for x in a[1]) for a in targets.values()),'fieldFrames':sum(len(a[1]) for a in targets.values()),'roomFrames':sum(len(r) for row in room_targets.values() for r in row)}
  for piece,slot in slots.items():
   assetkey=f'piece-{piece}-{sex}'
   fm,fi=from_cat(F,fcat,assetkey);sm,si=from_cat(S,scat,assetkey)
   tr=field.setdefault(assetkey,{'actions':{},'poses':[],'phaseTracks':[]})
   po,pt=tr['poses'],tr['phaseTracks']; pidx=rows.setdefault(assetkey,{})
   def compiled(source,im,route,fit,as_room=False):
    if fit is None:return None
    i,dx,dy=fit;a=source['actions'][f'{n}:{route}']
    def exact(index):
     return [[tile(im,l),l[4]+dx,l[5]+dy,l[6]] for l in source['poses'][index]]
    if source.get('clock')=='independent':
     poses=[exact(idx) for idx in a['frames']]
     return [a['delay'],poses] if as_room else poses
    ls=exact(a['frames'][min(i,len(a['frames'])-1)])
    return [0,[ls]] if as_room else ls
   def code(layers):
    k=tuple(tuple(l) for l in layers)
    if k not in pidx:pidx[k]=len(po);po.append(layers)
    return pidx[k]
   for route,(donor,mapping) in targets.items():
    # Body-matched original fits take priority. Headwear can also re-anchor to
    # an identical original head on a different weapon route. Do not guess Back.
    desc={}
    if fm.get('clock')=='independent':
     desc={'framesByHost':[]}
     tr['clock']='independent'
    else:desc={'frames':[]}
    for i,q in enumerate(mapping):
     if q is None and slot!='Back':q=head_targets[route][1][i]
     ls=compiled(fm,fi,donor,q)
     if fm.get('clock')=='independent':
      idx=len(pt) if ls is not None else -1
      if ls is not None:
       track=[fm['actions'][f'{n}:{donor}']['delay'],[code(x) for x in ls]]
       if track in pt:idx=pt.index(track)
       else:pt.append(track)
      desc['framesByHost'].append(idx)
     else:desc['frames'].append(code(ls or []))
    tr['actions'][f'{n}:{route}']=desc
   rt=tavern.setdefault(piece+'-'+sex,{})
   rt[key+':'+sex]={}
   for mode, bank in room_targets.items():
    atlas=si if mode=='sit' else fi; source=sm if mode=='sit' else fm
    rt[key+':'+sex][mode]=[[compiled(source,atlas,f'{mode}{d}',fi2,True) for fi2 in frames] for d,frames in enumerate(bank)]
 # Simple lossless shared sheet; preserve imported original pixels 1:1.
 positions=[None]*len(tiles);x=y=row=0;width=1024
 for i,im in sorted(enumerate(tiles),key=lambda x:-x[1].height):
  if x+im.width>width:y+=row;x=row=0
  positions[i]=[x,y,im.width,im.height];x+=im.width+1;row=max(row,im.height+1)
 sheet=Image.new('RGBA',(width,y+row))
 for rect,im in zip(positions,tiles):sheet.paste(im,rect[:2])
 buf=io.BytesIO();sheet.save(buf,format='WEBP',lossless=True); art=buf.getvalue()
 h=hashlib.sha256(art).hexdigest()[:20]; imname=f'native-shared-{h}.webp'
 put(Room/imname,art)
 for data in field.values():
  data['poses']=[[[*positions[r],x,y,z,'accessory'] for r,x,y,z in ls] for ls in data['poses']]
 raw=compact(field)+'\n'; meta='native-field-'+sex+'-'+hashlib.sha256(raw.encode()).hexdigest()[:12]+'.json'
 put(out/meta,raw);manifest['field'][sex]={'meta':meta,'atlas':imname}
 # Reuse the existing room's lazy-on-try accessory loader; these records share
 # native slots and timing but contain direct seated as well as standing fits.
 pref='globalThis.ragnaTavernNativePieces||={};\n(()=>{const rectangles='+compact(positions)+';const atlasPath='+compact(imname)+';const tracks='+compact(tavern)+';for(const [k,recoveryTracks] of Object.entries(tracks))globalThis.ragnaTavernNativePieces["recovery:"+k]={rectangles,atlasPath,recoveryTracks};})();\n'
 room='native-recovery-'+sex+'-'+hashlib.sha256(pref.encode()).hexdigest()[:12]+'.js';put(Room/room,pref);manifest['room'][sex]=room
 print(sex,len(tiles),sheet.size,len(art),'bytes visual art',len(raw),len(pref))
put(out/'catalog.json',compact(manifest)+'\n')
print('Recovered exact donor options:',len(slots),'per frame proof:',manifest['coverage'])
