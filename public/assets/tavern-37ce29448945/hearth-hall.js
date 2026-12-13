(() => {
  const url=new URL(location.href);
  const enabled=url.searchParams.get('hall')==='1';
  const nav=document.querySelector('nav');
  const toggle=document.getElementById('switch-room');
  if(url.searchParams.has('hall'))nav.hidden=false;
  toggle.onclick=()=>{
    url.searchParams.set('hall',enabled?'0':'1');
    location.replace(url.href);
  };
  if(!enabled){
    toggle.textContent='Hearth Hall';
    for(const b of nav.querySelectorAll('[data-view]'))b.hidden=true;
    return;
  }

  const fragment=`#version 300 es
  precision highp float;
  in vec3 world,nrm;
  in vec2 tex;
  in float shade,near;
  flat in int cut;
  uniform vec3 eyeBack;
  uniform sampler2D art;
  layout(location=0) out vec4 color;
  layout(location=1) out vec4 depthColor;
  float hash(vec2 p){
    vec3 t=fract(p.xyx*vec3(.1031,.1030,.0973));
    t+=dot(t,t.yzx+33.33);
    return fract((t.x+t.y)*t.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float lamp(vec3 v,vec3 n,float reach){
    return max(.22,dot(n,normalize(v)))/(1.+dot(v,v)/reach);
  }
  void main(){
    int wall=cut/10,mat=cut%10;
    if((wall==1&&eyeBack.x>.05)||(wall==2&&eyeBack.x<-.05)||
       (wall==3&&eyeBack.z>.05)||(wall==4&&eyeBack.z<-.05))discard;
    vec3 p=world-vec3(130,2,170);
    vec3 n=dot(nrm,eyeBack)<0.?-nrm:nrm;
    vec3 base=vec3(tex,shade);
    vec2 uv=abs(n.y)>.72?p.xz:vec2(abs(n.x)>.72?p.z:p.x,p.y);
    float detail=noise(uv*37.);
    if(mat==1){
      float k=uv.y+.044*noise(uv*vec2(1.,3.))+.015*noise(uv*7.);
      float grain=noise(vec2(uv.x*1.4,k*65.));
      base*=.71+.34*grain+.19*noise(vec2(uv.x,k*12.))+.12*detail;
    }else if(mat==2){
      base*=.73+.24*noise(uv*4.)+.25*detail;
    }
    float sky=lamp(vec3(-.68,4.,-6.4)-p,n,5.)+lamp(vec3(8.24,4.,-6.4)-p,n,4.);
    float fire=lamp(vec3(-4.8,1.32,-4.68)-p,n,4.);
    float party=lamp(vec3(0,2.84,1.2)-p,n,4.);
    float bar=lamp(vec3(4.3,3.7,-4.2)-p,n,6.);
    vec3 mirrored=vec3(abs(p.x),p.y,p.z);
    float tables=lamp(vec3(8.38,2.57,.64)-mirrored,n,3.)+lamp(vec3(6.48,2.6,7.65)-mirrored,n,4.);
    float lamps=lamp(vec3(7.1,4.1,-5.3)-mirrored,n,4.)+lamp(vec3(1.26,4.1,-5.3)-p,n,3.);
    vec3 light=vec3(.44,.44,.57)+.21*max(0.,n.y)
      +vec3(2.34,1.08,.32)*fire+vec3(1.13,.67,.23)*(bar+party+.82*tables+.72*lamps)
      +vec3(.2,.68,1.17)*sky;
    vec3 rgb=base*light;
    rgb+=vec3(.18,.09,.016)*lamps+vec3(.43,.12,.028)*fire+vec3(.07,.07,.12)*sky;
    if(mat==3)rgb+=vec3(.42,.32,.17)*pow(max(0.,dot(n,normalize(eyeBack+vec3(-.45,.7,.2)))),8.);
    if(mat==4)rgb=base*1.36;
    if(mat==5)rgb=mix(vec3(.23,.49,.74),vec3(.86,1.,1.),clamp((p.y-1.4)/4.+.11*noise(uv*3.),0.,1.));
    if(p.y<.06)rgb*=.23+.77*texture(art,p.xz/32.+.5).r;
    float fade=smoothstep(7.,15.,length(p.xz));
    rgb=mix(rgb,vec3(.07,.04,.105),fade*.34);
    color=vec4(rgb,1.);
    depthColor=vec4(clamp(floor((near+30.)/.25+.5),0.,254.)/255.,0.,0.,1.);
  }`;
  // Apply directional edge smoothing to the cached scene only. The depth
  // attachment stays exact for sprite occlusion, and pixel art stays crisp.
  function createResolve(gl,compile){
    const program=gl.createProgram();
    gl.attachShader(program,compile(gl.VERTEX_SHADER,`#version 300 es
      out vec2 uv;
      void main(){
        uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
        gl_Position=vec4(uv*2.-1.,0.,1.);
      }`));
    gl.attachShader(program,compile(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      in vec2 uv;
      uniform sampler2D scene;
      out vec4 color;
      float luma(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
      void main(){
        vec2 px=1./vec2(textureSize(scene,0));
        vec3 mid=texture(scene,uv).rgb;
        float a=luma(texture(scene,uv+vec2(-1,-1)*px).rgb);
        float b=luma(texture(scene,uv+vec2( 1,-1)*px).rgb);
        float c=luma(texture(scene,uv+vec2(-1, 1)*px).rgb);
        float d=luma(texture(scene,uv+vec2( 1, 1)*px).rgb);
        float lo=min(min(a,b),min(c,d)),hi=max(max(a,b),max(c,d));
        vec2 dir=vec2(c+d-a-b,a+c-b-d);
        dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.045),vec2(-5.),vec2(5.))*px;
        vec3 inner=.5*(texture(scene,uv-dir*.167).rgb+texture(scene,uv+dir*.167).rgb);
        vec3 outer=inner*.5+.25*(texture(scene,uv-dir*.5).rgb+texture(scene,uv+dir*.5).rgb);
        vec3 filtered=luma(outer)<lo||luma(outer)>hi?inner:outer;
        color=vec4(mix(mid,filtered,.84*smoothstep(.065,.2,hi-lo)),1.);
      }`));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    return texture=>{
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(program);
      gl.bindVertexArray(null);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.enable(gl.DEPTH_TEST);
    };
  }
  const {seats,obstacles,lights,order,meshes,bounds,entrance}=buildHearthHall();
  const canvas=document.getElementById('canvas');
  let api,mode='hall',selected=null,center=null,pending=false;
  let pan=null,manual=false;
  const home=[130,171.46];
  const targets=[];
  const soft=document.createElement('canvas');
  let cachedCamera;
  function request(id){
    if(parent===window)window.tavern.selectControl(id);
    else parent.postMessage({channel:'ragna-tavern-roster-v1',type:'select',id},url.origin);
  }
  function change(next){
    if(!api)return;
    if(next!=='hall'&&!selected){
      const id=api.ids()[0];
      if(!id)return;
      request(id);
    }
    mode=next;
    center=null;manual=false;pan=null;
    canvas.dataset.view=mode;
    for(const b of nav.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(mode===b.dataset.view));
    for(const b of nav.querySelectorAll('[data-turn]'))b.hidden=mode!=='portrait';
    api.reset(mode==='hall'?29:mode==='portrait'?21:22);
  }
  nav.addEventListener('click',e=>{
    const {view,turn}=e.target.dataset;
    if(view)change(view);
    if(turn){
      hall.direction=(hall.direction+Number(turn)+8)%8;
      canvas.dataset.direction=String(hall.direction);
      api.repaint();
    }
  });
  const hall=globalThis.hearthHall={
    fragment,createResolve,seats,obstacles,model:()=>({meshes}),
    bounds,order,entrance,stage:[127.44,166.57],direction:0,
    get portrait(){return mode==='portrait';},
    startDrag(e,view,scale){
      if(mode!=='hall'||e.button!==0||!e.isPrimary)return;
      pan={id:e.pointerId,x:e.clientX,y:e.clientY,view,scale,from:center??home,dragged:false};
    },
    drag(e){
      if(!pan||pan.id!==e.pointerId)return;
      const dx=pan.x-e.clientX,dy=pan.y-e.clientY;
      if(!pan.dragged&&Math.hypot(dx,dy)<7)return;
      if(!pan.dragged)canvas.setPointerCapture(e.pointerId);
      pan.dragged=manual=true;
      const [x,z]=pan.view.delta(dx/pan.scale,dy/pan.scale);
      center=[Math.min(140.5,Math.max(119.5,pan.from[0]+x)),
              Math.min(180,Math.max(166,pan.from[1]+z))];
      api.redraw();
    },
    endDrag(e){
      if(pan?.id!==e.pointerId)return false;
      const moved=pan.dragged;
      pan=null;
      return moved;
    },
    connect(controls){
      api=controls;
      canvas.style.touchAction='none';
      canvas.addEventListener('pointercancel',e=>this.endDrag(e));
      canvas.addEventListener('lostpointercapture',e=>this.endDrag(e));
      canvas.dataset.view=mode;
      canvas.dataset.seats=String(seats.length);
    },
    select(id){
      selected=id;
      if(!id||mode!=='hall'||center)change(id?mode:'hall');
    },
    frame(camera,w,h,zoom){
      pending=false;
      if(this.portrait)camera.yaw=.085;
      const target=api?.target();
      const focus=mode==='portrait'?this.stage:mode==='close'?target:null;
      const size=mode==='portrait'?Math.min(w/5,h/5.15):mode==='close'?Math.min(w/5.6,h/5.4):
        Math.max(w/25.8,Math.min(w/23.6,h/13.35),Math.min(w/11.4,h/15.6));
      camera.scale=size*zoom;
      camera.zoom=camera.scale/23.5;
      const [x,z]=center??focus??home;
      camera.center=[x,mode==='portrait'?3.25:3.56,z];
      camera.offset[1]+=h*(mode==='hall' ? .012 : -.035);
    },
    follow(view,w,h){
      const target=api?.target();
      if(!target||pending||manual||this.portrait)return;
      const p=view.at(...target,3.3);
      if(p.x<.07*w||p.x>.93*w||p.y<.17*h||p.y>.81*h){
        center=[...target];pending=true;api.reset(mode==='close'?22:29);
      }
    },
    track(id,p,s){
      if(id!=='host')targets.push({id,p,s});
    },
    pick({x,y}){
      if(this.portrait)return true;
      const hit=targets.slice().reverse().find(({p,s})=>Math.abs(x-p.x)<.61*s&&y>p.y-1.56*s&&y<p.y+.29*s);
      if(!hit){manual=false;return false;}
      request(hit.id);
      return true;
    },
    light(ctx,view,camera,depth,time){
      targets.length=0;
      const {width:w,height:h}=ctx.canvas,scale=camera.scale;
      if(this.portrait&&camera===cachedCamera){
        ctx.drawImage(soft,0,0);
        return;
      }
      const point=(x,y,z)=>view.at(130+x,170+z,2+y);
      function visible(p){
        const x=Math.floor(p.x),y=Math.floor(p.y);
        if(x<0||x>=w||y<0||y>=h)return false;
        const d=depth[x+y*w];
        return d===255||camera.depthMin+d*camera.depthStep<p.near+.32;
      }
      function glow(p,r,c){
        const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
        g.addColorStop(0,c);g.addColorStop(1,'rgba(255,105,18,0)');
        ctx.fillStyle=g;ctx.fillRect(p.x-r,p.y-r,r*2,r*2);
      }
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(const [x,y,z,r,wall] of lights){
        const p=point(x,y,z);
        if((wall&&Math.cos(camera.yaw)<-.05)||!visible(p))continue;
        glow(p,r*scale*(1+.08*Math.sin(time*.005+x*7)),'#ff8e2a9c');
        glow(p,.105*scale,'#fff8ce');
      }
      if(Math.cos(camera.yaw)>.05){
        const p=point(-4.8,1,-4.79);
        if(visible(p)){
          glow(p,2.22*scale,'#af43167c');
          ctx.save();
          ctx.globalCompositeOperation='source-over';
          ctx.translate(p.x,p.y);
          ctx.scale(scale,scale);
          // Two layers of swaying curved flames, with a quieter bed of coals.
          const flame=ctx.createLinearGradient(0,.56,0,-.91);
          flame.addColorStop(0,'#ffb135');flame.addColorStop(.46,'#ff6b1ad6');
          flame.addColorStop(1,'#ff40183a');
          for(let layer=0;layer<2;layer++){
            ctx.fillStyle=layer?'#fff4a2da':flame;
            for(let i=-4;i<=4;i++){
              const beat=time*.004+i*14;
              const x=i*.22,y=.38-.08*layer;
              const h=(1.33+.27*Math.cos(beat)+.13*Math.cos(beat*2.31)-Math.abs(i)*.12)*(layer ? .54 : 1);
              const lean=.22*Math.sin(beat*.81);
              ctx.beginPath();ctx.moveTo(x-.22,y);
              ctx.bezierCurveTo(x-.42,y-h*.36,x+.14,y-h*.41,x+lean,y-h);
              ctx.bezierCurveTo(x+.14,y-h*.84,x+.38,y-.24,x+.21,y);
              ctx.fill();
            }
          }
          ctx.restore();
          for(let i=0;i<29;i++){
            const t=(time*.00073+i*.719)%1;
            const a=point(-4.8+Math.sin(i*32)*.93+Math.sin(i+t*4)*.1,.49+t*(i%3?1.16:1.85),-4.93);
            if(!visible(a))continue;
            glow(a,(.015+.09*(1-t))*scale,i%3?'#ffd658bd':'#ff8143d8');
          }
        }
      }
      ctx.restore();
      if(this.portrait){
        cachedCamera=camera;
        soft.width=w;soft.height=h;
        const brush=soft.getContext('2d');
        brush.filter='blur('+Math.max(2,scale*.034)+'px) brightness(72%)';
        brush.drawImage(ctx.canvas,-10,-10,w+20,h+20);
        ctx.drawImage(soft,0,0);
        const foot=view.at(...this.stage,2);
        // A brass-edged turntable separates the preview from the blurred room.
        ctx.save();
        ctx.translate(foot.x,foot.y);
        ctx.scale(scale,scale*Math.sin(camera.pitch));
        const felt=ctx.createRadialGradient(0,0,.1,0,0,1.72);
        felt.addColorStop(0,'#251d21');felt.addColorStop(.5,'#764040');felt.addColorStop(1,'#472029');
        for(const [r,y,color] of [[1.83,.33,'#2c181e'],[1.82,.23,'#a87547'],[1.83,.17,'#3c2021'],
            [1.83,0,'#c38953'],[1.78,0,'#51252b'],[1.7,0,'#d9a161'],[1.67,0,felt]]){
          ctx.beginPath();ctx.arc(0,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
        }
        ctx.fillStyle='#e6bc7e';
        for(let i=0;i<32;i++){
          ctx.rotate(Math.PI/16);
          ctx.beginPath();ctx.moveTo(1.4,0);ctx.lineTo(1.51,-.048);
          ctx.lineTo(1.62,0);ctx.lineTo(1.51,.048);ctx.fill();
        }
        ctx.restore();
      }
      const vignette=ctx.createRadialGradient(w*.5,h*.48,0,w*.5,h*.48,Math.hypot(w,h)*.52);
      vignette.addColorStop(.48,'#130f2000');vignette.addColorStop(1,'#10091a87');
      ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
      if(this.portrait){
        const brush=soft.getContext('2d');
        brush.filter='none';
        brush.drawImage(ctx.canvas,0,0);
      }
    }
  };
})();
