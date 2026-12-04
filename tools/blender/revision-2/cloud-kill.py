"""Cloud Kill, original low poison FX. Blender 4.3+.
blender -b -t 2 -P cloud.py -- frames
"""
import bpy, sys
from pathlib import Path
from mathutils import Vector
from math import cos,sin,pi,sqrt
TAU=2*pi
out=Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=12
s.cycles.use_denoising=False;s.cycles.transparent_max_bounces=16
s.render.film_transparent=True;s.render.resolution_x=s.render.resolution_y=192
s.render.resolution_percentage=100;s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='Standard'
bpy.ops.object.camera_add(location=(0,-10,8));c=bpy.context.object
c.rotation_euler=(Vector((0,0,.78))-c.location).to_track_quat('-Z','Y').to_euler()
c.data.type='ORTHO';c.data.ortho_scale=9.3;s.camera=c
DARK=(.019,.008,.028);BLACK=(.032,.014,.044);PURPLE=(.076,.026,.113);BLUSH=(.15,.058,.175)
MOSS=(.21,.37,.031);LIME=(.67,.98,.096);PALE=(.85,1,.48)
cache={};objs=[]
def mat(col,a):
    a=max(0,min(1,round(a*32)/32));key=(col,a)
    if key in cache:return cache[key]
    m=bpy.data.materials.new(str(key));m.use_nodes=True
    n=m.node_tree.nodes;n.clear();l=m.node_tree.links
    e=n.new('ShaderNodeEmission');e.inputs[0].default_value=(*col,1)
    out=n.new('ShaderNodeOutputMaterial')
    if a==1:l.new(e.outputs[0],out.inputs[0])
    else:
        mix=n.new('ShaderNodeMixShader');mix.inputs[0].default_value=a
        l.new(n.new('ShaderNodeBsdfTransparent').outputs[0],mix.inputs[1]);l.new(e.outputs[0],mix.inputs[2]);l.new(mix.outputs[0],out.inputs[0])
    cache[key]=m;return m

def geom(name,verts,faces,materials,indices=()):
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);s.collection.objects.link(ob);objs.append(ob)
    for m in materials:mesh.materials.append(m)
    for f,j in zip(mesh.polygons,indices):f.material_index=j

def vein(name,pts,width,col,a=1):
    if a<.035:return
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=width;cu.bevel_resolution=1
    sp=cu.splines.new('POLY');sp.points.add(len(pts)-1)
    for p,xyz in zip(sp.points,pts):p.co=(*xyz,1)
    ob=bpy.data.objects.new(name,cu);s.collection.objects.link(ob);objs.append(ob);cu.materials.append(mat(col,a))

def ease(x):
    x=max(0,min(1,x));return x*x*(3-2*x)

def renderframe(t):
    # The reagent first appears tightly at the aimed cell, spreads as an oily
    # membrane, lingers, then retracts; only residual edge stains remain.
    impact=ease(t/.135);fade=ease((t-.67)/.34)
    R=(.55+2.56*impact)*(1-.68*fade);op=(.75+.25*impact)*(1-fade)
    N=96;freq=TAU/N
    def point(theta,r=1,z=.045):
        # Coherent contour retained across frames rather than randomized puffs.
        lobe=1+.082*sin(3*theta+.42)+.065*cos(7*theta-.5)+.047*sin(13*theta+1.1)+.019*sin(23*theta-2*t)
        distort=R*r*lobe
        return (distort*cos(theta),distort*(.84*sin(theta)+.050*cos(2*theta+.4)),z)
    def centerheight(theta,r):
        return .035+(1-r*r)*(.25+.16*sin(theta*3+3*t+r*5)**2)+.13*(1-r)*sin(theta*2+2*t)**2
    bands=(0,.22,.43,.65,.82,.93,1)
    vertices=[point(j*freq,r,centerheight(j*freq,r)) for r in bands for j in range(N)]
    polygons=[];idx=[]
    layers=[mat(PURPLE,op),mat(BLACK,op),mat(DARK,op*.97),mat(BLUSH,op*.82),mat(DARK,op*.72)]
    for i in range(len(bands)-1):
        for j in range(N):
            nxt=(j+1)%N
            polygons.append((i*N+j,(i+1)*N+j,(i+1)*N+nxt,i*N+nxt))
            tide=sin(j*freq*3.7+i*.95+t*3.1)+.53*sin(j*.58+i*t)
            idx.append(4 if i==5 else ((3 if i==2 else 0) if tide>1.12 else (1 if tide>.1 else 2)))
    geom('dark violet corrosive film',vertices,polygons,layers,idx)
    # Broad creeping vapor ribbons over the film, not individual puffs.
    # Tapered strips lift off the floor, drift sideways, then fall back into
    # the dark footprint so it reads as a gas hazard rather than spilled paint.
    for i, (bend, length) in enumerate([(.23,2.28),(.91,1.83),(2.98,2.54),(4.31,1.38),(5.34,1.86)]):
        strip=[]; segments=25
        airy=op*.48*ease((t-.10)/.24)
        for j in range(segments):
            q=j/(segments-1);angle=bend+length*q+.17*sin(3*t+i)
            taper=sin(pi*q)**.62
            for k in range(4):
                p0=point(angle,.37+.17*k+.078*cos(q*TAU+i+t*3),.42+.28*taper+.43*(k/3)*taper)
                strip.append(p0)
        faces=[]; indices=[]
        bands_air=[mat(BLUSH,airy*.20),mat(BLUSH,airy*.44),mat((.24,.105,.29),airy*.63),mat((.34,.19,.38),airy*.40)]
        for j in range(segments-1):
            for k in range(3):
                b=j*4+k; faces.append((b,b+1,b+5,b+4))
                indices.append(k+1 if 3<j<21 else 0)
        geom('creeping violet vapor ribbon',strip,faces,bands_air,indices)
    # Organic, interrupted highlights: no complete outline or circular rune.
    for i,(a0,length) in enumerate([(.20,.69),(1.16,.29),(1.87,.58),(2.68,.32),(3.32,.88),(4.54,.47),(5.28,.64),(6.03,.17)]):
        start=a0+.13*sin(t*4+i)
        pts=[point(start+j*length/16,.98+.024*cos(j*.35+i),.075) for j in range(17)]
        vein('olive poison meniscus',pts,.073,MOSS,op*.80)
        m=pts[2:11+(i%5)]
        vein('selective acidic green edge',[(x*.999,y*.998,z+.031) for x,y,z in m],.026,LIME,op*(.69+.21*sin(i+4*t)))
        if i in [1,4,6]:vein('bright lip fleck',m[3:8],.022,PALE,op*.78)
    for i in range(7):
        angle=i*TAU/7+.27;start=.19+(i%3)*.055;end=.70+(i%3)*.065
        pts=[]
        for j in range(9):
            r=start+(end-start)*j/8
            q=angle+.14*sin(j*1.01+i*1.42)+.06*sin(t*5+i)
            pts.append(point(q,r,centerheight(q,r)+.06))
        # Branches have narrower, darker tips and two short electric bright
        # glints, like a chemical fracture rather than a magic sigil.
        vein('corrosive branching channel',pts,.033,MOSS,op*.83)
        vein('lime seam',pts[2:6],.023,LIME,op*(.54+.34*sin(i*.8+t*10)**2))
        q=angle+(.31 if i%2 else -.36)
        b1=point(q,start+.29,centerheight(q,start+.29)+.048)
        b2=point(q+.09,start+.43,centerheight(q+.09,start+.43)+.04)
        vein('sharply forked side channel',[pts[3],b1,b2],.019,MOSS,op*.72)
    # A narrow flash born at the cell itself. Resolved before the hold, low
    # enough that the falling/dripping hit cannot be mistaken for a fire plume.
    A=(1-ease((t-.065)/.17))*ease(t/.065)
    for i in range(13):
        a=i*TAU/13+.21;rr=.22+1.60*impact+(i%4)*.10
        h=.15+(.12+(i%3)*.09)*A
        x=rr*cos(a);y=.79*rr*sin(a)
        vein('fast corrosive splash',[(x*.64,y*.64,h),(x*.87,y*.87,h+.22*A),(x,y,h+.08*A)],.025+(i%2)*.013,LIME if i%3 else PALE,A*.96)
    # Three isolated puddle fringe remnants survive off the main shape during
    # the dissolve. Selective shallow droplets keep the silhouette grounded.
    for i,(theta,r) in enumerate([(.93,.94),(3.07,1.03),(4.15,1.18),(5.64,1.04),(2.4,1.13)]):
        x=3.14*r*cos(theta)*impact;y=2.63*r*sin(theta)*impact
        v=(.19+.052*(i%3))*(1-ease((t-(.72+.021*i))/.28))*impact
        a=max(0,(1-ease((t-.81)/.20))*impact)
        if v>.02:
            path=[(x+v*(1+.14*cos(4*q))*cos(q),y+v*.52*sin(q),.047)for q in [j*TAU/28 for j in range(28)]]
            geom('fringe drops',path,[tuple(range(28))],[mat(PURPLE,a*.84)])
            vein('fringe acidic jaw',[(u,v,.06)for u,v,_ in path[3:15]],.021,LIME,a*.60)
for i in range(16):
    for obj in objs:
        data=obj.data
        bpy.data.objects.remove(obj,do_unlink=True)
        if isinstance(data,bpy.types.Mesh):bpy.data.meshes.remove(data)
        else:bpy.data.curves.remove(data)
    objs.clear()
    renderframe((i+.5)/16)
    s.render.filepath=str(out/f'{i:02}.png');bpy.ops.render.render(write_still=True)
