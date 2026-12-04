import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import atlas from '../src/hunter-falcon-atlas.json' with {type:'json'};
import {FALCON_FLIGHT_ID,WARG_FLIGHT_ID,HunterCompanions,companionCastCue,companionVariants,falconMastered,falconCastCue,falconPose,wargMastered,wargPose} from '../src/hunter-companion.js';

const from={id:8,x:5,y:6,direction:0,job:'hunter',skills:{falconry_mastery:1}};
const to={x:14,y:9};
const screen=p=>({x:p.x*8,y:p.y*10});
test('carrier is mastery gated; only native falcon attacks request a flight',()=>{
  assert.equal(falconMastered(from),true);
  assert.equal(falconMastered({...from,job:'sniper'}),true);
  const ranger={...from,job:'ranger'};
  assert.equal(falconMastered(ranger),true);
  assert.equal(falconCastCue('falcon_assault',ranger,to).variant,'ranger');
  assert.equal(falconMastered({...from,job:'archer'}),false);
  assert.equal(falconMastered({...from,skills:{}}),false);
  assert.equal(falconCastCue('double_strafe',from,to),null);
  assert.equal(falconCastCue('blitz_beat',{...from,skills:{}},to),null);
  assert.equal(falconCastCue('blitz_beat',from,to).id,FALCON_FLIGHT_ID);
});
test('flight contacts its target, flies past it, and returns to a moved master',()=>{
  const cue=falconCastCue('blitz_beat',from,to);
  const moved=screen({x:11,y:9});
  const at=(time,reduced=false)=>falconPose(cue,time,moved,0,screen,1,reduced);
  assert.equal(at(0).action,'glide');
  assert.deepEqual([at(cue.impact).x,at(cue.impact).y],[112,61]);
  assert.ok(at(cue.overshoot).x>112);
  assert.equal(at(cue.impact/2,true).action,'idle');
  assert.equal(at(cue.impact,true).action,'glide');
  assert.deepEqual(at(cue.duration),{x:53,y:-14,action:'idle',direction:0});
  assert.ok(Math.abs(at(cue.duration-1e-6).x-53)<.01);
});

const wargRanger={...from,job:'ranger',hp:100,mapId:'meadow',buildId:'ranger-warg',
  skills:{...from.skills,warg_mastery:1,warg_strike:1},activeSkills:['warg_strike']};

test('native Ranger owl and Warg atlas files and motions have verified source pins',()=>{
  const owl=atlas.jobs.ranger,warg=atlas.jobs['ranger-warg'];
  assert.notEqual(owl.path,atlas.jobs.sniper.path);
  assert.notEqual(owl.sha256,atlas.jobs.sniper.sha256);
  for(const rec of [owl,warg]){
    const bytes=readFileSync(new URL('../public'+rec.path,import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),rec.sha256);
    assert.equal(Object.keys(rec.sources).length,2);
    assert.ok(Object.values(rec.sources).every(component=>component.sha256.length===64&&component.url.includes('bc268afe')));
  }
  assert.deepEqual(Object.entries(warg.motions).map(([id,v])=>[id,v.row,v.frames]),[
    ['idle',0,6],['walk',6,6],['attack',12,10],
  ]);
});

test('Warg Strike runs to one tile short, uses an attack pose, and returns without a falcon overshoot',()=>{
  assert.equal(companionCastCue('warg_strike',from,to),null);
  const cue=companionCastCue('warg_strike',wargRanger,to);
  assert.equal(cue.id,WARG_FLIGHT_ID);
  assert.ok(Math.abs(Math.hypot(cue.x-cue.approach.x,cue.y-cue.approach.y)-1)<1e-8);
  const moved=screen({x:10,y:8});
  const pose=(t,reduced=false)=>wargPose(cue,t,moved,0,screen,1,reduced);
  assert.equal(pose(0).action,'walk');
  assert.equal(pose(cue.impact).action,'attack');
  assert.deepEqual({x:pose(cue.impact).x,y:pose(cue.impact).y},screen(cue.approach));
  assert.equal(pose(cue.impact+.23).action,'attack');
  assert.equal(pose(cue.returning+.05).action,'walk');
  const settled=pose(cue.duration),gap=at=>Math.hypot(at.x-settled.x,at.y-settled.y);
  assert.ok(gap(pose(cue.returning+.05))<gap(pose(cue.impact)));
  assert.equal(pose(cue.duration).action,'idle');
  assert.equal(pose(cue.impact/2,true).action,'idle');
  assert.equal(pose(cue.impact+.1,true).action,'attack');
});

test('both learned companions stand apart and maintain independent animation when cues overlap',()=>{
  assert.deepEqual(companionVariants(wargRanger).map(v=>v.variant),['ranger','ranger-warg']);
  assert.deepEqual(companionVariants({...wargRanger,skills:{warg_mastery:1}}).map(v=>v.variant),['ranger-warg']);
  assert.deepEqual(companionVariants({...wargRanger,skills:{falconry_mastery:1}}).map(v=>v.variant),['ranger']);
  assert.deepEqual(companionVariants({...wargRanger,skills:{},activeSkills:['warg_strike']}),[]);
  const warg=companionCastCue('warg_strike',wargRanger,to),owl=companionCastCue('falcon_assault',wargRanger,to);
  class ReadyImage{complete=true;naturalWidth=128;}
  const actors=new HunterCompanions(ReadyImage),images=[];
  const ctx={drawImage:(img,...args)=>images.push({src:img.src,args}),save(){},restore(){}};
  const view={mapId:'meadow',screen,zoom:.62,time:1};
  const entries=[{hero:true,unit:wargRanger,position:wargRanger}];
  const cueEvent=(cue,age)=>({mapId:'meadow',customFx:cue,life:cue.duration-age});
  actors.draw(ctx,entries,[],view);
  assert.deepEqual(images.map(x=>x.src),[atlas.jobs.ranger.path,atlas.jobs['ranger-warg'].path]);
  const [owlAtRest,wargAtRest]=images;
  const anchor=(image,width)=>image.args[4]+width*.62;
  assert.ok(Math.abs(anchor(owlAtRest,64)-anchor(wargAtRest,120))>56,'distinct resting anchors');
  images.length=0;
  actors.draw(ctx,entries,[cueEvent(warg,warg.impact+.20)],view);
  assert.deepEqual(images.map(x=>x.src),[atlas.jobs.ranger.path,atlas.jobs['ranger-warg'].path]);
  assert.ok(images[0].args[1]<8*atlas.cell,'owl remains in its native idle ACT while Warg bites');
  assert.ok(images[1].args[1]/atlas.jobs['ranger-warg'].cell[1]>=12,'native bite row');
  images.length=0;
  actors.draw(ctx,entries,[cueEvent(warg,warg.impact+.20),cueEvent(owl,owl.impact)],view);
  assert.deepEqual(images.map(x=>x.src),[atlas.jobs.ranger.path,atlas.jobs['ranger-warg'].path]);
  assert.equal(images[0].args[1],8*atlas.cell,'owl glides at the same time');
  assert.ok(images[1].args[1]/atlas.jobs['ranger-warg'].cell[1]>=12,'Warg bite is not replaced');
});

test('Warg Mastery is a trainable non-combat passive, not a slot or an automatic stat increase',async()=>{
  const {command,createGame,stats}=await import('../src/sim.js');
  const {isActiveSkill,SKILLS}=await import('../src/data.js');
  const state=createGame(42),c=state.characters[0];
  Object.assign(c,{job:'ranger',level:35,jobLevel:15,skills:{},activeSkill:null,activeSkills:[]});
  assert.equal(isActiveSkill('warg_mastery'),false);
  assert.equal(SKILLS.warg_mastery.passive,null);
  assert.equal(wargMastered(c),false);
  assert.match(command(state,{type:'skill-learn',ids:[c.id],skillId:'warg_strike'}),/Warg Mastery 1/);
  const before=stats(c);
  assert.equal(command(state,{type:'skill-learn',ids:[c.id],skillId:'warg_mastery'}),null);
  const after=stats(c);
  for(const k of ['hp','sp','atk','def','matk','mdef','crit','aspd','hit','speed','range'])assert.equal(after[k],before[k],k);
  assert.equal(wargMastered(c),true);
  assert.equal(command(state,{type:'skill-learn',ids:[c.id],skillId:'warg_strike'}),null);
});

test('a pre-Mastery Warg Strike owner keeps the passive companion, slots, and available points after load',async()=>{
  const {createGame}=await import('../src/sim.js');
  const {encodeSave,decodeSave}=await import('../src/persistence.js');
  const {skillPoints}=await import('../src/data.js');
  const state=createGame(42),c=state.characters[0];
  Object.assign(c,{job:'ranger',level:35,jobLevel:23,skills:{warg_strike:3},activeSkill:'warg_strike',
    activeSkills:['warg_strike'],buildId:'ranger-warg'});
  const before=skillPoints(c.jobLevel,c.skills);
  const restored=decodeSave(encodeSave(state)).state.characters[0];
  assert.equal(restored.skills.warg_strike,3);
  assert.equal(restored.skills.warg_mastery,undefined);
  assert.deepEqual(restored.activeSkills,['warg_strike']);
  assert.equal(skillPoints(restored.jobLevel,restored.skills),before);
  assert.equal(wargMastered(restored),true);
  assert.equal(companionCastCue('warg_strike',restored,to)?.id,WARG_FLIGHT_ID);
});
