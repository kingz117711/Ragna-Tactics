import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {STEP} from '../src/data.js';
import {createGame,command,tick,stats} from '../src/sim.js';
import {onFloor} from '../src/dungeon-navigation.js';
import fields from '../src/imported-map-data.json' with {type:'json'};
import geffen from '../tools/imported-maps/geffen-orc.json' with {type:'json'};

test('the larger Orc Village keeps the original bridge walk lane and both parties can cross',()=>{
 const id='orc-village', map=fields[id], cfg=geffen.maps[id], ids=['c1','c2'];
 assert.equal(map.worldScale,2.25);
 const scene=JSON.parse(readFileSync('public/assets/imported-maps/'+id+'/scene.json'));
 assert.deepEqual(scene.recipe.objects.flatMap((o,i)=>o.noOcclusionFade?[i]:[]),cfg.fixedDeckModels);
 const cell=(x,y)=>({x:map.origin[0]+x*map.step,y:map.origin[1]+y*map.step});
 const north=cell(181,194),south=cell(171,268);
 const s=createGame(42);s.characters.forEach(c=>c.level=70);
 const before=s.characters.map(c=>stats(c));
 assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
 s.maps[id].monsters=[];
 s.characters.forEach(c=>Object.assign(c,north));
 assert.deepEqual(s.characters.map(c=>stats(c)),before);
 for(const pt of [south,north]){
  assert.equal(command(s,{type:'move',ids,mapId:id,point:pt}),null);
  for(let i=0;i<1450&&s.characters.some(c=>c.order!=='hold');i++){
   tick(s,STEP,{effects:false});assert.ok(s.characters.every(c=>onFloor(id,c)));
  }
  assert.ok(s.characters.every(c=>c.order==='hold'&&Math.hypot(c.x-pt.x,c.y-pt.y)<2));
 }
});
