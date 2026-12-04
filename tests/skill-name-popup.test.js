import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,stats,tick} from '../src/sim.js';
import {SKILLS,STEP} from '../src/data.js';
import {Renderer as GameRenderer} from '../src/renderer.js';
import {Renderer as ReviewRenderer} from '../src/skill-review-renderer.js';

const mapId='meadow',named=s=>s.effects.filter(e=>e.castName);
function fixture(job,skills,id,{party=false}={}){
  const s=createGame(19),[c,ally]=s.characters;
  Object.assign(c,{job,level:70,jobLevel:45,skills,activeSkills:id?[id]:[],activeSkill:id,attributes:{dex:50}});
  if(party)assert.equal(command(s,{type:'party',ids:[c.id,ally.id]}),null);
  assert.equal(command(s,{type:'deploy',mapId,ids:[c.id]}),null);
  for(const a of [c,...(party?[ally]:[])]){
    Object.assign(a,{x:-81,y:-36,home:{x:-81,y:-36},order:'hold',attackTimer:500,hp:stats(a).hp,sp:stats(a).sp,
      tactics:{...a.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0},autoBuffEnabled:false});
  }
  const mob=s.maps[mapId].monsters.find(m=>!m.isMiniBoss&&!m.isFieldMvp&&!m.isElite&&!m.areaMob);
  Object.assign(mob,{x:-79,y:-36,home:{x:-79,y:-36},hp:10000,timer:80,statuses:{stun:{remaining:10,potency:0,sourceId:c.id}}});
  s.maps[mapId].monsters=[mob];
  s.effects=[];s.seed=0;
  const cast=(id,aim={})=>{
    assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId:id}),null);
    return command(s,{type:'manual-skill',ids:[c.id],mapId,skillId:id,...aim});
  };
  const settle=()=>{for(let i=0;i<120&&c.cast;i++)tick(s,STEP);};
  return {s,c,ally,mob,cast,settle};
}
test('manual multi-hit names are attached only on commit, never on windup, rejection or cancellation',()=>{
  const {s,c,mob,cast,settle}=fixture('mage',{fire_bolt:8},'fire_bolt');
  assert.ok(cast('fire_bolt',{targetId:'m9999999'}));
  assert.equal(named(s).length,0);
  assert.equal(cast('fire_bolt',{targetId:mob.id}),null);assert.equal(named(s).length,0);
  assert.equal(s.effects.find(e=>e.pendingCast)?.text,'Casting Fire Bolt');
  assert.equal(command(s,{type:'manual-skill-cancel',ids:[c.id],mapId}),null);
  assert.equal(named(s).length,0);
  c.cooldown=0;s.effects=[];
  assert.equal(cast('fire_bolt',{targetId:mob.id}),null);settle();
  assert.deepEqual(named(s).map(e=>e.castName),[{casterId:c.id,x:c.x,y:c.y,label:'Fire Bolt'}]);
  assert.ok(s.effects.filter(e=>e.kind==='skill-hit').length>1);
});
test('target-centred Renewal cannon still emits the original impact, with exactly one caster-name tag',()=>{
  const {s,c,mob,cast,settle}=fixture('genetic',{cart_cannon:2},'cart_cannon');
  assert.equal(cast('cart_cannon',{targetId:mob.id}),null);settle();
  assert.equal(named(s).length,1);
  const e=named(s)[0];
  assert.equal(e.text,'Cart Cannon');assert.equal(e.fx,SKILLS.cart_cannon.fx);
  assert.equal(e.x,mob.x);assert.equal(e.castName.x,c.x);assert.notEqual(e.x,e.castName.x);
});
test('auto Resurrection, recipient buffs, the legacy hotbar, and fallback spellbook each emit one name',()=>{
  const revive=fixture('priest',{resurrection:1},'resurrection',{party:true});
  revive.c.tactics.autoSkill=true;revive.ally.hp=0;revive.ally.status='down';tick(revive.s,STEP);
  assert.deepEqual(named(revive.s).map(e=>e.castName.label),['Resurrection']);
  const support=fixture('archBishop',{praefatio:1},'praefatio',{party:true});
  assert.equal(support.cast('praefatio'),null);support.settle();
  assert.deepEqual(named(support.s).map(e=>e.castName.label),['Praefatio']);
  assert.ok(support.s.effects.some(e=>e.text==='Praefatio'&&e.suppressText));
  const legacy=fixture('swordsman',{magnum_break:2},'magnum_break');
  legacy.c.techniques={ranks:{magnum_break:1},slots:[{id:'magnum_break',auto:false},null],timers:{}};
  legacy.mob.x=legacy.c.x+1;legacy.c.targetId=legacy.mob.id;
  assert.equal(command(legacy.s,{type:'technique-cast',mapId,ids:[legacy.c.id],slot:1}),null);
  assert.deepEqual(named(legacy.s).map(e=>e.castName.label),['Magnum Break']);
  const book=fixture('wizard',{},null);
  book.mob.x=book.c.x+1;book.c.element='fire';book.c.targetId=book.mob.id;
  assert.equal(command(book.s,{type:'skill',ids:[book.c.id]}),null);
  assert.deepEqual(named(book.s).map(e=>e.castName.label),[stats(book.c).skill]);
});
test('both renderers display one short fixed-size label above the caster and retain the impact and proc FX',()=>{
  const events=[
    {id:1,mapId,x:190,y:120,life:.9,text:'Cart Cannon',kind:'skill',fx:'cartCannon',castName:{casterId:'c1',x:40,y:120,label:'Cart Cannon'}},
    {id:2,mapId,x:190,y:120,life:.9,text:'Cart Cannon',kind:'skill',fx:'spin',suppressText:true},
    {id:3,mapId,x:40,y:120,life:.9,text:'Casting Cart Cannon',kind:'cast',pendingCast:true}
  ];
  for(const Renderer of [GameRenderer,ReviewRenderer]){
    const words=[],fx=[];
    const ctx={save(){},restore(){},measureText(){return {width:80};},fillText(...a){words.push(a);},
      strokeText(){},beginPath(){},roundRect(){},stroke(){},fill(){}};
    const r=Object.assign(Object.create(Renderer.prototype),{ctx,mapId,width:390,height:350,combatText:'highlights',
      screen:p=>p,camera:{zoom:.7},reducedMotion:{matches:true},drawSkillFx:(p,name)=>fx.push([p.x,name])});
    r.drawCombatFeedback(events,0,[{id:'c1',mapId,x:82,y:120}],new Map([['c1',{x:82,y:46}]]));
    assert.deepEqual(words.map(a=>a[0]),['Casting…','Cart Cannon']);
    assert.deepEqual(words.at(-1).slice(1,3),[82,46.5]);
    assert.deepEqual(fx,[[190,'cartCannon'],[190,'spin']]);
    r.combatText='hidden';words.length=0;r.drawCombatFeedback(events,0,[]);
    assert.deepEqual(words,[]);
  }
});
