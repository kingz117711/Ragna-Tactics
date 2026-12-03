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
WORLD_SCALE = 1.5
DECK_LIFT = 0.4  # Avoid coplanar flicker on the two-tile apron.
NEIGHBORS = ((1,0),(-1,0),(0,1),(0,-1))


def checked_source(path, staged, source=SOURCE):
    directory = f'source-assets/{source}/'
    if hashlib.file_digest(path.open('rb'),'sha256').hexdigest()!=ARCHIVE_SHA:
        raise ValueError('Prontera package SHA-256 does not match the pinned release')
    with ZipFile(path) as original, ZipFile(staged,'w') as z:
        package = json.loads(original.read(directory+'package.json'))
        if package['source'] != source:
            raise ValueError('Wrong map package')
        for item in package['outputFiles']:
            name = item['path']
            raw = original.read(directory+name)
            if len(raw)!=item['bytes'] or hashlib.sha256(raw).hexdigest()!=item['sha256']:
                raise ValueError(f'Normalized source hash mismatch: {name}')
        entries = []
        for i,item in enumerate(package['payloads']):
            name = item['storedPath']
            raw = original.read(directory+name)
            if len(raw)!=item['storedBytes'] or hashlib.sha1(raw).hexdigest()!=item['sha1']:
                raise ValueError(f'Native payload hash mismatch: {name}')
            stored = str(i)+Path(name).suffix
            z.writestr(stored,raw)
            entries.append({**item,'storedPath':stored})
        z.writestr('export-index.json',json.dumps({'files':entries,'sourceVersion':'Rag-Map / map-sources-v2'}))
        manifest = json.loads(original.read(directory+'native-manifest.json'))
        shape = (manifest['height'], manifest['width'])
        return package, np.frombuffer(original.read(directory+'walk.bin'), np.uint8).reshape(shape)==1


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
    bridge_cells={};aprons={};routes=[]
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
        # Carry the same deck finish onto the first two walkable rows at
        # either end, making its floor connection visible through the seam.
        for u in (left-1, left, right, right+1):
            for w in range(v-2, v+3):
                x, y = xy(u, w, axis)
                if native_room_floor[y, x]:
                    aprons.setdefault((x, y), axis)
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
    return play,heights,bridge_cells,aprons,routes,excluded,native_room_floor,[
        arrival,seat((0,4),(26,172),arrival),
        seat((1,1),(59,62)),seat((3,0),(139,18))
    ]


def terrain_corner_heights(terrain, nav, room_floor, deck_corners):
    # Native terrain is made of 2x2-cell quads. Ignore vertical wall faces
    # and sample only the quad underneath the walkable side of each seam.
    step = nav['step']
    origin = np.array(nav['origin']) - step / 2
    quads = {}
    for triangle in terrain.reshape(-1, 3, 8):
        grid = np.rint((triangle[:, :2] - origin) / step).astype(int)
        if not np.all(np.ptp(grid, axis=0) == 2):
            continue
        k = tuple(grid.min(axis=0))
        quads.setdefault(k, []).append((grid, triangle[:, 2]))
    out = {}
    for x, y in deck_corners:
        candidates = []
        for cx in (x-1, x):
            for cy in (y-1, y):
                if not (0 <= cx < room_floor.shape[1] and 0 <= cy < room_floor.shape[0]
                        and room_floor[cy, cx]):
                    continue
                for grid, zs in quads.get((cx//2*2, cy//2*2), ()):
                    u, v = np.linalg.solve((grid[1:] - grid[0]).T, (x, y) - grid[0])
                    if min(u, v, 1-u-v) >= -1e-6:
                        candidates.append(float(zs[0] * (1-u-v) + zs[1] * u + zs[2] * v))
        if candidates:
            out[x, y] = candidates
    return out


def add_decks(dst, scene, heights, bridge_cells, aprons, nav, room_floor):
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
    decking = {**aprons, **bridge_cells}
    corners = {(x+dx, y+dy) for x, y in decking for dx in (0, 1) for dy in (0, 1)}
    native_seams = terrain_corner_heights(terrain, nav, room_floor, corners)
    deck_heights = {}
    for x, y in corners:
        adj = [heights[yy, xx] for xx in (x-1, x) for yy in (y-1, y)
               if 0 <= xx < heights.shape[1] and 0 <= yy < heights.shape[0]]
        nominal = sum(adj) / len(adj) / 10
        native = native_seams.get((x, y))
        deck_heights[x, y] = min(native, key=lambda z: (abs(z-nominal), z)) if native else nominal
    # All incident deck triangles reuse the same corners. Sample the deck
    # center on its triangle diagonal so moving units follow the deck surface.
    for (x,y),axis in sorted(decking.items()):
        if (x, y) in bridge_cells:
            heights[y, x] = round(5 * (deck_heights[x, y] + deck_heights[x+1, y+1]))
        for dx,dy in points:
            z = deck_heights[x+(dx+1)//2, y+(dy+1)//2] + DECK_LIFT
            u,v=(dx,dy) if axis==0 else (dy,dx)
            out.append((ox+(x+dx*.5)*step,oy+(y+dy*.5)*step,z,
                        (w+1+(u+1)*14.5)/(w+32),1-(1+(v+1)*14.5)/h,1,.5,.5))
    # An opaque source tile can cover a visible deck even when the nav grid
    # forbids standing on that tile. Replace only quads fully covered by a
    # bridge, never room tiles or the exposed sides of the bank.
    triangles = terrain.reshape(-1, 3, 8)
    grid = np.rint((triangles[:, :, :2] - (np.array(nav['origin']) - step / 2)) / step).astype(int)
    whole_quads = np.all(np.ptp(grid, axis=1) == 2, axis=1)
    keep = np.ones(len(triangles), dtype=bool)
    for i in np.nonzero(whole_quads)[0]:
        gx, gy = grid[i].min(axis=0)
        if all((gx+dx, gy+dy) in bridge_cells for dx in (0, 1) for dy in (0, 1)):
            z = min(deck_heights[gx+dx, gy+dy] for dx in (0, 1, 2) for dy in (0, 1, 2))
            if float(triangles[i, :, 2].max()) >= z:
                keep[i] = False
    ground = np.concatenate([triangles[keep].reshape(-1, 8), np.array(out, dtype='<f4')])
    scene['groundVertices']=len(ground)
    scene['deckVertices']=len(out)
    scene['deckDepthBias']=.020  # Native bank previously hid parts of the boardwalk centerline.
    return ground,extended,len(native_seams),int((~keep).sum())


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


def enlarge_world(scene, nav, ground):
    # Rendered props, terrain and the walk grid share a coordinate scale.
    # The original atlas pixels and all actor rendering stay unchanged.
    def scaled(values):
        return [round(v * WORLD_SCALE, 6) for v in values]
    def point(p):
        return dict(p, x=scaled([p['x']])[0], y=scaled([p['y']])[0])
    nav['worldScale'] = WORLD_SCALE
    nav['step'] = scaled([nav['step']])[0]
    nav['origin'] = scaled(nav['origin'])
    nav['bounds'] = {axis: v * WORLD_SCALE for axis, v in nav['bounds'].items()}
    layout = scene['layout']
    nav['entry'] = layout['entry'] = point(nav['entry'])
    nav['zones'] = layout['landmarks'] = [point(z) for z in nav['zones']]
    layout['routes'] = [[scaled(p) for p in route] for route in layout['routes']]
    relief = layout['relief']
    relief['step'] = nav['step']
    relief['origin'] = nav['origin']
    relief['extent'] = scaled(relief['extent'])
    relief['tenths'] = [round(v * WORLD_SCALE) for v in relief['tenths']]
    for p in scene['recipe']['objects']:
        for key in ('x', 'y', 'width', 'height', 'imageHeight'):
            p[key] *= WORLD_SCALE
        p['offset'] = scaled(p['offset'])
    if scene.get('water'):
        scene['water']['height'] *= WORLD_SCALE
    ground[:, :3] *= WORLD_SCALE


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
        walk,heights,decks,aprons,links,excluded,room_floor,seats=make_layout(native,relief)
        actual['walk']=[''.join('.' if b else '#' for b in row) for row in walk]
        def world(p):return {'x':round(actual['origin'][0]+p[0]*actual['step'],6),
                             'y':round(actual['origin'][1]+p[1]*actual['step'],6)}
        actual['entry']=layout['entry']=world(seats[0])
        actual['zones']=layout['landmarks']=[{**z,**world(p)} for z,p in zip(legacy['zones'],seats[1:])]
        layout['routes']=[[[v['x'],v['y']] for v in map(world,e['landings'])] for e in links]
        trim_starting_scenery(scene)
        ground,atlas,seam_count,covered_triangles=add_decks(dst,scene,heights,decks,aprons,actual,room_floor)
        relief['tenths']=heights.ravel().tolist()
        enlarge_world(scene,actual,ground)
        ground.astype('<f4', copy=False).tofile(dst/'ground.bin')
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
           'worldScale':WORLD_SCALE,'weldedTerrainCorners':seam_count,
           'deckMeshCells':len(decks)+len(aprons),'deckLift':round(DECK_LIFT*WORLD_SCALE,3),
           'deckAprons':sorted(aprons),'coveredTerrainTriangles':covered_triangles,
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
