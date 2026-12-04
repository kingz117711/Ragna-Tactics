"""Original Warlock, Royal Guard and Madogear FX rendered in Blender 4.3+.
blender -b -t 2 -P render.py -- frames [skill-id ...]
"""
import bpy, math, random, sys
from mathutils import Vector
from pathlib import Path
from math import sin, cos, pi
TAU=2*pi
args=sys.argv[sys.argv.index('--')+1:]
root=Path(args.pop(0)).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES';sc.cycles.samples=6;sc.cycles.use_denoising=False;sc.cycles.transparent_max_bounces=14
sc.render.film_transparent=True
sc.render.resolution_x=sc.render.resolution_y=192;sc.render.resolution_percentage=100
sc.render.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='Standard'
bpy.ops.object.camera_add(location=(0,-10,8))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,.78))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=9.3;sc.camera=cam

F=((.36,.015,.007),(1,.20,.018),(1,.83,.26))
W=((.006,.18,.60),(.025,.66,.96),(.67,.98,1))
E=((.13,.025,.56),(.45,.16,1),(.83,.91,1))
S=((.18,.063,.017),(.53,.27,.073),(.97,.78,.42))
G=((.012,.29,.19),(.08,.85,.52),(.71,1,.88))
M=((.11,.16,.21),(.39,.55,.69),(.8,.90,1))
H=((.061,.009,.10),(.52,.018,.18),(1,.43,.11))
palettes=[F,W,E,S,G,M,H]
mat_cache={}
dynamic=[]
def mat(col,alpha):
    alpha=max(0,min(1,round(alpha*20)/20))
    key=(col,alpha)
    if key in mat_cache:return mat_cache[key]
    m=bpy.data.materials.new(str(key));m.use_nodes=True
    n=m.node_tree.nodes;n.clear();l=m.node_tree.links
    out=n.new('ShaderNodeOutputMaterial')
    e=n.new('ShaderNodeEmission');e.inputs[0].default_value=(*col,1)
    if alpha>=1:
        l.new(e.outputs[0],out.inputs[0])
    else:
        mix=n.new('ShaderNodeMixShader');mix.inputs[0].default_value=alpha
        l.new(n.new('ShaderNodeBsdfTransparent').outputs[0],mix.inputs[1]);l.new(e.outputs[0],mix.inputs[2]);l.new(mix.outputs[0],out.inputs[0])
    mat_cache[key]=m
    return m
def mesh(name,vertices,faces,cols,a=1,indices=None):
    if a<=.025:return
    m=bpy.data.meshes.new(name);m.from_pydata(vertices,[],faces);m.update()
    o=bpy.data.objects.new(name,m);sc.collection.objects.link(o);dynamic.append(o)
    for col in cols:m.materials.append(mat(col,a))
    if indices:
        for p,i in zip(m.polygons,indices):p.material_index=i
    return o
def poly(name,pts,col,a=1):
    return mesh(name,pts,[tuple(range(len(pts)))],[col],a)
def curve(name,pts,c,width,a=1):
    if a<=.025 or len(pts)<2:return
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=1
    cu.bevel_depth=width;cu.bevel_resolution=1
    sp=cu.splines.new('POLY');sp.points.add(len(pts)-1)
    for p,xyz in zip(sp.points,pts):p.co=(*xyz,1)
    ob=bpy.data.objects.new(name,cu);sc.collection.objects.link(ob);cu.materials.append(mat(c,a));dynamic.append(ob)
def arc(c,rx,ry,z,pal,w,a=1,start=0,end=TAU):
    curve('ring segment',[(c[0]+rx*cos(start+(end-start)*i/48),c[1]+ry*sin(start+(end-start)*i/48),z) for i in range(49)],pal,w,a)
def pebble(p,size,pal,yaw=0,a=1,stretch=1):
    x,y,z=p;r=size
    v=[(x+r*cos(yaw+TAU*i/5),y+r*sin(yaw+TAU*i/5),z+r*(.11 if i%2 else -.1)) for i in range(5)]
    v += [(x+.12*r,y-.13*r,z+r*.94*stretch),(x-.18*r,y+.12*r,z-r*.67*stretch)]
    fs=[(i,(i+1)%5,5)for i in range(5)]+[(i,6,(i+1)%5)for i in range(5)]
    mesh('faceted shard',v,fs,pal,a,[2,1,1,0,2,0,1,0,0,1])
def star(p,r,c,a=1):
    x,y,z=p
    curve('glint',[(x-r,y,z),(x+r,y,z)],c,max(.012,.085*r),a)
    curve('glint',[(x,y,z-r),(x,y,z+r)],c,max(.012,.085*r),a)
def ember(p,r,pal,a=1,yaw=0):
    x,y,z=p
    for j in range(3):
        k=1-j*.26
        pts=[(x-dy*sin(yaw)+dx*cos(yaw),y+dy*cos(yaw)+dx*sin(yaw),z+dz) for dx,dy,dz in [(-.57*r*k,0,0),(-.66*r*k,0,.63*r*k),(-.27*r*k,0,1.03*r*k),(.08*r*k,0,1.78*r*k),(.40*r*k,0,1.02*r*k),(.63*r*k,0,.48*r*k),(.40*r*k,0,.04*r*k)]]
        poly('layered fire tongue',[(u,v-j*.025,w)for u,v,w in pts],pal[j],a*(.80+j*.1))
def fade(t,start=0,end=1):
    return max(0,min(1,(t-start)*10,(end-t)*5))
def pulse(x):return max(0,sin(pi*min(1,max(0,x))))
def summon(t,k):
    pal=[F,W,E,S][k];a=fade(t)
    h=.30+1.65*min(1,t*2)+.15*sin(TAU*t)
    orbit=.56+.3*t
    x=.4*sin(t*TAU); y=.13*cos(t*TAU)
    arc((0,0),1.17+.7*t,1.17+.7*t,.04,pal[1],.024,.8*a,start=-1.2+t,end=4.5+t)
    for i in range(7):
        q=i*TAU/7+t*TAU
        p=(x+orbit*cos(q),y+orbit*sin(q),h+.23*sin(q*2))
        if k==0:
            ember(p,.33+.13*sin(q*1.7),pal,a,q/4)
            star((p[0],p[1],p[2]+.82),.075,pal[2],a*.68)
        elif k==1:
            pebble(p,.12,pal,q,a,1.9)
            curve('tidal ribbon',[(p[0]+.37*cos(q+j/8),p[1]+.26*sin(q+j/8),p[2]-.26+j*.098) for j in range(7)],pal[1+(i%2)],.042,a)
        elif k==2:
            points=[(x,y,h)]
            for j in range(1,5):
                u=j/4
                points.append((x+u*1.08*cos(q)+.12*sin(i*2+j*4+t*21),y+u*.7*sin(q),h+.45*u*sin(q*3)+.14*cos(j*7+t*20)))
            curve('branching charge',points,pal[1],.057,a*.66);curve('white arc core',points,pal[2],.021,a)
        else:
            pebble(p,.19+(i%3)*.06,pal,q,a,.85)
    if k==0: ember((x,y-.19,h-.36),.65,pal,a,.13*sin(t*9))
    elif k==1:
        pebble((x,y,h),.47,pal,7*t,a,1.36);star((x+.16,y-.52,h+.23),.19,pal[2],a)
    elif k==2:
        pebble((x,y,h),.29,pal,7*t,a);star((x,y-.23,h),.38,pal[2],a)
    else:
        pebble((x,y,h),.51,pal,7*t,a,.84)
        for i in range(6):
            q=i*TAU/6+t*1.8
            curve('ochre gravel shadow',[(.53*cos(q),.53*sin(q),.05),(.82*cos(q),.82*sin(q),.05)],pal[2],.022,a)
def inferno(t):
    a=fade(t);h=.35+2.4*min(1,t*1.25)
    for j in range(10):
        ang=j*TAU/10;v=min(1,t*1.4);x=(.34+1.1*v)*cos(ang);y=(.34+.83*v)*sin(ang)
        pts=[(x*.38,y*.38,.11),(x*.73+.18*sin(t*14+j),y*.75,h*.35),(x,y,h*.74),(x*.68-.24*cos(t*12+j),y*.57,h+(.75 if j%2 else .14))]
        curve('indigo-black claw',pts,H[0],.10+.07*pulse(t),a*.85)
        curve('magenta inner edge',[(u,v-.045,w)for u,v,w in pts],H[1],.037,a*.95)
        ember((x*.70,y-.07,.28+.24*sin(j)),.42+.49*pulse(t+j*.026),H,a*.8,ang/5)
        star((x*1.5,y,h*.76+.52*sin(j)),.12,H[2],a*.72)
    arc((0,0),.46+t*2.45,.32+t*1.6,.03,H[1],.039,a)
    arc((0,0),.51+t*2.26,.31+t*1.4,.06,H[2],.028,a*.82,start=-2,end=2)
def earth(t):
    # The ridge is horizontal in local space, so presentation can reflect/aim it.
    for j in range(6):
        local=t-j*.065
        if local<0:continue
        x=-2.9+j*1.10;h=.32+1.82*pulse(local*1.12);a=fade(local,-.02,.91)
        for k in range(3):
            d=k-1;pebble((x+.12*d,.48*d,h*.35),.26+(j%3)*.045,S,j*.62+k,a,1+h)
        curve('earth fracture',[(x-.54,-.16,.07),(x-.18,.24,.08),(x+.13,-.23,.08),(x+.56,.14,.07)],S[2],.043,a*.94)
        for k in range(5):
            q=k*TAU/5+j
            pebble((x+local*1.24*cos(q),local*.77*sin(q),.25+1.9*pulse(local)),.08,S,q,a*.8)
def shield(t):
    a=fade(t);s=.48+.63*pulse(t);x=-.77+t*1.35;z=.97+.39*pulse(t)
    verts=[(x+u*s,-.40,z+v*s)for u,v in [(-.68,.53),(0,.77),(.68,.53),(.56,-.25),(0,-.76),(-.56,-.25)]]
    outline=[(x+(p[0]-x)*1.11,p[1]-.07,z+(p[2]-z)*1.10)for p in verts]
    poly('steel shield',verts,M[1],a);curve('gilt shield rim',outline+outline[:1],S[2],.056,a)
    for i in range(6):poly('beveled shield panel',[verts[i],verts[(i+1)%6],(x,-.51,z)],[M[0],M[1],M[2]][i%3],a)
    star((x,-.53,z+.05),.31,S[2],a)
    for i in range(8):
        q=TAU*i/8;d=.4+2.2*t;v=(x+d*cos(q),-.52,z+d*.54*sin(q))
        curve('metal impact spark',[v,(v[0]+.23*cos(q),v[1],v[2]+.23*sin(q))],S[2],.025,a*pulse(t))
def knuckle(t):
    a=fade(t);x=-2.38+4.53*min(1,t*1.35);z=1.1+.25*sin(pi*t)
    yaw=t*3.0
    pebble((x,-.08,z),.44,M,yaw,a,.90)
    for i in range(3):
        pebble((x+.30,-.18+.23*i,z+.13*sin(i+1)),.19,M,yaw,a,.65)
    for i in range(8):
        d=i*.22;x0=x-.39-d
        curve('rocket exhaust rail',[(x0,-.24+.09*i,z+.24*sin(i+t*20)),(x0-.32,-.18+.06*i,z+.13*cos(i+t*21))],F[1+(i%2)],.024,a*(1-i*.08))
    if t>.51:
        lift=t-.51
        for j in range(8):
            q=j*TAU/8
            star((x+lift*2.3*cos(q),-.63,z+lift*1.8*sin(q)),.08+lift*.23,F[2],fade(t,.51,.95))
def cone(t,cold=False):
    pal=W if cold else F;a=fade(t)
    for i in range(15):
        tau=max(0,t-i*.023);s=pulse(tau)
        x=-1.86+min(3.95,tau*5.8)+.12*(i%3)
        span=(i%5-2)*(.10+.49*tau);z=.51+.40*((i*7)%3)+tau*.47
        p=(x,span,z)
        if cold:
            pebble(p,.08+s*.18,pal,i*.75+tau*6,a,1.7);star((x-.25,span-.12,z+.29),.12,pal[2],a*.77)
            curve('refrigerant stream',[(-1.76,0,.84),(x-.53,span*.65,z-.16),p],pal[1+(i%2)],.019,a*.38)
        else:
            ember(p,(.28+s*.38)*(1+.12*(i%3)),pal,a*(.91-.07*(i%3)),.09*i)
            curve('heated pressure rail',[(-1.75,0,.81),(x-.56,span*.5,z-.07),p],pal[2],.023,a*.41)
    if cold:
        for i in range(4):
            x=-.75+i*.87
            arc((x,0),.19+.28*t,.37+.38*t,.08,pal[2],.023,a*.73,0,pi*1.7)
def repair(t):
    a=fade(t)
    for j in range(4):
        q=t*5+j*pi*.5;z=.33+j*.39
        arc((0,0),.81+.21*t,.81+.21*t,z,G[1],.036,a*.72,q,q+2.15)
        p=(1.20*cos(q),1.20*sin(q),z+.34)
        # Spin each small screw head with a metal rim, unlike a healing spell.
        pebble(p,.19,M,-q,a,.52)
        curve('screw slot',[(p[0]-.13*cos(q),p[1]-.13*sin(q),p[2]+.09),(p[0]+.13*cos(q),p[1]+.13*sin(q),p[2]+.09)],M[0],.023,a)
    for j in range(6):
        ang=j*TAU/6+t*.8
        x=1.28*cos(ang);y=.93*sin(ang)
        curve('rising welding trace',[(x,y,.22+t*.61),(x*.81,y*.81,.77+t*1.17)],G[2],.022,a)
    z=.98+t*.93
    poly('maintenance plus',[(-.19,-.46,z-.48),(.19,-.46,z-.48),(.19,-.46,z-.16),(.49,-.46,z-.16),(.49,-.46,z+.16),(.19,-.46,z+.16),(.19,-.46,z+.48),(-.19,-.46,z+.48),(-.19,-.46,z+.16),(-.49,-.46,z+.16),(-.49,-.46,z-.16),(-.19,-.46,z-.16)],G[2],a*.92)
SKILLS={'wl_summon_fire_ball':lambda t:summon(t,0),'wl_summon_water_ball':lambda t:summon(t,1),
 'wl_summon_lightning_ball':lambda t:summon(t,2),'wl_summon_stone':lambda t:summon(t,3),'wl_hell_inferno':inferno,
 'wl_earth_strain':earth,'rg_shield_press':shield,'boost_knuckle':knuckle,'flame_launcher':cone,
 'cold_slower':lambda t:cone(t,True),'mado_repair':repair}
for name in args or SKILLS:
    out=root/name;out.mkdir(parents=True,exist_ok=True)
    for i in range(16):
        for obj in dynamic:
            data=obj.data
            bpy.data.objects.remove(obj,do_unlink=True)
            if isinstance(data,bpy.types.Mesh):bpy.data.meshes.remove(data)
            elif isinstance(data,bpy.types.Curve):bpy.data.curves.remove(data)
        dynamic.clear()
        SKILLS[name]((i+.5)/16)
        sc.render.filepath=str(out/f'{i:02}.png')
        bpy.ops.render.render(write_still=True)
