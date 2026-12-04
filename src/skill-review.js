import {selectComparison,comparisonBackground,connectComparison,stopComparison,hasComparison,canPlayBoth,isPronteraOnly,replayComparison} from './skill-review-compare.js';
import {drawCometReleaseFloor} from './mage-release-fx.js';
import {reviewJobs,reviewSkillsForJob,coverageLabels} from './skill-review-data.js';
import {COUNTER_KICK_FX,drawCounterKickFloor,drawCounterKickUpper} from './source-timed-fx.js';
import {HunterCompanions} from './hunter-companion.js';
import {SWING_DANCE_FX_SECONDS} from './performer-fx.js';
import {createCombatReplay,hasCombatReplay,companionReplay,directionalAssassinReplay} from './skill-review-combat.js';
import {Renderer} from './renderer.js';
import {Sprites} from './sprites.js';
import {MONSTERS} from './data.js';
import {RoSkillVfx,nativeFxCue,nativeSkill,rollingCutterDirection} from './ro-skill-vfx.js';
import {RoCombatAudio} from './ro-combat-audio.js';
import {drawCustomSkillFx,warmSmithHammer} from './custom-skill-fx.js';
import {previewWardrobe} from './skill-review-wardrobe.js';
import {METEOR_COUNT,METEOR_FALL,METEOR_GAP} from './meteor-storm.js';

const $=id=>document.getElementById('review-'+id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const badge=(type,label)=>`<span class="badge" data-coverage="${type}">${esc(label)}</span>`;
const words={state:'Actor state',companion:'Companion',reuse:'Reused',adapted:'Adapted',native:'Original',borrowed:'Borrowed',custom:'Custom',synthesized:'Synthesized',contextual:'On status',fallback:'Fallback',missing:'Missing',intrinsic:'Passive'};
const vfx=new RoSkillVfx(), audio=new RoCombatAudio(), reduced=matchMedia('(prefers-reduced-motion: reduce)');
const stage=$('stage'),ctx=stage.getContext('2d'),{width,height}=stage,zoom=.53;
const demo=Object.assign(Object.create(Renderer.prototype),{ctx,width,height,roSkillVfx:vfx,camera:{zoom},reducedMotion:reduced,screen:p=>p});
const falcons=new HunterCompanions();
const targets=new Sprites();
let targetWarm;
function warmPoring(){
  return targetWarm??=(async()=>{
    const response=await fetch('/assets/index.json');
    if(!response.ok)throw Error('Missing monster index');
    targets.index=await response.json();
    await targets.loadMonster(MONSTERS.poring.sprite);
    stage.dataset.targetArt='poring';
  })().catch(()=>{targetWarm=null;});
}
const source={x:174,y:233},target={x:440,y:223};
const landings=[target,{x:385,y:218},{x:454,y:178},{x:499,y:226},{x:421,y:258}];
const params=new URLSearchParams(location.search);
const featured=[
  ['guillotineCross','cross_ripper_slasher','Cross Ripper Slasher'],
  ['assassinCross','meteor_assault_cross','Classic Meteor Assault'],
  ['thief','th_throw_stone','Throw Stone'],
  ['ranger','falcon_assault','Ranger’s Falcon'],
  ['ranger','warg_strike','Warg Strike'],
  ['archer','charge_arrow','Charge Arrow'],
  ['hunter','arrow_repel','Arrow Repel'],
  ['wizard','frost_nova','Frost Nova'],
  ['archBishop','judex','Judex'],
  ['guillotineCross','rolling_cutter','Guillotine Cross'],
];
$('inherited').checked=params.get('inherited')!=='0';
const featuredItem=(job,id,label)=>`<button type="button" data-review-jump="${id}" data-job="${job}">${label}</button>`;
$('featured').innerHTML='<strong>Quick review</strong>'+featured.map(([job,id,label])=>featuredItem(job,id,label)).join('');
let index=[],selected=null,raf=0,playEpoch=0,audioEpoch=0,wardrobeJob=null,drawAvatar=null;
$('job').innerHTML=reviewJobs.map(job=>`<option value="${job.id}">${esc(job.name)}</option>`).join('');
$('job').value=reviewJobs.some(j=>j.id===params.get('job'))?params.get('job'):'novice';

function base(elapsed=null,caster=source,victim=target,pose='attack',alpha=1,direction=6,ground=null){
  ctx.clearRect(0,0,width,height);
  ctx.strokeStyle='#b9b18b30';ctx.lineWidth=1;
  for(let i=-10;i<16;i++){
    ctx.beginPath();ctx.moveTo(i*55,115);ctx.lineTo(i*55+340,height);ctx.stroke();
    ctx.beginPath();ctx.moveTo(i*55,115);ctx.lineTo(i*55-340,height);ctx.stroke();
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 14px Georgia';
  for(const [node,label,color] of [[caster,'CASTER','#88cabf'],[victim,'TARGET','#f1bc81']]){
    ctx.strokeStyle=color;ctx.fillStyle='#292b1b';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(node.x,node.y,28,12,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=color;ctx.fillText(label,node.x,node.y+32);
  }
  ground?.();
  ctx.save();ctx.globalAlpha=alpha;
  drawAvatar?.(ctx,caster.x,caster.y,reduced.matches?null:elapsed,pose,direction);
  ctx.restore();
  if(selected){
    ctx.save();
    ctx.translate(victim.x,victim.y);
    targets.monster(ctx,{kind:'poring',direction:direction===2?6:2,stance:'idle'},0,1.07);
    ctx.restore();
  }
  comparisonBackground(stage);
}
function replayLabel(replaying=false){
  $('play').textContent=(replaying?'Replay ':'Play ')+(canPlayBoth()?'both effects':isPronteraOnly()?'Prontera effect':'effect');
  $('play').disabled=!isPronteraOnly()&&!hasArt(selected);
}
const hasArt=row=>row&&['native','custom','fallback','state','companion','reuse','adapted'].includes(row.visual);
const hasSound=row=>row&&['native','borrowed','custom','synthesized'].includes(row.audio);
function cast(row,elapsed,caster=source,victim=target) {
  const cue=nativeFxCue(row.visual==='reuse'?'soul_destroyer':row.id,caster,victim,row.definition?.hits||1);
  if(row.id==='meteor_storm'&&cue){
    for(let i=0;i<METEOR_COUNT;i++){
      const age=elapsed-i*METEOR_GAP;
      if(age>=0&&age<METEOR_FALL)demo.drawMeteorStage(landings[i%landings.length],age,false);
      else if(age>=METEOR_FALL&&age<METEOR_FALL+.8)demo.drawMeteorStage(landings[i%landings.length],age-METEOR_FALL,true);
    }
  }else if(row.id==='tk_counter'){
    drawCounterKickUpper(ctx,victim,elapsed,zoom/.42,reduced.matches);
  }else if(cue){
    vfx.draw(ctx,cue.id,cue,elapsed,zoom,reduced.matches,4,cue.hits,cue.from??cue.toward);
  }else if(row.visual==='custom'){
    const at=row.custom.anchor==='target'?victim:caster;
    ctx.save();
    drawCustomSkillFx(ctx,row.id,{...at,from:caster,elapsed,camera:zoom/.42,reduced:reduced.matches});
    ctx.restore();
  }else if(row.visual==='fallback'||row.visual==='adapted'){
    const point=['heal','buff','summon','revive'].includes(row.definition.shape)?source:target;
    demo.drawSkillFx(point,row.definition.fx,elapsed,.78);
  }
}
function duration(row) {
  if(row.id==='swing_dance')return SWING_DANCE_FX_SECONDS;
  if(row.id==='meteor_storm'&&row.native)return METEOR_FALL+.8+(METEOR_COUNT-1)*METEOR_GAP;
  return nativeFxCue(row.visual==='reuse'?'soul_destroyer':row.id,source,target,row.definition?.hits||1)?.duration||row.custom?.duration||(reduced.matches ? .9 : .62);
}
async function warm(row) {
  if(row)await warmPoring();
  if(row?.id==='smith_hammer')await warmSmithHammer()?.decode().catch(()=>{});
  const route=row?.visual==='reuse'?nativeSkill('soul_destroyer'):row?.native;
  if(!route)return true;
  const books=[route.book,route.cast?.book,...(route.cast?.layers||[]),...(route.layers||[])].filter(Boolean);
  return (await Promise.all(books.map(async key=>{
    const img=vfx.load(key);
    if(!img)return false;
    try {await img.decode();return Boolean(img.naturalWidth);} catch {return false;}
  }))).every(Boolean);
}
const feedback=value=>{$('feedback').textContent=value;};
function stop(){
  playEpoch++;audioEpoch++;
  if(raf)cancelAnimationFrame(raf);
  raf=0;audio.setMuted(true);
}
async function playSound(row,unlock) {
  const ticket=++audioEpoch;
  audio.setMuted(false);
  if(!await unlock || ticket!==audioEpoch || selected!==row){
    if(ticket===audioEpoch&&selected===row)feedback('Sound is blocked. Tap Play sound again to enable it.');
    return;
  }
  const success=await audio.play(row.id);
  if(ticket===audioEpoch&&selected===row)
    feedback(success?`Playing ${words[row.audio].toLowerCase()} sound.`:'Sound did not play. Retry after the samples finish loading.');
}
async function playEffect(onReady) {
  const row=selected;
  if(!hasArt(row))return;
  const ticket=++playEpoch;
  if(raf)cancelAnimationFrame(raf);
  const playsStatus=row.id==='sand_attack'&&$('real').checked&&$('together').checked;
  const withSound=$('together').checked&&hasSound(row);
  if(playsStatus)audio.setMuted(false);
  const unlocking=withSound||playsStatus?audio.unlock():null;
  feedback('Loading effect…');
  if(!await warm(row)){
    if(ticket===playEpoch)feedback('The routed artwork did not load.');
    if(onReady)throw Error('Ragna Tactics artwork did not load; use Play Prontera Grind to replay B alone.');
    return;
  }
  if(ticket!==playEpoch)return;
  if(withSound)void playSound(row,unlocking);
  else feedback(`Playing ${words[row.visual].toLowerCase()} effect.`);
  let replay;
  const reverseAim=directionalAssassinReplay(row.id)&&$('reverse-aim').checked;
  const start=reverseAim?{x:width-source.x,y:source.y}:source;
  const endPoint=reverseAim?{x:width-target.x,y:target.y}:target;
  const direction=reverseAim?2:6;
  stage.dataset.aim=reverseAim?'left':'right';
  if((row.visual==='companion'||$('real').checked)&&hasCombatReplay(row.id)){
    try{replay=createCombatReplay(row.id,$('job').value,{reverseAim});}
    catch(e){feedback('Combat replay unavailable: '+e.message);return;}
  }
  stage.dataset.replayMode=replay?'combat':'asset';
  const end=replay?.end??duration(row),started=performance.now(),heard=new Set();
  const statusCues=playsStatus?replay?.events.filter(e=>e.sound==='blind-status')??[]:[];
  replayLabel(true);
  onReady?.();
  function frame(now){
    if(ticket!==playEpoch)return;
    const age=(now-started)/1000;
    if(replay&&age<end){
      const scene=replay.sceneAt(age),pose=replay.poseAt(age);
      const looks=replay.actorFxAt(age,reduced.matches);
      const motion=looks.motion&&pose.motion==='attack'?'unarmed-'+looks.motion:pose.motion;
      const spin=row.id==='rolling_cutter'&&replay.events.find(event=>event.nativeFx?.id==='rolling_cutter');
      const direction=spin?rollingCutterDirection(replay.direction,age-spin.at,reduced.matches):replay.direction;
      const ground=['tk_counter','comet'].includes(row.id)?()=>{
        for(const e of scene.effects){
          const clock=(e.life0??1.1)-e.life+Math.max(0,age-scene.time);
          if(e.fx===COUNTER_KICK_FX)drawCounterKickFloor(ctx,replay.worldToStage(e),clock,zoom/.42,reduced.matches);
          if(e.nativeFx?.id==='comet'&&e.nativeFx.from)
            drawCometReleaseFloor(ctx,replay.worldToStage(e.nativeFx.from),clock,zoom/.42,reduced.matches);
        }
      }:null;
      base(motion==='idle'?null:pose.clock,replay.casterPointAt?.(age,reduced.matches)??replay.casterPoint,replay.targetPoint,motion,looks.alpha,direction,ground);
      for(const cue of statusCues)if(cue.at<=age&&!heard.has(cue.id)){
        heard.add(cue.id);
        void unlocking.then(ready=>{if(ready&&playEpoch===ticket)void audio.play(cue.sound);});
      }
      const screen=demo.screen;
      demo.screen=replay.worldToStage;demo.mapId=replay.mapId;demo.combatText='all';demo.impactDetail=$('detail').checked;
      try {
        const remainder=Math.max(0,age-scene.time);
        demo.drawMeteorFalls(scene,remainder);
        if(companionReplay(row.id)){
          falcons.draw(ctx,scene.characters.map(unit=>({hero:true,unit,position:unit})),scene.effects,
            {mapId:replay.mapId,screen:replay.worldToStage,zoom,time:age,frameRemainder:remainder,reduced:reduced.matches});
        }
        demo.drawCombatFeedback(scene.effects,remainder,scene.characters);
      } finally {demo.screen=screen;}
      raf=requestAnimationFrame(frame);return;
    }
    const pose=['heal','buff','summon','revive'].includes(row.definition?.shape)?'idle':'attack';
    const alpha=row.visual==='state'&&!reduced.matches&&age>=0&&age<.5?1-.27*Math.sin(Math.PI*age/.5)**2:1;
    const ground=age>=end?null:row.id==='tk_counter'?()=>drawCounterKickFloor(ctx,endPoint,age,zoom/.42,reduced.matches):
      row.id==='comet'?()=>drawCometReleaseFloor(ctx,start,age,zoom/.42,reduced.matches):null;
    base(age<end?age:null,start,endPoint,pose,alpha,direction,ground);
    if(age<end){cast(row,age,start,endPoint);raf=requestAnimationFrame(frame);}
    else {raf=0;if(replay)feedback('Replay finished · '+replay.summary);else if(!withSound)feedback('Finished. Replay to see it again.');}
  }
  raf=requestAnimationFrame(frame);
}
function playBasicAttack(){
  stopComparison();
  if(!drawAvatar)return;
  stop();
  const ticket=playEpoch,startTime=performance.now();
  const reverse=directionalAssassinReplay(selected?.id)&&$('reverse-aim').checked;
  const caster=reverse?{x:width-source.x,y:source.y}:source;
  const victim=reverse?{x:width-target.x,y:target.y}:target;
  stage.dataset.replayMode='weapon';
  stage.dataset.aim=reverse?'left':'right';
  feedback('Basic attack animation. Native weapon layers are visible where the class has them.');
  function swing(now){
    if(ticket!==playEpoch)return;
    const age=Math.max(0,(now-startTime)/1000),done=age>=1;
    base(reduced.matches?.24:Math.min(age,.96),caster,victim,'attack',1,reverse?2:6);
    if(!done)raf=requestAnimationFrame(swing);
    else raf=0;
  }
  raf=requestAnimationFrame(swing);
}
function viewer(row){
  stop();selected=row;selectComparison(row);delete stage.dataset.replayMode;
  $('mode').hidden=!hasCombatReplay(row?.id)||row?.visual==='companion';
  $('aim-control').hidden=!directionalAssassinReplay(row?.id);
  $('detail-control').hidden=row?.id!=='sonic_blow';
  const inherited=row?.definition?.job&&row.definition.job!==$('job').value;
  $('origin').textContent=row?(inherited?'INHERITED · ':'')+(row.owner?.toUpperCase()||'OTHER RUNTIME CUE'):'';
  $('name').textContent=row?.name||'No matching skills';
  $('description').textContent=[row?.definition?.desc,row?.note].filter(Boolean).join(' ');
  $('coverage').innerHTML=row?badge(row.visual,row.native?.art==='original-components'?'Original art · adapted animation':coverageLabels.visual[row.visual])+' '+badge(row.audio,coverageLabels.audio[row.audio]):'';
  $('play').disabled=!hasArt(row);$('audio').disabled=!hasSound(row);$('together').disabled=!(hasArt(row)&&(hasSound(row)||row?.id==='sand_attack'));
  replayLabel();
  feedback(!row?'Clear the filters to see more skills.':hasArt(row)||hasSound(row)?row.visual==='companion'?'Replay to see the companion in its actual combat sequence.':hasCombatReplay(row.id)?'Replay the real combat sequence or switch to an isolated asset sample.':'Choose Play effect or Play sound for an isolated asset sample.':row.visual==='intrinsic'?'Passive: there is no standalone cast to replay.':'No effect or sound is routed for this skill.');
  stage.dataset.aim='right';
  base();void warm(row).then(()=>{if(!raf&&selected===row)base();});
}
function update(preferred=selected?.id,reset=false){
  const job=$('job').value;
  if(job!==wardrobeJob){
    wardrobeJob=job;drawAvatar=null;$('swing').disabled=true;delete stage.dataset.wardrobe;
    void previewWardrobe(job).then(draw=>{
      if(wardrobeJob!==job||!draw)return;
      drawAvatar=draw;stage.dataset.wardrobe=job;$('swing').disabled=false;
      if(!raf)base();
    });
  }
  const full=reviewSkillsForJob(job,true);
  const own=r=>r.definition?.job===job;
  const owned=full.filter(own).length, inherited=full.length-owned;
  const classKit=full.some(r=>r.definition);
  $('lineage').hidden=!classKit;
  $('lineage').textContent=classKit?`${owned} class-specific · ${inherited} inherited`:'';
  index=($('inherited').checked?full:reviewSkillsForJob(job,false))
    .sort((a,b)=>Number(own(b))-Number(own(a)));
  const term=$('search').value.trim().toLowerCase();
  const list=index.filter(r=>(!term||`${r.name} ${r.id}`.toLowerCase().includes(term))&&(!$('gaps').checked||r.gap)&&(!$('matches-only').checked||hasComparison(r.id)));
  const row=list.find(r=>r.id===preferred)||list.find(r=>own(r)&&hasArt(r))||list.find(r=>hasArt(r))||list[0]||null;
  $('count').textContent=`${list.length} / ${index.length} skills · ${index.filter(r=>r.visual==='native').length} original art · ${index.filter(r=>r.visual==='custom').length} custom art`;
  $('list').innerHTML=list.map(r=>`<li><button class="skill-row" type="button" data-review-skill="${esc(r.id)}" aria-pressed="${r.id===row?.id}"><span><strong>${esc(r.name)}</strong><small>${esc(r.owner||'Runtime cue')}${r.definition&&!own(r)?' · Inherited':''}</small></span><span class="code-tags">${badge(r.visual,'Art: '+words[r.visual])}${badge(r.audio,'Sound: '+words[r.audio])}</span></button></li>`).join('');
  if(reset)$('list').scrollTop=0;
  if(row?.id!==selected?.id||reset)viewer(row);
}
$('list').addEventListener('click',event=>{
  const button=event.target.closest('[data-review-skill]');
  const row=button&&index.find(r=>r.id===button.dataset.reviewSkill);
  if(!row)return;
  for(const b of $('list').querySelectorAll('[aria-pressed]'))b.setAttribute('aria-pressed',String(b===button));
  viewer(row);
});
$('featured').addEventListener('click',event=>{
  const button=event.target.closest('[data-review-jump]');
  if(!button)return;
  $('job').value=button.dataset.job;
  $('gaps').checked=false;$('matches-only').checked=false;$('search').value='';
  update(button.dataset.reviewJump,true);
  const url=new URL(location.href);
  url.searchParams.set('job',button.dataset.job);
  url.searchParams.set('skill',button.dataset.reviewJump);
  history.replaceState(null,'',url);
});
$('job').onchange=()=>update(null,true);
$('inherited').onchange=()=>update();
$('gaps').onchange=()=>update();
$('matches-only').onchange=()=>update();
$('search').oninput=()=>update();
$('play').onclick=()=>{if(replayComparison(playEffect)){replayLabel(true);return;}stopComparison();void playEffect();};
connectComparison(playEffect,()=>{replayLabel();if(!raf)base();});
$('swing').onclick=playBasicAttack;
$('audio').onclick=()=>{if(hasSound(selected))void playSound(selected,audio.unlock());};
update(params.get('skill'),true);
