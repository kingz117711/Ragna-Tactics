import bpy, math
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=32
s.cycles.use_denoising=False
s.render.threads_mode='FIXED';s.render.threads=2
s.render.resolution_x=s.render.resolution_y=96
s.render.resolution_percentage=100
s.render.film_transparent=True
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='Standard'

def mat(name,color,metal=0,rough=.36):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    return m

steel=mat('Blue-grey iron',(.21,.28,.34),.62)
face=mat('Brushed steel',(.50,.55,.58),.58)
brass=mat('Worn bronze',(.41,.17,.053),.58)
wood=mat('Dark leather',(.16,.065,.026),.05)

def block(name,loc,dim,material,bevel):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object;o.name=name;o.scale=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    m=o.modifiers.new('Ground edges','BEVEL');m.width=bevel;m.segments=3
    o.modifiers.new('Normals','WEIGHTED_NORMAL')
    o.data.materials.append(material)
    return o
block('Handle',(0,-.38,0),(.17,1.55,.18),wood,.047)
block('Face block',(0,.54,0),(1.07,.46,.47),steel,.083)
for x in [-.59,.59]:
    block('Hardened striking face',(x,.54,0),(.18,.53,.53),face,.037)
for y in [-.94,-.76,-.58,-.4,.18]:
    block('Binding',(0,y,0),(.193,.058,.195),brass,.02)
block('Rounded knob',(0,-1.16,0),(.21,.11,.20),brass,.03)
block('Square eye',(0,.54,.252),(.3,.29,.10),brass,.03)
def aim(o,p):
    o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(1.48,-1.48,6.0))
c=bpy.context.object;c.data.type='ORTHO';c.data.ortho_scale=2.54
aim(c,(0,-.13,0));s.camera=c
for name,loc,energy,color,size in [
 ('Warm key',(-3,2,4),260,(1,.79,.57),3),
 ('Cool rim',(3,2,3),170,(.61,.79,1),2.4),
 ('Steel softbox',(0,-3,4.3),100,(.87,.93,1),2.8)]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=bpy.context.object;o.name=name;o.data.energy=energy;o.data.color=color;o.data.shape='DISK';o.data.size=size
    aim(o,(0,0,0))
import os
s.render.filepath=os.environ.get('SMITH_HAMMER_RENDER','/tmp/smith-hammer-blender.png')
bpy.ops.render.render(write_still=True)
