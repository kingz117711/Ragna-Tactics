"""Convert native prt_sewb4 without changing actors or Culvert 2F."""
import argparse
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
MAP, SOURCE = 'prontera-culvert-4f', 'prt_sewb4'
from collections import deque

# Southwest entrance, southwest room, southeast room, centre sump.
ANCHORS = [(43,152),(47,143),(150,150),(96,106)]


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


def run(archive):
    outer = load_module(Path(__file__).with_name('build-labyrinth-outer.py'), 'outer')
    helper = load_module(ROOT/'scripts/import_ragnago_maps.py', 'pilot')
    legacy = json.loads((ROOT/'src/dungeon-fields.json').read_text())[MAP]
    with tempfile.TemporaryDirectory(prefix='deep-drain-derived-') as tmp:
        scratch = Path(tmp)
        staged = scratch/'normalized-export.zip'
        package, original = outer.checked_source(archive, staged, SOURCE)
        main, *excluded = outer.components(original)
        if list(map(len, excluded)) != [399] or len(main) != 14152:
            raise ValueError('Unexpected native navigation components')
        (scratch/'src').mkdir()
        (scratch/'tools').mkdir()
        (scratch/'src/dungeon-fields.json').write_text(json.dumps({MAP:legacy}))
        helper.ROOT = scratch
        helper.PILOT = {MAP:SOURCE}
        helper.build(staged)
        out = scratch/'public/assets/imported-maps'/MAP
        scene = json.loads((out/'scene.json').read_text())
        actual = json.loads((scratch/'src/imported-map-data.json').read_text())[MAP]
        def world(cell):
            return {axis:round(actual['origin'][i]+cell[i]*actual['step'],6)
                    for i,axis in enumerate(('x','y'))}
        anchors = ANCHORS
        if not set(anchors).issubset(main):
            raise ValueError('Hunt or arrival anchor fell outside native floor')
        actual['entry'] = world(anchors[0])
        actual['zones'] = [dict(z, **world(c)) for z,c in zip(legacy['zones'],anchors[1:],strict=True)]
        scene['layout']['routes'] = [[list(world(p).values()) for p in route]
                                     for route in routes(main,anchors[0],anchors[1:])]
        ground = np.fromfile(out/'ground.bin',dtype='<f4').reshape(-1,8)
        outer.enlarge_world(scene, actual, ground)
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
        p['release'], p['packageSha256'] = 'map-sources-v2', outer.ARCHIVE_SHA
        p['verifiedPayloads'] = len(package['payloads'])
        p['worldScale'] = outer.WORLD_SCALE
        p['worldCellSize'] = actual['step']
        p['anchors'] = anchors
        p['excludedComponents'] = [
            {'count':len(c),'bounds':[np.min(c,axis=0).tolist(),np.max(c,axis=0).tolist()],
             'reason':'outside-map boundary strip'} for c in excluded]
        p['notes'] = ['Only the connected native floor is playable. No new bridges or channels were authored.',
                      'Hunt areas are seated in the native rooms with clear floor around them.',
                      'Terrain and scenery scale with navigation; actor sizes and gameplay tuning stay unchanged.']
        (out/'provenance.json').write_text(json.dumps(p,indent=2)+'\n')
        dest = ROOT/'public/assets/imported-maps'/MAP
        dest.mkdir(parents=True,exist_ok=True)
        for f in out.iterdir():
            shutil.copyfile(f,dest/f.name)
        nav = ROOT/'src/imported-map-data.json'
        fields = json.loads(nav.read_text())
        fields[MAP] = actual
        nav.write_text(json.dumps(fields,separators=(',',':')))
        assets = ROOT/'tools/imported-maps/assets.json'
        current = json.loads(assets.read_text())
        current['sources'][MAP] = SOURCE
        import hashlib
        def record(path):
            raw = path.read_bytes()
            return {'path':path.relative_to(ROOT).as_posix(),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}
        current['files'] = [record(nav) if f['path']=='src/imported-map-data.json' else f
                            for f in current['files'] if not f['path'].startswith('public/assets/imported-maps/'+MAP+'/')]
        current['files'].extend(record(f) for f in sorted(dest.iterdir()))
        assets.write_text(json.dumps(current,indent=2)+'\n')
        print(f'Deep Drain: {len(main)} connected cells, {len(scene["recipe"]["objects"])} source props')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive',type=Path)
    run(parser.parse_args().archive)
