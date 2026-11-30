"""Authored regional route plans in normalized world coordinates.

Each row is a route network, not a screen-space decorative shape. Three variants
use different tributary branches while retaining their regional geography.
"""
import math
from collections import deque

PLANS = {
 'prontera_meadow': '0,-.85 0,-.48 -.08,-.12 .05,.32 .12,.85 / -.08,-.12 -.48,.03 -.81,.38 / .05,.32 .54,.19 .84,.58',
 'prontera_culvert': '-.82,.73 -.62,.40 -.64,-.37 -.21,-.57 .24,-.57 .76,-.77 / -.64,-.37 -.24,-.10 .28,-.12 .72,.25 / -.24,-.10 -.25,.47 .28,.69',
 'labyrinth_forest': '-.83,.69 -.56,.51 -.55,.15 -.19,.13 -.21,-.32 .18,-.36 .15,-.78 / -.55,.15 -.80,-.17 -.68,-.58 / -.19,.13 .38,.27 .68,-.12 .80,-.64',
 'byalan_reef': '-.82,.71 -.51,.42 -.27,.17 .06,-.09 .40,-.20 .76,-.72 / -.27,.17 -.48,-.33 -.23,-.72 / .06,-.09 .40,.39 .79,.55',
 'mjolnir_mine': '-.86,.68 -.63,.46 -.40,.38 -.18,.05 .12,-.16 .37,-.45 .72,-.78 / -.40,.38 -.64,-.03 -.72,-.51 / .12,-.16 .48,.07 .80,.29 / .37,-.45 .03,-.66 -.18,-.82',
 'payon_forest': '-.83,.72 -.53,.53 -.42,.10 -.13,-.11 .24,-.30 .54,-.67 .80,-.75 / -.42,.10 -.71,-.25 -.66,-.68 / -.13,-.11 .30,.26 .73,.54',
 'payon_cave': '-.79,.76 -.59,.44 -.18,.49 .11,.13 -.11,-.12 -.43,-.36 -.21,-.70 .25,-.81 / .11,.13 .57,.11 .78,-.25 / -.43,-.36 -.78,-.61',
 'sunken_ship': '-.85,.64 -.65,.41 -.34,.41 -.14,.07 .19,.07 .44,-.27 .73,-.27 .81,-.67 / -.34,.41 -.35,-.14 -.65,-.42 / .44,-.27 .45,.40 .73,.65',
 'turtle_island': '-.85,.72 -.56,.43 -.29,.19 .09,.10 .33,-.29 .71,-.65 / -.29,.19 -.57,-.24 -.47,-.67 / .09,.10 .45,.46 .81,.56',
 'sograt_desert': '-.86,.62 -.55,.34 -.17,.22 .13,-.12 .52,-.38 .83,-.71 / -.17,.22 -.32,-.32 -.70,-.69 / .13,-.12 .36,.39 .76,.73',
 'sograt_rift': '-.79,.80 -.49,.57 -.35,.13 .08,-.01 .28,-.36 .65,-.68 / -.35,.13 -.69,-.17 -.56,-.62 / .08,-.01 .48,.37 .72,.54',
 'ant_hell': '-.84,.74 -.60,.48 -.34,.23 -.13,-.14 .20,-.30 .55,-.61 .81,-.69 / -.34,.23 -.63,-.05 -.78,-.43 / -.13,-.14 -.15,-.65 / .20,-.30 .55,.12 .76,.49',
 'morroc_pyramid': '-.82,.78 -.58,.51 -.58,.06 -.24,.06 -.24,-.45 .22,-.45 .22,-.78 / -.24,.06 .27,.16 .63,.16 .63,.63 / .22,-.45 .76,-.64',
 'morroc_sphinx': '-.79,.79 -.56,.49 -.18,.49 -.18,.04 .28,.04 .28,-.45 .71,-.45 / -.18,.04 -.62,-.28 -.75,-.69 / .28,.04 .75,.40 / .28,-.45 .12,-.81',
 'geffen_dungeon': '-.84,.69 -.57,.32 -.25,.12 -.36,-.28 -.02,-.57 .33,-.32 .64,-.61 .82,-.78 / -.25,.12 .18,.39 .63,.56 / -.36,-.28 -.73,-.60',
 'orc_village': '-.84,.75 -.53,.43 -.24,.24 .15,.09 .47,-.29 .78,-.56 / -.24,.24 -.57,-.18 -.70,-.61 / .15,.09 .40,.50 .76,.74',
 'orc_dungeon': '-.84,.71 -.60,.48 -.29,.22 -.05,.32 .26,.06 .39,-.35 .75,-.73 / -.29,.22 -.47,-.31 -.77,-.56 / .26,.06 .70,.29 / .39,-.35 .07,-.75',
 'clock_tower': '-.83,.77 -.56,.51 -.56,-.06 -.13,-.06 -.13,-.56 .30,-.56 .75,-.78 / -.13,-.06 .34,.28 .76,.28 / -.56,-.06 -.76,-.55 / .34,.28 .30,.72',
 'glast_heim': '-.80,.82 -.48,.52 -.19,.21 .04,-.05 .15,-.40 .15,-.81 / -.19,.21 -.61,.11 -.75,-.30 / .04,-.05 .53,.06 .78,-.27 / .15,-.40 -.28,-.59 -.67,-.75',
 'juno_plateau': '-.85,.71 -.52,.53 -.24,.12 .11,-.09 .40,-.39 .82,-.71 / -.24,.12 -.54,-.23 -.47,-.71 / .11,-.09 .44,.34 .78,.62',
 'magma_volcano': '-.83,.76 -.60,.46 -.28,.36 -.09,-.02 -.31,-.40 .03,-.67 .42,-.59 .79,-.79 / -.09,-.02 .35,.12 .67,.48 / -.31,-.40 -.70,-.64',
 'abyss_lake': '-.83,.77 -.55,.45 -.22,.39 .04,.04 .30,-.27 .72,-.71 / -.22,.39 -.43,-.07 -.22,-.53 / .04,.04 .48,.34 .78,.61',
 'thanatos_tower': '-.79,.81 -.55,.52 -.55,.13 -.17,.13 -.17,-.30 .20,-.30 .20,-.74 .71,-.78 / -.17,.13 .37,.36 .73,.61 / -.17,-.30 -.60,-.65',
 'ice_dungeon': '-.85,.72 -.55,.51 -.39,.10 -.12,-.04 .17,-.37 .47,-.26 .80,-.70 / -.39,.10 -.69,-.25 -.62,-.73 / -.12,-.04 .21,.40 .74,.65',
 'rachel_sanctuary': '-.81,.78 -.47,.53 -.18,.53 -.18,.03 -.18,-.44 .19,-.70 / -.18,.03 -.62,-.16 -.78,-.57 / -.18,.03 .37,.03 .67,.35 .80,.69 / .37,.03 .67,-.47',
 'biolabs_wing': '-.82,.75 -.57,.51 -.57,.09 -.13,.09 -.13,-.39 .31,-.39 .31,-.78 / -.57,.09 -.80,-.43 / -.13,.09 .36,.29 .78,.29 / .31,-.39 .78,-.58',
 'biolabs_core': '-.81,.80 -.53,.54 -.22,.54 -.22,.04 .19,.04 .19,-.41 .62,-.41 .80,-.76 / -.22,.04 -.64,-.26 -.77,-.71 / .19,.04 .61,.40 .78,.67',
}

def make_topology(m, rng, base_bounds):
    bx, by = (value * 2 for value in base_bounds)
    # Small asymmetric changes distinguish adjacent floors without rotating an
    # identical ring. Preserve portal/first hunt proximity for automatic farming.
    variant=m['variant']
    def point(token):
        x,y=map(float,token.split(','))
        return [round(bx*(x+.045*variant*math.sin(y*5))),round(by*(y+.035*variant*math.cos(x*4)))]
    routes=[[point(p) for p in line.split()] for line in PLANS[m['biome']].split('/')]
    approach,first=routes[0][:2]
    distance=math.dist(approach,first)
    entry=[round(first[i]+(approach[i]-first[i])*min(1,7/distance)) for i in range(2)]
    if m['id'] in ('arena','lair'):entry=[-5,8]
    routes[0][0]=entry
    labels=[s.strip() for s in m['subtitle'].split('·')]
    anchors=[routes[0][1],routes[1][-1],routes[0][-1]]
    zones=[dict(x=x,y=y,r=12,label=labels[min(i,len(labels)-1)]) for i,(x,y) in enumerate(anchors)]
    w,h=2*bx+1,2*by+1
    grid=[[False]*w for _ in range(h)]
    def disc(x,y,r):
        for j in range(max(2,y-r+by),min(h-2,y+r+by+1)):
            for i in range(max(2,x-r+bx),min(w-2,x+r+bx+1)):
                if (i-bx-x)**2+(j-by-y)**2<=r*r:grid[j][i]=True
    for line in routes:
        for a,b in zip(line,line[1:]):
            length=math.hypot(b[0]-a[0],b[1]-a[1])
            for k in range(math.ceil(length)+1):
                t=k/max(1,math.ceil(length));disc(round(a[0]+(b[0]-a[0])*t),round(a[1]+(b[1]-a[1])*t),14)
    for z in zones:disc(z['x'],z['y'],24)
    if m['type']=='Field' or m['id'] in ('arena','lair','payon'):
        for j in range(3,h-3):
            for i in range(3,w-3):
                x,y=(i-bx)/bx,(j-by)/by
                edge=.92+.025*math.sin(x*13+y*7+variant)
                if max(abs(x),abs(y))<edge:grid[j][i]=True
    start=tuple(entry);seen={start};queue=deque([start])
    while queue:
        x,y=queue.popleft()
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
            p=(x+dx,y+dy)
            if -bx<=p[0]<=bx and -by<=p[1]<=by and grid[p[1]+by][p[0]+bx] and p not in seen:seen.add(p);queue.append(p)
    assert all((z['x'],z['y']) in seen for z in zones),m['id']
    # Water and lava follow a side valley. Crossing is defined by the same road
    # geometry used in the material mask, never an unregistered picture.
    bands=[]
    if m['biome'] in ('prontera_meadow','payon_forest','turtle_island','byalan_reef','abyss_lake','magma_volcano'):
        bands=[[[round(bx*x),round(by*y)] for x,y in [(-1,-.22),(-.5,-.32),(-.12,-.20),(.4,-.35),(1,-.26)]]]
    bridges=[]
    for band in bands:
        for c,d in zip(band,band[1:]):
            for line in routes:
                for a,b in zip(line,line[1:]):
                    rx,ry=b[0]-a[0],b[1]-a[1];sx,sy=d[0]-c[0],d[1]-c[1]
                    den=rx*sy-ry*sx
                    if abs(den)<.001:continue
                    qx,qy=c[0]-a[0],c[1]-a[1]
                    t=(qx*sy-qy*sx)/den;u=(qx*ry-qy*rx)/den
                    if 0<=t<=1 and 0<=u<=1:
                        at=(round(a[0]+t*rx),round(a[1]+t*ry))
                        if all(math.dist(at,p)>10 for p in bridges):bridges.append(at)
    walk=[''.join('.' if (i-bx,j-by) in seen else '#' for i in range(w)) for j in range(h)]
    return dict(bounds=dict(x=bx,y=by),deploy=dict(x=entry[0],y=entry[1]),zones=zones,routes=routes,water_bands=bands,bridges=bridges,grid=grid,walk=walk)
