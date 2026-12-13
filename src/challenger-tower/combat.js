// Detached combat preview: never reads a player save or commits a result.
import {MONSTERS, SKILLS, defaultSkills, STEP} from '../data.js';
import {character, createGame, stats, manualSkillAim} from '../sim.js';
import {manualHotbarSlots} from '../manual-hotbar.js';
import {Sprites} from '../sprites.js';
import {FIELD_SPRITE_SCALE, project} from '../renderer.js';
import {onFloor} from '../dungeon-navigation.js';
import {createTowerScene} from './scene.js';
import {towerCamera} from './camera.js';
import {planFloor,towerWeek} from './plan.js';
import {bossWarningPaths} from './boss-patterns.js';
import {startTowerReviewFight, readyTowerFight, stepTowerFight, nextTowerFight, leaveTowerFight, towerFightOrder} from './fight.js';

const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const sprites = new Sprites();
const jobs = ['knight','priest','hunter','wizard','blacksmith'];
let fight = null, scene = null, camera = null, ticket = 0, busy = true, last = 0, accumulated = 0, gate = 0;

function testGuild(level=30) {
  const guild = createGame(712711,{soloMapId:'meadow'});
  guild.characters = jobs.map((job,i) => {
    const c=character('c'+(i+1), ['Aren','Lyra','Emil','Nia','Rolf'][i], i%2?'f':'m');
    c.job=job; c.level=level; c.jobLevel=20;
    const kit=defaultSkills(job); c.skills=kit.skills; c.activeSkills=kit.activeSkills || [];
    c.hp=stats(c).hp; c.sp=stats(c).sp;
    return c;
  });
  return guild;
}
let guildSnapshot=null, selectedIds=new Set(), aiming=null;
const source=testGuild();
const spriteReady=sprites.init({firstRoster:source.characters,firstMapMonsters:[]});

// Only the embedding same-origin game window can provide an ephemeral snapshot.
// Nothing is sent back to the game, stored, or settled.
window.addEventListener('message',event=>{
  if(window.parent===window||event.source!==window.parent||event.origin!==location.origin||event.data?.type!=='tower-preview-guild')return;
  const snapshot=event.data.guild;
  if(!snapshot||!Array.isArray(snapshot.characters)||!snapshot.characters.length||snapshot.characters.length>5||!Array.isArray(snapshot.parties))return;
  guildSnapshot=structuredClone(snapshot);
  selectedIds=new Set(guildSnapshot.characters.map(c=>c.id));
  document.body.classList.add('guild-practice');
  document.querySelector('header small').textContent='Practice · no rewards or saved progress';
  $('return-game').hidden=false;$('orders').hidden=false;
  document.querySelector('.notice').innerHTML='<strong>Guild practice · no rewards or saves</strong><br>This is a detached copy of your selected adventurers. Your real assignments and supplies continue unchanged. Closing this window discards the run.';
  $('test-level').closest('label').hidden=true;
  document.querySelector('[aria-label="Temporary test party"] h2').textContent='Selected guild practice party';
  if(!$('new').disabled)$('new').click();
});

async function loadRoom() {
  const generation=++ticket, run=fight.run, plan=planFloor(run.floor,run.mode,run.week);
  busy=true; $('frame').dataset.ready='false'; document.querySelector('output').hidden=false;
  document.querySelector('output').textContent='Preparing chamber…';
  controls();
  try {
    await spriteReady;
    await Promise.all(fight.s.characters.map(c=>sprites.requestBody(sprites.bodyKey(c))));
    await Promise.all([...new Set(plan.waves.flat().map(unit=>MONSTERS[unit.kind].sprite))].map(id=>sprites.loadMonster(id)));
    const room=scene?.id===plan.hall ? scene : await createTowerScene(plan.hall);
    if(generation!==ticket) {if(room!==scene)room.dispose(); return;}
    if(room!==scene)scene?.dispose();
    scene=room; busy=false; gate=0; accumulated=0; last=0;
    $('frame').dataset.ready='true'; $('frame').dataset.terrain=room.webgl?'mesh':'canvas';
    $('chapter').textContent=`${run.mode.toUpperCase()} · FLOOR ${run.floor} · ${plan.title}`;
    $('encounter').textContent=plan.boss ? MONSTERS[plan.boss].name : plan.formation;
    document.querySelector('output').hidden=true;
    controls(); paint(performance.now());
  } catch(error) {
    if(generation!==ticket)return;
    document.querySelector('output').textContent='Could not prepare the chamber: '+error.message;
    $('status').textContent='Test unavailable';
    console.error(error);
  }
}

function controls() {
  const phase=fight?.run.phase;
  $('ready').disabled=busy || phase!=='ready';
  $('next').disabled=busy || phase!=='cleared';
  $('leave').disabled=busy || !fight || ['leave','wipe','complete'].includes(phase);
  $('mode').disabled=!!fight && !['ready','leave','wipe','complete'].includes(phase);
  $('start-floor').disabled=$('mode').disabled;
  $('week').disabled=$('mode').disabled;
  $('test-level').disabled=$('mode').disabled;
  $('floor-hp').disabled=$('mode').disabled;
  $('boss-hp').disabled=$('mode').disabled;
  $('boss-atk').disabled=$('mode').disabled;
  $('new').disabled=busy;
  if(!fight)return;
  const descriptions={ready:'Ready to begin',countdown:'Formation countdown',warning:'Wave warning',combat:'Combat',cleared:'Floor cleared · no rewards',wipe:'Party defeated · test ended',leave:'Test ended',complete:'Regular complete'};
  const countdown=['countdown','warning'].includes(phase)?` · ${Math.ceil(fight.run.timer)}s`:'';
  const warning=fight.bossPattern?.warning;
  const enrage=phase==='combat' && fight.bossElapsed>=180 ? ` · enrage +${Math.max(0,Math.floor((fight.bossElapsed-180+1e-7)/15))*10}%` : '';
  $('status').textContent=(warning ? `${warning.label} · ${Math.ceil(warning.remaining)}s` : (descriptions[phase]||phase)+countdown)+enrage;
  $('frame').dataset.phase=phase;
  $('frame').dataset.warning=warning?.type || '';
  $('frame').dataset.floor=String(fight.run.floor);
  $('frame').dataset.week=String(fight.run.week);
  $('frame').dataset.testLevel=String(fight.s.characters[0].level);
  $('frame').dataset.mvpHp=String(fight.bossHpMultiplier);
  $('frame').dataset.mvpAttack=String(fight.bossAttackMultiplier);
  const party=$('party');
  party.replaceChildren(...fight.s.characters.map(c=>{
    const el=document.createElement(guildSnapshot?'button':'span'), title=document.createElement('strong'), hp=document.createElement('small');
    title.textContent=c.name+' · '+c.job; hp.textContent=`HP ${Math.max(0,Math.round(c.hp)).toLocaleString()} / ${Math.round(stats(c).hp).toLocaleString()}`;
    if(guildSnapshot){el.type='button';el.dataset.characterId=c.id;el.setAttribute('aria-pressed',String(selectedIds.has(c.id)));el.onclick=event=>selectCharacter(c.id,event.shiftKey);}
    el.append(title,hp); return el;
  }));
  if(guildSnapshot)renderSkills();
}

function selectCharacter(id,additive=false) {
  if(!additive)selectedIds=new Set([id]);
  else if(selectedIds.has(id)&&selectedIds.size>1)selectedIds.delete(id);
  else selectedIds.add(id);
  aiming=null;controls();
}
function selectedActor(){return selectedIds.size===1?fight?.s.characters.find(c=>selectedIds.has(c.id)):null;}
function renderSkills(){
  const actor=selectedActor(),root=$('skill-slots');root.replaceChildren();
  if(!actor){$('aim-status').textContent='Select one adventurer for skills';return;}
  for(const [index,id] of manualHotbarSlots(actor).slice(0,4).entries()){
    const button=document.createElement('button');button.type='button';button.disabled=!id;
    button.textContent=`${index+1} · ${SKILLS[id]?.name||'Empty'}`;button.dataset.skillSlot=String(index);
    button.onclick=()=>chooseSkill(index);root.append(button);
  }
  $('aim-status').textContent=aiming?`Choose ${aiming.mode} target · Esc cancels`:'';
}
function chooseSkill(index){
  const actor=selectedActor(),id=actor&&manualHotbarSlots(actor)[index];
  if(!actor||!id||fight.run.phase!=='combat')return;
  const mode=manualSkillAim(actor,id);if(!mode)return;
  if(mode==='self'){const error=towerFightOrder(fight,{type:'manual-skill',ids:[actor.id],skillId:id});if(error)$('status').textContent=error;}
  else aiming={actorId:actor.id,skillId:id,mode};
  renderSkills();
}
function orderSelected(type){
  if(!fight||!selectedIds.size)return;
  const ids=[...selectedIds],error=towerFightOrder(fight,{type,ids,individual:ids.length===1});
  if(error)$('status').textContent=error;
}
$('select-all').onclick=()=>{if(fight){selectedIds=new Set(fight.run.party);aiming=null;controls();}};
$('hold').onclick=()=>orderSelected('hold');$('resume').onclick=()=>orderSelected('resume');
$('return-game').onclick=()=>window.parent.postMessage({type:'tower-preview-close'},location.origin);
window.addEventListener('keydown',event=>{
  if(!guildSnapshot||event.target.matches('input,select,textarea'))return;
  if(event.key==='Escape'){aiming=null;renderSkills();return;}
  if(event.key.toLowerCase()==='h'){orderSelected('hold');event.preventDefault();}
  if(event.key.toLowerCase()==='r'){orderSelected('resume');event.preventDefault();}
  const index=/^[1-4]$/.test(event.key)?Number(event.key)-1:/^F[1-4]$/.test(event.key)?Number(event.key.slice(1))-1:-1;
  if(index>=0){chooseSkill(index);event.preventDefault();}
});

function makeCamera() {
  const zoom=Number($('zoom').value)/100;
  const view=towerCamera({yaw:Number($('yaw').value),pitch:Number($('pitch').value),zoom});
  if(!scene.webgl){
    view.scale=zoom;
    view.project=u=>{const p=project(u.x,u.y); return {x:800+p.x*zoom,y:view.cy+p.y*zoom,depth:p.y,k:zoom};};
    view.pick=(x,y)=>{const a=(x-800)/zoom/22,b=(y-view.cy)/zoom/11;return {x:(a+b)/2,y:(b-a)/2};};
  }
  return view;
}

function paint(ms) {
  if(!scene||!fight||busy)return;
  camera=makeCamera();
  const seconds=ms/1000;
  const open=fight.run.phase==='cleared'||fight.run.phase==='complete';
  gate=Math.max(0,Math.min(1,gate+(open?1:-1)*.025));
  scene.draw(ctx,camera,seconds,gate,false);
  const warning=fight.bossPattern?.warning;
  if(warning) {
    ctx.save();ctx.beginPath();
    scene.layout.outline.forEach((point,i)=>{const p=camera.project(point);if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);});
    ctx.closePath();ctx.clip();ctx.beginPath();
    for(const path of bossWarningPaths(warning)) {
      path.forEach((point,i)=>{const p=camera.project(point);if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);});
      ctx.closePath();
    }
    ctx.fillStyle=warning.type==='stack'?'#389fff88':'#ef352d88';
    ctx.strokeStyle=warning.type==='stack'?'#c8eaff':'#ffe190';ctx.lineWidth=4;
    ctx.fill('evenodd');ctx.stroke();ctx.restore();
  }
  const field=fight.s.maps[fight.mapId];
  const units=[...fight.s.characters.map(unit=>({unit,hero:true})),...field.monsters.filter(unit=>unit.hp>0).map(unit=>({unit,hero:false}))];
  const projected=units.map(entry=>({...entry,...camera.project(entry.unit)})).sort((a,b)=>a.depth-b.depth);
  for(const {unit,hero,x,y,k} of projected) {
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);
    ctx.fillStyle='#100b19a8';ctx.beginPath();ctx.ellipse(0,0,hero?18:22,hero?7:9,0,0,Math.PI*2);ctx.fill();
    const direction=((unit.direction||0)+(scene.webgl?Math.round(Number($('yaw').value)/45):0)+8)%8;
    if(hero) sprites.hero(ctx,unit,ms,unit.stance,direction,FIELD_SPRITE_SCALE);
    else sprites.monster(ctx,{...unit,direction},ms,FIELD_SPRITE_SCALE,unit.stance);
    if(!hero){ctx.fillStyle='#231b25';ctx.fillRect(-24,-80,48,4);ctx.fillStyle='#f3b75a';ctx.fillRect(-24,-80,48*Math.max(0,unit.hp/unit.towerMaxHp),4);}
    ctx.restore();
  }
}

function loop(ms) {
  if(!last)last=ms;
  const elapsed=Math.min(.25,Math.max(0,(ms-last)/1000));last=ms;
  if(fight&&!busy&&!document.hidden){
    accumulated+=elapsed;
    let steps=Math.min(2,Math.floor(accumulated/STEP));
    if(steps){accumulated-=steps*STEP;stepTowerFight(fight,steps);controls();}
    paint(ms);
  } else accumulated=0;
  requestAnimationFrame(loop);
}

$('new').onclick=()=>{
  try {
    const level=Number($('test-level').value);
    if(!Number.isSafeInteger(level)||level<1||level>150)throw RangeError('Invalid test level');
    const roster=guildSnapshot??testGuild(level),floor=Number($('start-floor').value);
    const bossHpMultiplier=$('boss-hp').value==='template'?'template':Number($('boss-hp').value)/100;
    fight=startTowerReviewFight(roster,{mode:$('mode').value,floor,party:roster.characters.map(c=>c.id),bossHpMultiplier,bossAttackMultiplier:Number($('boss-atk').value)/100,week:Number($('week').value),floorTemplate:$('floor-hp').checked});
    loadRoom();
  } catch(error) { $('status').textContent='Unable to start practice: '+error.message; }

};
$('mode').onchange=()=>{if(fight?.run.phase==='ready')$('new').click();};
$('start-floor').onchange=()=>{if(fight?.run.phase==='ready')$('new').click();};
$('week').onchange=()=>{if(fight?.run.phase==='ready')$('new').click();};
$('test-level').onchange=()=>{if(fight?.run.phase==='ready')$('new').click();};
for(const id of ['floor-hp','boss-hp','boss-atk'])$(id).onchange=()=>{if(fight?.run.phase==='ready')$('new').click();};
$('ready').onclick=()=>{readyTowerFight(fight);controls();};
$('next').onclick=()=>{nextTowerFight(fight); if(fight.run.phase==='complete')controls();else loadRoom();};
$('leave').onclick=()=>{leaveTowerFight(fight);controls();};
for(const id of ['yaw','pitch','zoom'])$(id).oninput=()=>paint(performance.now());
canvas.onclick=event=>{
  if(!fight || busy || fight.run.phase!=='combat' || !camera)return;
  const rect=canvas.getBoundingClientRect(), x=(event.clientX-rect.left)*canvas.width/rect.width, y=(event.clientY-rect.top)*canvas.height/rect.height;
  const enemies=fight.s.maps[fight.mapId].monsters.filter(m=>m.hp>0).map(m=>({m,...camera.project(m)})).sort((a,b)=>b.depth-a.depth);
  const enemy=enemies.find(p=>Math.abs(x-p.x)<32*p.k && y>p.y-100*p.k && y<p.y+12*p.k);
  const hero=fight.s.characters.map(c=>({c,...camera.project(c)})).sort((a,b)=>b.depth-a.depth).find(p=>Math.abs(x-p.x)<25*p.k&&y>p.y-90*p.k&&y<p.y+10*p.k);
  const point=camera.pick(x,y);
  let result;
  if(guildSnapshot&&aiming){
    let target;
    if(aiming.mode==='enemy'&&enemy)target={targetId:enemy.m.id};
    else if(aiming.mode==='ally'&&hero)target={allyId:hero.c.id};
    else if(aiming.mode==='ground'&&onFloor(fight.mapId,point))target={point};
    if(!target){$('aim-status').textContent=`Choose ${aiming.mode} target · Esc cancels`;return;}
    result=towerFightOrder(fight,{type:'manual-skill',ids:[aiming.actorId],skillId:aiming.skillId,...target});
    if(!result)aiming=null;renderSkills();
  }else if(guildSnapshot&&hero&&!enemy){selectCharacter(hero.c.id,event.shiftKey);return;}
  else {
    const ids=guildSnapshot?[...selectedIds]:fight.run.party;
    if(enemy)result=towerFightOrder(fight,{type:'focus',ids,targetId:enemy.m.id,individual:ids.length===1});
    else {
      if(!onFloor(fight.mapId,point)){ $('status').textContent='Choose walkable ground.';return; }
      result=towerFightOrder(fight,{type:'move',ids,point,individual:ids.length===1});
    }
  }
  if(result)$('status').textContent=result;
};
$('week').value=String(towerWeek(Date.now()));
$('new').disabled=true;
spriteReady.then(()=>{busy=false;$('new').disabled=false;$('new').click();}).catch(error=>{
  document.querySelector('output').textContent='Could not load the test sprites: '+error.message;console.error(error);
});
requestAnimationFrame(loop);
