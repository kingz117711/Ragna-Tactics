import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {SKILLS} from '../src/data.js';
import {createGame,command,stats} from '../src/sim.js';
import {NATIVE_BOOKS,NATIVE_SKILLS,RoSkillVfx,nativeSkill,nativeFxCue,nativeFrameAt} from '../src/ro-skill-vfx.js';

test('every native skill effect points to its selected original source-derived bytes',()=>{
  assert.ok(Object.keys(NATIVE_SKILLS).length >= 86);
  assert.ok(Object.keys(NATIVE_BOOKS).length >= 72);
  for(const [id,route] of Object.entries(NATIVE_SKILLS)){
    assert.ok(route.sampleOnly ? !SKILLS[id] : SKILLS[id],id);
    assert.ok(NATIVE_BOOKS[route.book],id);
    assert.ok((route.layers??[]).every(book=>NATIVE_BOOKS[book]),id);
    if(route.cast){
      assert.ok(NATIVE_BOOKS[route.cast.book],id+' cast');
      assert.ok((route.cast.layers??[]).every(book=>NATIVE_BOOKS[book]),id+' cast layers');
    }
    assert.ok(['target','caster'].includes(route.anchor),id);
  }
  for(const [key,book] of Object.entries(NATIVE_BOOKS)){
    const raw=readFileSync(new URL('../public/assets/ro-skill-fx/'+book.file,import.meta.url));
    assert.equal(raw.length,book.bytes,key);
    assert.equal(createHash('sha256').update(raw).digest('hex'),book.sha256,key);
    const origin=book.origin;
    const patchSources={
      'comet-source-art':['2025-09-25','new_comet',6],
      'cross-impact-source-art':['2025-08-14','new_crossimpact',7],
      'cart-cannon-travel':['2025-06-19','new_cart_cannon',3],
      'cart-cannon-charge':['2025-06-19','new_cart_cannon',1],
      'cart-cannon-impact':['2025-06-19','new_cart_cannon',3],
      'diamond-dust':['2025-06-19','new_diamonddust',5],
      'psychic-wave':['2025-06-19','new_psychicwave',5],
      'rolling-cutter':['2025-06-19','new_rollingcutter',2],
      'gate-of-hell-travel':['2025-08-14','mineffect/new_gateofhell',1],
      'gate-of-hell-charge':['2025-08-14','mineffect/new_gateofhell',1],
      'gate-of-hell-impact':['2025-08-14','mineffect/new_gateofhell',3],
    };
    const release=patchSources[key];
    const originalPatch=release&&origin.url===`https://www.divine-pride.net/Gallery/GGH/${release[0]}`&&origin.release===`GGH ${release[0]} client patch`&&
      origin.dependencies?.length===release[2]&&origin.dependencies.every(source=>
        source.url.startsWith(`https://www.divine-pride.net/gallery_images/GGH/${release[0]}/data/texture/effect/${release[1]}/`)&&
        /^[a-f0-9]{64}$/.test(source.sha256)&&source.bytes>0);
    const clientArchive=origin.url?.startsWith('https://assets.latam-tools.com.br/') &&
      /^[a-f0-9]{64}$/.test(origin.sha256) && origin.dependencies?.length>0 &&
      origin.dependencies.every(source=>source.url?.startsWith('https://assets.latam-tools.com.br/')
        && /^[a-f0-9]{64}$/.test(source.sha256));
    assert.ok((origin.repo&&origin.commit&&origin.blob)||originalPatch||clientArchive,key);
    assert.ok(book.n>0&&book.n<=book.cols*book.rows,key);
  }
  assert.equal(nativeSkill('gun_fullbuster').book,'full-buster','Full Buster retains its own native ACT');
  assert.equal(nativeSkill('cross_impact').book,'cross-impact-source-art','Cross Impact is not Ninja Cross Slash');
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

test('Fire Bolt draws one timed native projectile per resolved hit without changing damage',()=>{
  const s=createGame(41),c=s.characters[0];
  Object.assign(c,{job:'mage',level:70,jobLevel:35,skills:{fire_bolt:8},activeSkills:['fire_bolt'],activeSkill:'fire_bolt',attributes:{dex:80,int:70}});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  const target=s.maps.meadow.monsters.find(m=>!m.isMiniBoss);
  Object.assign(target,{x:c.x+0.7,y:c.y,hp:10000});
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:target.id}),null);
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  const e=s.effects.find(e=>e.nativeFx?.id==='fire_bolt');
  assert.ok(e);
  assert.equal(e.nativeFx.hits,s.effects.filter(v=>v.kind==='skill-hit').length);
  assert.equal(e.sound,'fire_bolt');
  assert.ok(e.nativeFx.duration>.28);
});

test('Heal plays at the recipient, with one audio cue for the cast',()=>{
  const s=createGame(42),[c,friend]=s.characters;
  Object.assign(c,{job:'acolyte',level:60,jobLevel:35,skills:{heal:3},activeSkills:['heal'],activeSkill:'heal'});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  assert.equal(command(s,{type:'party',ids:[c.id,friend.id]}),null);
  assert.equal(command(s,{type:'deploy',ids:[c.id,friend.id],mapId:'meadow'}),null);
  friend.hp=1;
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  const e=s.effects.find(e=>e.nativeFx?.id==='heal');
  assert.ok(e);
  assert.deepEqual({x:e.nativeFx.x,y:e.nativeFx.y},{x:friend.x,y:friend.y});
  assert.equal(s.effects.filter(t=>t.sound==='heal').length,1);
  assert.ok(friend.hp>1);
});

test('Fire Bolt rotates the right-pointing native texture downward and keeps the hit compact',()=>{
  const calls=[];
  class LoadedImage {complete=true;naturalWidth=256;}
  const paint=new RoSkillVfx(LoadedImage);
  const ctx={
    save(){},restore(){},translate(){},rotate(angle){calls.push(['rotation',angle]);},
    drawImage(...args){calls.push(['image',args.at(-2),args.at(-1)]);},
  };
  assert.equal(paint.draw(ctx,'fire_bolt',{x:50,y:80},.09,.42,false,41,1),true);
  assert.deepEqual(calls[0],['rotation',Math.PI/2]);
  assert.equal(calls[1][2],30);
  calls.length=0;
  assert.equal(paint.draw(ctx,'fire_bolt',{x:50,y:80},.32,.42,false,41,1),true);
  assert.equal(calls[0][0],'image');
  assert.equal(calls[0][2],42);
});

test('Cold Bolt uses the real ice texture, drops downward and lands a blue ring',()=>{
  const calls=[];
  class LoadedImage {complete=true;naturalWidth=256;}
  const paint=new RoSkillVfx(LoadedImage);
  const ctx={save(){},restore(){},translate(){},rotate(a){calls.push(a);},drawImage(img){calls.push(img.src);}};
  assert.equal(paint.draw(ctx,'cold_bolt',{x:30,y:100},.12,.42,false,2,1),true);
  assert.deepEqual(calls,[Math.PI/2,'/assets/ro-skill-fx/ice-bolt.webp']);
  calls.length=0;
  assert.equal(paint.draw(ctx,'cold_bolt',{x:30,y:100},.31,.42,false,2,1),true);
  assert.deepEqual(calls,['/assets/ro-skill-fx/ice-ring.webp']);
});

test('Fire Ball keeps a caster origin and independent impact component',()=>{
  const from={x:2,y:3},target={x:11,y:17};
  const cue=nativeFxCue('fire_ball',from,target);
  assert.deepEqual(cue.from,from);
  assert.deepEqual({x:cue.x,y:cue.y},target);
  assert.equal(nativeSkill('fire_ball').layers[0],'firehit-one');
});

test('new original arrows move from caster to target; Soul Strike reports resolved hit count',()=>{
  class LoadedImage {complete=true;naturalWidth=72;}
  const paint=new RoSkillVfx(LoadedImage),source={x:25,y:94},target={x:163,y:108};
  const centers=[],rotations=[];
  const ctx={save(){},restore(){},translate(x,y){centers.push({x,y});},rotate(a){rotations.push(a);},drawImage(){}};
  assert.equal(paint.draw(ctx,'double_strafe',target,.075,.42,false,9,2,source),true);
  assert.equal(centers.length,1);
  assert.ok(centers[0].x>source.x&&centers[0].x<target.x);
  centers.length=0;
  assert.equal(paint.draw(ctx,'double_strafe',target,.275,.42,false,9,2,source),true);
  assert.equal(centers.length,1);
  assert.equal(centers[0].x,target.x); // First contact, no repeated bow release.
  centers.length=0;
  paint.draw(ctx,'double_strafe',target,.418,.42,false,9,2,source);
  assert.equal(centers.length,1);
  assert.equal(centers[0].x,target.x); // Second contact exactly one stagger later.
  centers.length=0;
  paint.draw(ctx,'double_strafe',target,.418,.42,false,9,1,source);
  assert.equal(centers.length,0); // No second impact if only one hit resolves.
  const soul=nativeFxCue('soul_strike',source,target,4);
  assert.equal(soul.hits,4);
  assert.deepEqual(soul.from,source);
  assert.equal(nativeSkill('coluceo_heal').recipient,true);
  assert.ok(nativeSkill('high_sanctuary').ringScale>nativeSkill('coluceo_heal').ringScale);
});

test('Rune Knight source art follows each action’s world anchor',()=>{
  const caster={x:1,y:2},target={x:4,y:7};
  const breath=nativeFxCue('dragon_breath',caster,target);
  const ignition=nativeFxCue('ignition_break',caster,target);
  assert.deepEqual({x:breath.x,y:breath.y},target);
  assert.deepEqual({x:ignition.x,y:ignition.y},caster);
  assert.equal(NATIVE_BOOKS[NATIVE_SKILLS.dragon_breath.book].n,9);
  assert.equal(NATIVE_BOOKS[NATIVE_SKILLS.ignition_break.book].n,30);
});


test('Comet and Cross Impact are distinct target-side source effects',()=>{
  const caster={x:1,y:2},target={x:4,y:7};
  const comet=nativeFxCue('comet',caster,target);
  const cross=nativeFxCue('cross_impact',caster,target);
  assert.deepEqual({x:comet.x,y:comet.y},target);
  assert.deepEqual({x:cross.x,y:cross.y},target);
  assert.equal(comet.duration,31/24);
  assert.equal(cross.duration,20/24);
});

test('Concentration, Dispell, and the Assassin Cross Meteor Assault are distinct client routes',()=>{
  const caster={x:1,y:2},target={x:4,y:7};
  const concentration=nativeFxCue('concentration_knight',caster,target);
  const dispell=nativeFxCue('dispell',caster,target);
  const assault=nativeFxCue('meteor_assault_cross',caster,target);
  assert.deepEqual({x:concentration.x,y:concentration.y},caster);
  assert.deepEqual({x:dispell.x,y:dispell.y},target);
  assert.deepEqual({x:assault.x,y:assault.y},caster);
  assert.equal(nativeSkill('meteor_assault'),null,'custom flying-knee skill must keep its own presentation');
});


test('Jupitel Thunder uses separate original orb and impact sheets',()=>{
  const caster={x:10,y:12},target={x:70,y:27};
  const cue=nativeFxCue('jupitel_thunder',caster,target);
  assert.deepEqual(cue.from,caster);
  assert.equal(cue.duration,.5);
  class LoadedImage {complete=true;naturalWidth=256;}
  const paint=new RoSkillVfx(LoadedImage);
  const calls=[];
  const ctx={save(){},restore(){},drawImage(image,...args){calls.push([image.src,...args]);}};
  assert.equal(paint.draw(ctx,'jupitel_thunder',target,.1,.42,false,0,1,caster),true);
  assert.match(calls.at(-1)[0],/jupitel-orb[.]webp$/);
  assert.ok(calls.at(-1)[5]<target.x);
  assert.equal(paint.draw(ctx,'jupitel_thunder',target,.33,.42,false,0,1,caster),true);
  assert.match(calls.at(-1)[0],/jupitel-impact[.]webp$/);
  assert.equal(paint.draw(ctx,'jupitel_thunder',target,.1,.42,true,0,1,caster),true);
  assert.match(calls.at(-1)[0],/jupitel-impact[.]webp$/);
  assert.equal(paint.draw(ctx,'jupitel_thunder',target,.5,.42,false,0,1,caster),false);
});

test('Cart Cannon and Gate of Hell render separate windup, travel, and impact stages',()=>{
  const caster={x:12,y:15},target={x:80,y:31};
  class VfxImage {complete=true;nativeWidth=256;naturalWidth=256;}
  const paint=new RoSkillVfx(VfxImage),calls=[];
  const ctx={save(){},restore(){},translate(){},rotate(){},drawImage(img){calls.push(img.src);}};
  for(const id of ['cart_cannon','gate_of_hell']){
    const cue=nativeFxCue(id,caster,target);
    const stem=id.replaceAll('_','-');
    assert.deepEqual(cue.from,caster);
    for(const [t,stage] of [[.05,'charge'],[.21,'travel'],[.42,'impact']]){
      assert.equal(paint.draw(ctx,id,target,t,.42,false,0,1,caster),true);
      assert.ok(calls.at(-1).endsWith(stem+'-'+stage+'.webp'));
    }
    assert.equal(paint.draw(ctx,id,target,.21,.42,true,0,1,caster),true);
    assert.ok(calls.at(-1).endsWith(stem+'-impact.webp'));
  }
});

test('new client sheets use the actual Rainstorm, Feint Bomb, Earth Drive and Aqua routes',()=>{
  for(const [id,key,anchor] of [
    ['severe_rainstorm','severe-rainstorm','target'],['feint_bomb','feint-bomb','target'],
    ['earth_drive','earth-drive','target'],['aqua_benedicta','aqua-benedicta','caster'],
  ]){
    const route=nativeSkill(id);
    assert.equal(route.book,key);
    assert.equal(route.anchor,anchor);
    assert.ok(NATIVE_BOOKS[key].origin.dependencies.length>0);
  }
  const cue=nativeFxCue('severe_rainstorm',{x:3,y:7},{x:9,y:11});
  assert.deepEqual(cue,{id:'severe_rainstorm',x:9,y:11,duration:1.49,from:{x:3,y:7},hits:1});
  assert.deepEqual(nativeSkill('severe_rainstorm').layers,['severe-rainstorm-cast']);
});

test('Knight uses separate verified caster and target assets for all three audited strikes',()=>{
  class Loaded {complete=true;naturalWidth=200;}
  const paint=new RoSkillVfx(Loaded);
  const source={x:44,y:80},target={x:172,y:98},calls=[];
  const ctx={save(){},restore(){},translate(){},rotate(){},drawImage(img){calls.push(img.src);}};
  for(const [id,cast,targetBook] of [['pierce','spear-pierce','earth-hit'],['brandish_spear','brandish-caster','brandish-spear'],['bowling_bash','bowling-caster','classic-lens']]){
    const cue=nativeFxCue(id,source,target);
    assert.deepEqual(cue.from,source);
    assert.deepEqual([cue.x,cue.y],[target.x,target.y]);
    calls.length=0;
    paint.draw(ctx,id,target,.10,.42,false,1,1,source);
    assert.deepEqual(calls.map(url=>url.split('/').at(-1)),[NATIVE_BOOKS[cast].file,NATIVE_BOOKS[targetBook].file]);
  }
});

test('Assassin cue roles preserve the targeted native strikes and the separate local flying knee',()=>{
  const caster={x:2,y:3},target={x:7,y:6};
  for(const id of ['grimtooth','soul_destroyer']){
    const {x,y,from}=nativeFxCue(id,caster,target);
    assert.deepEqual({x,y},target,id);
    assert.deepEqual(from,caster,id);
  }
  for(const {x,y,from} of [nativeFxCue('meteor_assault_cross',caster,target)]){
    assert.deepEqual({x,y},caster);
    assert.equal(from,undefined);
  }
  assert.equal(nativeFxCue('meteor_assault',caster,target),null);
});

test('Soul Destroyer follows the caster-to-target axis and reverses its native crescent',()=>{
  class LoadedImage {complete=true;naturalWidth=128;}
  const vfx=new RoSkillVfx(LoadedImage),calls=[];
  vfx.layer=(ctx,key,frame,x,y,height,camera,alpha,w,angle)=>{calls.push({x,y,angle});return true;};
  const ctx={save(){},restore(){}};
  for(const [from,to] of [[{x:40,y:40},{x:160,y:80}],[{x:160,y:80},{x:40,y:40}]]){
    calls.length=0;
    for(const time of [.035,.25,.38])assert.ok(vfx.draw(ctx,'soul_destroyer',to,time,.42,false,1,1,from));
    const dir=Math.atan2(to.y-from.y,to.x-from.x);
    assert.equal(calls[0].angle,dir-Math.PI);
    assert.ok(Math.abs(calls[0].x-from.x)<Math.abs(calls[0].x-to.x));
    assert.ok(Math.abs(calls[1].x-to.x)<Math.abs(calls[1].x-from.x));
    assert.equal(calls[2].x,to.x);
    assert.equal(calls[2].y,to.y-17);
  }
});

test('Assassin Cross Meteor Assault draws eight symmetric slashes expanding from the caster',()=>{
  const vfx=new RoSkillVfx(),positions=[];
  vfx.layer=(ctx,key,frame,x,y)=>{positions.push({x,y});return true;};
  for(const elapsed of [.1,.3]){
    const ctx={save(){},restore(){}};
    assert.ok(vfx.draw(ctx,'meteor_assault_cross',{x:100,y:90},elapsed,.42,false));
  }
  for(const positionsAtTime of [positions.slice(0,8),positions.slice(8)]){
    assert.equal(positionsAtTime.length,8);
    assert.equal(Math.round(positionsAtTime.reduce((n,p)=>n+p.x,0)/8),100);
    assert.equal(Math.round(positionsAtTime.reduce((n,p)=>n+p.y,0)/8),78);
  }
  assert.ok(positions[8].x>positions[0].x);
});

test('Grimtooth dispatches textured floor horns along the path before the three-part closing bite',()=>{
  class LoadedImage {complete=true;naturalWidth=128;naturalHeight=128;}
  const vfx=new RoSkillVfx(LoadedImage),positions=[];
  const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},clip(){},
    transform(a,b,c,d,x,y){positions.push({x,y});},drawImage(){}};
  const from={x:40,y:80},to={x:160,y:112};
  assert.ok(vfx.draw(ctx,'grimtooth',to,.12,.42,false,2,1,from));
  assert.ok(positions.every(p=>p.x<100));
  positions.length=0;
  assert.ok(vfx.draw(ctx,'grimtooth',to,.57,.42,false,2,1,from));
  assert.equal(positions.filter(p=>p.x>145).length>=6,true);
  positions.length=0;
  assert.ok(vfx.draw(ctx,'grimtooth',to,.16,.42,true,2,1,from));
  assert.equal(positions.length,6);
  assert.ok(positions.every(p=>p.x>140&&p.x<180));
});

test('Charge Arrow and Arrow Repel paint the original caster and contact effects without launching an arrow',()=>{
  const caster={x:25,y:50},target={x:225,y:106},paint=new RoSkillVfx(),drawn=[];
  const ctx={save(){},restore(){}};
  paint.layer=(ctx,key,frame,x,y)=>{drawn.push({key,x,y});return true;};
  for(const id of ['charge_arrow','arrow_repel']){
    const cue=nativeFxCue(id,caster,target);
    assert.deepEqual(cue.from,caster);assert.equal(cue.duration,1);
    assert.deepEqual({x:cue.x,y:cue.y},target);
    drawn.length=0;
    assert.ok(paint.draw(ctx,id,target,.10,.42,false,1,1,caster));
    assert.equal(drawn.filter(v=>v.key==='archer-alpha-down').length,1);
    assert.equal(drawn.filter(v=>v.key==='archer-alpha-center').length,18);
    assert.equal(drawn.filter(v=>v.key==='mage-hit-pok3').length,4);
    assert.ok(drawn.every(v=>v.key==='mage-hit-pok3'?v.x>=target.x-30:v.x<=caster.x+58));
    drawn.length=0;
    assert.ok(paint.draw(ctx,id,target,.52,.42,false,1,1,caster));
    assert.equal(drawn.filter(v=>v.key==='mage-hit-pok3').length,0);
  }
});

test('Frost Nova emits eight original textured ground shards at the caster without a traveling line',()=>{
  class ImageReady{complete=true;naturalWidth=128;naturalHeight=128;}
  const c={x:160,y:150},target={x:480,y:250},paint=new RoSkillVfx(ImageReady),drawn=[];
  const cue=nativeFxCue('frost_nova',c,target);
  assert.deepEqual({x:cue.x,y:cue.y},c);
  assert.equal(cue.from,undefined);
  const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},clip(){},
    transform(a,b,d,e,x,y){drawn.push({x,y});},drawImage(img){assert.ok(img.src.endsWith('/mage-frost-diver-ice.webp'));}};
  assert.ok(paint.draw(ctx,'frost_nova',cue,.33,.42,false,3));
  assert.equal(drawn.length,16,'two visible textured facets on each of eight shards');
  assert.ok(drawn.every(v=>Math.abs(v.x-c.x)<30&&v.y<c.y&&v.y>c.y-60));
  drawn.length=0;
  assert.ok(paint.draw(ctx,'frost_nova',cue,.33,.42,true,3));
  assert.equal(drawn.length,8,'reduced motion preserves the burst with fewer facets');
  assert.equal(paint.draw(ctx,'frost_nova',cue,.70,.42,false,3),false);
});

test('Judex shows three target-local original ring cylinders separately from Holy Hit',()=>{
  class ImageReady{complete=true;naturalWidth=64;naturalHeight=64;}
  const paint=new RoSkillVfx(ImageReady),fx=[],panels=[];
  const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},clip(){},
    transform(a,b,c,d,x,y){panels.push({x,y});},
    drawImage(img){assert.ok(img.src.endsWith('/heal-ring.webp'));}};
  paint.layer=(ctx,key,frame,x,y)=>{fx.push({key,x,y});return true;};
  const caster={x:54,y:147},target={x:240,y:160};
  const cue=nativeFxCue('judex',caster,target);
  assert.deepEqual({x:cue.x,y:cue.y},target);
  assert.ok(paint.draw(ctx,'judex',cue,.24,.42,false));
  assert.deepEqual(fx,[{key:'holy-light',x:target.x,y:target.y-9}]);
  assert.ok(panels.length>=30);
  assert.equal(new Set(panels.map(p=>Math.round((target.y-p.y-30)/20))).size,3);
  assert.ok(panels.every(p=>Math.abs(p.x-target.x)<36));
  fx.length=0;panels.length=0;
  assert.ok(paint.draw(ctx,'judex',cue,.68,.42,false));
  assert.equal(fx.length,0,'Holy Hit has finished while original cylinders persist');
  assert.ok(panels.length>=30);
});
