// The light-space pass stores height along a slanting shaft of sunlight.
// The battle plane stays at Z=0, so native sprite feet share its coordinates.
export const vertex=`#version 300 es
precision highp float;
layout(location=0)in vec3 pos;
layout(location=1)in vec3 normal;
layout(location=2)in vec2 coords;
layout(location=3)in vec4 surface;
layout(location=4)in vec4 pivot;
uniform vec4 basis,view;
uniform bool shadowPass,ground;
uniform float seconds,ascent;
out vec3 world,N;
out vec2 uv;
flat out vec4 finish;
void main(){
  vec3 p=pos,n=normal;
  finish=surface;
  uv=coords;
  if(ground){
    p=vec3(22.*(pos.x-pos.y),22.*(pos.x+pos.y),pos.z);
    n=vec3(0.,0.,1.);
    uv=p.xy/1408.+.5;
  }else if(pivot.w!=0.){
    float a=seconds*pivot.w;
    mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
    p.xz=pivot.xz+turn*(p.xz-pivot.xz);
    n.xz=turn*n.xz;
  }else if(surface.w==11.){p.x+=sin(p.z*.01+seconds*1.6)*5.;}
  else if(surface.w==5.){
    p.y+=sin(p.x*.064+seconds*2.+p.z*.026)*6.;
  }else if(surface.w==9.){
    p.z+=ascent*229.;
  }else if(surface.w==6.&&p.z<115.&&p.z>72.&&abs(p.y)<550.){
    p.xy+=sin(p.z*.13+seconds*6.2+p.x)*3.;
  }
  world=p;N=n;
  if(shadowPass){
    gl_Position=vec4((p.xy+vec2(.76,.48)*p.z)/1420.,-p.z/1300.,1.);
  }else{
    vec2 local=mat2(basis.x,basis.y,-basis.y,basis.x)*p.xy;
    float depth=basis.w*local.y+basis.z*p.z;
    float w=1.-depth/view.z;
    vec2 screen=vec2(local.x,basis.z*local.y-basis.w*p.z)*view.x;
    gl_Position=vec4(screen.x/800.,-screen.y/470.+(1.-view.y/470.)*w,-depth/4800.,w);
  }
}`;
export const fragment=`#version 300 es
precision highp float;
precision highp sampler2DArray;
precision highp sampler2DShadow;
uniform sampler2DArray maps;
uniform sampler2D pavement;
uniform sampler2DShadow lightMap;
uniform vec4 basis;
uniform vec3 sky,warm,torch[6];
uniform bool ground,shadowPass,maskOn;
uniform float seconds,ascent;
uniform sampler2D walk;
in vec3 world,N;
in vec2 uv;
flat in vec4 finish;
out vec4 color;
float shadow(vec3 p){
  vec2 q=(p.xy+vec2(.76,.48)*p.z)/2840.+.5;
  float result=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    vec2 sampleAt=q+vec2(x,y)*.00061;
    result+=texture(lightMap,vec3(sampleAt,.5-p.z/2600.-.0016));
  }
  return result/9.;
}
void main(){
  vec3 p=world;
  if(ground&&(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))))discard;
  vec4 tile=ground?texture(pavement,uv):vec4(1.);
  if(ground&&tile.a<.45)discard;
  if(!ground&&finish.a==11.&&texture(maps,vec3(uv,6.)).a<.48)discard;
  if(shadowPass){color=vec4(1.);return;}
  int m=ground?-1:int(finish.w);
  vec3 n=normalize(N);
  vec3 albedo=finish.rgb,emit=vec3(0.);
  vec3 eye=normalize(vec3(basis.y*basis.w,basis.x*basis.w,basis.z)-p/2650.);
  if(dot(n,eye)<0.)n=-n;
  float shine=.035;
  if(ground){
    albedo=tile.rgb;
    vec2 t=p.xy/250.;
    float grain=texture(maps,vec3(t,0)).r;
    albedo*=.78+.36*grain;
    if(maskOn){
      vec2 cell=vec2(p.x+p.y,p.y-p.x)/2288.+.5;
      if(texture(walk,cell).r>.5)albedo=mix(albedo,vec3(.26,.92,.68),.52);
    }
  }else if(m==11){
    albedo*=texture(maps,vec3(uv,6.)).rgb;
    emit=albedo*.24;
    n=normalize(n+vec3(0.,0.,.72));
  }else if(m==6){
    emit=albedo*.92;albedo*=.14;
  }else if(m==7||m==8){
    vec2 t=uv*vec2(2.4,.58)-vec2(0.,seconds*(m==7?.98:.23));
    vec3 streak=texture(maps,vec3(t,m==7?0.:5.)).rgb;
    float veil=.68+.31*sin(p.x*1.9+sin(p.z*.013+seconds*2.));
    emit=(m==7?vec3(.11,.54,.66)*veil:vec3(1.,.12,.005))*(.2+streak.r);
    albedo=streak*.4;
  }else if(m==10){
    shine=.32;albedo*=.65+.62*texture(maps,vec3(uv,3.)).r;
  }else{
    vec3 tex=texture(maps,vec3(uv,m<=4?float(m):0.)).rgb;
    if(m==1)tex=vec3(dot(tex,vec3(.29,.52,.19)));
    albedo*=.48+tex*(m==1?1.04:.85);
    if(m==3)shine=.22;
  }
  vec3 sun=normalize(vec3(-.76,-.48,1.));
  float nd=max(0.,dot(n,sun));
  float visible=nd>0.?shadow(p):0.;
  vec3 reflected=normalize(sun+eye);
  float spec=pow(max(dot(reflected,n),0.),22.)*shine;
  float height=clamp((p.z+230.)/300.,0.,1.);
  vec3 ambient=mix(vec3(.19,.18,.26),vec3(.52,.53,.66),.5+.5*n.z)*(.74+.26*height);
  vec3 direct=vec3(1.12,.96,.74)*visible*(nd*.77+spec);
  vec3 light=vec3(0.);
  for(int i=0;i<6;i++){
    vec3 d=torch[i]-p;
    float dist=dot(d,d);
    float weight=max(.0,1.-dist/110000.);
    float wobble=.96+.04*sin(seconds*5.+float(i)*10.);
    light+=warm*wobble*weight*weight*(.5+max(dot(n,normalize(d)),0.))*.86;
  }
  vec3 gate=vec3(0.,-690.,212.)-p;
  light+=mix(warm,vec3(.25,1.,.8),ascent)*max(0.,1.-length(gate)/305.)*(.6+ascent);
  vec3 c=albedo*(ambient+direct+light)+emit;
  // Shoulder rolloff retains colour in sunlit limestone.
  c=min(c,vec3(.61))+.38*(1.-exp(-max(c-.61,0.)*2.65));
  c+=emit*.13;
  float haze=smoothstep(770.,1570.,length(p.xy))*.75;
  haze=max(haze,smoothstep(46.,660.,-p.z)*.97);
  c=mix(c,sky,haze);
  color=vec4(c,1.);
}`;

// Contact shade at depth breaks and a soft halo around hot stone and sconces.
export const postVertex=`#version 300 es
out vec2 tc;
void main(){
  tc=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(tc*2.-1.,0.,1.);
}`;
export const postFragment=`#version 300 es
precision highp float;
uniform sampler2D image,depths;
in vec2 tc;
out vec4 outColor;
void main(){
  vec3 c=texture(image,tc).rgb;
  float d=texture(depths,tc).r;
  vec2 px=1./vec2(textureSize(image,0));
  float shade=0.;
  vec3 glow=vec3(0.);
  for(int i=0;i<6;i++){
    float a=float(i)*1.0472;
    vec2 offset=vec2(cos(a),sin(a))*px;
    float f=(d-texture(depths,tc+offset*9.).r)*9600.;
    shade+=smoothstep(12.,41.,f)*(1.-smoothstep(110.,275.,f));
    vec3 hot=texture(image,tc+offset*6.).rgb;
    glow+=hot*smoothstep(.86,.995,max(hot.r,max(hot.g,hot.b)));
  }
  c=c*(1.-shade*.088)+glow*.026;
  c=pow(max(c,vec3(0.)),vec3(.93));
  c*=1.04-.45*dot(tc-.5,tc-.5);
  outColor=vec4(c,1.);
}`;
