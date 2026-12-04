"""Pack one rendered revision from 16 PNGs into a checked lossless atlas."""
import argparse
from pathlib import Path
from PIL import Image
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('frames',type=Path)
p.add_argument('output',type=Path)
a=p.parse_args()
sheet=Image.new('RGBA',(768,768))
seen=set()
for i in range(16):
    f=Image.open(a.frames/f'{i:02}.png').convert('RGBA')
    assert f.size==(192,192)
    alpha=f.getchannel('A')
    assert alpha.getextrema()[0]==0
    assert all(alpha.getpixel(xy)==0 for xy in ((0,0),(0,191),(191,0),(191,191)))
    seen.add(f.tobytes())
    sheet.paste(f,((i%4)*192,(i//4)*192))
assert len(seen)==16
sheet.save(a.output,lossless=True,method=6,exact=True)
with Image.open(a.output) as decoded:
    assert decoded.convert('RGBA').tobytes()==sheet.tobytes()
