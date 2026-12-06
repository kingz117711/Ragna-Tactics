import {test} from 'node:test';
import assert from 'node:assert/strict';
import {warlockMvpFocus as focus} from '../src/mvp-build-focus.js';

test('Warlock focus applies only to top-tier MVPs and the build’s actual target',()=>{
  const phantom={mapId:'thanatos-tower',kind:'thanatos'};
  const commander={mapId:'biolabs-3f',kind:'eremesMvp'};
  const gloom={mapId:'rachel-inner',kind:'gloomUnderNight',isFieldMvp:true};
  const on=(enemy,skill='wl_tetra_vortex',primary=true)=>focus('warlock','wl-tetra',skill,enemy,primary);
  assert.ok(on(phantom)>1);
  assert.ok(on(commander)>on(phantom));
  assert.ok(on(gloom)>1);
  assert.ok(on(commander,'wl_soul_expansion')>1);
  assert.equal(on(commander,'wl_crimson_rock'),1);
  assert.equal(on(commander,undefined,false),1);
  assert.equal(on({...gloom,isFieldMvp:false}),1);
  assert.equal(on({mapId:'biolabs-3f',kind:'eremes'}),1);
  assert.equal(on({mapId:'meadow',kind:'poring',isElite:true}),1);
  assert.equal(on({mapId:'arena',kind:'baphomet'}),1);
  assert.equal(focus('warlock','wl-frost-pair','wl_tetra_vortex',commander,true),1);
  assert.equal(focus('wizard','wl-tetra','wl_tetra_vortex',commander,true),1);
});
