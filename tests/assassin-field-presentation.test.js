import test from 'node:test';
import assert from 'node:assert/strict';
import {Renderer} from '../src/renderer.js';
import {damageFloatPose} from '../src/damage-floats.js';
import {sonicBlowFieldPose,sonicBlowDamageFloats,SONIC_BEATS} from '../src/sonic-blow-presentation.js';
import {createCombatReplay} from '../src/skill-review-combat.js';
import {command,createGame,random,stats} from '../src/sim.js';

const cue=createCombatReplay('sonic_blow').events.find(e=>e.pronteraFxId==='sonic_blow');
assert.ok(cue);
const at=age=>({...cue,life:cue.life0-age});
const point={x:220,y:220};
const damage=(kind,extra={})=>({id:300,kind,mapId:'meadow',text:'1234',x:-80,y:-36,life:.9,...extra});

test('real Sonic Blow cast drives eight rapid sprite strikes without holding the unit or changing damage',()=>{
  for(let i=0;i<SONIC_BEATS.length;i++){
    const start=SONIC_BEATS[i];
    const initial=sonicBlowFieldPose(at(start),0,420);
    const contact=sonicBlowFieldPose(at(start+.042),0,420);
    assert.equal(initial.beat,i);
    assert.equal(contact.beat,i);
    assert.ok(contact.clockMs>initial.clockMs+100);
  }
  assert.equal(sonicBlowFieldPose(at(1),0,420),null);
  assert.equal(sonicBlowFieldPose(at(.17),0,420,true),null);
  assert.equal(sonicBlowFieldPose(at(.17),0,undefined),null);
});

function painter(combatText='all',donorReady=false){
  const fills=[],strokes=[],labels=[];
  const gradient={addColorStop(){}};
  const ctx=new Proxy({globalAlpha:1,fill(){fills.push(this.fillStyle);},stroke(){strokes.push(this.strokeStyle);},
    strokeText(s){labels.push(s);},fillText(s){labels.push(s);},measureText(s){return{width:s.length*12};},createLinearGradient(){return gradient;},createRadialGradient(){return gradient;}},
    {get(t,k){return k in t?t[k]:()=>{};}});
  const renderer={ctx,mapId:'meadow',width:640,height:480,camera:{zoom:.64},reducedMotion:{matches:false},combatText,
    screen:()=>point,pronteraField:{beginFrame(){},draw:()=>donorReady},drawSkillFx(){}};
  return {renderer,fills,strokes,labels,draw(es,remainder=0){Renderer.prototype.drawCombatFeedback.call(renderer,es,remainder);}};
}

test('field critical hits use the gold/red explode frame and skill crits use a cyan explode frame',()=>{
  const plain=damage('skill-hit'), critical=damage('critical'), cyan=damage('skill-hit',{skillCrit:true});
  assert.equal(damageFloatPose(plain,point,.23,1.1,.6).critical,false);
  assert.equal(damageFloatPose(cyan,point,.23,1.1,.6).critical,true);
  const p=painter();
  p.draw([plain,critical,cyan]);
  assert.ok(p.fills.includes('#a01608')&&p.fills.includes('#ffcf4d'),'normal critical painted its burst');
  assert.ok(p.fills.includes('#16324f')&&p.fills.includes('#4fd8ff'),'skill critical painted its burst');
  assert.ok(!p.labels.includes('CRIT'),'no placeholder critical label');
});

test('Sonic Blow paints a single flurry with hidden damage, independent of donor readiness',()=>{
  const cold=painter('hidden'),warm=painter('hidden',true);
  for(const p of [cold,warm]){
    let donors=0;
    const draw=p.renderer.pronteraField.draw;
    p.renderer.pronteraField.draw=(...args)=>{donors++;return draw(...args);};
    p.draw([at(.21),damage('critical')]);
    assert.equal(donors,0);
    assert.ok(p.fills.includes('#ffffff'));
    assert.ok(!p.strokes.includes('#fff1c4'));
    assert.deepEqual(p.labels,[]);
  }
  assert.deepEqual(cold.fills,warm.fills);
});

test('both actual hits are preserved; eight staggered numbers add up to one exact final number',()=>{
  const replay=createCombatReplay('sonic_blow');
  const hits=replay.events.filter(e=>e.kind==='skill-hit');
  assert.equal(hits.length,2);assert.ok(hits.every(e=>e.suppressText));
  const parts=replay.events.filter(e=>e.kind==='skill-slice'), totals=replay.events.filter(e=>e.kind==='skill-total');
  assert.equal(parts.length,8);
  assert.deepEqual(parts.map(e=>e.at),SONIC_BEATS);
  assert.equal(totals.length,1);
  assert.ok(totals[0].at>parts.at(-1).at);
  assert.equal(parts.reduce((n,e)=>n+Number(e.text),0),replay.damage);
  assert.equal(Number(totals[0].text),replay.damage);
  assert.ok(parts.every(e=>e.x===cue.pronteraTarget.x&&e.y===cue.pronteraTarget.y));
  assert.equal(replay.events.filter(e=>e.sound==='sonic_blow').length,1);
});

test('real field canvas delays the numbers, respects Highlights and Hidden, and never shows the original pair',()=>{
  const render=mode=>painter(mode,true);
  const first=sonicBlowDamageFloats(cue)[0],total=String(cue.sonicDamage.total);
  const early=render('all');early.draw([at(.05),damage('skill-hit',{suppressText:true})]);assert.deepEqual(early.labels,['Sonic Blow']);
  const start=render('highlights');start.draw([at(.08)],.025);assert.ok(start.labels.includes(first.text));assert.ok(!start.labels.includes(total));
  const before=render('all');before.draw([at(.795)]);assert.ok(!before.labels.includes(total));
  const final=render('all');final.draw([at(1.2)]);assert.deepEqual(final.labels,[total,total]);
  const hidden=render('hidden');hidden.draw([at(1.2)]);assert.deepEqual(hidden.labels,[]);
  assert.deepEqual(sonicBlowDamageFloats({...cue,sonicDamage:null}),[]);
  assert.deepEqual(sonicBlowDamageFloats(at(2.1)),[]);
});

function manualSonic(hp,seed){
 const s=createGame(1),[c]=s.characters,ids=[c.id],mapId='meadow';
 Object.assign(c,{job:'assassin',level:70,jobLevel:45,skills:{sonic_blow:10},activeSkills:['sonic_blow'],activeSkill:'sonic_blow'});
 assert.equal(command(s,{type:'deploy',ids,mapId}),null);
 const m=s.maps.meadow.monsters.find(v=>v.kind==='poring'&&!v.isElite&&!v.isMiniBoss&&!v.areaMob);
 Object.assign(m,{hp,x:c.x+1,y:c.y});c.sp=stats(c).sp;s.seed=seed;
 assert.equal(command(s,{type:'manual-hotbar-slot',ids,slot:0,skillId:'sonic_blow'}),null);
 assert.equal(command(s,{type:'manual-skill',ids,mapId,skillId:'sonic_blow',targetId:m.id}),null);
 return {s,m};
}
test('lethal Sonic Blow reports HP actually removed and does not grant extra kills; a miss creates no damage floats',()=>{
 const lethal=manualSonic(17,0), killCue=lethal.s.effects.find(e=>e.sound==='sonic_blow');
 assert.equal(lethal.m.hp,0);assert.equal(lethal.s.milestones.enemiesDefeated,1);
 const floats=sonicBlowDamageFloats(killCue);
 assert.equal(floats.length,9);assert.equal(floats.at(-1).text,'17');
 assert.equal(floats.slice(0,-1).reduce((n,e)=>n+Number(e.text),0),17);
 let seed=0;while(random({seed})<.99)seed++;
 const miss=manualSonic(10000,seed);
 assert.equal(miss.m.hp,10000);assert.ok(miss.s.effects.some(e=>e.kind==='miss'));
 assert.ok(!miss.s.effects.some(e=>e.sonicDamage));
});
