import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import atlas from '../src/hunter-falcon-atlas.json' with {type:'json'};
import {FALCON_FLIGHT_ID,WARG_FLIGHT_ID,HunterCompanions,companionCastCue,companionVariant,falconMastered,falconCastCue,falconPose,wargPose} from '../src/hunter-companion.js';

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
  skills:{...from.skills,warg_strike:1},activeSkills:['warg_strike']};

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
  assert.ok(pose(cue.returning+.05).x<pose(cue.impact).x);
  assert.equal(pose(cue.duration).action,'idle');
  assert.equal(pose(cue.impact/2,true).action,'idle');
  assert.equal(pose(cue.impact+.1,true).action,'attack');
});

test('Ranger outfit and renderer select one native actor even when different attack cues overlap',()=>{
  assert.equal(companionVariant(wargRanger),'ranger-warg');
  assert.equal(companionVariant({...wargRanger,companion:'falcon'}),'ranger');
  const warg=companionCastCue('warg_strike',wargRanger,to),owl=companionCastCue('falcon_assault',wargRanger,to);
  assert.equal(companionVariant(wargRanger,warg),'ranger-warg');
  assert.equal(companionVariant(wargRanger,owl),'ranger');
  class ReadyImage{complete=true;naturalWidth=128;}
  const actors=new HunterCompanions(ReadyImage),images=[];
  const ctx={drawImage:(img,...args)=>images.push({src:img.src,args}),save(){},restore(){}};
  const view={mapId:'meadow',screen,zoom:.62,time:1};
  const entries=[{hero:true,unit:wargRanger,position:wargRanger}];
  const cueEvent=(cue,age)=>({mapId:'meadow',customFx:cue,life:cue.duration-age});
  actors.draw(ctx,entries,[],view);
  assert.deepEqual(images.map(x=>x.src),[atlas.jobs['ranger-warg'].path]);
  images.length=0;
  actors.draw(ctx,entries,[cueEvent(warg,warg.impact+.20)],view);
  assert.equal(images.length,1);
  assert.equal(images[0].src,atlas.jobs['ranger-warg'].path);
  assert.ok(images[0].args[1]/atlas.jobs['ranger-warg'].cell[1]>=12,'native attack row');
  images.length=0;
  actors.draw(ctx,entries,[cueEvent(warg,warg.impact),cueEvent(owl,owl.impact)],view);
  assert.deepEqual(images.map(x=>x.src),[atlas.jobs.ranger.path]);
});
