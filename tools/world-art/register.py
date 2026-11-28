"""Apply measured image coordinates to the world layout after painting.
Registration entries use percentages of the full plate. Every paint LOD shares its rect.
"""
import json
import sys
from pathlib import Path
from math import exp,hypot

ROOT=Path('public/assets/world-art')
REG=Path(__file__).with_name('registration.json')

def register(key,data):
    path=ROOT/key/'layout.json'
    layout=json.loads(path.read_text())
    rect=layout['rect']
    relief=layout['relief']; ex,ey=relief['extent']; nx,ny=relief['nx'],relief['ny']
    def uv(x,y):
        return (100*((x-y)*22-rect[0])/rect[2],100*((x+y)*11-rect[1])/rect[3])
    def height(u,v):
        h=sum(amp*exp(-((u-cx)/rx)**2-((v-cy)/ry)**2) for cx,cy,rx,ry,amp in data.get('rises',[]))
        for cx,cy,rx,ry in data.get('pools',[]):
            radius=hypot((u-cx)/rx,(v-cy)/ry)
            t=min(1,max(0,(radius-.78)/.75)); s=t*t*(3-2*t)
            h=h*s-8*(1-s)
        return h
    relief['tenths']=[round(height(*uv(-ex+2*ex*i/(nx-1),-ey+2*ey*j/(ny-1)))*10)
                      for j in range(ny) for i in range(nx)]
    def world(point):
        u,v=point
        sx=rect[0]+u/100*rect[2]; sy=rect[1]+v/100*rect[3]
        for _ in range(6):
            h=height(u,(sy-rect[1])*100/rect[3])
            sy=rect[1]+v/100*rect[3]+h
        return dict(x=round((sx/22+sy/11)/2,3),y=round((sy/11-sx/22)/2,3))
    for mark,position in zip(layout['landmarks'],data['landmarks'],strict=True): mark.update(world(position))
    # Interaction corridors and spawn centers must remain in the map's simulation bounds.
    # Architecture outside this diamond can serve as a visible skyline landmark.
    def playable(point):
        pos=world(point)
        for axis in ('x','y'):
            limit=layout['bounds'][axis]-.75
            pos[axis]=round(max(-limit,min(limit,pos[axis])),3)
        return pos
    if 'routes' in data:
        routes=[]
        for image_route in data['routes']:
            points=[playable(point) for point in image_route]
            routes.append([[p['x'],p['y']] for p in points])
        layout['routes']=routes
        start=routes[0][0]
        layout['entry']=dict(x=start[0],y=start[1])
        layout['exit']=playable(data['routes'][0][-1])
        for zone,center in zip(layout['hunts'],data['hunts'],strict=True):
            zone.update(playable(center))
    # Existing deployments stay governed by MAPS and sim's default arrival.
    if key in ('forest','arena','morroc','lair','payon'):
        layout['entry']=dict(x=-5,y=8)
    # Graybox feature strokes are superseded by final paint registration.
    if 'feature' in layout:
        layout['accentMaterial']=layout.pop('feature')['material']
    layout['encounterCandidates']=data['candidates']
    layout['ripples']=[world(p) for p in data.get('ripples',[])]
    # Major architecture, vegetation groups, shadows and ground clutter are painted into
    # the registered plate. These small cutouts are editable live dressing.
    layout['props']=[dict(id=id,height=h,**world((u,v))) for id,h,u,v in data['dressing']]
    layout['foreground']=[dict(outline=r['outline'],foot=world(r['foot']),box=[min(x for x,y in r['outline']),min(y for x,y in r['outline']),max(x for x,y in r['outline']),max(y for x,y in r['outline'])]) for r in data.get('foreground',[])]
    path.write_text(json.dumps(layout,separators=(',',':'))+'\n')

if __name__=='__main__':
    reg=json.loads(REG.read_text())
    for key in sys.argv[1:] or reg: register(key,reg[key])
