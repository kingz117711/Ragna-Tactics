// Standalone art review. No simulation, account or reward writes.
import {Sprites} from '../sprites.js';
import {MONSTERS} from '../data.js';
import {FIELD_SPRITE_SCALE,project} from '../renderer.js';
import {createTowerScene} from './scene.js';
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
  units.sort((a,b)=>a.x+a.y-b.x-b.y);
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
    const [room]=await Promise.all([
      scene?.id===p.hall?scene:createTowerScene(p.hall),
      ready.then(()=>Promise.all([...new Set(p.waves.flat().map(u=>MONSTERS[u.kind].sprite))].map(id=>sprites.loadMonster(id))))
    ]);
    if(current!==ticket)return;
    scene=room;plan=p;
    for(const b of $('nav').children)b.setAttribute('aria-current',String(b.textContent===scene.name));
    const selected=view.value;
    view.replaceChildren(...p.waves.map((_,i)=>new Option('Wave '+(i+1),String(i))),new Option('Empty room','empty'),new Option('Gate open','clear'));
    view.value=['clear','empty'].includes(selected)?selected:'0';
    $('#chapter').textContent=p.title+'  /  '+(p.rank==='mvp'?'MVP':p.rank==='mini'?'Mini boss':'Normal');
    $('#encounter').textContent=p.boss?MONSTERS[p.boss].name:p.formation;
    $('#details').textContent=[...new Set(p.waves.flat().filter(u=>u.group!=='boss').map(u=>MONSTERS[u.kind].name))].join('  ·  ');
    stage();paint(performance.now());
    $('output').hidden=true;
    Object.assign(canvas.dataset,{ready:'true',hall:p.hall,floor:f,terrain:scene.webgl?'mesh':'canvas'});
  }catch(e){
    if(current===ticket)$('output').textContent='Could not load this room. '+e.message;
    console.error(e);
  }
}

function paint(ms){
  if(!scene)return;
  const z=Number($('#zoom').value)/100;
  ctx.setTransform(z,0,0,z,800,470+80/z);
  scene.draw(ctx,ms/1000,view.value==='clear');
  if($('#walk').checked){
    const {walk,origin,step}=scene.layout;
    ctx.save();ctx.transform(22,11,-22,11,0,0);ctx.fillStyle='#59ffbc50';
    walk.forEach((row,y)=>{
      const x=row.indexOf('.');
      if(x>=0)ctx.fillRect(origin[0]+x*step,origin[1]+y*step,(row.lastIndexOf('.')-x+1)*step,step);
    });
    ctx.restore();
  }
  for(const u of units){
    const {x,y}=project(u.x,u.y);
    const size=u.boss?(plan.rank==='mvp'?1.24:1.18):1;
    const r=u.boss?47:21;
    ctx.save();ctx.translate(x,y);
    ctx.beginPath();ctx.ellipse(0,0,r,r*.42,0,0,Math.PI*2);
    ctx.fillStyle='#100e2180';ctx.fill();
    if(u.hero)sprites.hero(ctx,u.hero,ms,'idle',u.hero.direction,FIELD_SPRITE_SCALE);
    else sprites.monster(ctx,u,ms,FIELD_SPRITE_SCALE*size,'idle');
    ctx.restore();
  }
}
let last=0;
function loop(ms){
  if(ms-last>=1000/30){paint(ms);last=ms;}
  requestAnimationFrame(loop);
}
$('#back').onclick=()=>show(Number(floor.value)-1);
$('#next').onclick=()=>show(Number(floor.value)+1);
floor.onchange=mode.onchange=()=>show(floor.value);
view.onchange=()=>{if(scene)stage();};
if(query.get('mode')==='endless')mode.value='endless';
show(query.get('floor')||10);
requestAnimationFrame(loop);
