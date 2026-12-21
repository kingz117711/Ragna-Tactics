import {approvedPronteraFx,PRONTERA_FX_WINDOW} from './prontera-fx-selections.js';
import {canvasRender} from './preview/prontera/canvas.js';

const W=640,H=348,CASTER={x:174,y:233},TARGET={x:440,y:223};
const MAX_STAGES=4;
// Several donor casts build some or all of their art around the donor actor.
// In Tactics these are contact, ground or recipient effects. Collapse their
// placeholder start/end on the stage, then project the illustration exactly
// once at the fixed gameplay point; keep ranged/projectile donors separate.
const impactOnlyDonors=new Set(['sr_tiger_cannon','raging_trifecta','great_echo','highness_heal','epiclesis']);
let dependencies=null;
const scripts=()=>globalThis.THREE?Promise.resolve():new Promise((resolve,reject)=>{
  const tag=document.createElement('script');tag.src='/src/preview/prontera/three-r128.min.js';
  tag.onload=resolve;tag.onerror=()=>{tag.remove();reject(Error('Prontera FX library unavailable'));};
  document.head.append(tag);
});
function ready(){
  return dependencies??=Promise.all([import('./preview/prontera/runtime.js?surface=field'),scripts()])
    .then(([module])=>({create:module.createPronteraRuntime,T:globalThis.THREE}))
    .catch(()=>{dependencies=null;return null;});
}
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export function pronteraFieldFrame(e,project,age,zoom,reduced){
  const cue=approvedPronteraFx(e?.pronteraFxId);
  if(!cue||!finite(e.castName)||!finite(e.pronteraTarget)||!Number.isFinite(age)||age<0)return null;
  const from=project(finite(e.fxOrigin)?e.fxOrigin:e.castName),to=project(e.pronteraTarget);
  if(!finite(from)||!finite(to))return null;
  return {...cue,id:e.id,from,to,age,zoom,reduced,...impactOnlyDonors.has(e.pronteraFxId)?{impactOnly:true}:{}};
}

function makeStage({T,create}){
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-6,6,H/W*6,-H/W*6,.1,100);
  cam.position.set(0,7.5,12);cam.lookAt(0,.75,0);cam.updateMatrixWorld();
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0);
  const at=({x,y})=>{
    ray.setFromCamera(new T.Vector2(x/W*2-1,1-y/H*2),cam);
    const p=ray.ray.intersectPlane(plane,new T.Vector3());return {x:p.x,z:p.z};
  };
  const project=(x,y,z)=>{
    const p=new T.Vector3(x,y,z).project(cam);return [(p.x+1)*W/2,(1-p.y)*H/2];
  };
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('No canvas available');
  const layers=new Set();
  const runtime=create({THREE:T,scene,cam,pl:at(CASTER),project,width:W,height:H,overlay:node=>layers.add(node)});
  const finish=canvasRender(T,scene,project,ctx,W,H);
  return {
    canvas,layers,clock:0,duration:0,hasImage:false,
    begin(id,impactOnly=false){
      runtime.clear();this.clock=0;this.hasImage=false;
      runtime.warm(id);this.duration=runtime.play(id,at(impactOnly?CASTER:TARGET));
    },
    tick(time,deferPaint=false){
      // Catch up at a bounded increment so one lazy load never restarts a cast.
      if(deferPaint&&this.hasImage&&time<=this.clock+1e-6)return;
      if(!deferPaint){
        while(this.clock<time){
          const step=Math.min(time-this.clock,1/30);runtime.frame(step);this.clock+=step;
        }
        finish();this.hasImage=true;return;
      }
      while(time-this.clock>1/30+1e-6){
        runtime.frame(1/30,false);this.clock+=1/30;
      }
      runtime.frame(Math.max(0,time-this.clock));
      this.clock=time;
      finish();this.hasImage=true;
    },
    clear(){runtime.clear();}
  };
}

// Offline baker uses the identical source painter and canonical camera.
export async function capturePronteraStage(donor,impactOnly=false){
  const deps=await ready();
  if(!deps)throw Error('Prontera FX libraries failed to load.');
  const stage=makeStage(deps);
  stage.begin(donor,impactOnly);
  if(!stage.duration)throw Error('Unknown Prontera donor: '+donor);
  const snapshot=document.createElement('canvas');snapshot.width=W;snapshot.height=H;
  const ctx=snapshot.getContext('2d',{willReadFrequently:true});
  return {duration:stage.duration,frame(age){
    stage.tick(age);
    ctx.clearRect(0,0,W,H);ctx.drawImage(stage.canvas,0,0);
    for(const layer of stage.layers)ctx.drawImage(layer,0,0,W,H);
    return snapshot;
  },reset(){stage.begin(donor,impactOnly);},close(){stage.clear();}};
}

export class PronteraFieldFx {
  constructor(){this.entries=new Map();this.pool=[];this.deps=null;this.loading=false;this.retry=0;}
  warm(){
    if(this.deps||this.loading||performance.now()<this.retry)return;
    this.loading=true;
    void ready().then(deps=>{
      this.deps=deps;this.loading=false;
      if(!deps)this.retry=performance.now()+3000;
    });
  }
  beginFrame(effects,mapId){
    const alive=new Set(effects.filter(e=>e.mapId===mapId&&e.pronteraFxId).map(e=>e.id));
    for(const [id,stage] of this.entries)if(!alive.has(id)){
      this.entries.delete(id);
      try{stage.clear();this.pool.push(stage);}catch{/* Discard a bad painter. */}
    }
  }
  draw(ctx,frame,deferPaint=false){
    if(!frame)return false;
    if(!this.deps){this.warm();return false;}
    let stage=this.entries.get(frame.id);
    try{
      if(!stage){
        if(this.entries.size>=MAX_STAGES||frame.age>PRONTERA_FX_WINDOW-.1)return false;
        stage=this.pool.pop()||makeStage(this.deps);
        stage.begin(frame.donor,frame.impactOnly);
        if(!stage.duration){this.pool.push(stage);return false;}
        this.entries.set(frame.id,stage);
      }
      if(frame.age>=stage.duration||frame.reduced&&frame.age>=.9)return true;
      const pose=frame.reduced?Math.min(.50,stage.duration*.5):frame.age;
      stage.tick(Math.max(stage.clock,pose),deferPaint);
      const {from,to,anchor}=frame;
      const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy);
      const visualScale=Math.max(.44,Math.min(1.18,frame.zoom/.64));
      ctx.save();
      try{
        if(anchor==='path'&&length>6){
          const canonicalX=TARGET.x-CASTER.x,canonicalY=TARGET.y-CASTER.y;
          ctx.translate(from.x,from.y);ctx.rotate(Math.atan2(dy,dx));
          ctx.scale(length/Math.hypot(canonicalX,canonicalY),visualScale);
          ctx.rotate(-Math.atan2(canonicalY,canonicalX));ctx.translate(-CASTER.x,-CASTER.y);
        }else{
          const targetAnchor=anchor==='target';
          const screen=targetAnchor?to:from,art=targetAnchor&&!frame.impactOnly?TARGET:CASTER;
          ctx.translate(screen.x,screen.y);ctx.scale(visualScale,visualScale);ctx.translate(-art.x,-art.y);
        }
        if(frame.reduced)ctx.globalAlpha*=Math.min(.65,Math.max(0,(.9-frame.age)*1.25));
        ctx.drawImage(stage.canvas,0,0);
        for(const layer of stage.layers)ctx.drawImage(layer,0,0,W,H);
      }finally{ctx.restore();}
      return true;
    }catch{
      this.entries.delete(frame.id);
      return false;
    }
  }
}
