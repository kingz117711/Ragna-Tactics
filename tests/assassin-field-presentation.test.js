import test from 'node:test';
import assert from 'node:assert/strict';
import {Renderer} from '../src/renderer.js';
import {damageFloatPose} from '../src/damage-floats.js';
import {sonicBlowFieldPose,SONIC_BEATS} from '../src/sonic-blow-presentation.js';
import {createCombatReplay} from '../src/skill-review-combat.js';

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
    strokeText(s){labels.push(s);},fillText(s){labels.push(s);},measureText(s){return{width:s.length*12};},createLinearGradient(){return gradient;}},
    {get(t,k){return k in t?t[k]:()=>{};}});
  const renderer={ctx,mapId:'meadow',width:640,height:480,camera:{zoom:.64},reducedMotion:{matches:false},combatText,
    screen:()=>point,pronteraField:{beginFrame(){},draw:()=>donorReady},drawSkillFx(){}};
  return {renderer,fills,strokes,labels,draw(es){Renderer.prototype.drawCombatFeedback.call(renderer,es,0);}};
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

test('cold-load Sonic Blow flashes at the target even when damage text is hidden; native art does not double it',()=>{
  const p=painter('hidden');
  p.draw([at(.21),damage('critical')]);
  assert.ok(p.strokes.includes('#fff1c4'));
  assert.deepEqual(p.labels,[]);
  const warm=painter('hidden',true);
  warm.draw([at(.21)]);
  assert.ok(!warm.strokes.includes('#fff1c4'));
});
