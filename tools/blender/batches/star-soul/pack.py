"""Pack Blender frames without cropping, verify each tile pixel-for-pixel."""
import hashlib
import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont

root=Path(__file__).parent
rows=json.loads((root/'clips.json').read_text())
frames=root/'frames';out=root/'atlases';out.mkdir(exist_ok=True)
count=16;w=192;grid=4
res={'artist':'Ragna Tactics procedural Blender geometry (original)','frame':{'width':w,'height':w,'columns':grid,'count':count,'anchorX':96,'anchorY':109},'clips':[]}
sheets=Image.new('RGB',(882,((len(rows)+2)//3)*185),'#191721')
draw=ImageDraw.Draw(sheets)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',12)
for i,row in enumerate(rows):
    rid=row['id'];canvas=Image.new('RGBA',(w*grid,w*grid))
    peaks=[];inner=[]
    for j in range(count):
        im=Image.open(frames/rid/f'{j:02}.png').convert('RGBA')
        assert im.size==(w,w)
        a=im.getchannel('A');hist=a.histogram();pixels=sum(hist[14:]);bbox=a.point(lambda v:255 if v>=14 else 0).getbbox()
        assert bbox or (j==15 and rid in ('se_blaze_kick','sre_espa','sre_eswhoo')),(rid,j,'unexpected blank')
        assert bbox is None or (bbox[0]>=2 and bbox[1]>=2 and bbox[2]<=190 and bbox[3]<=190),(rid,j,bbox)
        assert not any(a.getpixel((x,y)) for x,y in [(0,0),(0,191),(191,0),(191,191)]),(rid,j,'corner')
        inner.append((pixels,bbox));canvas.paste(im,((j%grid)*w,(j//grid)*w))
    f=out/(rid+'.webp');canvas.save(f,lossless=True,method=6,exact=True)
    check=Image.open(f).convert('RGBA')
    assert check.size==(w*grid,w*grid) and check.tobytes()==canvas.tobytes(),rid
    row.update({'file':f.name,'bytes':f.stat().st_size,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),
        'alphaPixels':[min(v[0] for v in inner),max(v[0] for v in inner)],'uniqueFrames':len({hashlib.md5((frames/rid/f'{j:02}.png').read_bytes()).hexdigest() for j in range(count)})})
    assert row['uniqueFrames']==count,rid
    res['clips'].append(row)
    x=(i%3)*294;y=(i//3)*185
    draw.rounded_rectangle((x+6,y+6,x+286,y+177),radius=8,outline='#605369',fill='#2b2636')
    draw.text((x+13,y+13),row['name'],font=font,fill='#f4d692')
    for j,frame in enumerate([3,7,11]):
        px=x+11+j*91;py=y+59
        background=Image.new('RGBA',(89,89),['#203322','#46372d','#2a2938'][j])
        piece=Image.open(frames/rid/f'{frame:02}.png').convert('RGBA').resize((89,89),Image.Resampling.LANCZOS)
        background.alpha_composite(piece)
        sheets.paste(background.convert('RGB'),(px,py))
(out/'manifest.json').write_text(json.dumps(res,indent=2)+'\n')
sheets.save(root/'star-soul-contact-sheet.png')
print(len(rows),'clips; ',sum(r['bytes'] for r in rows),'bytes lossless with RGBA exact; clipped frames: 0.')
