"""Build the three-map pilot from the owner's verified local map export.

Requires Python, NumPy and Pillow. Only runtime conversions are committed;
the source archive, account data and unrelated client files are never copied.
"""
import argparse
from collections import deque
import hashlib
import io
import json
from pathlib import Path
import struct
import zipfile
import zlib

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PILOT = {'meadow': 'prt_fild08', 'forest': 'pay_fild01', 'prontera-culvert': 'prt_sewb1'}


def compose_preview(output, scene):
    preview=Image.open(output/'overview.webp').convert('RGBA')
    sheets=[Image.open(output/name).convert('RGBA') for name in scene['sheets']]
    x0,y0,w,h=scene['layout']['rect'];sx=preview.width/w;sy=preview.height/h
    relief=scene['layout']['relief']
    for prop in sorted(scene['recipe']['objects'],key=lambda p:p['x']+p['y']):
        x,y=prop['x'],prop['y']
        ix=int(np.clip(round((x-relief['origin'][0])/relief['step']),0,relief['nx']-1))
        iy=int(np.clip(round((y-relief['origin'][1])/relief['step']),0,relief['ny']-1))
        height=relief['tenths'][iy*relief['nx']+ix]/10
        a,b,c,d=prop['sourceRect']
        image=sheets[prop['sheet']].crop((a,b,a+c,b+d))
        image=image.resize((max(1,round(prop['width']*sx)),max(1,round(prop['imageHeight']*sy))),Image.Resampling.LANCZOS)
        left=round(((x-y)*22+prop['offset'][0]-x0)*sx)
        top=round(((x+y)*11-height+prop['offset'][1]-y0)*sy)
        preview.alpha_composite(image,(left,top))
    preview.save(output/'preview.webp',lossless=True,method=4)


def texture(data):
    if data[:4] != b'RGT1':
        return Image.open(io.BytesIO(data)).convert('RGBA')
    fmt, w, h, mips, compression, length = struct.unpack_from('<6I', data, 4)
    if fmt != 25 or compression != 1:
        raise ValueError(f'Unsupported RGT1 format {fmt}/{compression}')
    raw = zlib.decompress(data[28:], -15)
    if len(raw) != length:
        raise ValueError('Invalid RGT1 decoded length')
    header = struct.pack('<7I', 124, 0x81007, h, w, ((w+3)//4)*((h+3)//4)*16, 0, mips)
    header += bytes(44) + struct.pack('<8I',32,4,int.from_bytes(b'DX10','little'),0,0,0,0,0)
    header += struct.pack('<5I',0x1000,0,0,0,0)
    image = Image.open(io.BytesIO(b'DDS '+header+struct.pack('<5I',98,3,0,1,0)+raw))
    image.load()
    return image.convert('RGBA')


def largest_component(walk):
    left = walk.copy()
    h, w = walk.shape
    largest = []
    for y, x in zip(*np.nonzero(walk)):
        if not left[y, x]:
            continue
        left[y, x] = False
        queue = deque([(int(x), int(y))])
        found = []
        while queue:
            a, b = queue.popleft()
            found.append((a, b))
            for nx, ny in ((a+1,b),(a-1,b),(a,b+1),(a,b-1)):
                if 0 <= nx < w and 0 <= ny < h and left[ny,nx]:
                    left[ny,nx] = False
                    queue.append((nx,ny))
        if len(found) > len(largest):
            largest = found
    result = np.zeros_like(walk)
    for x, y in largest:
        result[y,x] = True
    return result


def raster(vertices, atlas, model=False, resolution=1, max_size=None):
    """Fixed-camera orthographic bake. Model images join the game's actor depth queue."""
    px = (vertices[:,0]-vertices[:,1])*22
    py = (vertices[:,0]+vertices[:,1])*11-vertices[:,2]
    x0, y0 = int(np.floor(px.min()))-2, int(np.floor(py.min()))-2
    x1, y1 = int(np.ceil(px.max()))+2, int(np.ceil(py.max()))+2
    if max_size is not None:
        resolution = min(resolution, max_size/max(x1-x0,y1-y0))
    width, height = max(1,int((x1-x0)*resolution)), max(1,int((y1-y0)*resolution))
    color = np.zeros((height,width,4), dtype=np.uint8)
    depth = np.full((height,width), -np.inf, dtype=np.float32)
    xy = np.stack(((px-x0)*resolution,(py-y0)*resolution),axis=1)
    tex = np.asarray(atlas)
    for n in range(0,len(vertices),3):
        v = vertices[n:n+3]
        q = xy[n:n+3]
        lx=max(0,int(np.floor(q[:,0].min())));rx=min(width-1,int(np.ceil(q[:,0].max())))
        ly=max(0,int(np.floor(q[:,1].min())));ry=min(height-1,int(np.ceil(q[:,1].max())))
        if rx < lx or ry < ly:
            continue
        denominator=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
        if abs(denominator)<1e-8:
            continue
        yy,xx=np.mgrid[ly:ry+1,lx:rx+1];xx=xx+.5;yy=yy+.5
        a=((q[1,1]-q[2,1])*(xx-q[2,0])+(q[2,0]-q[1,0])*(yy-q[2,1]))/denominator
        b=((q[2,1]-q[0,1])*(xx-q[2,0])+(q[0,0]-q[2,0])*(yy-q[2,1]))/denominator
        c=1-a-b
        inside=(a>=-1e-5)&(b>=-1e-5)&(c>=-1e-5)
        d=a*(v[0,0]+v[0,1]+v[0,2]/22)+b*(v[1,0]+v[1,1]+v[1,2]/22)+c*(v[2,0]+v[2,1]+v[2,2]/22)
        u=a*v[0,3]+b*v[1,3]+c*v[2,3]
        t=a*v[0,4]+b*v[1,4]+c*v[2,4]
        t=1-t  # Client atlas V is inverted for both terrain and model payloads.
        tx=np.clip((u*tex.shape[1]).astype(int),0,tex.shape[1]-1)
        ty=np.clip((t*tex.shape[0]).astype(int),0,tex.shape[0]-1)
        sample=tex[ty,tx].copy()
        light=a*v[0,5]+b*v[1,5]+c*v[2,5]
        sample[:,:,:3]=np.clip(sample[:,:,:3]*(.65+.35*light[:,:,None]),0,255).astype(np.uint8)
        mask=inside&(d>=depth[ly:ry+1,lx:rx+1])&(sample[:,:,3]>=115)
        color[ly:ry+1,lx:rx+1][mask]=sample[mask]
        depth[ly:ry+1,lx:rx+1][mask]=d[mask]
    return Image.fromarray(color), [x0,y0,x1-x0,y1-y0]


def build(path):
    original=json.loads((ROOT/'src/dungeon-fields.json').read_text())
    navigation={}
    with zipfile.ZipFile(path) as archive:
        report=json.loads(archive.read('export-index.json'))
        entries={e['logicalPath']:e for e in report['files']}
        for e in entries.values():
            raw=archive.read(e['storedPath'])
            if len(raw)!=e['storedBytes'] or hashlib.sha1(raw).hexdigest()!=e['sha1']:
                raise ValueError('Source hash mismatch: '+e['logicalPath'])
        def read(logical):
            e=entries[logical.lstrip('/')]
            raw=archive.read(e['storedPath'])
            return zlib.decompress(raw,-15) if e['storedPath'].endswith('.dz') else raw
        def read_texture(source, stem):
            candidates=[e for k,e in entries.items() if k.startswith('maps/'+source+'/') and Path(k).stem==stem and k.endswith(('.png','.webp','.rgt'))]
            if len(candidates)!=1:
                raise ValueError('Ambiguous texture '+source+'/'+stem)
            return texture(archive.read(candidates[0]['storedPath']))
        for target,source in PILOT.items():
            print('Converting',source,'->',target,flush=True)
            output=ROOT/'public/assets/imported-maps'/target
            output.mkdir(parents=True,exist_ok=True)
            scene=json.loads(read('maps/'+source+'/manifest.json'))
            w,h=scene['width'],scene['height']
            legacy=original[target]
            bounds=legacy['bounds']
            scale=max(w/(2*bounds['x']),h/(2*bounds['y']))
            step=1/scale
            origin=[(-w/2+.5)/scale,(-h/2+.5)/scale]
            height_factor=22/scale
            heights=np.frombuffer(read(scene['files']['height.bin']),dtype='<f4').reshape(h,w)
            raw_walk=np.frombuffer(read(scene['files']['walk.bin']),dtype=np.uint8).reshape(h,w)
            walk=largest_component(raw_walk==1)
            cells=np.stack(np.nonzero(walk)[::-1],axis=1)
            def snap(p):
                q=np.array([(p['x']-origin[0])/step,(p['y']-origin[1])/step])
                cell=cells[np.argmin(((cells-q)**2).sum(axis=1))]
                return {'x':round(float(origin[0]+cell[0]*step),6),'y':round(float(origin[1]+cell[1]*step),6)}
            entry=snap(legacy['deploy'])
            zones=[{**z,**snap(z)} for z in legacy['zones']]
            navigation[target]={'source':source,'bounds':bounds,'origin':origin,'step':step,'entry':entry,'zones':zones,
                                'walk':[''.join('.' if b else '#' for b in row) for row in walk]}
            relief={'nx':w,'ny':h,'extent':[w/2/scale,h/2/scale],'origin':origin,'step':step,
                    'tenths':np.round(heights.ravel()*height_factor*10).astype(int).tolist()}
            ground=np.frombuffer(read(scene['files']['terrain.bin']),dtype='<f4').reshape(-1,6).copy()
            models=np.frombuffer(read(scene['files']['models.bin']),dtype='<f4').reshape(-1,scene['modelVertexStride']).copy()
            def transform(v):
                a=v[:,0].copy();b=v[:,1].copy();c=v[:,2].copy()
                v[:,0]=(a-w/2)/scale;v[:,1]=(c-h/2)/scale;v[:,2]=b*height_factor
            transform(ground);transform(models)
            lighting_uv=np.frombuffer(read(scene['files']['lightuv.bin']),dtype='<f4').reshape(-1,2)
            np.concatenate([ground,lighting_uv],axis=1).astype('<f4').tofile(output/'ground.bin')
            albedo=read_texture(source,'atlas');model_image=read_texture(source,'models')
            albedo.save(output/'ground.webp',lossless=True,method=4)
            light_image=Image.frombytes('RGBA',(scene['lighting']['width'],scene['lighting']['height']),read(scene['files']['lightmap.bin']))
            light_image.save(output/'lighting.webp',lossless=True,method=4)
            tilecolor=np.frombuffer(read(scene['files']['tilecolor.bin']),dtype=np.uint8).reshape(h,w)
            Image.fromarray(tilecolor).save(output/'tilecolor.png')
            sheets=[];sheet=Image.new('RGBA',(2048,2048));sx=sy=row_height=0
            objects=[]; large_models=0
            def save_sheet():
                name=f'objects-{len(sheets)}.webp';sheet.save(output/name,lossless=True,method=4);sheets.append(name)
            # Bake the actual model triangles, not generated substitute scenery.
            for i,chunk in enumerate(scene['modelChunks']):
                vertices=models[chunk['first']:chunk['first']+chunk['count']]
                if len(vertices)==0:
                    continue
                # Large ships must fit a texture without cropping or shrinking their world dimensions.
                image,rect=raster(vertices,model_image,model=True,max_size=2048)
                large_models += max(rect[2:]) > 2048
                if sx+image.width>2048:
                    sx=0;sy+=row_height;row_height=0
                if sy+image.height>2048:
                    save_sheet();sheet=Image.new('RGBA',(2048,2048));sx=sy=row_height=0
                sheet.paste(image,(sx,sy))
                x=float((vertices[:,0].min()+vertices[:,0].max())/2)
                y=float((vertices[:,1].min()+vertices[:,1].max())/2)
                ix=int(np.clip(round((x-origin[0])/step),0,w-1));iy=int(np.clip(round((y-origin[1])/step),0,h-1))
                base=(x+y)*11-float(heights[iy,ix])*height_factor
                objects.append({'x':x,'y':y,'height':max(40,rect[3]),'imported':True,'sheet':len(sheets),
                                'sourceRect':[sx,sy,image.width,image.height],
                                'offset':[rect[0]-(x-y)*22,rect[1]-base], 'width':rect[2],'imageHeight':rect[3]})
                sx+=image.width;row_height=max(row_height,image.height)
                if i%200==0:
                    print('  models',i,'/',len(scene['modelChunks']),flush=True)
            save_sheet()
            # Ground overview and atlas card use exactly the same projection as live play.
            overview,rect=raster(ground,albedo,resolution=min(1,640/((w+h)*22/scale)))
            overview.save(output/'overview.webp',lossless=True,method=4)
            layout={'relief':relief,'rect':rect,'entry':entry,'landmarks':zones,'routes':legacy['road']}
            built={'id':target,'source':source,'imported':True,'layout':layout,
                   'recipe':{'objects':objects,'structures':[],'feature':'imported','seed':0},
                   'groundVertices':len(ground),'sheets':sheets,'sourceModelInstances':len(scene['modelChunks']),
                   'sourceVersion':report.get('sourceVersion'),'textureV':'terrain-and-model-flipped'}
            if scene.get('water'):
                built['water']={'height':scene['water']['level']*height_factor,'sourceType':scene['water']['type']}
            (output/'scene.json').write_text(json.dumps(built,separators=(',',':')))
            compose_preview(output,built)
            provenance={'source':source,'exportFile':Path(path).name,'sha256':hashlib.sha256(Path(path).read_bytes()).hexdigest(),
                        'verifiedSourceFiles':[{k:e[k] for k in ['logicalPath','sha1','storedBytes']} for e in entries.values() if e['logicalPath'].startswith('maps/'+source+'/')],
                        'walkableSourceCells':int((raw_walk==1).sum()),'connectedPlayableCells':int(walk.sum()),'worldCellSize':step,
                        'notes':['Largest connected source walkable component is used for play.','Geometry is uniformly scaled into existing game bounds; sprite pixels are unchanged.','Model triangles are baked at the fixed game camera for depth sorting with characters.','Water animation and original client shaders are not reproduced.']}
            if large_models:
                provenance['modelsBakedAtReducedRasterResolution'] = large_models
            (output/'provenance.json').write_text(json.dumps(provenance,indent=2))
            print('Done',target,'sheets',len(sheets),'connected cells',int(walk.sum()),flush=True)
    (ROOT/'src/imported-map-data.json').write_text(json.dumps(navigation,separators=(',',':')))
    write_asset_manifest()


def write_asset_manifest():
    files=[ROOT/'src/imported-map-data.json']
    files.extend(sorted(p for p in (ROOT/'public/assets/imported-maps').rglob('*') if p.is_file()))
    manifest={'sources':PILOT,'files':[{'path':p.relative_to(ROOT).as_posix(), 'bytes':p.stat().st_size,
               'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in files]}
    folder=ROOT/'tools/imported-maps';folder.mkdir(exist_ok=True)
    (folder/'assets.json').write_text(json.dumps(manifest,indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('export',type=Path)
    build(parser.parse_args().export)
