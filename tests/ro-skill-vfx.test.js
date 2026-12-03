import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {SKILLS} from '../src/data.js';
import {createGame,command,stats} from '../src/sim.js';
import {NATIVE_BOOKS,NATIVE_SKILLS,nativeSkill,nativeFxCue,nativeFrameAt} from '../src/ro-skill-vfx.js';

test('every native skill effect points to its selected original source-derived bytes',()=>{
  assert.equal(Object.keys(NATIVE_SKILLS).length,20);
  assert.equal(Object.keys(NATIVE_BOOKS).length,19);
  for(const [id,route] of Object.entries(NATIVE_SKILLS)){
    assert.ok(SKILLS[id],id);
    assert.ok(NATIVE_BOOKS[route.book],id);
    assert.ok(['target','caster'].includes(route.anchor),id);
  }
  for(const [key,book] of Object.entries(NATIVE_BOOKS)){
    const raw=readFileSync(new URL('../public/assets/ro-skill-fx/'+book.file,import.meta.url));
    assert.equal(raw.length,book.bytes,key);
    assert.equal(createHash('sha256').update(raw).digest('hex'),book.sha256,key);
    assert.ok(book.origin.repo&&book.origin.commit&&book.origin.blob,key);
    assert.ok(book.n>0&&book.n<=book.cols*book.rows,key);
  }
  assert.equal(nativeSkill('gun_fullbuster'),null,'shared legacy rapidShot does not borrow the Rapid Shower atlas');
  assert.equal(nativeSkill('cross_impact'),null,'Cross Impact is not Ninja Cross Slash');
});

test('native sequences follow authored frame rates and respect cast anchors',()=>{
  const caster={x:2,y:3},impact={x:5,y:7};
  const grand=nativeFxCue('grand_cross',caster,impact);
  const shield=nativeFxCue('shield_charge',caster,impact);
  assert.deepEqual({x:grand.x,y:grand.y},caster);
  assert.deepEqual({x:shield.x,y:shield.y},impact);
  const route=NATIVE_SKILLS.shield_charge, book=NATIVE_BOOKS[route.book];
  assert.equal(nativeFrameAt(book,route,0),0);
  assert.equal(nativeFrameAt(book,route,2/book.fps),2);
  assert.equal(nativeFrameAt(book,route,shield.duration),-1);
  const asura=NATIVE_SKILLS.asura_strike,glyphs=NATIVE_BOOKS[asura.book];
  assert.equal(nativeFrameAt(glyphs,asura,.38),2);
  assert.equal(nativeFrameAt(glyphs,asura,.38,0,true),5);
});

test('an actual Shield Charge emits a native cue at the victim without adding skill crit damage',()=>{
  const s=createGame(41),c=s.characters[0];
  Object.assign(c,{job:'crusader',level:60,jobLevel:35,skills:{shield_charge:3},activeSkills:['shield_charge'],activeSkill:'shield_charge'});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  const target=s.maps.meadow.monsters.find(m=>!m.isMiniBoss);
  Object.assign(target,{x:c.x+0.7,y:c.y,hp:10000});
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:target.id}),null);
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  const e=s.effects.find(e=>e.nativeFx?.id==='shield_charge');
  assert.ok(e,'native cue appears on the successful cast');
  assert.equal(e.fx,null,'no generic SVG/Canvas flourish underneath the native effect');
  assert.equal(e.nativeFx.x,target.x);
  assert.equal(e.nativeFx.y,target.y);
  assert.ok(s.effects.some(e=>e.kind==='skill-hit'));
  assert.ok(!s.effects.some(e=>e.kind==='skill-critical'));
});
