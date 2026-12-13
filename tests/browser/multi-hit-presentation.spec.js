import {test,expect} from '@playwright/test';

for(const width of [1440,390])for(const pressure of ['none','off-camera','highlights'])test(
  'Double Strafe paints two separated contacts and the exact total · '+width+'px · '+pressure,async({page})=>{
  test.setTimeout(55_000);
  const responses=[],accountCalls=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.ok()&&/\/ro-combat-audio\/.+\.wav$/.test(r.url()))responses.push(r.url().split('/').at(-1));});
  await page.setViewportSize({width,height:900});
  await page.route('**/api/**',route=>{accountCalls.push(route.request().url());return route.abort();});
  await page.route('https://**',route=>route.abort());
  await page.addInitScript(()=>{
    window.damagePaint=[];
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      if(this.canvas.id==='battlefield'&&image.src?.endsWith('/ro-digits-v1.png')&&args.length===8&&[22,44,66].includes(args[1])){
        window.damagePaint.push({row:args[1],time:performance.now(),lane:this.getTransform().e});
      }
      return draw.call(this,image,...args);
    };
  });
  await page.goto('/?combat-sample=double-strafe-review');
  await expect(page.locator('#loading')).toBeHidden({timeout:30_000});
  await expect(page.locator('#map-transition')).toBeHidden();
  await page.waitForFunction(()=>window.__ragnaDebug?.renderer?.previousFrame?.state?.characters.some(c=>c.job==="hunter"));
  const before=await page.evaluate(async pressure=>{
    const r=window.__ragnaDebug.renderer,s=r.previousFrame.state,actor=s.characters.find(c=>c.job==='hunter');
    r.centerOn(actor);r.followId=actor.id;
    if(pressure!=='none'){
      const draw=r.drawCombatFeedback.bind(r);
      const location=pressure==='off-camera'?{x:85,y:36}:{x:actor.x,y:actor.y};
      const noise=Array.from({length:28},(_,i)=>({id:900000+i,kind:'hit',mapId:r.mapId,
        ...location,life:.9,life0:1.1,text:'902'}));
      if(pressure==='highlights')r.combatText='highlights';
      r.drawCombatFeedback=(effects,...rest)=>draw([...effects,...noise],...rest);
      const p=r.screen(location);
      if(pressure==='off-camera'&&p.x>=-90&&p.x<=r.width+90&&p.y>=-40&&p.y<=r.height+220)
        throw Error('Off-camera fixture must be outside the text viewport');
    }
    const {combatAudio}=await import('/src/ro-combat-audio.js');
    window.doubleAudio=[];
    const play=combatAudio.play.bind(combatAudio);
    combatAudio.play=async(id,options)=>{
      const result=await play(id,options);
      if(id==='double_strafe')window.doubleAudio.push({hits:options.hits,played:result});
      return result;
    };
    return s.maps[r.mapId].monsters[0].hp;
  },pressure);
  await page.getByRole('button',{name:'1: Double Strafe'}).click();
  const spot=await page.waitForFunction(()=>{
    const r=window.__ragnaDebug.renderer,m=r.previousFrame.state.maps[r.mapId].monsters[0];
    return r.hits.find(h=>!h.hero&&h.id===m.id);
  });
  await page.locator('#battlefield').click({position:await spot.evaluate(h=>({x:h.x,y:h.y}))});
  await expect.poll(()=>page.evaluate(()=>window.damagePaint.some(e=>e.row===44))).toBe(true);
  const result=await page.evaluate(async()=>{
    const r=window.__ragnaDebug.renderer,state=r.previousFrame.state;
    const cue=state.effects.find(e=>e.catalogSound==='double_strafe'&&e.damageVolley);
    const {volleyDamageFloats}=await import('/src/multi-hit-presentation.js');
    return {paint:window.damagePaint,floats:volleyDamageFloats({...cue,life:cue.life0}),hp:state.maps[r.mapId].monsters[0].hp};
  });
  expect(result.floats.map(f=>f.kind)).toEqual(['skill-slice','skill-slice','skill-total']);
  expect(Number(result.floats.at(-1).text)).toBe(before-result.hp);
  const hit=result.paint.find(e=>e.row===22||e.row===66),total=result.paint.find(e=>e.row===44);
  expect(total.time-hit.time).toBeGreaterThan(0);
  expect(Math.max(...result.paint.filter(e=>e.row!==44).map(e=>e.lane))-Math.min(...result.paint.filter(e=>e.row!==44).map(e=>e.lane))).toBeGreaterThan(40);
  await expect.poll(()=>page.evaluate(()=>window.doubleAudio)).toEqual([{hits:2,played:true}]);
  for(const file of ['attack_bow1.wav','ef_bash.wav','_hit_arrow.wav','ef_hit2.wav'])expect(responses).toContain(file);
  expect(accountCalls).toEqual([]);expect(errors).toEqual([]);
  await page.screenshot({path:test.info().outputPath('double-strafe-'+width+'-'+pressure+'.png')});
});

test('the phone-width canvas spends its 24-label budget on eligible feedback',async({browser,baseURL})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:2});
  try{
    const page=await context.newPage();
    await page.route('**/__damage-feedback-fixture.html',route=>route.fulfill({
      contentType:'text/html',
      body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas width="780" height="1688"></canvas>',
    }));
    await page.goto(baseURL+'/__damage-feedback-fixture.html');
    const output=await page.evaluate(async()=>{
      const {Renderer}=await import('/src/renderer.js');
      const ctx=document.querySelector('canvas').getContext('2d');
      ctx.scale(2,2);
      const filled=[],original=ctx.fillText.bind(ctx);
      ctx.fillText=(label,...args)=>{filled.push(label);original(label,...args);};
      const renderer=Object.assign(Object.create(Renderer.prototype),{
        ctx,width:390,height:844,mapId:'meadow',camera:{x:0,y:0,zoom:1},shake:0,
        reducedMotion:{matches:true},combatText:'full',surface:(x,y)=>({x:x*25,y:y*25}),
      });
      const fixture=(length,{start=1,kind='skill-slice',x=0,tag='shown',delay}={})=>
        Array.from({length},(_,i)=>({id:start+i,text:tag+'-'+i,kind,x,y:2,mapId:'meadow',life:.9,life0:1.1,...(delay===undefined?{}:{delay})}));
      const run=(effects,mode='full')=>{
        renderer.combatText=mode;filled.length=0;renderer.drawCombatFeedback(effects,0,[]);
        return [...filled];
      };
      const good=fixture(30);
      // String labels deliberately hit the canvas text fallback, so recording
      // labels doesn't depend on asynchronously decoded digit sprites.
      const off=fixture(28,{start:500,x:99,tag:'different-screen'});
      const filtered=fixture(28,{start:600,kind:'hit',tag:'ordinary'});
      const pending=fixture(28,{start:700,delay:.45,tag:'not-yet'});
      const loot=fixture(1,{start:800,kind:'loot',tag:'loot'});
      return {offCamera:run([...good,...off]), highlights:run([...good,...filtered],'highlights'),
        delayed:run([...good,...pending]), hidden:run([...good,...loot],'hidden')};
    });
    const newest=Array.from({length:24},(_,i)=>'shown-'+(i+6));
    expect(output).toEqual({offCamera:newest,highlights:newest,delayed:newest,hidden:['loot-0']});
  }finally{await context.close();}
});
