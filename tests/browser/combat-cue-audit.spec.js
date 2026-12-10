import {test,expect} from '@playwright/test';

test('resolved field casts reach Web Audio with valid decoded buffers',async({page})=>{
  test.setTimeout(55_000);
  await page.route('https://**',r=>r.abort());
  await page.route('**/combat-cue-audit',route=>route.fulfill({contentType:'text/html',body:
    '<button>Test combat audio</button><script type="module">'+
    'import {RoCombatAudio} from "/src/ro-combat-audio.js";'+
    'import {createCombatReplay} from "/src/skill-review-combat.js";'+
    'document.querySelector("button").onclick=async()=>{try{'+
    'const ids=["charge_arrow","arrow_repel","hiding","th_throw_stone","cross_ripper_slasher","dark_illusion","comet","aimed_bolt","cross_impact","rolling_cutter","swing_dance","tk_counter","sonic_blow"];'+
    'const audio=new RoCombatAudio(), opened=await audio.unlock(), heard={};'+
    'const play=audio.play.bind(audio);let pending=[];'+
    'audio.play=(cue,options)=>{const p=play(cue,options);pending.push({cue,p});return p;};'+
    'for(const id of ids){'+
    'const replay=createCombatReplay(id), cast=replay.events.find(e=>e.sound===id&&e.kind==="skill");'+
    'if(!cast)throw Error(id+" has no resolved cue");'+
    'const s={nextId:cast.id,effects:[]};pending=[];audio.observe(s,replay.mapId);'+
    's.effects=[cast];audio.observe(s,replay.mapId);audio.observe(s,replay.mapId);'+
    'heard[id]=await Promise.all(pending.map(async({cue,p})=>[cue,await p]));'+
    'audio.stopAttackSources(()=>true);'+
    'await new Promise(r=>setTimeout(r,70));'+
    '}window.result={opened,heard};}catch(e){window.result={error:e.message};}};'+
    '</script>'}));
  await page.goto('/combat-cue-audit');
  await page.getByRole('button',{name:'Test combat audio'}).click();
  await page.waitForFunction(()=>window.result);
  const result=await page.evaluate(()=>window.result);
  expect(result.error).toBeUndefined();
  expect(result.opened).toBe(true);
  expect(Object.keys(result.heard)).toHaveLength(13);
  for(const [id,heard] of Object.entries(result.heard))expect(heard,id).toEqual([[id,true]]);
});

for(const width of [1440,390])test('isolated review roster casts Sonic Blow with its equipped katar at '+width,async({page})=>{
  test.setTimeout(45_000);
  await page.setViewportSize({width,height:900});
  const accountCalls=[];
  await page.route('**/api/**',route=>{accountCalls.push(route.request().url());return route.abort();});
  await page.route('https://**',route=>route.abort());
  await page.goto('/?combat-sample=cue-review');
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await expect(page.locator('#map-transition')).toBeHidden();
  await page.waitForFunction(()=>window.__ragnaDebug?.renderer.previousFrame?.state);
  const roster=await page.evaluate(()=>{
    const r=window.__ragnaDebug.renderer,s=r.previousFrame.state;
    const [c,hunter]=s.characters;
    r.centerOn(c);r.followId=c.id;
    return [[c.job,c.gear.weapon.itemId],[hunter.job,hunter.gear.weapon.itemId]];
  });
  expect(roster).toEqual([['assassin','armory_weapon_katar_50'],['hunter','bow']]);
  await page.getByRole('button',{name:'1: Sonic Blow'}).click();
  const spot=await page.waitForFunction(()=>{
    const r=window.__ragnaDebug.renderer,target=r.previousFrame?.state.maps.meadow.monsters[0];
    return target&&r.hits.find(h=>!h.hero&&h.id===target.id);
  });
  const position=await spot.evaluate(h=>({x:h.x,y:h.y}));
  await page.locator('#battlefield').click({position});
  await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame.state.effects.some(e=>e.castName?.label==='Sonic Blow'))).toBe(true);
  expect(accountCalls).toEqual([]);
});

test('every restored Keep Tactics atlas paints actual pixels from its approved route',async({page})=>{
  test.setTimeout(55_000);
  await page.route('https://**',r=>r.abort());
  await page.goto('/src/skillcore.js');
  const result=await page.evaluate(async()=>{
    const [{APPROVED_FIELD_NATIVE_FX,approvedFieldNativeCue,drawApprovedFieldNativeFx},{RoSkillVfx,NATIVE_SKILLS}]=await Promise.all([
      import('/src/approved-field-native-fx.js'), import('/src/ro-skill-vfx.js'),
    ]);
    const adapter=new RoSkillVfx();
    const assets=new Set();
    for(const id of Object.values(APPROVED_FIELD_NATIVE_FX)){
      const r=NATIVE_SKILLS[id];
      for(const group of [r,r.cast].filter(Boolean))
        for(const book of [group.book,...group.layers??[]].filter(Boolean))assets.add(book);
    }
    await Promise.all([...assets].map(book=>adapter.load(book).decode()));
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=390;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const misses=[];
    const ids=[...Object.keys(APPROVED_FIELD_NATIVE_FX),'dark_illusion','summon_flora','berserk'];
    for(const id of ids){
      const cue=approvedFieldNativeCue(id,{x:180,y:218,id:'c1'},{x:410,y:226,id:'m1'},3);
      let drawn=false;
      for(const progress of [.06,.15,.28,.40,.52,.64,.77,.87]){
        ctx.clearRect(0,0,640,390);
        drawApprovedFieldNativeFx(ctx,adapter,cue,p=>p,cue.duration*progress,.64,false,5);
        const data=ctx.getImageData(0,0,640,390).data;
        let pixels=0;for(let i=3;i<data.length;i+=4)if(data[i]>20)pixels++;
        if(pixels>=18){drawn=true;break;}
      }
      if(!drawn)misses.push(id);
    }
    return {count:ids.length,misses};
  });
  expect(result.count).toBe(24);
  expect(result.misses).toEqual([]);
});
