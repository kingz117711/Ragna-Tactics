import {MATCHES,UNMATCHED,PRONTERA_ONLY} from './preview/prontera/matches.js';
const side=document.querySelector('#review-prontera');
const board=document.querySelector('.review-stages');
const box=side.querySelector('.prontera-canvas');
const bg=side.querySelector('canvas');
const caption=document.querySelector('#review-match');
const choices=[...document.querySelectorAll('[data-fx-choice]')];
const extras=document.querySelector('#review-prontera-only');
const button=document.querySelector('#review-play-prontera');
const both=document.querySelector('#review-play-both');
const copy=document.querySelector('#review-copy-picks');
const pickStatus=document.querySelector('#review-pick-status');
const answer=document.querySelector('#review-picks');
const fileKey='rt-skill-fx-prontera-compare-v1';
const missing=new Set(UNMATCHED);
export const hasComparison=id=>Object.hasOwn(MATCHES,id);
let picks={};
try {picks=JSON.parse(localStorage.getItem(fileKey)||'{}')||{};} catch {}
let row, option, player, loading, frame=0,ticket=0;
const W=640,H=348;
extras.add(new Option('Browse unmatched Prontera Grind skills…',''));
for(const v of PRONTERA_ONLY)extras.add(new Option(v.job+' · '+v.name,v.id));

function update(){
  const extra=PRONTERA_ONLY.find(x=>x.id===extras.value);
  option=extra||MATCHES[row?.id]||null;
  board.classList.toggle('has-comparison',Boolean(option));
  side.hidden=!option;
  caption.textContent=extra?'Prontera Grind only · '+extra.job+' / '+extra.name:
    option?'Prontera Grind match · '+option.job+' / '+option.name+(option.kind==='same name'?'':' ('+option.kind+')'):
    missing.has(row?.id)?'No confirmed match in Prontera Grind for this skill.':'Comparisons cover second jobs, transcendent jobs and third jobs.';
  both.disabled=!option||Boolean(extra);
  button.disabled=!option;
  for(const b of choices){
    b.disabled=!option||Boolean(extra)||!row;
    b.setAttribute('aria-pressed',String(picks[row?.id]?.choice===b.dataset.fxChoice));
  }
}
export function selectComparison(selected){
  stopComparison();
  row=selected;
  extras.value='';
  update();
}
export function stopComparison(){
  ticket++;
  if(frame)cancelAnimationFrame(frame);
  frame=0;
  delete box.dataset.rendered;
  player?.clear();
}
function background(stage){
  if(!side.hidden)bg.getContext('2d').drawImage(stage,0,0,W,H);
}
export {background as comparisonBackground};
function loadScript(url){
  return new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src=url;tag.onload=resolve;tag.onerror=()=>reject(Error('3D effect library could not load.'));
    document.head.append(tag);
  });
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
    const gfx=new T.WebGLRenderer({alpha:true,antialias:true});
    gfx.setSize(W,H,false);
    gfx.domElement.setAttribute('aria-hidden','true');
    box.append(gfx.domElement);
    const project=(x,y,z)=>{
      const n=new T.Vector3(x,y,z).project(cam);
      return [(n.x+1)*W/2,(1-n.y)*H/2];
    };
    const r=createPronteraRuntime({THREE:T,scene,cam,pl,project,width:W,height:H,overlay:node=>box.append(node)});
    return player={warm:id=>r.warm(id),
      begin(id,left){Object.assign(pl,left?at(W-174,233):at(174,233));return r.play(id,left?at(W-440,223):at(440,223));},
      draw(dt){r.frame(dt);gfx.render(scene,cam);},
      clear(){r.clear();gfx.render(scene,cam);}
    };
  })().catch(e=>{loading=null;throw e;});
  return loading;
}
async function play(replay){
  if(!option)return;
  stopComparison();
  const playTicket=ticket, effect=option;
  pickStatus.textContent='Loading Prontera Grind effect…';
  try{
    const p=await ready();
    if(ticket!==playTicket)return;
    p.warm(effect.id);
    const neutral=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const begin=()=>{
    if(ticket!==playTicket)return;
    const duration=p.begin(effect.id,Boolean(document.querySelector('#review-reverse-aim')?.checked));
    if(!duration)throw Error('No production effect route for this skill.');
    box.dataset.pronteraSkill=effect.id;
    pickStatus.textContent='Playing '+effect.name+'.';
    let start,last;
    function tick(now){
      if(ticket!==playTicket)return;
      start??=now;last??=now;
      if(neutral){
        for(let n=0;n<12;n++)p.draw(.04);
        box.dataset.rendered='true'; frame=0; pickStatus.textContent='Reduced motion: showing one preview frame.';
        return;
      }
      p.draw(Math.min(.067,(now-last)/1000));last=now;
      box.dataset.rendered='true';
      if(now-start<duration*1000)frame=requestAnimationFrame(tick);
      else{frame=0;pickStatus.textContent='Replay finished.';}
    }
    frame=requestAnimationFrame(tick);
    };
    if(replay)await replay(begin);else begin();
  }catch(e){if(ticket===playTicket)pickStatus.textContent='Prontera Grind preview unavailable: '+e.message;}
}
export function connectComparison(replay, redraw){
  button.onclick=()=>void play();
  both.onclick=()=>void play(replay);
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
