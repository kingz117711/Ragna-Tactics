"""Build a compact proof for exact Tavern body dye pixels. No image re-encode.
Run with the local, hash-pinned ACT/SPR cache used to build the Tavern actors."""
import json,hashlib,io,base64,struct,sys
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
if len(sys.argv)!=2:raise SystemExit('Usage: python scripts/build-tavern-outfit-proof.py <local hash-pinned ACT/SPR cache>')
CACHE=Path(sys.argv[1])
sys.path.insert(0,str(ROOT/'scripts'))
from import_fallen_sprites import source_pins
from import_class_sprites import paint,ORIGIN,Z_ORDER
import ro_sprite
PATH=next((ROOT/'public/assets').glob('tavern-*/room.js'))
DATA=json.loads(next(l for l in PATH.read_text(encoding='utf8').splitlines() if l.startswith('const CLASS_ACTORS=')).removeprefix('const CLASS_ACTORS=').removesuffix(';'))
WARDROBE=json.loads((ROOT/'src/outfit-dye-tables.json').read_text(encoding='utf8'))['bodies']
PINS=source_pins()
def verified_source(name):
 pin=PINS[name];key=pin.get('blob') or pin['sha256']
 if len(key) not in (40,64) or any(c not in '0123456789abcdef' for c in key):
  raise ValueError(f'Invalid proof key for {name}')
 body=(CACHE/key).read_bytes()
 assert len(body)==pin['bytes'],name
 if pin.get('sha256'):assert hashlib.sha256(body).hexdigest()==pin['sha256'],name
 if pin.get('blob'):
  blob=hashlib.sha1(f'blob {len(body)}\0'.encode()+body).hexdigest()
  assert blob==pin['blob'],name
 return body
SHARED={}
changed=0
def mk_tile(part,w,h,ax,ay):
 pic,x,y=part
 out=Image.new('RGBA',(w,h))
 out.alpha_composite(pic,(x-ORIGIN[0]+ax,y-ORIGIN[1]+ay))
 return out
def spans(items):
 result=[];start=previous=None
 for i in items:
  if previous is not None and i!=previous+1:
   result.append((start,previous-start+1));start=None
  if start is None:start=i
  previous=i
 if start is not None:result.append((start,previous-start+1))
 return base64.b64encode(b''.join(struct.pack('<HH',a,b) for a,b in result)).decode()
for key,a in DATA.items():
 native,sex=a['id'],a['sex']
 if native in (4218,4308):continue
 palette=WARDROBE.get(f'base-{native}-{sex}')
 if not palette:continue
 colors=palette['colors'];color_index={int(c):i for i,c in enumerate(colors)}
 active={c for c,i in color_index.items() if any(vals[i]!=c for vals in palette['variants'].values())}
 if not active:continue
 routes=[f'body/{native}_{sex}.act',f'body/{native}_{sex}.spr',
         f'head/인간족-2_{sex}.act',f'head/인간족-2_{sex}.spr']
 raw=[verified_source(n) for n in routes]
 ba,ha=ro_sprite.read_act(raw[0]),ro_sprite.read_act(raw[2])
 bi,br=ro_sprite.read_spr(raw[1]); hi,hr=ro_sprite.read_spr(raw[3])
 original=base64.b64decode(a['sprite'].split(',',1)[1]); pin=hashlib.sha256(original).hexdigest()
 assert pin==a['sha256'],key
 sheet=Image.open(io.BytesIO(original)).convert('RGBA')
 w,h=a['tile'];ax,ay=a['anchor']
 frame_masks={};used=set();valid=True
 for label,base in [('idle',0),('walk',8),('sit',16)]:
  for ds,desc in a['actions'][label].items():
   d=int(ds);face=base+d;higher=Z_ORDER['back' if d in (2,3,4,5) else 'front']
   body_in_front=higher['body']>higher['head']
   for i,row in enumerate(desc['rows']):
    b=ba['actions'][face][i]; head=ha['actions'][face][min(i,len(ha['actions'][face])-1)]
    b_attach=ro_sprite.anchor_of(b);h_attach=ro_sprite.anchor_of(head)
    b_pic=mk_tile(paint(b,bi,br),w,h,ax,ay)
    h_pic=mk_tile(paint(head,hi,hr,(b_attach[0]-h_attach[0],b_attach[1]-h_attach[1])),w,h,ax,ay)
    flat=Image.alpha_composite(h_pic,b_pic) if body_in_front else Image.alpha_composite(b_pic,h_pic)
    existing=sheet.crop((d*w,row*h,d*w+w,row*h+h))
    assert flat.tobytes()==existing.tobytes(),(key,label,d,i)
    pos=[]
    for j,(bp,hp,flat_px) in enumerate(zip(b_pic.getdata(),h_pic.getdata(),flat.getdata())):
     color=(bp[0]<<16)|(bp[1]<<8)|bp[2]
     if color not in active or bp[3]==0 or (not body_in_front and hp[3]==255):continue
     if bp[3]!=255 or (not body_in_front and hp[3]!=0):
      valid=False; continue
     assert flat_px==bp,(key,label,d,i,j)
     pos.append(j);used.add(color)
    positive=set(pos)
    # Protect only matching RGB pixels NOT visibly from the body, typically
    # a few pixels where the hairstyle shares a garment palette color.
    protected=[j for j,p in enumerate(flat.getdata())
      if j not in positive and p[3] and ((p[0]<<16)|(p[1]<<8)|p[2]) in active]
    if protected:frame_masks[str(row*8+d)]=spans(protected)
 if not valid or not used:
  print('not enabled',key,'potential alpha blend' if not valid else 'no exact active color');continue
 masks_keys=sorted(set(frame_masks.values()))
 ix={v:i for i,v in enumerate(masks_keys)}
 SHARED[key]={'pin':pin,'masks':masks_keys,'rows':{k:ix[v] for k,v in frame_masks.items()},
   'colors':sorted(used),'dyes':{d:[vals[color_index[c]] for c in sorted(used)] for d,vals in palette['variants'].items()}}
 changed+=len(frame_masks)
(DEST:=PATH.with_name('outfit-dye-proof.js')).write_text('globalThis.tavernDyeProof='+json.dumps(SHARED,separators=(',',':'))+';\n',encoding='utf8',newline='\n')
print(f'{len(SHARED)}/{len(DATA)} exact outfits; {changed} proven color masks; {DEST.stat().st_size} bytes.')
