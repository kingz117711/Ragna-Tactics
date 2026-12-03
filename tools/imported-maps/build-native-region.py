"""Convert a checked regional source package using reviewed, floor-safe map anchors."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile
from collections import deque

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]

def routes(play, entry, targets, portals=None):
    floor = set(play)
    doors = portals or {}
    result = []
    for root in [entry, *targets] if doors else [entry]:
        parents = {root: None}
        todo = deque([root])
        while todo:
            x,y = p = todo.popleft()
            neighbors = [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]
            if p in doors:
                neighbors.append(doors[p])
            for q in neighbors:
                if q in floor and q not in parents:
                    parents[q] = p
                    todo.append(q)
        if set(parents) != floor:
            raise ValueError('Reviewed floor must be reachable in both directions')
        if root != entry:
            continue
        for point in targets:
            route = [point]
            while (point := parents[point]) is not None:
                route.append(point)
            route.reverse()
            paths = [[route[0]]]
            for a,b in zip(route,route[1:]):
                if abs(a[0]-b[0])+abs(a[1]-b[1]) != 1:
                    paths.append([])
                paths[-1].append(b)
            for segment in paths:
                if len(segment) < 2:
                    continue
                # Keep turns and endpoints, never draw a line through the void at a door.
                result.append([p for i,p in enumerate(segment)
                               if i==0 or i==len(segment)-1 or
                                  (segment[i-1][0]!=segment[i+1][0] and segment[i-1][1]!=segment[i+1][1])])
    return result


def load_module(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def build_map(archive, scratch, map_id, config, release, source_hash, outer, legacy, portal_reference):
    source, scale = config['source'], config['scale']
    helper = load_module(ROOT/'scripts/import_ragnago_maps.py', 'pilot')
    scratch.mkdir()
    staged = scratch/'normalized-export.zip'
    package, original = outer.checked_source(archive, staged, source, source_hash)
    main, *rest = outer.components(original)
    selected = list(main)
    excluded = rest
    portals = config.get('portals', [])
    section = config.get('section')
    if section:
        x0, y0, x1, y1 = section['cells']
        h,w = original.shape
        if not (0 < x0 < x1 < w and 0 < y0 < y1 < h) or portals:
            raise ValueError('A native sector must be an interior rect without artificial portals')
        sector = np.zeros_like(original)
        sector[y0:y1,x0:x1] = original[y0:y1,x0:x1]
        selected = outer.components(sector)[0]
        if len(selected) != section['walkable']:
            raise ValueError('Source section component does not match its reviewed size')
    if portals:
        h,w = original.shape
        specks = {tuple(p) for p in config.get('excludedInteriorSpecks', [])}
        actual_specks = {c[0] for c in rest if len(c) == 1 and 0<c[0][0]<w-1 and 0<c[0][1]<h-1}
        if not specks.issubset(actual_specks):
            raise ValueError(f'{map_id}: reviewed interior specks no longer match the checked grid')
        all_rooms = [c for c in [main, *rest] if not (len(c) == 1 and c[0] in specks)
                     and any(0<x<w-1 and 0<y<h-1 for x,y in c)]
        excluded = [c for c in [main, *rest] if c not in all_rooms]
        if list(map(len,all_rooms)) != config['roomCells']:
            raise ValueError(f'{map_id}: unexpected interior rooms')
        selected = [p for c in all_rooms for p in c]
        room_id = {p:i for i,c in enumerate(all_rooms) for p in c}
        if any(room_id[tuple(w['from'])] == room_id[tuple(w['to'])] for w in portals):
            raise ValueError(f'{map_id}: door must link separate rooms')
    if list(map(len, excluded)) != config['excluded'] or len(main) != config['main']:
        raise ValueError(f'{map_id}: unexpected native navigation components')
    (scratch/'src').mkdir()
    (scratch/'tools').mkdir()
    (scratch/'src/dungeon-fields.json').write_text(json.dumps({map_id:legacy}))
    helper.ROOT = scratch
    helper.PILOT = {map_id:source}
    helper.build(staged)
    out = scratch/'public/assets/imported-maps'/map_id
    scene = json.loads((out/'scene.json').read_text())
    actual = json.loads((scratch/'src/imported-map-data.json').read_text())[map_id]
    shift = None
    if section:
        step=actual['step']
        x0,y0,x1,y1=section['cells']
        h,w=original.shape
        shift=[((x0+x1-w)/2)*step,((y0+y1-h)/2)*step]
        actual['origin']=[a-d for a,d in zip(actual['origin'],shift)]
        actual['bounds']={'x':(x1-x0)*step/2,'y':(y1-y0)*step/2}
        scene['layout']['relief']['origin']=actual['origin']
        scene['renderExtent']=[actual['bounds']['x'],actual['bounds']['y']]
        scene['tileColorShift']=shift
        objects=scene['recipe']['objects']
        for p in objects:
            p['x']=round(p['x']-shift[0],6);p['y']=round(p['y']-shift[1],6)
        scene['recipe']['objects']=[p for p in objects
            if abs(p['x'])<=actual['bounds']['x'] and abs(p['y'])<=actual['bounds']['y']]
        scene['sourceModelInstances']=len(scene['recipe']['objects'])
        actual['section']=section['cells']
        if 'saveVersion' in section:
            actual['sectionSaveVersion']=section['saveVersion']
        actual['variantCode']=section['variantCode']
        if section.get('bossAnchor'):
            actual['bossAnchor']=True
    def world(cell):
        return {axis:round(actual['origin'][i]+cell[i]*actual['step'],6)
                for i,axis in enumerate(('x','y'))}
    anchors = list(map(tuple, config['anchors']))
    if not set(anchors).issubset(selected):
        raise ValueError('Hunt or arrival anchor fell outside native floor')
    actual['entry'] = world(anchors[0])
    actual['zones'] = [dict(z, **world(c)) for z,c in zip(legacy['zones'],anchors[1:],strict=True)]
    if 'waterOpacity' in config and scene.get('water'):
        scene['water']['opacity'] = config['waterOpacity']
    if portals or section:
        floor=set(selected)
        h,w=original.shape
        actual['walk'] = [''.join('.' if (x,y) in floor else '#' for x in range(w)) for y in range(h)]
        if portals:
            actual['portals'] = portals
            scene['portals'] = [{'id':p['id'], 'at':world(p['from'])} for p in portals]
    scene['layout']['routes'] = [[list(world(p).values()) for p in route]
                                 for route in routes(selected,anchors[0],anchors[1:],
                                      {tuple(p['from']):tuple(p['to']) for p in portals})]
    deck_models = config.get('fixedDeckModels', [])
    if deck_models:
        objects = scene['recipe']['objects']
        if len(objects) != scene['sourceModelInstances'] or any(i < 0 or i >= len(objects) for i in deck_models):
            raise ValueError(f'{map_id}: reviewed bridge meshes no longer match source indices')
        for i in deck_models:
            objects[i]['noOcclusionFade'] = True
    ground = np.fromfile(out/'ground.bin',dtype='<f4').reshape(-1,8)
    if section:
        tri=ground.reshape(-1,3,8)
        center=tri[:,:,:2].mean(axis=1)-np.asarray(shift)
        keep=(abs(center[:,0])<actual['bounds']['x'])&(abs(center[:,1])<actual['bounds']['y'])
        ground=tri[keep].reshape(-1,8)
        ground[:,:2]-=np.asarray(shift,dtype=np.float32)
        scene['groundVertices']=len(ground)
    outer.enlarge_world(scene, actual, ground, scale)
    if section:
        for key in ('tileColorShift','renderExtent'):
            scene[key]=[round(value*scale,6) for value in scene[key]]
    for portal in scene.get('portals',[]):
        portal['at'] = {key:round(val*scale,6) for key,val in portal['at'].items()}
    ground.tofile(out/'ground.bin')
    atlas = Image.open(out/'ground.webp').convert('RGBA')
    overview, rect = helper.raster(ground[:,:6], atlas,
        resolution=min(1,640/((original.shape[0]+original.shape[1])*22*actual['step'])))
    scene['layout']['rect'] = rect
    overview.save(out/'overview.webp',lossless=True,method=4)
    (out/'scene.json').write_text(json.dumps(scene,separators=(',',':')))
    helper.compose_preview(out,scene)
    p = json.loads((out/'provenance.json').read_text())
    p.pop('exportFile',None)
    p['release'], p['packageSha256'] = release, source_hash
    p['verifiedPayloads'] = len(package['payloads'])
    if deck_models:
        p['fixedDeckModels'] = deck_models
    p['worldScale'] = scale
    p['worldCellSize'] = actual['step']
    p['anchors'] = anchors
    p['excludedComponents'] = [
        {'count':len(c),'bounds':[np.min(c,axis=0).tolist(),np.max(c,axis=0).tolist()],
         'reason':'disconnected from the reviewed playable component'} for c in excluded]
    p['notes'] = ['Only the connected native floor is playable. No new bridges or channels were authored.',
                  'Hunt areas are seated in the native rooms with clear floor around them.',
                  'Terrain and scenery scale with navigation; actor sizes and gameplay tuning stay unchanged.']
    if section:
        p['section']={**section,'rule':'One connected source-floor component in the declared crop.'}
        p['connectedPlayableCells']=len(selected)
        p['notes'][0]='A distinct, connected crop of the extracted map; no copied whole floor, replacement scenery or artificial teleports.'
    if portals:
        p['portalReference'] = portal_reference
        p['connectedPlayableCells'] = len(selected)
        p['roomCells'] = config['roomCells']
        p['portalCount'] = len(portals)
        p['notes'][0] = config.get('portalNote', 'Original interior floors remain intact and reachable through documented same-map doors.')
    (out/'provenance.json').write_text(json.dumps(p,indent=2)+'\n')
    print(f'{map_id}: {len(selected)} playable cells, {len(scene["recipe"]["objects"])} source props')
    return out, actual


def run(archive, region_path, requested):
    region = json.loads(region_path.read_text())
    configs = region['maps']
    ids = requested or list(configs)
    if not set(ids) <= configs.keys() or len(ids) != len(set(ids)):
        raise ValueError('Select distinct map IDs from the region file')
    legacy = json.loads((ROOT/'src/dungeon-fields.json').read_text())
    outer = load_module(Path(__file__).with_name('build-labyrinth-outer.py'), 'native_helpers')
    nav = ROOT/'src/imported-map-data.json'
    fields = json.loads(nav.read_text())
    assets = ROOT/'tools/imported-maps/assets.json'
    current = json.loads(assets.read_text())

    def record(path):
        raw = path.read_bytes()
        return {'path':path.relative_to(ROOT).as_posix(), 'bytes':len(raw),
                'sha256':hashlib.sha256(raw).hexdigest()}

    with tempfile.TemporaryDirectory(prefix='native-region-') as directory:
        scratch = Path(directory)
        # Validate and render all requested maps before installing any outputs.
        outputs = {map_id:build_map(archive, scratch/map_id, map_id, configs[map_id],
                   region['release'], region['sha256'], outer, legacy[map_id],
                   region.get('portalReference')) for map_id in ids}
        regenerated = ['public/assets/imported-maps/'+map_id+'/' for map_id in ids]
        current['files'] = [f for f in current['files'] if not f['path'].startswith(tuple(regenerated))]
        for map_id, (out, field) in outputs.items():
            dest = ROOT/'public/assets/imported-maps'/map_id
            dest.mkdir(parents=True, exist_ok=True)
            for f in dest.iterdir():
                if f.name not in {entry.name for entry in out.iterdir()}:
                    raise ValueError(f'{map_id}: stale asset needs deliberate cleanup: {f.name}')
            for f in out.iterdir():
                shutil.copyfile(f, dest/f.name)
            current['sources'][map_id] = configs[map_id]['source']
            current['files'].extend(record(f) for f in sorted(dest.iterdir()))
            fields[map_id] = field
        nav.write_text(json.dumps(fields,separators=(',',':')))
        current['files'] = [record(nav) if f['path']=='src/imported-map-data.json' else f
                            for f in current['files']]
        # A scoped rerun must match a whole-region run, independent of selection order.
        prefixes = ['public/assets/imported-maps/'+map_id+'/' for map_id in configs]
        regional_files = [f for f in current['files'] if f['path'].startswith(tuple(prefixes))]
        current['files'] = [f for f in current['files'] if not f['path'].startswith(tuple(prefixes))]
        for prefix in prefixes:
            current['files'].extend(sorted((f for f in regional_files if f['path'].startswith(prefix)),
                                           key=lambda f:f['path']))
        assets.write_text(json.dumps(current,indent=2)+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive',type=Path)
    parser.add_argument('region',type=Path)
    parser.add_argument('--map',action='append',default=[])
    args = parser.parse_args()
    run(args.archive, args.region, args.map)
