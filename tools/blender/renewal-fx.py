"""Deterministically render original Renewal cue RGBA frames with Blender 4.3+.

blender -b -t 3 -P tools/blender/renewal-fx.py -- /tmp/renewal-blender frost
Specify frost, cloud, or solar. Pack the output with pack-renewal-fx.py.
"""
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
scene.cycles.samples = 8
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

if CUE == 'frost':
    # Thin cyan ground fog expands outward; angular shards break the vapor rim.
    for i in range(16):
        a=i*TAU/16; r=rng.uniform(.6,1); w=rng.uniform(.48,.78)
        billboard(f'ice-mist-{i}',[dark,mid,light][i%3],
            lambda t,a=a,r=r,w=w:(polar(a+.32*t,r*(1+2.4*t),.10+.22*t),(w*(1+1.55*t),w*.42*(1+t),1),None,.67*envelope(t,0,.93)))
    for i in range(12):
        a=i*TAU/12+rng.uniform(-.12,.12);r=rng.uniform(.6,.99);h=rng.uniform(.26,.69)
        shard(f'ice-prism-{i}',mid,
              lambda t,a=a,r=r,h=h:(polar(a,r*(1.35+2.05*t),.15+.12*math.sin(math.pi*t)),(.22,.22,h*envelope(t,.09,.86)),(-.36,.18,a),.88*envelope(t,.09,.91)),light)
    ring('frost-fringe',light,lambda t:((0,0,.02),(.48+3.05*t,.48+3.05*t,.45),None,.61*envelope(t,0,.67)),.014)
elif CUE == 'cloud':
    # Low layered poison cloud: plum edges, sulfur core and rotating puffs.
    for i in range(29):
        a=i*2.399963;r=rng.uniform(.25,1.08);w=rng.uniform(.68,1.13);h=rng.uniform(.04,.54);d=rng.uniform(-.05,.22)
        billboard(f'poison-puff-{i}',([dark,mid,light,mid,light] if r<.8 else [dark,mid,dark])[i%(5 if r<.8 else 3)],
            lambda t,a=a,r=r,w=w,h=h,d=d:(polar(a+.9*t,r*(.45+2.46*t),h+.59*t), (w*(.7+t),w*(.44+.64*t),1),None,.72*envelope(t,d,.96)))
    for i in range(10):
        a=i*TAU/10;d=rng.uniform(.03,.43)
        shard(f'poison-mote-{i}',light,lambda t,a=a,d=d:(polar(a-.4*t,.3+2.5*t,.2+1.3*t),(.045,.045,.064),(0,0,a),.73*envelope(t,d,.84)))
elif CUE == 'solar':
    # Ground shockwave and flaring crown, orange edges around a pale hot core.
    billboard('solar-hot-core',light,lambda t:((0,0,.62+.72*t),(1+1.15*t,1.18+1.5*t,1),None,1*envelope(t,-.04,.51)))
    billboard('solar-warm-bloom',mid,lambda t:((0,0,.8+.52*t),(1.46+1.45*t,1.33+1.4*t,1),None,.74*envelope(t,0,.74)))
    ring('solar-shockwave',mid,lambda t:((0,0,.10),(.6+3.25*t,.6+3.25*t,1.8),None,.87*envelope(t,0,.87)),.036)
    ring('solar-inner-rim',light,lambda t:((0,0,.32),(.26+2.9*t,.26+2.9*t,1),None,.95*envelope(t,0,.64)),.026)
    for i in range(19):
        a=i*TAU/19+rng.uniform(-.08,.08);h=rng.uniform(.65,1.6);r=rng.uniform(.85,1.10)
        shard(f'solar-plume-{i}',[dark,mid,light][i%3],lambda t,a=a,r=r,h=h:(polar(a,r*(.4+3.16*t),.34+h*math.sin(math.pi*t)),
              (.16+.17*t,.14,h*envelope(t,-.055,.89)),(.76,-.54,a),.96*envelope(t,-.035,.88)),mid)

for frame in range(COUNT):
    t=(frame+.5)/COUNT
    for obj,alpha,other,fn in animated:
        pos,scale,rot,val=fn(t);obj.location=pos;obj.scale=scale
        if rot is not None:obj.rotation_euler=rot
        alpha.default_value=val
        if other is not None:other.default_value=val
    scene.render.filepath=str(OUT / f'{frame:02}.png')
    bpy.ops.render.render(write_still=True)
