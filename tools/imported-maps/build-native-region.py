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

def routes(play, entry, targets):
    floor = set(play)
    parents = {entry: None}
    todo = deque([entry])
    while todo:
        x,y = p = todo.popleft()
        for q in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if q in floor and q not in parents:
                parents[q] = p
                todo.append(q)
    result = []
    for point in targets:
        route = [point]
        while (point := parents[point]) is not None:
            route.append(point)
        route.reverse()
        # Keep turns and endpoints only.
        result.append([p for i,p in enumerate(route)
                       if i==0 or i==len(route)-1 or
                          (route[i-1][0]!=route[i+1][0] and route[i-1][1]!=route[i+1][1])])
    return result


def load_module(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def build_map(archive, scratch, map_id, config, release, source_hash, outer, legacy):
    source, scale = config['source'], config['scale']
    helper = load_module(ROOT/'scripts/import_ragnago_maps.py', 'pilot')
    scratch.mkdir()
    staged = scratch/'normalized-export.zip'
    package, original = outer.checked_source(archive, staged, source, source_hash)
    main, *excluded = outer.components(original)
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
    def world(cell):
        return {axis:round(actual['origin'][i]+cell[i]*actual['step'],6)
                for i,axis in enumerate(('x','y'))}
    anchors = list(map(tuple, config['anchors']))
    if not set(anchors).issubset(main):
        raise ValueError('Hunt or arrival anchor fell outside native floor')
    actual['entry'] = world(anchors[0])
    actual['zones'] = [dict(z, **world(c)) for z,c in zip(legacy['zones'],anchors[1:],strict=True)]
    scene['layout']['routes'] = [[list(world(p).values()) for p in route]
                                 for route in routes(main,anchors[0],anchors[1:])]
    ground = np.fromfile(out/'ground.bin',dtype='<f4').reshape(-1,8)
    outer.enlarge_world(scene, actual, ground, scale)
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
    p['worldScale'] = scale
    p['worldCellSize'] = actual['step']
    p['anchors'] = anchors
    p['excludedComponents'] = [
        {'count':len(c),'bounds':[np.min(c,axis=0).tolist(),np.max(c,axis=0).tolist()],
         'reason':'disconnected from the reviewed playable component'} for c in excluded]
    p['notes'] = ['Only the connected native floor is playable. No new bridges or channels were authored.',
                  'Hunt areas are seated in the native rooms with clear floor around them.',
                  'Terrain and scenery scale with navigation; actor sizes and gameplay tuning stay unchanged.']
    (out/'provenance.json').write_text(json.dumps(p,indent=2)+'\n')
    print(f'{map_id}: {len(main)} connected cells, {len(scene["recipe"]["objects"])} source props')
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
                   region['release'], region['sha256'], outer, legacy[map_id]) for map_id in ids}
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
