import {RENEWAL_IMPACT_IDS,renewalImpactLead,paintRenewalImpact} from './renewal-impact-router.js';
import {RENEWAL_BLENDER_FX,loadRenewalBlenderFx,drawRenewalBlenderFx} from './renewal-blender-fx.js';
import {selectComparison,comparisonBackground,connectComparison,stopComparison,hasComparison,canPlayBoth,isPronteraOnly,replayComparison,playSelectedProntera} from './skill-review-compare.js';
import {drawCometReleaseFloor} from './mage-release-fx.js';
import {reviewJobs,reviewSkill,reviewSkillsForJob,coverageLabels} from './skill-review-data.js';
import {COUNTER_KICK_FX,drawCounterKickFloor,drawCounterKickUpper} from './source-timed-fx.js';
import {HunterCompanions} from './hunter-companion.js';
import {SWING_DANCE_FX_SECONDS} from './performer-fx.js';
import {createCombatReplay,hasCombatReplay,companionReplay,directionalAssassinReplay} from './skill-review-combat.js';
import {Renderer} from './skill-review-renderer.js';
import {Sprites} from './sprites.js';
import {MONSTERS,SKILLS} from './data.js';
import {RoSkillVfx,nativeFxCue,nativeSkill,rollingCutterDirection} from './ro-skill-vfx.js';
import {RoCombatAudio} from './ro-combat-audio.js';
import {drawCustomSkillFx,warmSmithHammer} from './custom-skill-fx.js';
import {previewWardrobe} from './skill-review-wardrobe.js';
import {renewalReviewEntries} from './skill-review-renewal.js';
import {SELECTED_FX} from './skill-review-preset.js';
import {RENEWAL_FX_PICKS} from './skill-review-renewal-picks.js';
import {MATCHES} from './preview/prontera/matches.js';
import {METEOR_COUNT,METEOR_FALL,METEOR_GAP} from './meteor-storm.js';

const $=id=>document.getElementById('review-'+id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const badge=(type,label)=>`<span class="badge" data-coverage="${type}">${esc(label)}</span>`;
const words={state:'Actor state',companion:'Companion',reuse:'Reused',adapted:'Adapted',native:'Original',captured:'Client recording',borrowed:'Borrowed',custom:'Custom',synthesized:'Synthesized',contextual:'On status',fallback:'Fallback',missing:'Missing',intrinsic:'Passive'};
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
const renewalPicks=params.get('preset')==='renewal-selected';
const preset=params.get('preset')==='selected'||renewalPicks;
const renewal=params.get('preset')==='renewal'||renewalPicks;
const remainingBatch=renewal&&!renewalPicks&&params.get('batch')==='remaining';
const scoped=preset||renewal;
const allPickedClasses='all-selected';
const revisedFloorFx=new Set(['wl_frost_misty','so_cloud_kill','se_solar_explosion']);
const selectedRows=Object.keys(SELECTED_FX).map(id=>reviewSkill(id));
const renewalEntries=new Map(renewalReviewEntries(SKILLS).map(entry=>[entry.id,entry]));
const renewalRows=[...renewalEntries.keys()].map(id=>reviewSkill(id));
const reviewedRenewalRows=renewalRows.filter(row=>Object.hasOwn(RENEWAL_FX_PICKS,row.id));
const remainingIds=new Set(RENEWAL_IMPACT_IDS.filter(id=>!revisedFloorFx.has(id)));
const remainingRows=renewalRows.filter(row=>remainingIds.has(row.id)&&!renewalEntries.get(row.id)?.match&&row.definition.shape!=='passive');
const scopedRows=remainingBatch?remainingRows:renewalPicks?reviewedRenewalRows:renewal?renewalRows:selectedRows;
const scopedJobs=new Set(scopedRows.map(row=>row.definition.job));
const filterJobs=scoped?[{id:allPickedClasses,name:renewal?'All new Renewal classes':'All selected classes'},...reviewJobs.filter(job=>scopedJobs.has(job.id))]:reviewJobs;
const chosenVisual=row=>renewalPicks?RENEWAL_FX_PICKS[row?.id]:preset?SELECTED_FX[row?.id]:null;
const casterJob=row=> $('job').value===allPickedClasses ? row?.definition?.job??'novice' : $('job').value;
for(const id of ['featured','ab-filters','swing'])$(id).hidden=scoped;
$('ab-controls').hidden=preset;
$('donor-extras').hidden=renewal;
$('preset-summary').hidden=!preset;
$('renewal-picks-link').hidden=!reviewedRenewalRows.length;
if (renewalPicks) {
  const grindCount=reviewedRenewalRows.filter(row=>chosenVisual(row)==='prontera').length;
  $('preset-summary').textContent=grindCount+' Prontera visuals · '+(reviewedRenewalRows.length-grindCount)+' Ragna visuals · Ragna sound unchanged';
}
$('renewal-link').hidden=!renewal&&!renewalRows.length;
$('renewal-remaining-link').hidden=!renewal||renewalPicks||!remainingRows.length;
$('renewal-summary').hidden=!renewal||renewalPicks;
if(remainingBatch)$('renewal-summary').textContent=`${remainingRows.length} refreshed effects to review. The three approved examples and all Prontera choices are separate.`;
else if(renewal)$('renewal-summary').textContent=renewalRows.length
  ?'New integrated skills only. Compare exact identities; previous picks are separate.'
  :'No new Renewal skills have been integrated into this preview yet.';
$(remainingBatch?'renewal-remaining-link':renewalPicks?'renewal-picks-link':renewal?'renewal-link':preset?'selected-link':'compare-link').setAttribute('aria-current','page');
if(preset){
  $('prontera-status').removeAttribute('aria-hidden');
  $('prontera-status').setAttribute('role','status');
  document.querySelector('.viewer').dataset.selected='true';
}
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
let index=[],selected=null,raf=0,playEpoch=0,audioEpoch=0,wardrobeJob=null,drawAvatar=null,wardrobeReady=null;
$('job').innerHTML=filterJobs.map(job=>`<option value="${job.id}">${esc(job.name)}</option>`).join('');
$('job').value=filterJobs.some(j=>j.id===params.get('job'))?params.get('job'):scoped?allPickedClasses:'novice';

function base(elapsed=null,caster=source,victim=target,pose='attack',alpha=1,direction=6,ground=null,secondary=null,allyArt=null){
  ctx.clearRect(0,0,width,height);
  ctx.strokeStyle='#b9b18b30';ctx.lineWidth=1;
  for(let i=-10;i<16;i++){
    ctx.beginPath();ctx.moveTo(i*55,115);ctx.lineTo(i*55+340,height);ctx.stroke();
    ctx.beginPath();ctx.moveTo(i*55,115);ctx.lineTo(i*55-340,height);ctx.stroke();
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 14px Georgia';
  for(const [node,label,color] of [[caster,'CASTER','#88cabf'],[victim,allyArt?'ALLY':'TARGET','#f1bc81']]){
    ctx.strokeStyle=color;ctx.fillStyle='#292b1b';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(node.x,node.y,28,12,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=color;ctx.fillText(label,node.x,node.y+32);
  }
  ground?.();
  ctx.save();ctx.globalAlpha=alpha;
  drawAvatar?.(ctx,caster.x,caster.y,reduced.matches?null:elapsed,pose,direction);
  ctx.restore();
  if(selected){
    stage.dataset.targetArt=allyArt?'ally':'poring';
    if(allyArt)allyArt(ctx,victim.x,victim.y,null,'idle',direction===2?6:2);
    else{
      ctx.save();
      ctx.translate(victim.x,victim.y);
      targets.monster(ctx,{kind:'poring',direction:direction===2?6:2,stance:'idle'},0,1.07);
      ctx.restore();
    }
    if(secondary){
      ctx.save();
      ctx.translate(secondary.x,secondary.y);
      targets.monster(ctx,{kind:'poring',direction:direction===2?6:2,stance:'idle'},0,1.07);
      ctx.restore();
    }
  }
  comparisonBackground(stage);
}
function replayLabel(replaying=false){
  $('play').textContent=(replaying?'Replay ':'Play ')+(preset?'chosen effect':canPlayBoth()?'both effects':isPronteraOnly()?'Prontera effect':'effect');
  $('play').disabled=chosenVisual(selected)!=='prontera'&&!isPronteraOnly()&&!hasArt(selected);
}
const hasBlender=row=>Boolean(renewal&&row&&Object.hasOwn(RENEWAL_BLENDER_FX,row.id));
const hasArt=row=>row&&(hasBlender(row)||['native','custom','fallback','state','companion','reuse','adapted'].includes(row.visual)
  || (renewal&&$('real').checked&&hasCombatReplay(row.id)));
const hasSound=row=>row&&['native','captured','borrowed','custom','synthesized'].includes(row.audio);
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
  raf=0;audio.setMuted(true);delete stage.dataset.blenderFx;delete stage.dataset.blenderImpact;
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
  delete stage.dataset.blenderFx;delete stage.dataset.blenderImpact;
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
  const wantsBlender=hasBlender(row)&&$('blender').checked;
  if(wantsBlender)await wardrobeReady;
  if(ticket!==playEpoch)return;
  if(!withSound)feedback(`Playing ${words[row.visual].toLowerCase()} effect.`);
  let replay;
  const reverseAim=directionalAssassinReplay(row.id)&&$('reverse-aim').checked;
  const start=reverseAim?{x:width-source.x,y:source.y}:source;
  const endPoint=reverseAim?{x:width-target.x,y:target.y}:target;
  const direction=reverseAim?2:6;
  stage.dataset.aim=reverseAim?'left':'right';
  if((row.visual==='companion'||$('real').checked)&&hasCombatReplay(row.id)){
    try{replay=createCombatReplay(row.id,casterJob(row),{reverseAim});}
    catch(e){feedback('Combat replay unavailable: '+e.message);return;}
  }
  // The completed skill event supplies the actual self or targeted center.
  const release=wantsBlender&&replay?.events.find(e=>e.kind==='skill'&&e.text===row.definition.name);
  const sheet=wantsBlender&&(release||!replay)?await loadRenewalBlenderFx(row.id):null;
  const blender=sheet?RENEWAL_BLENDER_FX[row.id]:null;
  const allyArt=replay?.allyJob?await previewWardrobe(replay.allyJob):null;
  if(ticket!==playEpoch)return;
  if(wantsBlender&&!sheet)feedback('Blender FX not available. Playing the existing effect.');
  else if(sheet)feedback(replay?'Replaying actual combat with original Blender FX.':'Playing an isolated original Blender FX sample.');
  stage.dataset.replayMode=replay?'combat':'asset';
  // Ground and target scopes use the actual emitter when it is recorded at
  // impact; some targeted casts announce from the caster, so use the real
  // replay target rather than putting their contact flash at the caster.
  const from=replay?.casterPointAt?.(release?.at??0,reduced.matches)??replay?.casterPoint??start;
  const targetPoint=replay?.targetPoint??endPoint;
  const releasePoint=release?replay.worldToStage(release):null;
  const awayFromCaster=releasePoint&&Math.hypot(releasePoint.x-from.x,releasePoint.y-from.y)>1;
  const at=blender?.stage==='caster'?from:blender?.stage==='target'&&awayFromCaster?releasePoint:targetPoint;
  const path={point:at,from,to:blender?.stage==='target'?at:targetPoint};
  const releaseAt=release?.at??0;
  const delivery=sheet&&!reduced.matches?renewalImpactLead(row.id,path):0;
  // A natural wind-up can host a travelling accent. An instant cast only
  // gets a visual preroll; its real replay frame, hit, sheet and audio stay together.
  const lead=Math.max(0,delivery-releaseAt);
  const soundAt=delivery>0?releaseAt:0;
  let cueStarted=!withSound;
  const end=replay?.end??(blender?.seconds??duration(row)),started=performance.now(),heard=new Set();
  const statusCues=playsStatus?replay?.events.filter(e=>e.sound==='blind-status')??[]:[];
  replayLabel(true);
  onReady?.();
  function frame(now){
    if(ticket!==playEpoch)return;
    const age=(now-started)/1000-lead;
    if(age>=soundAt&&!cueStarted){cueStarted=true;void playSound(row,unlocking);}
    const writeImpact=value=>{
      if(value)stage.dataset.blenderImpact=value;
      else delete stage.dataset.blenderImpact;
    };
    if(replay&&age<end){
      const scene=replay.sceneAt(Math.max(0,age)),pose=age<0?{motion:'cast',clock:age+lead}:replay.poseAt(age);
      const looks=replay.actorFxAt(Math.max(0,age),reduced.matches);
      const motion=looks.motion&&pose.motion==='attack'?'unarmed-'+looks.motion:pose.motion;
      const spin=row.id==='rolling_cutter'&&replay.events.find(event=>event.nativeFx?.id==='rolling_cutter');
      const direction=spin?rollingCutterDirection(replay.direction,age-spin.at,reduced.matches):replay.direction;
      const floorSheet=sheet&&revisedFloorFx.has(row.id);
      const renderSheet=()=>sheet&&drawRenewalBlenderFx(ctx,row.id,sheet,at,age-releaseAt,reduced.matches,path);
      const renderImpact=()=>sheet&&paintRenewalImpact(ctx,row.id,{...path,age:age-releaseAt,reduced:reduced.matches});
      const caster=replay.casterPointAt?.(Math.max(0,age),reduced.matches)??replay.casterPoint;
      let renderedFloor=false,impact=null;
      const ground=floorSheet?()=>{
        renderedFloor=renderSheet();
        if(age>=releaseAt)impact=renderImpact();
      }:['tk_counter','comet'].includes(row.id)?()=>{
        for(const e of scene.effects){
          const clock=(e.life0??1.1)-e.life+Math.max(0,age-scene.time);
          if(e.fx===COUNTER_KICK_FX)drawCounterKickFloor(ctx,replay.worldToStage(e),clock,zoom/.42,reduced.matches);
          if(e.nativeFx?.id==='comet'&&e.nativeFx.from)
            drawCometReleaseFloor(ctx,replay.worldToStage(e.nativeFx.from),clock,zoom/.42,reduced.matches);
        }
      }:null;
      base(motion==='idle'?null:pose.clock,caster,replay.targetPoint,motion,looks.alpha,direction,ground,replay.secondaryPoint,allyArt);
      if(!floorSheet||age<releaseAt)impact=renderImpact();
      writeImpact(impact);
      if(age<0){raf=requestAnimationFrame(frame);return;}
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
        if(floorSheet?renderedFloor:renderSheet())
          stage.dataset.blenderFx=row.id;
        else delete stage.dataset.blenderFx;
        // Keep the stock damage/combat cues except for the replaced visual.
        const effects=sheet?scene.effects.map(e=>e.fx===row.definition.fx?{...e,fx:null}:e):scene.effects;
        demo.drawCombatFeedback(effects,remainder,scene.characters);
      } finally {demo.screen=screen;}
      raf=requestAnimationFrame(frame);return;
    }
    delete stage.dataset.blenderFx;
    writeImpact(null);
    const pose=['heal','buff','summon','revive'].includes(row.definition?.shape)?'idle':'attack';
    const alpha=row.visual==='state'&&!reduced.matches&&age>=0&&age<.5?1-.27*Math.sin(Math.PI*age/.5)**2:1;
    const ground=age>=end?null:row.id==='tk_counter'?()=>drawCounterKickFloor(ctx,endPoint,age,zoom/.42,reduced.matches):
      row.id==='comet'?()=>drawCometReleaseFloor(ctx,start,age,zoom/.42,reduced.matches):null;
    base(age<end?Math.max(0,age):null,start,endPoint,age<0?'cast':pose,alpha,direction,ground,null,allyArt);
    if(age<end){
      if(sheet){
        if(drawRenewalBlenderFx(ctx,row.id,sheet,at,age,reduced.matches,path))stage.dataset.blenderFx=row.id;
        writeImpact(paintRenewalImpact(ctx,row.id,{...path,age,reduced:reduced.matches}));
      }else cast(row,age,start,endPoint);
      raf=requestAnimationFrame(frame);
    }
    else {raf=0;if(replay)feedback('Replay finished · '+replay.summary);else if(sheet)feedback('Isolated visual sample finished. No combat was simulated.');else if(!withSound)feedback('Finished. Replay to see it again.');}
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
function ensureWardrobe(job){
  if(job===wardrobeJob)return wardrobeReady;
  wardrobeJob=job;drawAvatar=null;$('swing').disabled=true;delete stage.dataset.wardrobe;
  wardrobeReady=previewWardrobe(job).then(draw=>{
    if(wardrobeJob!==job||!draw)return;
    drawAvatar=draw;stage.dataset.wardrobe=job;$('swing').disabled=false;
    if(!raf)base();
  });
  return wardrobeReady;
}
function playChosen(){
  if(chosenVisual(selected)!=='prontera'){
    stopComparison();
    void playEffect();
    return;
  }
  const row=selected;
  stop();
  replayLabel(true);
  const unlocking=$('together').checked&&hasSound(row)?audio.unlock():null;
  feedback('Loading chosen visual…');
  void playSelectedProntera(()=>{
    if(selected!==row)return;
    if(unlocking)void playSound(row,unlocking);
    else feedback('Showing your chosen Prontera Grind visual. Ragna Tactics sound is unchanged.');
  });
}
function viewer(row){
  const source=chosenVisual(row), donor=source==='prontera'?(renewalPicks?renewalEntries.get(row.id)?.match:MATCHES[row.id]):null;
  stop();selected=row;selectComparison(row,source,renewal?(renewalEntries.get(row?.id)??{match:null}):null);delete stage.dataset.replayMode;
  const job=casterJob(row);
  ensureWardrobe(job);
  if(row){
    const priorGallery='https://codex-early-fx-and-sounds.ragna-t.pages.dev/src/skill-review';
    if(renewal){
      $('renewal-link').href='?'+new URLSearchParams({preset:'renewal',skill:row.id});
      $('renewal-picks-link').href=Object.hasOwn(RENEWAL_FX_PICKS,row.id)
        ?'?'+new URLSearchParams({preset:'renewal-selected',skill:row.id}):'?preset=renewal-selected';
    }
    $('compare-link').href=renewal?priorGallery:'?'+new URLSearchParams({job,skill:row.id});
    $('selected-link').href=renewal?priorGallery+'?preset=selected&v=8306e32':Object.hasOwn(SELECTED_FX,row.id)
      ?'?'+new URLSearchParams({preset:'selected',skill:row.id}):'?preset=selected';
  }
  $('mode').hidden=Boolean(donor)||!hasCombatReplay(row?.id)||row?.visual==='companion';
  $('blender-control').hidden=!hasBlender(row)||Boolean(donor);
  $('aim-control').hidden=Boolean(donor)||!directionalAssassinReplay(row?.id);
  $('detail-control').hidden=Boolean(donor)||row?.id!=='sonic_blow';
  const inherited=row?.definition?.job&&row.definition.job!==casterJob(row);
  $('origin').textContent=row?(inherited?'INHERITED · ':'')+(row.owner?.toUpperCase()||'OTHER RUNTIME CUE'):'';
  $('name').textContent=row?.name||'No matching skills';
  const replayNotice=renewal&&row&&!donor&&!hasCombatReplay(row.id)?'Visual sample only; this skill has no gameplay replay in the gallery yet.':null;
  $('description').textContent=[row?.definition?.desc,donor?null:row?.note,replayNotice].filter(Boolean).join(' ');
  const chosenBadge = donor ? badge('prontera','Chosen · Prontera Grind / '+donor.name)
    : source === 'ragna' ? badge('native','Chosen · Ragna Tactics')+' ' : '';
  const artBadge=donor?'':row ? badge(row.visual,row.native?.art==='original-components'?'Original art · adapted animation':coverageLabels.visual[row.visual])+' ':'';
  const customBadge=hasBlender(row)?badge('custom','Original Blender FX available')+' ':'';
  const audioLabel=row?.reusedClassSound
    ?'Reused class sound · '+row.reusedClassSound.name+' ('+row.reusedClassSound.job+')'
    :coverageLabels.audio[row?.audio];
  $('coverage').innerHTML=row?chosenBadge+customBadge+artBadge+badge(row.audio,audioLabel):'';
  $('audio').disabled=!hasSound(row);$('together').disabled=!((donor||hasArt(row))&&(hasSound(row)||row?.id==='sand_attack'));
  replayLabel();
  feedback(!row?'Clear the filters to see more skills.':source?'Play the chosen visual. The sound is the existing Ragna Tactics cue.':hasArt(row)||hasSound(row)?row.visual==='companion'?'Replay to see the companion in its actual combat sequence.':hasCombatReplay(row.id)?'Replay the real combat sequence or switch to an isolated asset sample.':'Choose Play effect or Play sound for an isolated asset sample.':row.visual==='intrinsic'?'Passive: there is no standalone cast to replay.':'No effect or sound is routed for this skill.');
  stage.dataset.aim='right';
  base();
  // Donor mode does not require A's effect sheets, only the shared actor/target.
  void (donor?warmPoring():warm(row)).then(()=>{if(!raf&&selected===row)base();});
}
function update(preferred=selected?.id,reset=false){
  const job=$('job').value;
  if(scoped){
    index=scopedRows.filter(row=>job===allPickedClasses||row.definition.job===job);
    const term=$('search').value.trim().toLowerCase();
    const list=index.filter(r=>!term||`${r.name} ${r.owner} ${r.id}`.toLowerCase().includes(term));
    const row=list.find(r=>r.id===preferred)||list[0]||null;
    $('lineage').hidden=true;
    $('count').textContent=`${list.length} of ${scopedRows.length} ${remainingBatch?'refreshed effects':renewal&&!renewalPicks?'new Renewal skills':'selected skills'}`;
    renderList(list,row,r=>{
      if(renewal&&!renewalPicks)return renewalEntries.get(r.id)?.match
        ?badge('prontera','Exact match'):hasBlender(r)?badge('custom','Original Blender FX'):badge('missing','No verified match');
      return badge(chosenVisual(r)==='prontera'?'prontera':'native',chosenVisual(r)==='prontera'?'Prontera visual':'Ragna visual');
    });
    if(reset)$('list').scrollTop=0;
    if(row?.id!==selected?.id||reset)viewer(row);
    return;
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
  renderList(list,row,r=>badge(r.visual,'Art: '+words[r.visual])+badge(r.audio,'Sound: '+words[r.audio]),own);
  if(reset)$('list').scrollTop=0;
  if(row?.id!==selected?.id||reset)viewer(row);
}
function renderList(list,row,badges,own=()=>true){
  $('list').innerHTML=list.map(r=>`<li><button class="skill-row" type="button" data-review-skill="${esc(r.id)}" aria-pressed="${r.id===row?.id}"><span><strong>${esc(r.name)}</strong><small>${esc(r.owner||'Runtime cue')}${r.definition&&!own(r)?' · Inherited':''}</small></span><span class="code-tags">${badges(r)}</span></button></li>`).join('');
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
if(renewal)$('real').onchange=()=>{
  $('blender-control').hidden=!hasBlender(selected);
  replayLabel();
};
$('gaps').onchange=()=>update();
$('matches-only').onchange=()=>update();
$('search').oninput=()=>update();
$('play').onclick=()=>{if(preset){playChosen();return;}if(replayComparison(playEffect)){replayLabel(true);return;}stopComparison();void playEffect();};
connectComparison(playEffect,()=>{replayLabel();if(!raf)base();});
$('swing').onclick=playBasicAttack;
$('audio').onclick=()=>{if(hasSound(selected))void playSound(selected,audio.unlock());};
update(params.get('skill'),true);
