import {test,expect} from '@playwright/test';

for(const width of [1440,390])test('Double Strafe paints two separated contacts, then the exact total, with original audio at '+width,async({page})=>{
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
  const before=await page.evaluate(async()=>{
    const r=window.__ragnaDebug.renderer,s=r.previousFrame.state,actor=s.characters.find(c=>c.job==='hunter');
    r.centerOn(actor);r.followId=actor.id;
    const {combatAudio}=await import('/src/ro-combat-audio.js');
    window.doubleAudio=[];
    const play=combatAudio.play.bind(combatAudio);
    combatAudio.play=async(id,options)=>{
      const result=await play(id,options);
      if(id==='double_strafe')window.doubleAudio.push({hits:options.hits,played:result});
      return result;
    };
    return s.maps[r.mapId].monsters[0].hp;
  });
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
  expect(total.time-hit.time).toBeGreaterThan(190);
  expect(Math.max(...result.paint.filter(e=>e.row!==44).map(e=>e.lane))-Math.min(...result.paint.filter(e=>e.row!==44).map(e=>e.lane))).toBeGreaterThan(40);
  await expect.poll(()=>page.evaluate(()=>window.doubleAudio)).toEqual([{hits:2,played:true}]);
  for(const file of ['attack_bow1.wav','ef_bash.wav','_hit_arrow.wav','ef_hit2.wav'])expect(responses).toContain(file);
  expect(accountCalls).toEqual([]);expect(errors).toEqual([]);
  await page.screenshot({path:test.info().outputPath('double-strafe-'+width+'.png')});
});
