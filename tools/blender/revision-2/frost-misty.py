"""Render the original Frost Misty cue with Blender 4.3+.
Run: blender -b -t 4 -P frost-misty.py -- frames
"""
import bpy
import math
from mathutils import Vector
from pathlib import Path
import random
import sys

TAU = math.tau
OUT, = sys.argv[sys.argv.index("--") + 1:]
CUE='frost'
OUT = Path(OUT)
OUT.mkdir(parents=True, exist_ok=True)
COUNT = 16
SIZE = 192
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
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

rng = random.Random({'frost':424,'cloud':619,'solar':911}[CUE])
animated = []
palettes = {
    'frost': ((.025,.24,.54),(.12,.64,.87),(.66,.94,1)),
    'cloud': ((.19,.022,.24),(.42,.10,.40),(.48,.79,.10)),
    'solar': ((.72,.07,.005),(1,.36,.012),(1,.83,.21))
}
dark, mid, light = palettes[CUE]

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

# Cold pressure front corrugates as the tiny initial ice fissure races outward.
# Everything except the low lingering vapor is a crisp surface, not a floating particle.
NAVY=(.009,.037,.094); DEEP=(.013,.09,.24); CYAN=(.018,.55,.93); CRYSTAL=(.36,.91,1); WHITE=(.87,1,1)

def strip(name,color,points,width,fn,z=.04,secondary=None):
    # Width is in the ground plane, shallow bevels are baked as flat triangular wedges.
    verts=[]
    widths=[width]*len(points) if isinstance(width,(int,float)) else width
    for i,((x,y),w) in enumerate(zip(points,widths)):
        a=points[max(0,i-1)];b=points[min(len(points)-1,i+1)]
        dx,dy=b[0]-a[0],b[1]-a[1]; length=math.hypot(dx,dy) or 1
        verts.extend([(x-dy*w/length,y+dx*w/length,z),(x+dy*w/length,y-dx*w/length,z)])
    faces=[(i,i+1,i+3,i+2) for i in range(0,len(verts)-2,2)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);scene.collection.objects.link(ob)
    track(ob,color,fn,power=1,secondary=secondary)

def plaque(name,color,verts,fn,secondary=None):
    mesh=bpy.data.meshes.new(name)
    faces=[(0,i,i+1) for i in range(1,len(verts)-1)]
    mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);scene.collection.objects.link(ob)
    track(ob,color,fn,power=1,secondary=secondary)

def smooth(lo,hi,t):
    x=max(0,min(1,(t-lo)/(hi-lo)))
    return x*x*(3-2*x)
def window(t,a,b,c,d):
    return smooth(a,b,t)*(1-smooth(c,d,t))
def wave(t):
    return .58+.34*smooth(0,.20,t)+2.69*smooth(.15,.58,t)+.18*smooth(.55,.92,t)
def fixed(alpha):
    return lambda t:((0,0,0),(1,1,1),None,alpha(t))
def moving(alpha):
    return lambda t:((0,0,0),(wave(t),wave(t),1),None,alpha(t))

# Three uneven lobes define the pressure wave, fused by thin white facets.
# Gaps are intentional; the cold reaches the whole footprint but doesn't read as a magic ring.
lobes=[(-.32,1.43,15),(1.54,2.82,11),(2.91,4.02,10),(4.15,5.86,15)]
for i,(a,b,n) in enumerate(lobes):
    poly=[]
    for q in range(n):
        ang=a+(b-a)*q/(n-1)
        r=1+(.047 if q%2 else -.028)+rng.uniform(-.027,.027)
        poly.append(polar(ang,r,0)[:2])
    strip(f'cold pressure shadow {i}',NAVY,[(x*.94,y*.94) for x,y in poly],[.027]+[.074]*(n-2)+[.035],
        moving(lambda t:window(t,.10,.22,.49,.77)*.9),z=.018)
    strip(f'blue pressure lip {i}',CYAN,poly,[.003]+[.037]*(n-2)+[.005],
        moving(lambda t:window(t,.146,.256,.49,.74)),z=.072,secondary=DEEP)
    strip(f'white shock seam {i}',WHITE,[(x*1.015,y*1.015) for x,y in poly],[.002]+[.011]*(n-2)+[.002],
        moving(lambda t:window(t,.17,.24,.46,.65)),z=.093)
    # Frost chevrons are much shorter than a full ring and lean back into its travel.
    for q in range(1,n-1,2):
        x,y=poly[q];pitch=rng.uniform(.085,.16)
        tip=(x*1.044,y*1.044,.077);root=(x*(1-pitch)+y*.095,y*(1-pitch)-x*.095,.058)
        plaque(f'fractured frost fin {i}.{q}',CRYSTAL,[tip,(x*.985-y*.051,y*.985+x*.051,.058),root,(x*.935+y*.035,y*.935-x*.035,.06)],
            moving(lambda t:window(t,.18,.28,.43,.68)*.86),secondary=CYAN)

# Irregular rooted floor fractures. They are material traces, not suspended spikes.
# Each major fracture has two angular secondary branches and evolves outward in three beats.
for i,a in enumerate((.22,.94,1.64,2.35,3.21,4.05,4.84,5.61)):
    rs=[.40,.91,1.48,2.12,2.78,3.48]
    offsets=[0,.09,-.034,.065,-.046,0]
    path=[polar(a+d+rng.uniform(-.04,.04),r,0)[:2] for r,d in zip(rs,offsets)]
    for k in range(len(path)-1):
        delay=(.065,.14,.19,.26,.32)[k]+rng.uniform(-.025,.025)
        finish=.88+(.09 if k>=2 else 0)
        op=lambda t,d=delay,f=finish:window(t,d,d+.094,.48,f)
        p=path[k:k+2]
        strip(f'etched fissure {i}.{k}',DEEP,p,[.057-.004*k,.039-.003*k],fixed(lambda t,op=op:op(t)*.81),z=.027)
        strip(f'icy fracture {i}.{k}',CRYSTAL,p,[.021-.002*k,.015-.002*k],fixed(lambda t,op=op:op(t)*.89),z=.061)
        if k in (1,3):
            x,y=p[0];ang=a+(-.39 if i%2 else .4)
            r=(.68 if k==1 else .91)*rng.uniform(.82,1.15)
            q=[(x,y),(x+math.cos(ang)*r*.55,y+math.sin(ang)*r*.55),
                     (x+math.cos(ang+.20)*r,y+math.sin(ang+.20)*r)]
            strip(f'fork {i}.{k}',CYAN,q,[.022,.016,.002],fixed(lambda t,d=delay:window(t,d+.035,d+.14,.57,.96)*.83),z=.057)

# Thin surviving vapor stays below the actor's knees and avoids washing out the fracture network.
for i in range(9):
    a=i*2.399963;d=.21+rng.uniform(0,.12);r=rng.uniform(1.42,2.74);w=rng.uniform(.6,.99)
    billboard(f'postfront blue vapor {i}',[CYAN,CRYSTAL,DEEP][i%3],
        lambda t,a=a,d=d,r=r,w=w:(polar(a+.2*t,r*(.78+.25*t),.05+.14*t),
        (w*(.78+.52*t),w*(.21+.19*t),1),None,.25*window(t,d,d+.17,.68,.99)))

# Short asymmetric pre-flash marks the source before the release, without lobbing an icicle.
for i in range(4):
    a=.7+i*1.49
    p=[polar(a,.15,0)[:2],polar(a-.10,.53,0)[:2],polar(a+.12,.74,0)[:2]]
    strip(f'pre-ice snap {i}',WHITE,p,[.059,.028,.001],fixed(lambda t:window(t,0,.06,.16,.29)),z=.095)

for frame in range(COUNT):
    t=(frame+.5)/COUNT
    for obj,alpha,other,fn in animated:
        pos,scale,rot,val=fn(t);obj.location=pos;obj.scale=scale
        if rot is not None:obj.rotation_euler=rot
        alpha.default_value=val
        if other is not None:other.default_value=val
    scene.render.filepath=str(OUT / f'{frame:02}.png')
    bpy.ops.render.render(write_still=True)
