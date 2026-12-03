"""Convert the native prt_maze02 islands and crossing without changing actors."""
import argparse
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
MAP, SOURCE = 'labyrinth-2f', 'prt_maze02'
ANCHORS = [(93, 151), (88, 167), (78, 43), (112, 38)]
BRIDGE = [(106, 74), (106, 126)]


def load_module(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def run(archive):
    outer = load_module(Path(__file__).with_name('build-labyrinth-outer.py'), 'outer')
    helper = load_module(ROOT/'scripts/import_ragnago_maps.py', 'pilot')
    legacy = json.loads((ROOT/'src/dungeon-fields.json').read_text())[MAP]
    with tempfile.TemporaryDirectory(prefix='waystone-derived-') as tmp:
        scratch = Path(tmp)
        staged = scratch/'normalized-export.zip'
        package, original = outer.checked_source(archive, staged, SOURCE)
        main, *excluded = outer.components(original)
        assert sorted(map(len, excluded)) == [399,400] and len(main) == 9504
        assert set(ANCHORS + BRIDGE).issubset(main)
        assert all((106,y) in main for y in range(74,127))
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
        actual['entry'] = world(ANCHORS[0])
        actual['zones'] = [dict(z, **world(c)) for z,c in zip(legacy['zones'],ANCHORS[1:])]
        scene['layout']['routes'] = [list(world(p).values()) for p in BRIDGE]
        scene['layout']['routes'] = [scene['layout']['routes']]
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
        p['nativeBridgeLandings'] = BRIDGE
        p['anchors'] = ANCHORS
        p['excludedComponents'] = [
            {'count':len(c),'bounds':[np.min(c,axis=0).tolist(),np.max(c,axis=0).tolist()],
             'reason':'outside-map boundary strip' if len(c)==399 else 'disconnected peripheral bank; no native crossing'}
            for c in excluded]
        p['notes'] = ['Both main islands and the native wooden bridge use the original connected floor.',
                      'The detached bank remains in the source and terrain but is not populated or playable.',
                      'Terrain and scenery scale with navigation; actor sizes and gameplay stay unchanged.']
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
        print(f'Waystone: {len(main)} connected cells, native crossing, {len(scene["recipe"]["objects"])} source props')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive',type=Path)
    run(parser.parse_args().archive)
