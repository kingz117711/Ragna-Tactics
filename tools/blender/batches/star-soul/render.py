"""Original Blender 4.3+ Star / Soul effects. No sampled assets.

blender -b -t 3 -P render.py -- <output> <skill id>[,<skill id>,...]
"""
import bpy
import json
import math
from pathlib import Path
import sys
from itertools import pairwise
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

root=Path(__file__).parent
config=json.loads((root/'clips.json').read_text())
out,ids=sys.argv[sys.argv.index('--')+1:]
out=Path(out)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=3
scene.cycles.use_denoising=False
scene.cycles.use_adaptive_sampling=False
scene.cycles.max_bounces=3
scene.cycles.transparent_max_bounces=10
scene.render.film_transparent=True
scene.render.resolution_x=scene.render.resolution_y=192
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Standard'
scene.world=bpy.data.worlds.new('Transparent')
scene.world.color=(0,0,0)
bpy.ops.object.camera_add(location=(0,-10,8))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,.7))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=8.1;scene.camera=cam
bpy.context.view_layer.update()
cam.data.shift_y=world_to_camera_view(scene,cam,Vector((0,0,0))).y-(1-109/192)
bpy.context.view_layer.update()
anchor=world_to_camera_view(scene,cam,Vector((0,0,0)))
assert abs(anchor.x*192-96)<.01 and abs((1-anchor.y)*192-109)<.01
up=cam.rotation_euler.to_matrix() @ Vector((0,1,0))
right=Vector((1,0,0))
tau=math.tau
pi=math.pi
mix=lambda a,b,v:a+(b-a)*v
clamp=lambda t:max(0,min(1,t))
def fade(t,a=0,b=.99,rise=12,fall=5):
    return min(clamp((t-a)*rise),clamp((b-t)*fall))
def window(t,a,b):return (t-a)/(b-a)
def p3(x,y,z):return Vector((x,y,z))
def billboard(x,y,z,r,s):
    return Vector((x,y,z))+right*r+up*s

palette={
    'sun':(1,.53,.055),'brightSun':(1,.89,.43),'warm':(.9,.13,.016),'bronze':(.32,.065,.01),
    'violet':(.42,.19,1),'lilac':(.79,.57,1),'indigo':(.12,.12,.57),'ice':(.46,.84,1),
    'cyan':(.05,.61,.86),'pale':(.69,1,.95),'jade':(.09,.56,.36),'teal':(.026,.23,.27),
    'rose':(.93,.19,.42),'purple':(.58,.11,.49),'sapphire':(.13,.27,.88),'deep':(.062,.05,.24)
}
materials={}
def mat(key,a):
    level=max(0,min(12,round(a*12)))
    if not level:return None
    token=(key,level)
    if token in materials:return materials[token]
    m=bpy.data.materials.new(f'{key}-{level}');m.use_nodes=True
    n=m.node_tree.nodes;n.clear();links=m.node_tree.links
    o=n.new('ShaderNodeOutputMaterial');e=n.new('ShaderNodeEmission')
    e.inputs[0].default_value=(*palette[key],1)
    if level==12:links.new(e.outputs[0],o.inputs['Surface'])
    else:
        tr=n.new('ShaderNodeBsdfTransparent');mx=n.new('ShaderNodeMixShader');mx.inputs[0].default_value=level/12
        links.new(tr.outputs[0],mx.inputs[1]);links.new(e.outputs[0],mx.inputs[2]);links.new(mx.outputs[0],o.inputs[0])
    materials[token]=m
    return m

geo={}
def poly(points,faces,color,a):
    material=mat(color,a)
    if material is None:return
    vs,fs=geo.setdefault(material,([],[]))
    base=len(vs);vs.extend(points);fs.extend(tuple(base+i for i in face) for face in faces)
def tube(points,thick,color,a,sides=5):
    if a<.04 or len(points)<2:return
    verts=[];fs=[]
    for i,w in enumerate(points):
        tangent=(points[min(len(points)-1,i+1)]-points[max(0,i-1)]).normalized()
        helper=p3(0,0,1) if abs(tangent.z)<.91 else p3(0,1,0)
        u=tangent.cross(helper).normalized();v=tangent.cross(u)
        r=thick(i/(len(points)-1)) if callable(thick) else thick
        verts.extend(w+r*(math.cos(j*tau/sides)*u+math.sin(j*tau/sides)*v) for j in range(sides))
        if i:
            fs.extend(((i-1)*sides+j,(i-1)*sides+(j+1)%sides,i*sides+(j+1)%sides,i*sides+j) for j in range(sides))
    poly(verts,fs,color,a)
def arc(r,z,color,a,thick=.04,start=0,sweep=tau,n=40,x=0,y=0):
    tube([p3(x+r*math.cos(start+i*sweep/n),y+r*math.sin(start+i*sweep/n),z) for i in range(n+1)],thick,color,a)
def gem(x,y,z,r,h,rot,color,a):
    vs=[p3(x,y,z+h),p3(x,y,z-h)]
    vs.extend(p3(x+r*math.cos(rot+j*tau/4),y+r*math.sin(rot+j*tau/4),z) for j in range(4))
    poly(vs,[(m,2+j,2+(j+1)%4) for j in range(4) for m in [0,1]],color,a)
def glyph(x,y,z,r,color,a,points=4,rot=0,ratio=.3,solid=True):
    outline=[billboard(x,y,z,math.cos(rot+j*pi/points)*r*(1 if j%2==0 else ratio),math.sin(rot+j*pi/points)*r*(1 if j%2==0 else ratio)) for j in range(points*2)]
    if solid:poly(outline+[p3(x,y,z)],[(j,(j+1)%(2*points),2*points) for j in range(2*points)],color,a)
    else:tube(outline+outline[:1],.035,color,a)
def spark(x,y,z,r,rot,color,a):
    a0=p3(x,y,z);a1=p3(x+math.cos(rot)*r,y+math.sin(rot)*r,z+r*.36)
    tube([a0,a1],lambda f:.04*(1-f)+.006,color,a)
def swirl(r,z,loops,phase,color,a,thick=.05,drift=.6,bend=0):
    pts=[]
    for i in range(36):
        q=i/35;ang=phase+q*loops*tau
        pts.append(p3((r+q*bend)*math.cos(ang),(r+q*bend)*math.sin(ang),z+drift*q))
    tube(pts,lambda q:thick*(.30+.70*math.sin(q*pi)),color,a)
def ribbon(r,z,start,length,color,a,width=.22,x=0,y=0):
    pts=[]
    for i in range(25):
        q=i/24;ang=start+q*length
        out=r+width*math.sin(pi*q);inner=r-width*.28*math.sin(pi*q)
        pts+= [p3(x+inner*math.cos(ang),y+inner*math.sin(ang),z+.09*q),
               p3(x+out*math.cos(ang),y+out*math.sin(ang),z+.21*q)]
    poly(pts,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(24)],color,a)
def ell(x,y,z,rx,rz,color,a,segments=26,rotation=0):
    pts=[billboard(x,y,z,rx*math.cos(i*tau/segments)*math.cos(rotation)-rz*math.sin(i*tau/segments)*math.sin(rotation),
        rx*math.cos(i*tau/segments)*math.sin(rotation)+rz*math.sin(i*tau/segments)*math.cos(rotation)) for i in range(segments)]
    poly(pts+[p3(x,y,z)],[(i,(i+1)%segments,segments) for i in range(segments)],color,a)

def solar_stance(t):
    a=fade(t,-.02,.99);r=.48+.61*clamp(t*4)
    arc(r,.12,'bronze',a*.45,.16)
    arc(r,.15,'sun',a,.034,n=48)
    arc(r*.76,.18,'brightSun',a*.83,.023)
    for i in range(6):
        th=i*tau/6+.13*t
        v=lambda l,w,z:p3(l*math.cos(th)-w*math.sin(th),l*math.sin(th)+w*math.cos(th),z)
        poly([v(r,.11,.16),v(r*1.67,0,.20),v(r,-.11,.16)],[(0,1,2)],'sun',a*.96)
        gem(r*1.27*math.cos(th),r*1.27*math.sin(th),.32+.43*t,.055,.12,th,'brightSun',a)
    glyph(0,0,1.25,.40,'brightSun',a*.69,points=6,rot=.30+t*.5,ratio=.64)
def blaze_kick(t):
    a=fade(t,-.04,.93);st=-2.60+t*2.8
    ribbon(.52+t*1.98,.35,st,1.84,'warm',a*.70,.53)
    ribbon(.56+t*1.60,.50,st+.24,1.38,'sun',a,.34)
    ribbon(.57+t*1.53,.59,st+.49,1.01,'brightSun',a,.14)
    for i in range(5):
        th=st+i*.32
        spark(math.cos(th)*(.66+1.3*t),math.sin(th)*(.66+1.3*t),.30+.72*t,.22,t+i*.65,'sun',fade(t,.10,.78)*.8)
def stellar_stance(t):
    a=fade(t,-.02,1)
    r=.56+.74*clamp(t*3)
    for i in range(4):
        th=pi/4+i*tau/4+.44*t
        arc(r,.12,'indigo',a*.71,.065,th-.42,.84,14)
        arc(r*.86,.18,'violet',a*.84,.024,th-.27,.54,12)
        x,y=r*math.cos(th),r*math.sin(th)
        glyph(x,y,.55+.15*(i%2),.28+.12*(i==1),'lilac',a*.97,rot=.2*i+.13*t)
    glyph(0,0,1.30,.45,'ice',a*.73,solid=False,rot=.08)
def flash_kick(t):
    a=fade(t,-.03,.74)
    ribbon(.60+t*1.25,.30,-1.88+t*3.4,1.42,'violet',a,.25)
    ribbon(.59+t*1.05,.38,-1.61+t*3.4,1.03,'ice',a,.10)
    z=1.53+.12*clamp(t*6);hang=fade(t,.14,1)
    glyph(0,0,z,.48-.10*t,'lilac',hang,solid=False,rot=.16)
    glyph(0,-.025,z,.17,'pale',fade(t,.10,.47),rot=.16)
    for i in range(4):spark((i-1.5)*.21,0,.45+t*.44,.19,.4+i,'ice',a)
def falling_cast(t):
    a=fade(t,-.02,1)
    for j in range(3):
        d=j*tau/3+t*1.25
        swirl(.64+j*.12,.24+j*.17,.42,d,'violet',a*.75,.045,.70,.11)
        glyph(math.cos(d)*.90,math.sin(d)*.90,1.10+.77*t,.28-j*.045,'lilac',a*.90,rot=d*.6)
    arc(.45+.62*t,.11,'indigo',a*.7,.06,0,tau,34)
def falling_proc(t):
    if t<.53:
        z=3.65-3.34*clamp(t/.53)
        for i in range(4):
            trail=fade(t,-.04,.63)*(1-i*.19)
            ell(.20-.09*i,0,z+.23*i,.13+.03*i,.48+.07*i,'violet',trail*.59,rotation=.17)
        glyph(.08,0,z,.44,'pale',fade(t,-.03,.61),rot=-.13)
    a=fade(t,.40,.98)
    arc(.42+1.94*clamp((t-.4)/.58),.10,'lilac',a,.04)
    for j in range(5):
        th=j*tau/5+.1
        q=clamp((t-.42)/.58)
        spark(math.cos(th)*q*1.49,math.sin(th)*q*1.49,.14+q*.51,.18,th,'ice',a*.71)
def estun(t):
    a=fade(t,-.03,.8);contact=fade(t,.26,.99)
    for i in range(3):
        swirl(.38-i*.06,.66+i*.13,.52,2.1*i+t*4.0,'cyan' if i!=1 else 'ice',a,.070,.47,-.12)
    gem(0,0,1.00,.21,.27,t*3.5,'pale',a)
    arc(.42+.26*contact,1.62,'ice',contact,.034,start=2*t,sweep=pi*1.75)
    glyph(0,0,1.62,.16,'pale',contact,rot=.15)
def esma(t):
    for j in range(3):
        q=window(t,j*.14,.46+j*.16)
        if q<0 or q>1:continue
        a=fade(q,-.05,1)
        path=[billboard(0,0,.97,mix(-1.24,.46,q)+(p-1)*(.70-j*.12),.13*(j-1)+.38*math.sin(p*pi)*(j-1)+.18*q) for p in [i/16 for i in range(17)]]
        tube(path,lambda x:.10*x+.025,'cyan' if j%2 else 'ice',a)
        gem(*path[-1],.112,.135,.25+j,'pale',a)
    aim=fade(t,.34,.99)
    arc(.51+.50*t,.54,'sapphire',aim*.64,.035,start=-2.37,sweep=pi*1.5)
def kaahi(t):
    a=fade(t,-.04,.99)
    for j in range(2):
        arc(.69+j*.16,1.02+j*.23,'jade',a*.59,.071,start=t*3.1+j*pi,sweep=pi*1.88)
        arc(.71+j*.16,1.07+j*.23,'pale',a*.70,.024,start=t*3.1+j*pi,sweep=pi*.85)
    for j in range(5):
        th=j*tau/5+t
        gem(.82*math.cos(th),.82*math.sin(th),.38+.92*clamp(t*1.41),.071,.15,th,'jade',a)
    arc(.34+.57*t,.06,'teal',a*.67,.055)
def soul_collection(t):
    a=fade(t,-.04,.98)
    for j in range(3):
        th=j*tau/3+t*.96
        swirl(.90-j*.11,.14+j*.13,.36,th,'purple',a*.54,.054,.83,-.3)
        z=.58+clamp(t*1.48)*(.59+j*.20)
        gem(.81*math.cos(th),.81*math.sin(th),z,.18,.23,th,'rose',a)
        glyph(.77*math.cos(th),.77*math.sin(th)-.1,z,.13,'lilac',a,rot=th)
    arc(.51+.29*t,.08,'purple',a*.65,.049)
def espa(t):
    a=fade(t,-.04,.97)
    q=clamp(t*1.35)
    # Broad hooked spear silhouette, used as a traveler by the game.
    x=mix(-.56,.19,q)
    p=[billboard(x,0,1.12,u,v) for u,v in [(-1.1,-.50),(-.66,-.04),(-.94,.36),(-.33,.27),(.60,.12),(.88,0),(.22,-.28),(-.35,-.12)]]
    poly(p,[(0,1,7),(1,2,3),(1,3,7),(3,4,6,7),(4,5,6)],'purple',a*.94)
    tube([p[k] for k in [2,3,4,5,6]],.051,'rose',a)
    gem(x+.38,-.05,1.19,.16,.18,.15+t,'lilac',a)
    swirl(.34,.70,.43,-1.0+t*2.6,'purple',a*.70,.044,.42,-.12)
def eswhoo(t):
    a=fade(t,-.02,.85)
    for k in range(2):
        th=k*pi+t*2
        r=1.48-.86*clamp(t*2.1)
        ribbon(r,.70+.19*math.sin(t*pi),th,2.35,'purple',a*.89,.32)
        ribbon(r,.79+.19*math.sin(t*pi),th+.24,1.84,'rose',a*.96,.12)
    c=fade(t,.25,.96);r=.28+1.91*clamp((t-.25)/.72)
    arc(r,.14,'purple',c,.072,sweep=tau)
    for j in range(6):
        th=j*tau/6+t*.74
        ribbon(r*.88,.18+.16*t,th,.37,'lilac',c*.70,.16)
    glyph(0,0,.86,.47,'lilac',fade(t,.19,.66),ratio=.48,rot=.13)
def kaute(t):
    a=fade(t,-.04,.96)
    for j in range(3):
        d=j*tau/3+.4;u=clamp((t-j*.055)*2.3)
        gem((1-u)*.78*math.cos(d),(1-u)*.78*math.sin(d),.55+u*.96,.145,.18,d,'rose',a)
    swirl(.32,.56,.82,1+t*3,'purple',a*.72,.055,.98)
    for j in range(4):
        q=clamp(t-j*.12)
        bar=fade(t,.32+j*.045,.98)
        x=(j-1.5)*.20;z=.3+q*(.94+j*.18)
        tube([p3(x,-.08,z),p3(x,-.08,z+.43+j*.09)],.032,'ice' if j%2 else 'cyan',bar*.95,4)
    arc(.38+.61*t,.07,'sapphire',fade(t,.30,.98)*.74,.044)

functions={
 'se_solar_stance':solar_stance,'se_blaze_kick':blaze_kick,'se_stellar_stance':stellar_stance,
 'se_flash_kick':flash_kick,'se_falling_stars':falling_cast,'se_falling_stars_proc':falling_proc,
 'sl_estun':estun,'sl_esma':esma,'sl_kaahi':kaahi,'sre_soul_collection':soul_collection,
 'sre_espa':espa,'sre_eswhoo':eswhoo,'sre_kaute':kaute,
}
for name in ids.split(','):
    frames=out/name;frames.mkdir(parents=True,exist_ok=True)
    for frame in range(16):
        path=frames/f'{frame:02}.png'
        if path.exists():continue
        geo.clear();functions[name]((frame+.5)/16)
        objects=[]
        for m,(vertices,faces) in geo.items():
            mesh=bpy.data.meshes.new(m.name);mesh.from_pydata(vertices,[],faces);mesh.update();mesh.materials.append(m)
            obj=bpy.data.objects.new(m.name,mesh);scene.collection.objects.link(obj);objects.append((obj,mesh))
        scene.render.filepath=str(path)
        bpy.ops.render.render(write_still=True)
        for obj,mesh in objects:
            bpy.data.objects.remove(obj,do_unlink=True);bpy.data.meshes.remove(mesh)
