// Standalone art review. No simulation, account or reward writes.
import {Sprites} from '../sprites.js';
import {MONSTERS} from '../data.js';
import {FIELD_SPRITE_SCALE,project} from '../renderer.js';
import {createTowerScene} from './scene.js';
import {towerCamera} from './camera.js';
import {halls} from './layout.js';
import {planFloor} from './plan.js';

const $=selector=>document.querySelector(selector);
const canvas=$('canvas'),ctx=canvas.getContext('2d'),floor=$('#floor'),mode=$('#mode'),view=$('#view');
const query=new URLSearchParams(location.search);
const sprites=new Sprites(),ready=sprites.init();
const party=['runeKnight','guillotineCross','ranger','archBishop','warlock'].map((job,i)=>({
  job,sex:i%2?'f':'m',direction:[5,3,5,4,3][i],stance:'idle',equipment:{},gear:{}
}));
let scene,plan,ticket=0,units=[];
const samples=[10,20,60,80,100];
for(const [i,hall] of Object.values(halls).entries()){
  const button=document.createElement('button');
  button.textContent=hall.name;
  button.title='Floor '+samples[i];
  button.onclick=()=>show(samples[i]);
  $('nav').append(button);
}

function stage(){
  const a=scene.layout.anchors,clear=view.value==='clear';
  const wave=plan.waves[Number(view.value)]??[];
  units=view.value==='empty'?[]:party.map((hero,i)=>({hero,...a.party[i]}));
  if(!clear)for(const {kind,group,socket} of wave){
    const boss=group==='boss';
    const direction=group==='east'?1:group==='west'?7:0;
    units.push({kind,direction,boss,...(boss?a.boss:a[group][socket])});
  }

  canvas.dataset.units=units.length;
}

async function show(number){
  const current=++ticket;
  const max=mode.value==='regular'?100:Number.MAX_SAFE_INTEGER;
  const f=Math.min(max,Math.max(1,Math.floor(Number(number)||1)));
  floor.max=max;floor.value=f;
  $('#back').disabled=f===1;$('#next').disabled=f===max;
  const p=planFloor(f,mode.value);
  $('output').hidden=false;canvas.dataset.ready='false';
  $('output').textContent='Preparing '+halls[p.hall].name+'…';
  try{
    await ready;
    const ids=new Set(p.waves.flat().map(u=>MONSTERS[u.kind].sprite));
    await Promise.all([...ids].map(id=>sprites.loadMonster(id)));
    if(current!==ticket)return;
    const room=scene?.id===p.hall?scene:await createTowerScene(p.hall);
    if(current!==ticket){if(room!==scene)room.dispose();return;}
    if(room!==scene)scene?.dispose();
    $('#rotate').hidden=$('#elevation').hidden=$('#tour').hidden=!room.webgl;
    canvas.classList.toggle('orbit',room.webgl);
    scene=room;plan=p;
    for(const b of $('nav').children)b.setAttribute('aria-current',String(b.textContent===scene.name));
    const selected=view.value;
    view.replaceChildren(...p.waves.map((_,i)=>new Option('Wave '+(i+1),String(i))),new Option('Empty room','empty'),new Option('Gate open','clear'));
    view.value=['clear','empty'].includes(selected)?selected:'0';
    $('#chapter').textContent=p.title+'  /  '+(p.rank==='mvp'?'MVP':p.rank==='mini'?'Mini boss':'Normal');
    $('#encounter').textContent=p.boss?MONSTERS[p.boss].name:p.formation;
    $('#details').textContent=[...new Set(p.waves.flat().filter(u=>u.group!=='boss').map(u=>MONSTERS[u.kind].name))].join('  ·  ');
    stage();gateLift=view.value==='clear'?1:0;paint(performance.now());
    $('output').hidden=true;
    Object.assign(canvas.dataset,{ready:'true',hall:p.hall,floor:f,terrain:scene.webgl?'mesh':'canvas'});
  }catch(e){
    if(current===ticket)$('output').textContent='Could not load this room. '+e.message;
    console.error(e);
  }
}

const yaw=$('#yaw'),pitch=$('#pitch'),zoom=$('#zoom');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let drag=null,gateLift=0,previous=0;
const tour=$('#tour');
function setTour(active){
  tour.setAttribute('aria-pressed',String(active));
  tour.textContent=active?'Stop orbit':'Auto orbit';
}
function manual(){setTour(false);redraw();}
tour.onclick=()=>setTour(tour.getAttribute('aria-pressed')!=='true');
function paint(ms){
  if(!scene)return;
  const elapsed=Math.max(0,Math.min(.1,(ms-previous)/1000));
  previous=ms;
  const t=reduced.matches?0:ms/1000;
  if(scene.webgl&&tour.getAttribute('aria-pressed')==='true'){
    yaw.value=Number(yaw.value)+Math.max(-1,Math.min(1,elapsed*2))*(29*Math.sin(t*.22)-yaw.value);
  }
  const camera=towerCamera({yaw:Number(yaw.value),pitch:Number(pitch.value),zoom:zoom.value/100});
  if(!scene.webgl){
    camera.scale=zoom.value/100;
    camera.project=u=>{const {x,y}=project(u.x,u.y);return {x:800+x*camera.scale,
      y:camera.cy+y*camera.scale,depth:y,k:camera.scale};};
  }
  const open=view.value==='clear';
  gateLift=reduced.matches?Number(open):Math.max(0,Math.min(1,gateLift+(open?1:-1)*elapsed*1.5));
  scene.draw(ctx,camera,t,gateLift,$('#walk').checked);
  const actors=units.map(unit=>({...camera.project(unit),unit})).sort((a,b)=>a.depth-b.depth);
  for(const {unit:u,x,y,k} of actors){
    const size=u.boss?(plan.rank==='mvp'?1.24:1.18):1;
    const r=u.boss?48:23;
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);
    ctx.save();ctx.scale(1,scene.webgl?camera.basis[2]:.5);
    const shadow=ctx.createRadialGradient(0,0,0,0,0,r*1.25);
    shadow.addColorStop(0,'#0c071ad9');shadow.addColorStop(.52,'#0c071a86');shadow.addColorStop(1,'#110a2200');
    ctx.fillStyle=shadow;ctx.fillRect(-r*1.3,-r*1.3,r*2.6,r*2.6);ctx.restore();
    const turn=scene.webgl?Math.round(yaw.value/45):0;
    if(u.hero)sprites.hero(ctx,u.hero,t*1000,'idle',(u.hero.direction+turn+8)%8,FIELD_SPRITE_SCALE);
    else sprites.monster(ctx,{kind:u.kind,direction:(u.direction+turn+8)%8},t*1000,FIELD_SPRITE_SCALE*size,'idle');
    ctx.restore();
  }
}
function redraw(){if(reduced.matches)paint(performance.now());}
for(const input of [yaw,pitch,zoom])input.oninput=manual;
$('#walk').oninput=redraw;
$('#reset').onclick=()=>{
  yaw.value=-16;pitch.value=36;zoom.value=100;manual();
};
canvas.onpointerdown=e=>{
  if(!scene?.webgl||drag||e.button!==0)return;
  setTour(false);
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:Number(yaw.value),b:Number(pitch.value)};
};
canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  yaw.value=drag.a+(e.clientX-drag.x)*100/canvas.clientWidth;
  pitch.value=drag.b+(e.clientY-drag.y)*46/canvas.clientHeight;
  redraw();
};
canvas.onlostpointercapture=()=>{drag=null;};
function motionPreference(){
  tour.disabled=reduced.matches;
  if(reduced.matches)setTour(false);
  paint(performance.now());
}
reduced.onchange=motionPreference;
motionPreference();
let last=0;
function loop(ms){
  if(!reduced.matches&&!document.hidden&&$('output').hidden&&ms-last>=1000/30){paint(ms);last=ms;}
  requestAnimationFrame(loop);
}
$('#back').onclick=()=>show(Number(floor.value)-1);
$('#next').onclick=()=>show(Number(floor.value)+1);
floor.onchange=mode.onchange=()=>show(floor.value);
view.onchange=()=>{if(scene){stage();redraw();}};
if(query.get('mode')==='endless')mode.value='endless';
show(query.get('floor')||10);
requestAnimationFrame(loop);
