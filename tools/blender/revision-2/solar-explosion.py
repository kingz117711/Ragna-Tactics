"""Original Blender Solar Explosion V2. blender -b -t 3 -P render-solar.py -- output_dir."""
import bpy
import math
from mathutils import Vector
from pathlib import Path
import random
import sys

TAU = math.tau
OUT, = sys.argv[sys.argv.index("--") + 1:]; CUE = "solar"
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

# Art beats: a slit of light compresses at the heel, a single white-hot
# shock front breaks the pavement outward, then the seams cool in place.
coal=(.15,.018,.011); rust=(.47,.045,.007); orange=(1,.24,.025)
gold=(1,.64,.075); white=(1,.94,.64); plum=(.25,.034,.02)
def clamp(x): return max(0,min(1,x))
def ease(x): return 1-(1-clamp(x))**3
def phase(t,a,b,c,d):
    return min(clamp((t-a)/max(.001,b-a)),clamp((d-t)/max(.001,d-c)))
def geom(name,verts,faces,color,fn,accent=None,power=1):
    m=bpy.data.meshes.new(name);m.from_pydata(verts,[],faces);m.update()
    obj=bpy.data.objects.new(name,m);scene.collection.objects.link(obj)
    track(obj,color,fn,power,secondary=accent)
    return obj
def arc(name,lo,hi,width,color,motion):
    v=[]
    for k in range(19):
        u=k/18;a=lo+(hi-lo)*u;v.extend((polar(a,1,.0),polar(a,1-max(.008,width*math.sin(math.pi*u)**.48),.0)))
    geom(name,v,[(i,i+1,i+3,i+2) for i in range(0,36,2)],color,motion)
def stroke(name,pts,width,color,motion):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=width;c.bevel_resolution=0
    sp=c.splines.new('POLY');sp.points.add(len(pts)-1)
    for v,p in zip(sp.points,pts):v.co=(*p,1)
    ob=bpy.data.objects.new(name,c);scene.collection.objects.link(ob);track(ob,color,motion)
for i in range(3):
    a=(i*TAU/3)+.19
    arc(f'compressed heel slit {i}',a,a+1.72,.12,gold,
        lambda t:((0,0,.07),((.47-.86*min(t,.2)),)*2+(1,), (0,0,.68*t),phase(t,0,.06,.19,.29)))
# Paired white/gold edge is one outward pressure front rather than a rotating rune.
for i in range(12):
    a=i*TAU/12+rng.uniform(-.08,.08); span=rng.uniform(.27,.47); gain=rng.uniform(.79,1)
    for c,w,delta in [(rust,.13,-.04),(orange,.071,0),(white,.048,.014)]:
        arc(f'solar front {i}/{w}',a,a+span,w,c,
            lambda t,w=w,c=c,d=delta,g=gain:((0,0,.05+d),((.4+3.0*ease((t-.18)/.51))*g,)*2+(1,),None,phase(t,.15,.24,.39,.68)*(.76 if c==rust else 1)))
# Broad shaped radiant cuts follow rays of the caster's blast. Stagger one to
# three frames only; they belong to the same release and leave no extra impacts.
for i in range(11):
    a=i*TAU/11+.08+rng.uniform(-.10,.10); d=.007*(i%4); h=rng.uniform(.79,1.53); w=rng.uniform(.69,1.13)
    geom(f'outward incandescent cut {i}',[(0,-.15,.02),(.54,-.17,.05),(1.44,0,.75),(.74,.25,.10),(.36,.04,.18),(1.05,.0,.43)],
        [(0,1,4),(1,2,5,4),(2,3,4,5),(3,0,4)],orange,
        lambda t,a=a,d=d,h=h,w=w:(polar(a,.31+1.37*ease((t-.19-d)/.36),.07),
          (w*phase(t,.15+d,.30+d,.44+d,.72),w*phase(t,.15+d,.28+d,.44+d,.70),h*phase(t,.17+d,.31+d,.43+d,.66)),
          (0,0,a),phase(t,.17+d,.27+d,.43+d,.71)),gold,1.1)
for i in range(10):
    a=i*TAU/10+rng.uniform(-.13,.13)
    pts=[polar(a+q,r,.028) for q,r in [(0,.6),(.04,1.24),(-.05,1.7),(.035,2.21),(.02,2.79),(.12,3.3)]]
    stroke(f'cooling seam {i}',pts,.054,coal,lambda t:((0,0,0),(1,1,1),None,.77*phase(t,.25,.41,.69,.99)))
    stroke(f'molten seam {i}',[(x,y,z+.022) for x,y,z in pts[:-1]],.023,orange,
           lambda t:((0,0,0),(1,1,1),None,.68*phase(t,.26,.38,.59,.93)))
# Two short-lived flat light ramps; no opaque ball covering the player.
billboard('heel flash',white,lambda t:((0,0,.11),(1.48,.43,1),None,.97*phase(t,.153,.22,.29,.397)))
billboard('reflected heat undertone',rust,lambda t:((0,0,.07),(1.8+.4*t,.58+.26*t,1),None,.36*phase(t,.17,.27,.49,.76)))
for i in range(9):
    a=i*2.39996; r=rng.uniform(1.45,2.75); d=.010*i
    shard(f'angular ember {i}',gold,
        lambda t,a=a,r=r,d=d:(polar(a,r*(.51+.64*ease((t-.25)/.47)),.13+.97*math.sin(math.pi*clamp((t-.17)/.74))),
        (.041,.033,.087),(.6,t*2,a),.82*phase(t,.23+d,.28+d,.58,.87)),white)

for frame in range(COUNT):
    t=(frame+.5)/COUNT
    for obj,alpha,other,fn in animated:
        pos,scale,rot,val=fn(t);obj.location=pos;obj.scale=scale
        if rot is not None:obj.rotation_euler=rot
        alpha.default_value=val
        if other is not None:other.default_value=val
    scene.render.filepath=str(OUT / f'{frame:02}.png')
    bpy.ops.render.render(write_still=True)
