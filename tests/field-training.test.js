import test from 'node:test';
import assert from 'node:assert/strict';
import {SKILLS,skillCatalog,skillPointsFor,STEP} from '../src/data.js';
import {availablePoints,command,createGame,stats,tick} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {skillGate,skillRow} from '../src/skills-ui.js';
import {Renderer} from '../src/renderer.js';

const ids=['c1'], now=1712340000000, mapId='meadow';
const retire={novice_sword:3,novice_guard:2,play_dead:1};
function inField(job='novice') {
  const s=createGame(7),[c,other]=s.characters;
  c.level=c.jobLevel=10;
  if(job!=='novice')assert.equal(command(s,{type:'promote',ids,job}),null);
  assert.equal(command(s,{type:'deploy',ids,mapId}),null);
  Object.assign(c,{order:'hold',autoBuffEnabled:false,attackTimer:100});
  c.autoBattle.enabled=false;c.tactics.autoSkill=false;
  return {s,c,other};
}
const learn=(s,skillId)=>command(s,{type:'skill-learn',ids,skillId});
const allocate=(s,points)=>command(s,{type:'allocate',ids,points});

test('train skills and spend stats in the field without losing deployment or bypassing limits',()=>{
  const {s,c}=inField('swordsman');
  c.hp=10;
  const pts=availablePoints(c),skill=skillPointsFor(c),pos=[c.mapId,c.x,c.y,c.hp,c.sp,c.order];
  assert.equal(skillGate(c,'bash').canLearn,false);
  c.jobLevel=3;
  assert.equal(skillGate(c,'bash').canLearn,true);
  assert.match(skillRow(c,'bash'),/data-workspace-learn="bash"[^>]*aria-label="Raise Bash to level 2"[^>]*>\+</);
  assert.equal(learn(s,'bash'),null);
  assert.equal(c.skills.bash,2);
  assert.equal(skillPointsFor(c),skill+1);
  assert.equal(allocate(s,{vit:2,str:1}),null);
  assert.ok(availablePoints(c)<pts);
  assert.deepEqual([c.mapId,c.x,c.y,c.hp,c.sp,c.order],pos);
  assert.match(allocate(s,{agi:120}),/cap/);
  assert.match(allocate(s,{dex:90}),/available/);
  assert.match(learn(s,'cold_bolt'),/class line/);
  assert.match(learn(s,'endure'),/Provoke/);
  const loaded=decodeSave(encodeSave(s,now),now).state.characters[0];
  assert.deepEqual(loaded.attributes,c.attributes);
  assert.deepEqual(loaded.skills,c.skills);
  assert.equal(loaded.mapId,mapId);
  c.hp=0;c.status='down';
  assert.equal(skillGate(c,'bash').canLearn,false);
  assert.match(allocate(s,{vit:1}),/Recover/);
  assert.match(learn(s,'bash'),/Recover/);
});

test('Novice is exactly First Aid and Basic Skill, retired ranks refunded once, and old casts and slots clear safely',()=>{
  const {s,c,other}=inField();
  assert.deepEqual(skillCatalog('novice').map(([id])=>id).sort(),['basic_skill','first_aid']);
  for(const id of Object.keys(retire)){
    assert.equal(SKILLS[id],undefined);
    assert.match(learn(s,id),/class line/);
  }
  c.skills={first_aid:1,basic_skill:2,...retire};
  c.attributes={vit:1};c.sp=7;
  c.activeSkill='novice_sword';c.activeSkills=['novice_sword','first_aid','novice_guard'];
  c.manualHotbar=['novice_sword','first_aid',null,null,null,null,'play_dead',null];
  c.autoBuffs=['novice_guard','play_dead'];
  c.skillTimers={novice_sword:2,novice_guard:4,play_dead:8,first_aid:3};
  c.cast={kind:'manual-skill',mapId,skillId:'novice_sword',skill:'Novice Swordplay',remaining:0.2,total:0.3,targetId:'m1'};
  const beforeOther=structuredClone(other);
  const migrated=decodeSave(encodeSave(s,now),now).state;
  const a=migrated.characters[0];
  assert.deepEqual(a.skills,{first_aid:1,basic_skill:2});
  assert.deepEqual(a.activeSkills,['first_aid']);
  assert.equal(a.activeSkill,'first_aid');
  assert.deepEqual(a.manualHotbar,[null,'first_aid',null,null,null,null,null,null]);
  assert.deepEqual(a.autoBuffs,[]);
  assert.deepEqual(a.skillTimers,{first_aid:3});
  assert.equal(a.cast,null);
  assert.equal(a.sp,7);
  assert.deepEqual(a.attributes,{vit:1});
  assert.equal(a.mapId,mapId);
  assert.equal(skillPointsFor(a),7);
  assert.deepEqual(migrated.characters[1].skills,beforeOther.skills);
  const again=decodeSave(encodeSave(migrated,now),now).state.characters[0];
  assert.equal(skillPointsFor(again),7);
  assert.deepEqual(again.skills,a.skills);
  a.skills.not_a_real_skill=1;
  assert.throws(()=>decodeSave(encodeSave(migrated,now),now),/invalid or uses an unsupported/);
});

test('promoted characters retain real class ranks but cannot refund inherited credit twice',()=>{
  const {s,c}=inField('swordsman');
  c.skills={bash:1,...retire};
  c.skillPointCarry=6;
  c.cast={skill:'Novice Guard',remaining:.2,total:.4,targetId:null};
  c.activeSkill='novice_sword';c.activeSkills=['novice_sword','bash'];
  const a=decodeSave(encodeSave(s,now),now).state.characters[0];
  assert.deepEqual(a.skills,{bash:1});
  assert.equal(a.skillPointCarry,0);
  assert.equal(skillPointsFor(a),0);
  assert.equal(a.activeSkill,'bash');
  assert.equal(a.cast,null);
});

for(const mode of ['manual','automatic'])test(mode+' First Aid is a self-only heal with a native aura cue, not an attack',()=>{
  const {s,c,other}=inField();
  c.hp=20;c.sp=stats(c).sp;c.stance='idle';
  s.maps[mapId].monsters=[];
  const hp=c.hp,otherHp=other.hp,swing=c.attackSwing,sp=c.sp;
  if(mode==='manual'){
    assert.equal(command(s,{type:'manual-skill',ids,skillId:'first_aid',mapId}),null);
  }else{
    c.tactics.autoSkill=true;
    c.autoBattle.enabled=true;
  }
  for(let i=0;i<45&&!s.effects.some(e=>e.firstAidFx);i++)tick(s,STEP);
  assert.ok(c.hp>hp);
  assert.ok(c.sp<sp);
  assert.equal(c.stance,'idle');
  assert.equal(c.attackSwing,swing);
  assert.equal(other.hp,otherHp);
  assert.ok(s.effects.some(e=>e.firstAidFx&&e.castName?.label==='First Aid'&&e.fx==='heal'));
  assert.ok(s.effects.some(e=>e.kind==='heal'&&!e.fx));
  assert.ok(!s.effects.some(e=>e.kind==='skill-hit'));
});

test('field renderer uses First Aid source texture over the caster',()=>{
  globalThis.matchMedia??=()=>({matches:false});
  const drawn=[];
  const ctx={save(){},restore(){},drawImage(...args){drawn.push(args);}};
  const r=new Renderer({getContext:()=>ctx},{});
  const a={id:'c1',mapId,x:30,y:70};
  const e={mapId,id:7,x:0,y:0,kind:'skill',fx:'heal',firstAidFx:true,life:0.94,
    castName:{label:'First Aid',casterId:'c1',x:0,y:0}};
  r.screen=p=>p;r.combatText='hidden';
  globalThis.Image=class{constructor(){this.complete=true;this.naturalWidth=64;}};
  const oldGlow=r.drawSkillFx;r.drawSkillFx=()=>assert.fail('mending fell back after the texture was ready');
  try{r.drawCombatFeedback([e],0,[a]);}finally{delete globalThis.Image;r.drawSkillFx=oldGlow;}
  assert.ok(drawn.length>0);
  assert.ok(drawn.every(([image])=>image.src==='/assets/ro-skill-fx/first-aid-glow.webp'));
  assert.ok(Math.max(...drawn.map(args=>args[1]))>30);
});

test('normal job requirements still apply in field and promotion stays deployed without a free refill',()=>{
  const {s,c,other}=inField();
  const promote=job=>command(s,{type:'promote',ids,job});
  c.jobLevel=9;
  assert.match(promote('mage'),/Job Lv. 10/);
  c.jobLevel=10;
  assert.match(promote('wizard'),/available job path/);
  c.cast={kind:'retreat'};
  assert.match(promote('mage'),/retreat/);
  c.cast={kind:'manual-skill',skillId:'first_aid'};
  const oldMax=stats(c), pos=[c.mapId,c.x,c.y,c.order];
  c.hp=oldMax.hp*.5;c.sp=oldMax.sp*.25;
  assert.equal(promote('mage'),null);
  const nextMax=stats(c);
  assert.equal(c.job,'mage');
  assert.equal(c.jobLevel,1);
  assert.equal(c.cast,null);
  assert.equal(c.hp,nextMax.hp*.5);
  assert.equal(c.sp,nextMax.sp*.25);
  assert.equal(other.job,'novice');
  assert.deepEqual([c.mapId,c.x,c.y,c.order],pos);
  const loaded=decodeSave(encodeSave(s,now),now).state.characters[0];
  assert.equal(loaded.job,'mage');
  assert.equal(loaded.mapId,mapId);
});
