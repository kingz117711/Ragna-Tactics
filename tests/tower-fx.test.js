import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {towerFxAtlas} from '../src/challenger-tower/tower-fx-atlas.js';
import {drawTowerArrowStorm,isTowerArrowStorm,warmTowerArrowStorm} from '../src/challenger-tower/tower-fx.js';
import {approvedPronteraFx} from '../src/prontera-fx-selections.js';

test('Tower Arrow Storm keeps the approved target anchor and draws one bounded atlas frame',async()=>{
  const bytes=readFileSync(new URL('../src/challenger-tower/baked/arrow-storm-fx.webp',import.meta.url));
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.ok(bytes.length<2_200_000);
  const {frames,fps,duration,w,h}=towerFxAtlas;
  assert.equal(frames.length,Math.ceil(duration*fps));
  for(const f of frames.filter(Boolean)){
    const [x,y,sw,sh,dx,dy,dw,dh]=f;
    assert.ok(x>0&&y>0&&x+sw<w&&y+sh<h);
    assert.ok(dx>=0&&dy>=0&&dx+dw<=640&&dy+dh<=348);
  }
  const original=globalThis.Image,originalBitmap=globalThis.createImageBitmap;
  globalThis.Image=class {naturalWidth=w;naturalHeight=h;async decode(){}};
  globalThis.createImageBitmap=async (_image,...crop)=>({crop,close(){}});
  try{
    const cue={...approvedPronteraFx('arrow_storm'),age:.5,zoom:.64,to:{x:210,y:304}};
    const hits=[],ctx={globalAlpha:1,save(){},restore(){},drawImage:(...args)=>hits.push(args)};
    assert.equal(isTowerArrowStorm(cue),true);
    assert.equal(isTowerArrowStorm({...cue,anchor:'path'}),false);
    const warm=warmTowerArrowStorm();
    assert.equal(drawTowerArrowStorm(ctx,cue),false);
    await warm;
    assert.equal(drawTowerArrowStorm(ctx,cue),true);
    assert.equal(hits.length,1);
    const [sx,sy,sw,sh,x,y,dw,dh]=frames[12];
    assert.deepEqual(hits[0][0].crop,[sx,sy,sw,sh]);
    assert.deepEqual(hits[0].slice(1),[210+x-440,304+y-223,dw,dh]);
    assert.equal(drawTowerArrowStorm(ctx,{...cue,age:duration}),true);
    assert.equal(hits.length,1);
  }finally{globalThis.Image=original;globalThis.createImageBitmap=originalBitmap;}
});

test('the high-cost Tower monster keeps all 24 native action bounds in the smaller atlas', async()=>{
  const {Sprites}=await import('../src/sprites.js');
  const path=new URL('../public/assets/dungeon-mobs/catalog.json',import.meta.url);
  const record=JSON.parse(readFileSync(path))['1149'];
  const atlasBytes=readFileSync(new URL('../src/challenger-tower/baked/monster-1149.webp',import.meta.url));
  assert.ok(atlasBytes.length<900_000);
  const iterations=new Set(record.actions.slice(0,24).flatMap(action=>action.frames));
  assert.equal(iterations.size,144);
  for(const id of iterations){
    const {x,y,width,height}=record.frames[id];
    assert.ok(x+width<=4069&&y+height<=818);
  }
  const original=globalThis.Image;
  try{
    let loaded=0;
    globalThis.Image=class {naturalWidth=4069;naturalHeight=818;
      set src(url){assert.ok(url.endsWith('monster-1149.webp'));loaded++;queueMicrotask(()=>this.onload());}
      async decode(){}
    };
    const sprites=new Sprites();sprites.index={monsters:{1149:record}};
    const a=await sprites.loadTowerMonster(1149);
    assert.equal(await sprites.loadTowerMonster('1149'),a);
    assert.equal(a.record,record);
    assert.equal(loaded,1);
    assert.equal(sprites.assets.has('mob-1149'),false);
    const broken=new Sprites();broken.index=sprites.index;
    const expected={record};
    broken.loadMonster=async id=>{assert.equal(id,'1149');return expected;};
    globalThis.Image=class {set src(_){queueMicrotask(()=>this.onerror());}};
    assert.equal(await broken.loadTowerMonster('1149'),expected);
  }finally{globalThis.Image=original;}
});
