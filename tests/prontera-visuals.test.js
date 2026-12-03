import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pronteraVisualProfile,propVisualKey,pronteraPropVisual,foregroundOpacity} from '../src/prontera-visuals.js';

test('reveal applies only with meaningful overlap of a player already behind a tall prop',()=>{
  const prop={x:0,y:0,w:80,h:80};
  const body={x:10,y:10,w:20,h:40};
  assert.equal(foregroundOpacity(prop,[]),1);
  assert.equal(foregroundOpacity(prop,[{...body,x:81}]),1);
  assert.equal(foregroundOpacity({...prop,h:21},[body]),1);
  assert.equal(foregroundOpacity(prop,[{...body,x:79}]),1);
  assert.equal(foregroundOpacity(prop,[body]),.23);
});
test('visual passes are map scoped, keep architecture and thin only designated trees',()=>{
  assert.equal(pronteraVisualProfile('forest'),null);
  for(const [id,removed] of [['meadow',131],['meadow-east',27],['meadow-west',43]]){
    const profile=pronteraVisualProfile(id);
    const name=id==='meadow-west' ? `world-art/${id}/surface.json` : `imported-maps/${id}/scene.json`;
    const file=JSON.parse(readFileSync('public/assets/'+name));
    const props=(file.recipe??file).objects,keys=new Set(props.map(propVisualKey));
    assert.equal(profile.hide.size,removed);
    for(const key of [...profile.trees,...profile.hide,...profile.walls,...profile.standalone,...Object.keys(profile.restore)])assert.ok(keys.has(key));
    for(const key of profile.hide)assert.ok(profile.trees.has(key)&&!profile.walls.has(key));
    assert.equal(props.filter(p=>pronteraPropVisual(profile,p).hide).length,removed);
  }
});
test('South Prontera wall moves back to its original foot position and keeps its width',()=>{
  const file=JSON.parse(readFileSync('public/assets/imported-maps/meadow/scene.json'));
  const visual=pronteraPropVisual(pronteraVisualProfile('meadow'),file.recipe.objects[534]);
  assert.deepEqual(visual.anchor,[14.24,57.848]);
  assert.equal(visual.scale.x,1);
  assert.ok(visual.scale.y>1);
});

test('Fabre Orchard uses three taller native sprites at retained tree anchors only',()=>{
  const file=JSON.parse(readFileSync('public/assets/imported-maps/meadow/scene.json'));
  const props=file.recipe.objects;
  const profile=pronteraVisualProfile('meadow');
  const sprites=new Map(props.map(p=>[propVisualKey(p),p]));
  const landmarks=Object.entries(profile.groveLandmarks);
  assert.equal(landmarks.length,3);
  assert.equal(pronteraVisualProfile('meadow-east').groveLandmarks,undefined);
  for(const [target,{sprite,scale}] of landmarks){
    const a=sprites.get(target),b=sprites.get(sprite);
    assert.ok(a&&b&&profile.trees.has(target)&&profile.trees.has(sprite));
    assert.ok(!profile.hide.has(target)&&b.imageHeight>a.imageHeight);
    assert.ok(Math.hypot(a.x-10.08,a.y-53.92)<12);
    assert.ok(scale.y*b.imageHeight>=210);
    assert.equal(pronteraPropVisual(profile,a).anchor,undefined);
  }
});
