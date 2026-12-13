import assert from 'node:assert/strict';
import {test} from 'node:test';
import {command,createGame,manualGroundReviewTarget,manualGroundReviewStyle,manualSkillAim,stats,tick} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {soloOrder} from '../cloudflare/solo-mvp/fight.js';
import {SKILLS,STEP} from '../src/data.js';

const self=['magnum_break','ignition_break','raid','meteor_assault_cross','solar_wrath','grand_cross','kagerou_shuriken','oboro_dance'];
const ground=['magnetic_earth','diamond_dust','psychic_wave','severe_rainstorm'];
const enemy=['judex','blitz_beat','tarot_card','gate_of_hell','ninja_ice'];
const mapId='meadow', origin={x:-81,y:-36};
function setup(id,mode,{far=false,auto=false}={}){
  const def=SKILLS[id],s=createGame(611),c=s.characters[0];
  Object.assign(c,{job:def.job,level:110,jobLevel:50,skills:{...Object.fromEntries(def.prereq),[id]:5},
    activeSkills:[id],activeSkill:id,autoBuffEnabled:false});
  const issue=(type,args={})=>command(s,{type,ids:[c.id],mapId,...args});
  assert.equal(issue('deploy'),null);
  assert.equal(issue('manual-hotbar-slot',{slot:0,skillId:id}),null);
  Object.assign(c,{...origin,home:{...origin},hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:90,
    autoBattle:{...c.autoBattle,enabled:auto,standing:true},tactics:{...c.tactics,autoSkill:auto,potionAt:0,spPotionAt:0}});
  const monsters=s.maps[mapId].monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp).slice(0,3);
  const dx=far?14:mode==='self'?1.3:id==='blitz_beat'?4.1:id==='gate_of_hell'?4.9:id==='ninja_ice'?5.75:5.3;
  const points=mode==='self'?[[dx,0],[5,1],[-1.5,0]]:[[dx,0],[dx+.65,1],[-1.5,0]];
  for(const [i,m] of monsters.entries()){
    const [x,y]=points[i]; Object.assign(m,{x:c.x+x,y:c.y+y,home:{x:c.x+x,y:c.y+y},hp:10000000,timer:90,
      statuses:{stun:{remaining:30,potency:0,sourceId:c.id}}});
  }
  s.maps[mapId].monsters=monsters;
  const [primary]=monsters,point={x:primary.x,y:primary.y};
  const wait=()=>{
    for(let step=0;step<50;step++){
      const cue=s.effects.find(e=>e.catalogSound===id);
      if(cue)return cue;
      tick(s,STEP);
    }
  };
  return {c,def,issue,monsters,point,primary,s,wait};
}
for(const [mode,ids] of Object.entries({self,ground,enemy})) for(const id of ids) {
  test(id+' manual: correct aim, victims, SP and FX origin',()=>{
    const {s,c,issue,monsters,point,primary,wait,def}=setup(id,mode);
    assert.equal(manualSkillAim(c,id),mode);
    const selected=mode==='enemy'?{targetId:primary.id}:mode==='ground'?{point}:{};
    const invalid=mode==='self'?{targetId:primary.id}:mode==='enemy'?{point}:{targetId:primary.id};
    const sp=c.sp;
    assert.match(issue('manual-skill',{skillId:id,...invalid}),/valid target|living enemy|walkable ground/);
    assert.equal(c.sp,sp);
    if(mode==='ground'){
      const preview=manualGroundReviewTarget(s,c,id,point);
      assert.equal(manualGroundReviewStyle(id).radius,def.radius+.4);
      assert.deepEqual(preview.ids,monsters.slice(0,2).map(m=>m.id));
    }
    assert.equal(issue('manual-skill',{skillId:id,...selected}),null);
    const cue=wait();
    assert.ok(cue);
    assert.ok(c.sp<sp);
    assert.ok(c.skillTimers[id]>0);
    const fx=cue.renewalTarget??cue.pronteraTarget??{x:cue.x,y:cue.y};
    assert.deepEqual([fx.x,fx.y],Object.values(mode==='self'?origin:point));
    assert.deepEqual(monsters.map(m=>m.hp<10000000),[true,mode!=='self',mode==='self']);
    assert.deepEqual([c.x,c.y],Object.values(origin));
  });
  if(mode!=='self')test(id+' rejects out-of-range casts without consuming SP',()=>{
    const {c,issue,primary,point}=setup(id,mode,{far:true}), sp=c.sp;
    assert.match(issue('manual-skill',{skillId:id,...(mode==='ground'?{point}:{targetId:primary.id})}),/out of range/i);
    assert.equal(c.sp,sp);
  });
  if(mode!=='self')test(id+' auto: lands on the selected pack, not around the caster',()=>{
    const {c,issue,monsters,point,primary,wait}=setup(id,mode,{auto:true});
    // A deliberate focus holds the selected pack as the auto rotation target.
    assert.equal(issue('focus',{targetId:primary.id}),null);
    const cue=wait();
    assert.ok(cue);
    const fx=cue.renewalTarget??cue.pronteraTarget??{x:cue.x,y:cue.y};
    assert.deepEqual([fx.x,fx.y],Object.values(point));
    assert.deepEqual(monsters.map(m=>m.hp<10000000),[true,true,false]);
  });
}

for(const id of [...self,...ground])test(id+' loads a legacy save made during enemy aim',()=>{
  const {s,c,primary}=setup(id,'enemy');
  const now=1700000000000;
  const wire=JSON.parse(encodeSave(s,now));
  const decodedBefore=decodeSave(JSON.stringify(wire),now).state;
  Object.assign(wire.state.characters[0],{cast:{kind:'manual-skill',mapId,skillId:id,skill:SKILLS[id].name,
    targetId:primary.id,total:.6,remaining:.3}});
  const restored=decodeSave(JSON.stringify(wire),now).state;
  assert.equal(restored.characters[0].cast,null);
  assert.deepEqual(restored,decodedBefore);
});
for(const [id,mode] of [['magnum_break','self'],['psychic_wave','ground'],['judex','enemy']])
  test(id+' preserves a queued cast with its new aim on reload',()=>{
    const {s,c,primary,point}=setup(id,mode);
    c.cast={kind:'manual-skill',mapId,skillId:id,skill:SKILLS[id].name,
      targetId:mode==='enemy'?primary.id:null,...(mode==='ground'?{point}:{}),total:.6,remaining:.3};
    const now=1700000000000;
    assert.deepEqual(decodeSave(encodeSave(s,now),now).state.characters[0].cast,c.cast);
  });

for(const id of ground) for(const legacy of [false,true])
  test(id+' Solo MVP accepts '+(legacy?'old client order':'placed ground order'),()=>{
    const {s,c,primary,point,wait,monsters}=setup(id,'ground');
    const replay={s,mapId,bossId:primary.id,crewIds:[c.id]};
    const order={type:'manual-skill',ids:[c.id],skillId:id,...(legacy?{}:{point})};
    assert.equal(soloOrder(replay,order),null);
    assert.ok(wait());
    assert.deepEqual(monsters.map(m=>m.hp<1e7),[true,true,false]);
  });
test('Solo MVP still requires a point for unrelated ground skills',()=>{
  const {s,c,primary}=setup('meteor_storm','ground');
  const replay={s,mapId,bossId:primary.id,crewIds:[c.id]};
  assert.equal(soloOrder(replay,{type:'manual-skill',ids:[c.id],skillId:'meteor_storm'}),'Invalid order.');
});
