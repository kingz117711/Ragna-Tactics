"""Package one original full-bleed environment render at both runtime resolutions.
Usage: python tools/world-art/finish.py MAP INPUT_IMAGE
The checked-in layout is the source of truth. This command only encodes art.
"""
import json
import sys
from pathlib import Path
from PIL import Image, ImageOps

def encode(directory, source):
    with Image.open(source) as image:
        # Preserve the composition. The renderer stretches by the same small aspect
        # ratio adjustment for every LOD, so landmarks never jump on upgrade.
        plate=ImageOps.exif_transpose(image).convert('RGB')
        plate.save(directory/'ground.webp',quality=95,method=5)
        size = 640
        folder = directory/'detail'
        folder.mkdir(exist_ok=True)
        for y in range(0,plate.height,size):
            for x in range(0,plate.width,size):
                # One source texel of real adjoining art on each available edge.
                tile=plate.crop((max(0,x-1),max(0,y-1),min(plate.width,x+size+1),min(plate.height,y+size+1)))
                tile.save(folder/(str(x//size)+'-'+str(y//size)+'.webp'),quality=95,method=4)
        path=directory/'layout.json'
        layout=json.loads(path.read_text())
        layout['detail']=dict(width=plate.width,height=plate.height,size=size,gutter=1)
        path.write_text(json.dumps(layout,separators=(',',':'))+'\n')
        for width,name,quality in [(790,'overview',87),(660,'preview',88)]:
            reduced=plate.resize((width,round(width*plate.height/plate.width)),Image.Resampling.LANCZOS)
            reduced.save(directory/(name+'.webp'),quality=quality,method=5)

if __name__=='__main__':
    root=Path('public/assets/world-art').resolve()
    directory=(root/sys.argv[1]).resolve()
    if directory.parent!=root or not (directory/'layout.json').is_file():
        raise ValueError('Choose an existing atlas map ID')
    encode(directory,sys.argv[2])
