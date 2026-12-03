"""Derive the playable Outer Hedge from the verified Prontera package."""
import argparse
from collections import deque
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile
from zipfile import ZipFile

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SOURCE, MAP = 'prt_maze01', 'labyrinth-outer'
ARCHIVE_SHA = '7219e76164c3300b2a51da5ba845db714ed794d1e531003c39ad07ea755e42b8'
DIR = 'source-assets/' + SOURCE + '/'
NEIGHBORS = ((1,0),(-1,0),(0,1),(0,-1))


def checked_source(path, staged):
    if hashlib.file_digest(path.open('rb'),'sha256').hexdigest()!=ARCHIVE_SHA:
        raise ValueError('Prontera package SHA-256 does not match the pinned release')
    with ZipFile(path) as original, ZipFile(staged,'w') as z:
        package = json.loads(original.read(DIR+'package.json'))
        if package['source'] != SOURCE:
            raise ValueError('Wrong map package')
        for item in package['outputFiles']:
            name = item['path']
            raw = original.read(DIR+name)
            if len(raw)!=item['bytes'] or hashlib.sha256(raw).hexdigest()!=item['sha256']:
                raise ValueError(f'Normalized source hash mismatch: {name}')
        entries = []
        for i,item in enumerate(package['payloads']):
            name = item['storedPath']
            raw = original.read(DIR+name)
            if len(raw)!=item['storedBytes'] or hashlib.sha1(raw).hexdigest()!=item['sha1']:
                raise ValueError(f'Native payload hash mismatch: {name}')
            stored = str(i)+Path(name).suffix
            z.writestr(stored,raw)
            entries.append({**item,'storedPath':stored})
        z.writestr('export-index.json',json.dumps({'files':entries,'sourceVersion':'Rag-Map / map-sources-v2'}))
        return package,np.frombuffer(original.read(DIR+'walk.bin'),np.uint8).reshape(200,200)==1


def components(grid):
    todo=set((int(x),int(y)) for y,x in zip(*np.nonzero(grid))); result=[]
    while todo:
        first=min(todo);todo.remove(first);q=deque([first]);out=[]
        while q:
            x,y=q.popleft();out.append((x,y))
            for dx,dy in NEIGHBORS:
                p=x+dx,y+dy
                if p in todo: todo.remove(p);q.append(p)
        result.append(out)
    return sorted(result,key=lambda c:(-len(c),min(c)))


def make_layout(native, relief):
    found=components(native);rooms={};excluded=[]
    for pts in found:
        a=np.array(pts)
        center=np.median(a,axis=0)
        key=tuple(map(int,center//40))
        if len(pts)<250 or (a.max(0)-a.min(0)).max()>40 or key in rooms:
            excluded.append({'count':len(pts),'bounds':[a.min(0).tolist(),a.max(0).tolist()],
                             'reason':'single isolated cell' if len(pts)==1 else 'perimeter strip outside room floors'})
        else: rooms[key]=pts
    if len(rooms)!=25: raise ValueError('Expected the 25 native maze rooms')
    play=np.zeros_like(native)
    for pts in rooms.values():
        for x,y in pts: play[y,x]=True
    native_room_floor=play.copy()
    heights=np.array(relief['tenths'],dtype=int).reshape(200,200)
    original_heights=heights.copy()

    def candidate(a,b,axis):
        row=lambda p:p[1-axis]
        along=lambda p:p[axis]
        ar,br=rooms[a],rooms[b]
        aa,bb={},{}
        for p in ar: aa[row(p)]=max(aa.get(row(p),0),along(p))
        for p in br: bb[row(p)]=min(bb.get(row(p),200),along(p))
        options=[]
        def xy(u,v): return (u,v) if axis==0 else (v,u)
        for v in sorted(aa.keys()&bb.keys()):
            if not all(v+i in aa and v+i in bb for i in range(-2,3)): continue
            left,right=aa[v],bb[v]
            if right-left<2: continue
            xa,ya=xy(left,v);xb,yb=xy(right,v)
            slope=abs(original_heights[ya,xa]-original_heights[yb,xb])/(right-left)
            spread=sum(abs(aa[v+i]-left)+abs(bb[v+i]-right) for i in range(-2,3))
            options.append((right-left+1.1*slope+.6*spread,left,right,v))
        if not options: raise ValueError(f'No aligned landings for {a} and {b}')
        score,left,right,v=min(options)
        return score,a,b,axis,left,right,v

    edges=[]
    for a in sorted(rooms):
        for axis in (0,1):
            b=tuple(n+(i==axis) for i,n in enumerate(a))
            if b in rooms: edges.append(candidate(a,b,axis))
    groups={a:a for a in rooms}
    def root(a):
        while a!=groups[a]: a=groups[a]
        return a
    links,skip=[],[]
    for e in sorted(edges):
        _,a,b,*_=e
        ra,rb=root(a),root(b)
        if ra!=rb: groups[ra]=rb;links.append(e)
        else: skip.append(e)
    if len(links)!=24: raise ValueError('Maze connection plan is not spanning')
    # Add one alternate route in four quadrants where possible.
    for x,y in ((1,1),(3,1),(1,3),(3,3)):
        if skip:
            ix=min(range(len(skip)),key=lambda i:(abs(skip[i][1][0]-x)+abs(skip[i][1][1]-y),skip[i][0]))
            links.append(skip.pop(ix))
    def xy(u,v,axis): return (u,v) if axis==0 else (v,u)
    bridge_cells={};routes=[]
    for _,a,b,axis,left,right,v in links:
        one,two=xy(left,v,axis),xy(right,v,axis)
        z0=original_heights[one[1],one[0]];z1=original_heights[two[1],two[0]]
        added=0
        for u in range(left-1,right+2):
            for w in range(v-2,v+3):
                x,y=xy(u,w,axis)
                if native_room_floor[y,x] or (x,y) in bridge_cells: continue
                play[y,x]=True
                t=np.clip((u-left)/(right-left),0,1)
                heights[y,x]=round(z0+(z1-z0)*t)
                bridge_cells[x,y]=axis
                added+=1
        routes.append({'from':a,'to':b,'landings':[one,two],'addedCells':added,'widthCells':5})
    if len(components(play))!=1: raise ValueError('Derived playable layout must be connected')

    def seat(room, desired, away=None):
        def quality(p):
            x,y=p
            count=sum(play[yy,xx] for yy in range(max(0,y-6),min(200,y+7))
                     for xx in range(max(0,x-6),min(200,x+7)) if (xx-x)**2+(yy-y)**2<=36)
            return count-.42*((x-desired[0])**2+(y-desired[1])**2)**.5
        return max((p for p in rooms[room] if away is None or (p[0]-away[0])**2+(p[1]-away[1])**2>=36),key=quality)

    arrival=seat((0,4),(19,179))
    return play,heights,bridge_cells,routes,excluded,[
        arrival,seat((0,4),(26,172),arrival),
        seat((1,1),(59,62)),seat((3,0),(139,18))
    ]


def add_decks(dst, scene, heights, bridge_cells, nav):
    terrain=np.fromfile(dst/'ground.bin',dtype='<f4').reshape(-1,8)
    atlas=Image.open(dst/'ground.webp').convert('RGBA')
    w,h=atlas.size
    extended=Image.new('RGBA',(w+32,h));extended.paste(atlas,(0,0))
    deck=Image.new('RGBA',(32,32),'#80634a');d=ImageDraw.Draw(deck)
    for i,c in enumerate(('#8c6e51','#785a42','#947358','#7f614a')):
        y=i*8;d.rectangle((0,y,31,y+6),fill=c);d.line((0,y,31,y),fill='#a48a68')
        d.line((0,y+7,31,y+7),fill='#463a30')
        for x in (2,29):d.point((x,y+4),fill='#bbad86')
    extended.paste(deck,(w,0));extended.save(dst/'ground.webp',lossless=True,method=4)
    terrain[:,3]*=w/(w+32)
    step=nav['step'];ox,oy=nav['origin'];out=[]
    points=((-1,-1),(1,-1),(1,1),(-1,-1),(1,1),(-1,1))
    # Put each deck vertex at the mean of its adjacent derived cells.
    # Shared edges therefore have the exact same height.
    for (x,y),axis in sorted(bridge_cells.items()):
        for dx,dy in points:
            adj=[heights[yy,xx] for yy in (y,y+dy) for xx in (x,x+dx) if 0<=xx<200 and 0<=yy<200]
            z=sum(adj)/len(adj)/10
            u,v=(dx,dy) if axis==0 else (dy,dx)
            out.append((ox+(x+dx*.5)*step,oy+(y+dy*.5)*step,z,
                        (w+1+(u+1)*14.5)/(w+32),1-(1+(v+1)*14.5)/h,1,.5,.5))
    ground=np.concatenate([terrain,np.array(out,dtype='<f4')])
    ground.tofile(dst/'ground.bin')
    scene['groundVertices']=len(ground)
    return ground,extended


def trim_starting_scenery(scene):
    # Keep all native scenery, but clear the north and east landing sightlines.
    # These atlas rectangles identify four unique instances in the pinned import.
    blockers = {(2, 1828, 1679, 197, 119), (2, 375, 1861, 146, 89),
                (2, 678, 1861, 146, 89), (3, 0, 0, 172, 104)}
    props = [p for p in scene['recipe']['objects']
             if (p['sheet'], *p['sourceRect']) in blockers]
    if len(props) != len(blockers) or {(p['sheet'], *p['sourceRect']) for p in props} != blockers:
        raise ValueError('Starting scenery identities changed; recheck entrance sightlines')
    for prop in props:
        prop['width'] *= .4
        prop['imageHeight'] *= .4
        prop['offset'] = [offset * .4 for offset in prop['offset']]
        prop['height'] = max(40, prop['imageHeight'])


def run(path):
    spec=importlib.util.spec_from_file_location('pilot',ROOT/'scripts/import_ragnago_maps.py')
    helper=importlib.util.module_from_spec(spec);spec.loader.exec_module(helper)
    legacy=json.loads((ROOT/'src/dungeon-fields.json').read_text())[MAP]
    with tempfile.TemporaryDirectory(prefix='labyrinth-derived-') as t:
        scratch=Path(t); staged=scratch/'normalized-export.zip'
        package,native=checked_source(path,staged)
        (scratch/'src').mkdir()
        (scratch/'tools').mkdir()
        (scratch/'src/dungeon-fields.json').write_text(json.dumps({MAP:legacy}))
        helper.ROOT=scratch;helper.PILOT={MAP:SOURCE};helper.build(staged)
        dst=scratch/'public/assets/imported-maps'/MAP
        scene=json.loads((dst/'scene.json').read_text())
        actual=json.loads((scratch/'src/imported-map-data.json').read_text())[MAP]
        layout=scene['layout']; relief=layout['relief']
        walk,heights,decks,links,excluded,seats=make_layout(native,relief)
        relief['tenths']=heights.ravel().tolist()
        actual['walk']=[''.join('.' if b else '#' for b in row) for row in walk]
        def world(p):return {'x':round(actual['origin'][0]+p[0]*actual['step'],6),
                             'y':round(actual['origin'][1]+p[1]*actual['step'],6)}
        actual['entry']=layout['entry']=world(seats[0])
        actual['zones']=layout['landmarks']=[{**z,**world(p)} for z,p in zip(legacy['zones'],seats[1:])]
        layout['routes']=[[[v['x'],v['y']] for v in map(world,e['landings'])] for e in links]
        trim_starting_scenery(scene)
        ground,atlas=add_decks(dst,scene,heights,decks,actual)
        overview,rect=helper.raster(ground[:,:6],atlas,resolution=min(1,640/((200+200)*22*actual['step'])))
        layout['rect']=rect
        overview.save(dst/'overview.webp',lossless=True,method=4)
        (dst/'scene.json').write_text(json.dumps(scene,separators=(',',':')))
        helper.compose_preview(dst,scene)
        verified=json.loads((dst/'provenance.json').read_text())['verifiedSourceFiles']
        p={'verifiedSourceFiles':verified,'source':SOURCE,'release':'map-sources-v2','packageSha256':ARCHIVE_SHA,
           'verifiedPayloads':len(package['payloads']),'nativeWalkableCells':int(native.sum()),
           'nativeRoomCount':25,'excludedComponents':excluded,'connectorType':'authored-visible-boardwalks',
           'connectorCells':len(decks),'connections':links,'anchors':seats,
           'connectedPlayableCells':int(walk.sum()),
           'notes':['All 25 native room floors retained; links are authored, not claimed as native warps.',
                    'Boundary strip and isolated cell retained in the source archive but excluded from play.',
                    'No raw export files copied into the game.']}
        (dst/'provenance.json').write_text(json.dumps(p,indent=2)+'\n')
        dest=ROOT/'public/assets/imported-maps'/MAP;dest.mkdir(parents=True,exist_ok=True)
        for f in dst.iterdir(): shutil.copyfile(f,dest/f.name)
        nav=ROOT/'src/imported-map-data.json';fields=json.loads(nav.read_text());fields[MAP]=actual
        nav.write_text(json.dumps(fields,separators=(',',':')))
        inventory=ROOT/'tools/imported-maps/assets.json';m=json.loads(inventory.read_text())
        m['sources'][MAP]=SOURCE
        def record(path):
            raw=path.read_bytes()
            return {'path':path.relative_to(ROOT).as_posix(),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}
        keep=[record(nav) if e['path']=='src/imported-map-data.json' else e for e in m['files']
              if not e['path'].startswith('public/assets/imported-maps/'+MAP+'/')]
        if not any(e['path']=='src/imported-map-data.json' for e in keep):
            keep.insert(0,record(nav))
        keep.extend(record(f) for f in sorted(dest.iterdir()))
        m['files']=keep;inventory.write_text(json.dumps(m,indent=2)+'\n')
        print(len(links),'boardwalk links;',int(walk.sum()),'connected cells;',len(excluded),'excluded components',flush=True)


if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('archive',type=Path);run(a.parse_args().archive)
