import {MATCHES,UNMATCHED,PRONTERA_ONLY} from './preview/prontera/matches.js';
const side=document.querySelector('#review-prontera');
const aSide=document.querySelector('#review-ragna');
const board=document.querySelector('.review-stages');
const box=side.querySelector('.prontera-canvas');
const bg=side.querySelector('canvas').getContext('2d');
const caption=document.querySelector('#review-match');
const choices=[...document.querySelectorAll('[data-fx-choice]')];
const extras=document.querySelector('#review-prontera-only');
const button=document.querySelector('#review-play-prontera');
const both=document.querySelector('#review-play-both');
const copy=document.querySelector('#review-copy-picks');
const pickStatus=document.querySelector('#review-pick-status');
const stageStatus=document.querySelector('#review-prontera-status');
const answer=document.querySelector('#review-picks');
const defaultFileKey='rt-skill-fx-prontera-compare-v1';
const renewalFileKey='rt-skill-fx-prontera-renewal-v1';
let fileKey=defaultFileKey;
const missing=new Set(UNMATCHED);
export const hasComparison=id=>Object.hasOwn(MATCHES,id);
export const canPlayBoth=()=>!both.disabled;
export const isPronteraOnly=()=>Boolean(option&&extras.value);
export function replayComparison(replay){
  if(!option)return false;
  void play(canPlayBoth()?replay:undefined);
  return true;
}
function showStage(state,message,announce=true){
  if(stageStatus){
    stageStatus.dataset.state=state;
    stageStatus.textContent=message;
  }
  if(announce)pickStatus.textContent=message;
}
function readPicks(key){
  try{return JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{return {};}
}
let picks=readPicks(fileKey);
let row, selectedVisual, renewal, option, player, loading, frame=0,ticket=0;
const W=640,H=348;
extras.add(new Option('Browse unmatched Prontera Grind skills…',''));
for(const v of PRONTERA_ONLY)extras.add(new Option(v.job+' · '+v.name,v.id));

function update(){
  const extra=!selectedVisual&&!renewal&&PRONTERA_ONLY.find(x=>x.id===extras.value);
  option=selectedVisual==='ragna'?null:renewal?renewal.match:extra||MATCHES[row?.id]||null;
  board.classList.toggle('has-comparison',Boolean(option)&&!selectedVisual);
  if(aSide){
    aSide.hidden=selectedVisual==='prontera';
    aSide.querySelector('.compare-side-name').textContent=selectedVisual?'Chosen visual · Ragna Tactics':'A · Ragna Tactics';
  }
  side.querySelector('.compare-side-name').textContent=selectedVisual?'Chosen visual · Prontera Grind':'B · Prontera Grind';
  side.hidden=!option;
  caption.textContent=extra?'Prontera Grind only · '+extra.job+' / '+extra.name:
    option?'Prontera Grind match · '+option.job+' / '+option.name+(option.kind==='same name'?'':' ('+option.kind+')'):
    renewal?(row?'No verified Prontera Grind match for this exact skill.':'No integrated Renewal skill is selected.'):
    missing.has(row?.id)?'No confirmed match in Prontera Grind for this skill.':'Comparisons cover second jobs, transcendent jobs and third jobs.';
  both.disabled=!option||Boolean(extra)||Boolean(selectedVisual);
  button.disabled=!option;
  for(const b of choices){
    b.disabled=!option||Boolean(extra)||!row;
    b.setAttribute('aria-pressed',String(picks[row?.id]?.choice===b.dataset.fxChoice));
  }
}
export function selectComparison(selected,source=null,renewalEntry=null){
  stopComparison();
  renewal=renewalEntry;
  const nextFileKey=renewal?renewalFileKey:defaultFileKey;
  if(nextFileKey!==fileKey){fileKey=nextFileKey;picks=readPicks(fileKey);}
  row=selected;
  selectedVisual=source;
  extras.value='';
  update();
}
export function stopComparison(){
  ticket++;
  if(frame)cancelAnimationFrame(frame);
  frame=0;
  delete box.dataset.rendered;
  delete box.dataset.effectActive;
  delete box.dataset.pronteraSkill;
  try{player?.clear();}catch{/* A fresh replay can still recover. */}
  showStage('idle','Ready · play to see the effect.',false);
}
function background(stage){
  if(side.hidden)return;
  // The stage is transparent. Copy a single fresh backdrop, not every past
  // frame: source-over by itself leaves the previous actors and grid behind.
  bg.clearRect(0,0,W,H);
  bg.drawImage(stage,0,0,W,H);
}
export {background as comparisonBackground};
function loadScript(url){
  return new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src=url;tag.onload=resolve;tag.onerror=()=>reject(Error('3D effect library could not load.'));
    document.head.append(tag);
  });
}

// Canvas compatibility: project the real source's sprites and primitive layers.
// Blend, material opacity and atlas windows are preserved; 3D perspective is simplified.
function canvasRender(T,scene,project,g){
  const center=new T.Vector3(), scale=new T.Vector3(), unit=new T.Vector3();
  return ()=>{
    g.clearRect(0,0,W,H);
    scene.updateMatrixWorld(true);
    scene.traverseVisible(o=>{
      const m=o.material;
      if(!m||m.visible===false||m.opacity<=.01||(!o.isMesh&&!o.isSprite&&!o.isLine))return;
      o.getWorldPosition(center);o.getWorldScale(scale);
      const [x,y]=project(center.x,center.y,center.z);
      const [xr]=project(center.x+Math.abs(scale.x),center.y,center.z);
      const [,yt]=project(center.x,center.y+Math.abs(scale.y),center.z);
      const w=Math.max(1,Math.abs(xr-x)),h=Math.max(1,Math.abs(yt-y));
      g.save();g.globalAlpha=m.opacity;
      g.globalCompositeOperation=m.blending===T.AdditiveBlending?'lighter':'source-over';
      const image=m.map?.image;
      if(image&&(image.complete!==false)&&(image.naturalWidth||image.width)){
        const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
        const rx=m.map.repeat.x,ry=m.map.repeat.y,ox=m.map.offset.x,oy=m.map.offset.y;
        const sw=Math.min(iw,Math.max(1,Math.abs(rx)*iw)),sh=Math.min(ih,Math.max(1,Math.abs(ry)*ih));
        g.translate(x,y);g.rotate(-(m.rotation||o.rotation.z||0));
        g.drawImage(image,Math.min(iw-sw,Math.max(0,ox*iw)),Math.min(ih-sh,Math.max(0,(1-oy-ry)*ih)),sw,sh,-w/2,-h/2,w,h);
      }else if(!m.map){
        const geometry=o.geometry, pos=geometry?.attributes?.position, inds=geometry?.index;
        if(pos&&pos.count<=1200){
          const projected=[];
          for(let i=0;i<pos.count;i++){unit.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);projected.push(project(unit.x,unit.y,unit.z));}
          g.strokeStyle=g.fillStyle=m.color?'#'+m.color.getHexString():'#ffeab0';
          g.beginPath();
          if(o.isLine){
            for(const [i,p] of projected.entries())if(i===0)g.moveTo(...p);else g.lineTo(...p);
            g.stroke();
          }else{
            const n=inds?.count||pos.count;
            const at=i=>projected[inds?inds.getX(i):i];
            for(let j=0;j+2<n;j+=3){g.moveTo(...at(j));g.lineTo(...at(j+1));g.lineTo(...at(j+2));g.closePath();}
            g.fill('nonzero');
          }
        }
      }
      g.restore();
    });
  };
}

async function ready(){
  if(player)return player;
  if(!loading)loading=(async()=>{
    const [{createPronteraRuntime}]=await Promise.all([import('./preview/prontera/runtime.js'),loadScript('/src/preview/prontera/three-r128.min.js')]);
    const T=globalThis.THREE;
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-6,6,H/W*6,-H/W*6,.1,100);
    cam.position.set(0,7.5,12);cam.lookAt(0,.75,0);cam.updateMatrixWorld();
    const plane=new T.Plane(new T.Vector3(0,1,0),0),ray=new T.Raycaster();
    function at(x,y){
      ray.setFromCamera(new T.Vector2(x/W*2-1,1-y/H*2),cam);
      const v=ray.ray.intersectPlane(plane,new T.Vector3());
      return {x:v.x,z:v.z};
    }
    const pl=at(174,233);
    const project=(x,y,z)=>{
      const n=new T.Vector3(x,y,z).project(cam);
      return [(n.x+1)*W/2,(1-n.y)*H/2];
    };
    const canvas=document.createElement('canvas');
    canvas.width=W;canvas.height=H;canvas.setAttribute('aria-hidden','true');
    box.append(canvas);
    let render;
    const useCanvas=()=>{
      if(box.dataset.graphics==='canvas')return;
      const backup=document.createElement('canvas');
      backup.width=W;backup.height=H;backup.setAttribute('aria-hidden','true');
      const ctx=backup.getContext('2d');
      if(!ctx)throw Error('No compatible graphics canvas is available.');
      canvas.replaceWith(backup);
      render=canvasRender(T,scene,project,ctx);
      box.dataset.graphics='canvas';
    };
    try{
      const settings={alpha:true,premultipliedAlpha:true,antialias:true};
      const context=canvas.getContext('webgl2',settings)||canvas.getContext('webgl',settings);
      if(!context)throw Error('WebGL unavailable');
      const gfx=new T.WebGLRenderer({canvas,context,...settings});
      gfx.setSize(W,H,false);
      render=()=>{
        if(context.isContextLost()){useCanvas();render();return;}
        gfx.render(scene,cam);
      };
      box.dataset.graphics='webgl';
    }catch{
      useCanvas();
    }
    const r=createPronteraRuntime({THREE:T,scene,cam,pl,project,width:W,height:H,overlay:node=>box.append(node)});
    return player={warm:id=>r.warm(id),
      begin(id,left){Object.assign(pl,left?at(W-174,233):at(174,233));return r.play(id,left?at(W-440,223):at(440,223));},
      draw(dt){r.frame(dt);render();},
      clear(){r.clear();render();}
    };
  })().catch(e=>{
    loading=null;
    delete box.dataset.graphics;
    [...box.querySelectorAll('canvas')].slice(1).forEach(layer=>layer.remove());
    throw e;
  });
  return loading;
}
export function playSelectedProntera(onDraw){
  if(selectedVisual==='prontera')return play(undefined,onDraw);
}
async function play(replay,onDraw){
  if(!option)return;
  stopComparison();
  const playTicket=ticket, effect=option;
  const current=()=>ticket===playTicket;
  showStage('loading','Loading Prontera Grind effect…');
  let p, timeout, started=false, playFallback;
  const fail=e=>{
    if(!current())return;
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    delete box.dataset.effectActive;
    showStage('error','Prontera Grind could not play: '+e.message+' Reload the preview if this persists.');
  };
  const graphics=()=>box.dataset.graphics==='canvas'?' · 2D compatibility mode':'';
  try{
    p=await Promise.race([ready(),new Promise((_,reject)=>{
      timeout=setTimeout(()=>reject(Error('The effect took too long to load.')),12000);
    })]);
    clearTimeout(timeout);
    if(!current())return;
    p.warm(effect.id);
    const neutral=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const begin=()=>{
      if(!current()||started)return;
      started=true;
      try{
        // Follow the actual shared backdrop instead of a stale, hidden toggle.
        const duration=p.begin(effect.id,document.querySelector('#review-stage')?.dataset.aim==='left');
        if(!duration)throw Error('No effect is mapped for this skill.');
        box.dataset.pronteraSkill=effect.id;
        let last,elapsed=0;
        function tick(now){
          if(!current())return;
          try{
            const first=last===undefined;
            const dt=first?1/60:Math.min(.12,(now-last)/1000);
            last=now;
            if(neutral){
              for(let n=0;n<12;n++)p.draw(.04);
            }else{
              p.draw(dt);
              elapsed+=dt;
            }
            box.dataset.effectActive='true';
            box.dataset.rendered='true';
            if(first)onDraw?.();
            if(neutral){
              frame=0;
              showStage('ready','Reduced motion: showing one preview frame.');
            }else if(elapsed<duration){
              if(first)showStage('playing','Playing '+effect.name+graphics()+'.');
              frame=requestAnimationFrame(tick);
            }else{
              p.clear();
              delete box.dataset.effectActive;
              frame=0;
              showStage('ready','Replay finished'+graphics()+'.');
            }
          }catch(e){fail(e);}
        }
        frame=requestAnimationFrame(tick);
      }catch(e){fail(e);}
    };
    if(replay){
      // Usually both start together. A failed or stalled Ragna warm-up must not
      // leave an otherwise healthy Prontera canvas blank.
      playFallback=setTimeout(begin,1250);
      try{await replay(begin);}catch{/* A reports its own failure. */}
    }
    begin();
  }catch(e){
    fail(e);
    if(replay&&!p&&current())void replay().catch(()=>{});
  }finally{
    clearTimeout(timeout);
    clearTimeout(playFallback);
  }
}
export function connectComparison(replay, redraw){
  button.onclick=()=>void play();
  both.onclick=()=>replayComparison(replay);
  extras.onchange=()=>{stopComparison();update();redraw();};
  for(const b of choices)b.onclick=()=>{
    if(b.disabled||!row)return;
    if(b.dataset.fxChoice==='clear')delete picks[row.id];
    else picks[row.id]={choice:b.dataset.fxChoice,skill:row.name,prontera:option.name};
    try{localStorage.setItem(fileKey,JSON.stringify(picks));}catch{}
    update();
    pickStatus.textContent=Object.keys(picks).length+' choices saved in this browser.';
  };
  copy.onclick=async()=>{
    answer.value=Object.values(picks).map(({skill,choice,prontera})=>skill+': '+(choice==='prontera'?'Prontera Grind ('+prontera+')':'Keep Ragna Tactics')).join('\n');
    if(!answer.value){pickStatus.textContent='Select a preferred effect first.';return;}
    answer.hidden=false;
    try{await navigator.clipboard.writeText(answer.value);pickStatus.textContent='Copied. Paste your choices into our chat.';}catch{answer.focus();answer.select();pickStatus.textContent='Select and copy the choices below.';}
  };
}
