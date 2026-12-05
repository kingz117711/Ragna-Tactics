"""Copy a small, byte-verified native layer selection from the owner's reference project."""
import hashlib,json,sys
from pathlib import Path

root=Path(__file__).resolve().parents[1]
target=root/'public/assets/cosmetic-wardrobe'
base=root/'public/assets'
def read(path):return json.loads(path.read_text(encoding='utf-8-sig'))
def sha(data):return hashlib.sha256(data).hexdigest()
def routes(meta,job):
 return {k.split(':')[1]:v for k,v in meta['actions'].items() if k.startswith(f'{job}:')}
styles=(2,5,12,17,24)
pieces=('halo','catEars','ribbon','glasses','mask','flower','wings')
index=read(base/'index.json')
body={k:read(base/'wardrobe'/r['meta']) for k,r in index['wardrobe'].items() if k.startswith('base-')}
desired={f'hair-{sex}-{style}-{dye}' for sex in 'mf' for style in styles for dye in range(9)}
desired.update(f'piece-{piece}-{sex}' for piece in pieces for sex in 'mf')
def verify(pack):
 assert pack['anchor']==index['anchor'] and set(pack['assets'])==desired
 for name,rec in pack['assets'].items():
  for what in ('meta','image'):
   p=target/rec[what]
   if name in index['wardrobe']:p=base/'wardrobe'/rec[what]
   blob=p.read_bytes()
   assert len(blob)==rec[what+'Bytes'] and sha(blob)==rec[what+'Sha256'],(name,what)
  m=read((base/'wardrobe' if name in index['wardrobe'] else target)/rec['meta'])
  assert not m.get('clock'),name
  for k,b in body.items():
   _,job,sex=k.split('-')
   if sex != name.split('-')[1 if name.startswith('hair-') else 2]: continue
   for route,source in b['actions'].items():
    d=routes(m,job)[route]
    assert d['delay']==source['delay'] and len(d['frames'])==len(source['frames']),(name,k,route)
 print(f"Verified {len(body)//2} native jobs and {len(pack['assets'])} hair/accessory records")
if sys.argv[1:]==['--verify']:
 verify(read(target/'catalog.json'))
elif len(sys.argv)==3:
 donor=Path(sys.argv[1]); commit=sys.argv[2]; catalog=read(donor/'catalog.json')
 assert len(commit)==40
 # The previously imported game bodies must be the exact same native routes.
 for name,rec in index['wardrobe'].items():
  assert rec['meta']==catalog['assets'][name]['meta'] and rec['image']==catalog['assets'][name]['image'],name
 target.mkdir(exist_ok=True)
 entries={}
 for name in sorted(desired):
  rec=catalog['assets'][name]
  for what in ('meta','image'):
   blob=(donor/rec[what]).read_bytes()
   assert len(blob)==rec[what+'Bytes'] and sha(blob)==rec[what+'Sha256']
   if name not in index['wardrobe']:(target/rec[what]).write_bytes(blob)
  entries[name]=rec
 pack=dict(version=1,anchor=catalog['anchor'],source=dict(repo='KzeR7/Prontera-Grind',revision=commit,path='assets/wardrobe/v5'),assets=entries)
 (target/'catalog.json').write_bytes((json.dumps(pack,separators=(',',':'))+'\n').encode('utf-8'))
 verify(pack)
else:
 raise SystemExit('Usage: import_cosmetic_wardrobe.py <Prontera-Grind/assets/wardrobe/v5> <commit> or --verify')
