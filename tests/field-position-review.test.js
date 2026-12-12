import test from 'node:test';
import assert from 'node:assert/strict';
import {pronteraFieldFrame,PronteraFieldFx} from '../src/prontera-field-fx.js';
import {command,createGame,stats} from '../src/sim.js';

function caseAt(skill,job,{weapon,ally}={}){
 const state=createGame(41),[c,a]=state.characters;
 const target=state.maps.meadow.monsters.find(x=>!x.isFieldMvp&&!x.isElite&&!x.isMiniBoss&&!x.areaMob&&x.kind==='poring');
 Object.assign(c,{job,level:120,jobLevel:50,skills:{[skill]:5},activeSkills:[skill],activeSkill:skill,manualHotbar:[skill]});
 if(weapon)c.gear.weapon={itemId:weapon,uid:'qa-weapon'};
 assert.equal(command(state,{type:'deploy',ids:[c.id,a.id],mapId:'meadow'}),null);
 Object.assign(c,{x:-76,y:-33,hp:stats(c).hp,sp:stats(c).sp,partyId:'qa'});
 Object.assign(a,{x:-75,y:-34.4,partyId:'qa',hp:ally?0:100,status:ally?'down':'holding'});
 Object.assign(target,{x:-74.5,y:-33,hp:300000,timer:100,stopped:100});
 state.maps.meadow.monsters=[target];
 const args={type:'manual-skill',ids:[c.id],skillId:skill,mapId:'meadow'};
 assert.equal(command(state,{...args,...ally?{allyId:a.id}:skill==='magnum_break'?{targetId:target.id}: {}}),null);
 const cast=state.effects.find(e=>e.catalogSound===skill&&e.castName);assert.ok(cast);
 return {cast,a,c,target};
}
test('self-anchored burst keeps the caster as its visual centre and the target as the aim',()=>{
 const {cast,c,target}=caseAt('magnum_break','swordsman');
 const centre=cast.classTarget??cast.pronteraTarget??cast.renewalTarget??cast.fieldNativeFx??cast;
 assert.deepEqual({x:centre.x,y:centre.y},{x:c.x,y:c.y});
 assert.deepEqual(cast.fxAim,{x:target.x,y:target.y});
});
test('Resurrection leaves the cast label on the priest but anchors the wings to the revived ally',()=>{
 const {cast,a,c}=caseAt('resurrection','priest',{ally:true});
 assert.equal(cast.castName.casterId,c.id);
 assert.deepEqual(cast.classTarget,{x:a.x,y:a.y});
 assert.ok(a.hp>0);
});
test('borrowed self art places its centre on the actual ground, recipient or hit',()=>{
 const ids=['epiclesis','great_echo','raging_trifecta','highness_heal','sr_tiger_cannon'];
 const from={x:130,y:212},to={x:175,y:191};
 for(const pronteraFxId of ids){
   const frame=pronteraFieldFrame({id:32,pronteraFxId,castName:from,pronteraTarget:to},x=>x,.4,.64,false);
   const moves=[],stage={duration:3,clock:0,tick(){},canvas:{},layers:[]};
   const paint=new PronteraFieldFx();paint.deps={};paint.entries.set(frame.id,stage);
   const c={save(){},restore(){},scale(){},drawImage(){},translate(...args){moves.push(args);}};
   assert.equal(frame.impactOnly,true,pronteraFxId);
   assert.equal(paint.draw(c,frame),true);
   assert.deepEqual(moves,[[175,191],[-174,-233]],pronteraFxId);
 }
 const fire=pronteraFieldFrame({id:33,pronteraFxId:'rl_fire_dance',castName:from,pronteraTarget:from},x=>x,.3,.64,false);
 assert.equal(fire.anchor,'caster');
});
