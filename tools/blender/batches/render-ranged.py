"""Blender source for original Ragna Tactics ranged and companion accents."""
import bpy
import math
from mathutils import Vector
from pathlib import Path
import random
import sys

TAU = math.tau
OUT, CUE = sys.argv[sys.argv.index("--") + 1:]
OUT = Path(OUT) / CUE
OUT.mkdir(parents=True, exist_ok=True)
COUNT = 16
SIZE = 192
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 5
scene.cycles.use_denoising = False
scene.cycles.transparent_max_bounces = 16
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = SIZE
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new('Transparent world')
scene.world.color = (0, 0, 0)
bpy.ops.object.camera_add(location=(0, -10, 8))
camera = bpy.context.object
camera.rotation_euler = (Vector((0, 0, 0.7)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 9.3
scene.camera = camera

def material(name, color, power=1, soft=False):
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    nodes = mat.node_tree.nodes; nodes.clear(); links = mat.node_tree.links
    out = nodes.new('ShaderNodeOutputMaterial')
    em = nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (*color, 1); em.inputs[1].default_value = power
    transparent = nodes.new('ShaderNodeBsdfTransparent')
    mix = nodes.new('ShaderNodeMixShader')
    alpha = nodes.new('ShaderNodeValue')
    links.new(transparent.outputs[0], mix.inputs[1]); links.new(em.outputs[0], mix.inputs[2]); links.new(mix.outputs[0], out.inputs[0])
    if soft:
        uv = nodes.new('ShaderNodeTexCoord')
        dist = nodes.new('ShaderNodeVectorMath');dist.operation='DISTANCE';dist.inputs[1].default_value=(.5,.5,0)
        links.new(uv.outputs['UV'],dist.inputs[0])
        ramp = nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation='EASE'
        ramp.color_ramp.elements[0].position=.04
        ramp.color_ramp.elements[0].color=(1,1,1,1)
        ramp.color_ramp.elements[1].position=.49
        ramp.color_ramp.elements[1].color=(0,0,0,1)
        links.new(dist.outputs['Value'],ramp.inputs[0])
        mul=nodes.new('ShaderNodeMath');mul.operation='MULTIPLY'
        links.new(ramp.outputs['Color'],mul.inputs[0]);links.new(alpha.outputs[0],mul.inputs[1]);links.new(mul.outputs[0],mix.inputs[0])
    else: links.new(alpha.outputs[0],mix.inputs[0])
    return mat,alpha.outputs[0]

rng = random.Random('rt-ranged-' + CUE)
animated = []
def track(obj, color, fn, power=1, soft=False, secondary=None):
    mat, opacity = material(obj.name, color, power, soft); obj.data.materials.append(mat)
    if secondary:
        bright, alpha2 = material(obj.name+' edges', secondary, power*1.1);obj.data.materials.append(bright)
        for p in obj.data.polygons:p.material_index=(p.index%3==0)
    else: alpha2=None
    animated.append((obj,opacity,alpha2,fn))

def billboard(name, color, fn):
    bpy.ops.mesh.primitive_plane_add(size=2)
    obj=bpy.context.object;obj.name=name
    obj.rotation_euler=camera.rotation_euler
    track(obj,color,fn,soft=True)

def shard(name,color,fn,secondary=None):
    vertices=[(-.32,0,-.5),(0,.27,-.36),(.28,0,-.5),(0,-.26,-.34),
              (-.23,0,.20),(0,.21,.15),(.17,0,.15),(0,-.17,.2),(.07,0,1)]
    faces=[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,8),(5,6,8),(6,7,8),(7,4,8),(3,2,1,0)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vertices,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);scene.collection.objects.link(ob)
    track(ob,color,fn,power=1.2,secondary=secondary)

def polar(angle,r,z):
    return (math.cos(angle)*r,math.sin(angle)*r,z)
def envelope(t,start=0,end=1):
    return max(0,min((t-start)*14,(end-t)*5,1))
def ring(name,color,fn,ratio=.027):
    bpy.ops.mesh.primitive_torus_add(major_segments=72,minor_segments=8,major_radius=1,minor_radius=ratio)
    ob=bpy.context.object;ob.name=name;track(ob,color,fn,power=1.1)

def mesh(name, vertices, faces, color, f, secondary=None):
    m=bpy.data.meshes.new(name);m.from_pydata(vertices,[],faces);m.update()
    obj=bpy.data.objects.new(name,m);scene.collection.objects.link(obj)
    track(obj,color,f,secondary=secondary)
def ribbon(name,color,f,lo,hi,width,radius=1.0):
    verts=[]
    for i in range(30):
        t=i/29;a=lo+(hi-lo)*t
        for r in [radius,radius-max(.004,width*math.sin(math.pi*t)**.70)]:
            verts.append((math.cos(a)*r,math.sin(a)*r,0))
    mesh(name,verts,[(i,i+1,i+3,i+2) for i in range(0,58,2)],color,f)
def stroke(name,color,points,width,f):
    spline=bpy.data.curves.new(name,'CURVE');spline.dimensions='3D';spline.resolution_u=6
    spline.bevel_depth=width;spline.bevel_resolution=2
    strip=spline.splines.new('POLY');strip.points.add(len(points)-1)
    for p,value in zip(strip.points,points):p.co=(*value,1)
    obj=bpy.data.objects.new(name,spline);scene.collection.objects.link(obj)
    track(obj,color,f)
def blade(name,color,f,variant='knife',secondary=None):
    verts=([(0,-.16,0),(.61,-.08,0),(1,0,0),(.61,.08,0),(0,.16,0),(.25,0,.09),(.25,0,-.09)]
      if variant=='knife' else [(0,-.25,0),(.74,-.2,0),(1,0,0),(.78,.15,0),(0,.29,0),(.35,0,.18),(.35,0,-.12)])
    faces=[(i,(i+1)%5,k) for i in range(5) for k in (5,6)]
    mesh(name,verts,faces,color,f,secondary)
def smooth(t):return 1-(1-max(0,min(1,t)))**3
def fade(t,start,end):return min(1,12*max(0,t-start),7*max(0,end-t))
blue=(.12,.47,.83); clear=(.68,.91,1); ghost=(.19,.61,.49); gold=(1,.50,.09); hot=(1,.87,.52)
iron=(.42,.52,.65); stone=(.34,.31,.29); smoke=(.48,.48,.49); blood=(.70,.13,.08)

if CUE=='warg-mastery':
    ribbon('ground-point-whistle',(.82,.72,.41),lambda t:((0,0,.03),(.6+2*t,.6+2*t,.7),(0,0,.25+t),.8*fade(t,0,.70)),.28,4.6,.085)
    for i in range(6):
        a=.36+i*.57
        shard(f'whistled sequin {i}',(.53,.64,.47),lambda t,a=a,i=i:(polar(a+t,.53+1.6*t,.1+.45*t),(.038,.038,.048),None,.65*fade(t,.02*i,.82)))
    # An invitation ripple, not a second wolf sprite.
    for i in range(3):
        ring(f'opening track {i}',(.7,.76,.49),lambda t,i=i:((.38*i-.34,.2,.05),(.14+.27*t,.10+.22*t,.4),None,.64*fade(t,.08*i,.72+.07*i)),.046)
elif CUE=='cart-tornado':
    for i in range(3):
        delay=.08+i*.20
        ribbon(f'cart wheel wake {i}',[gold,(.65,.28,.12),(.85,.72,.42)][i],lambda t,i=i,d=delay:((0,0,.15+i*.12),(2.45,1.8,1),(0,0,i*2.4+4*t),.96*fade(t,d,d+.42)),.14,3.85,.27)
        ring(f'iron cart rim {i}',iron,lambda t,i=i,d=delay:(polar(t*8+i*2,1.24,.65),(.56,.56,.56),(math.pi*.42,.4,t*7),.93*fade(t,d,d+.35)),.09)
        for j in range(6):
            a=j*TAU/6
            stroke(f'cart spoke {i}-{j}',gold,[(0,0,0),polar(a,.53,0)],.021,lambda t,i=i,d=delay:(polar(t*8+i*2,1.24,.65),(.85,.85,.85),(math.pi*.42,.4,t*7),.89*fade(t,d,d+.35)))
elif CUE in ('piercing-shot','gun-dust','mass-spiral','anti-material'):
    if CUE=='gun-dust':
        for i in range(13):
            a=(i-6)*.092; offset=(i%3)*.027
            billboard(f'dust-petal {i}',[smoke,stone,hot][i%3],
              lambda t,a=a,d=offset:(polar(a,.18+2.7*smooth(t),.67+.24*t),(.26+.87*t,.19+.62*t,1),None,.68*fade(t,d,.78)))
        ribbon('floor skid',(.53,.44,.31),lambda t:((.85+1.4*t,.08,.04),(.66+1.3*t,.50+.8*t,1),None,.8*fade(t,.14,.69)),.1,2.9,.21)
    else:
        pulse={'piercing-shot':(.68,.035,gold),'mass-spiral':(.86,.047,(.86,.38,.16)),'anti-material':(1.58,.10,clear)}[CUE]
        length,r,color=pulse
        stroke('travel tracer',color,[(0,0,0),(length,0,0)],r,
          lambda t:((-2.5+4.5*smooth(t*1.75),0,.58),(1,1,1),None,.94*fade(t,0,.56)))
        if CUE=='mass-spiral':
            points=[(1.5*i/74,math.sin(i/74*TAU*3)*.26,math.cos(i/74*TAU*3)*.26) for i in range(75)]
            stroke('copper corkscrew',(.77,.33,.16),points,.029,lambda t:((-2.4+4.4*smooth(t*1.55),0,.57),(1,1,1),(t*5,0,0),.98*fade(t,.01,.72)))
        for i in range(9):
            a=i*TAU/9; n=.30 if CUE=='anti-material' else .18
            shard(f'fractured impact plate {i}',[clear,iron,smoke][i%3] if CUE=='anti-material' else [gold,blood,iron][i%3],
              lambda t,a=a,n=n:((2.15+(.22+1.25*t)*math.cos(a),(.22+1.25*t)*math.sin(a),.43+.65*math.sin(t*math.pi)),(n,n,n),(1.3*t,.3,a+t),.89*fade(t,.20,.86)))
        if CUE=='anti-material':
            ring('bright split plate',clear,lambda t:((1.85,0,.7),(.3+1.9*t,.3+1.9*t,.6),(0,math.pi/2,0),.8*fade(t,.14,.66)),.022)
elif CUE=='huuma':
    for i in range(4):
        angle=i*TAU/4
        blade(f'huuma wing {i}',iron,lambda t,a=angle:((-1.95+3.83*smooth(t*1.42),.02,.88+.12*math.sin(math.pi*t)),(1.02,.84,.8),(0,.1,14*t+a),fade(t,0,.79)),'huuma',clear)
    for i in range(3):
        ribbon(f'huuma edge {i}',blue,lambda t,i=i:((1.55,.0,.47),(.68+1.08*t,.58+1*t,1),(.16,.1,7*t+i*1.5),.85*fade(t,.24+.08*i,.92)),.10,3.85,.13)
elif CUE=='ice-spear':
    for i in range(3):
        d=i*.10;v=(i-1)*.48
        shard(f'converging solid spear {i}',blue,lambda t,d=d,v=v:((-2.2+4.2*smooth((t-d)*1.94),v*(1-t),.66+.33*math.sin(math.pi*t)),(.28,.21,.94),(0,1.39,.1*v),fade(t,d,.62+d)),clear)
    for i in range(6):
        a=i*TAU/6
        shard(f'ice impact chip {i}',clear,lambda t,a=a:((1.55+math.cos(a)*t,math.sin(a)*t,.53+.8*t),(.08,.07,.19),(.4,t*5,a),.72*fade(t,.45,.92)))
elif CUE=='wind-blade':
    for i in range(3):
        d=i*.10
        ribbon(f'hollow wind crescent {i}',[ghost,(.50,.82,.63),(.76,.99,.88)][i],lambda t,i=i,d=d:((-2.45+4.39*smooth((t-d)*1.55),(-1+i)*.16,.64+i*.13),(.74,.94,.73),(.30+i*.37,-.43,1.10),.96*fade(t,d,.65+d)),-.72,1.61,.23)
elif CUE=='kunai-splash':
    for i in range(9):
        a=i*TAU/9; d=.04*(i%3)
        fn=lambda t,a=a,d=d:(polar(a,.18+2.65*smooth((t-d)*1.55),.61+.24*math.sin(math.pi*t)),(.62,.49,.60),(0,-.11,a),.97*fade(t,d,.79))
        blade(f'radial knife {i}',iron,fn,secondary=clear)
        ring(f'knife ring hilt {i}',(.48,.30,.24),lambda t,fn=fn:(fn(t)[0],(.061,.061,.061),None,fn(t)[3]),.13)
for frame in range(COUNT):
    t=(frame+.5)/COUNT
    for obj,alpha,other,fn in animated:
        pos,scale,rot,val=fn(t);obj.location=pos;obj.scale=scale
        if rot is not None:obj.rotation_euler=rot
        alpha.default_value=val
        if other is not None:other.default_value=val
    scene.render.filepath=str(OUT / f'{frame:02}.png')
    bpy.ops.render.render(write_still=True)
