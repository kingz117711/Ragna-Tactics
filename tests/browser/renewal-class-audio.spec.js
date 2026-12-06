import {test,expect} from '@playwright/test';

test('unmatched Renewal effect plays its reused class cue once during the real mobile replay',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    const play=AudioBufferSourceNode.prototype.start;
    window.classAudioStarts=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      window.classAudioStarts.push(this.buffer?.duration);
      return play.apply(this,args);
    };
  });
  const donor=page.waitForResponse(r=>r.url().endsWith('/ef_frostdiver2.wav')&&r.ok());
  await page.goto('/src/skill-review.html?preset=renewal&skill=wl_frost_misty');
  await expect(page.locator('#review-name')).toHaveText('Frost Misty');
  await expect(page.locator('#review-prontera')).toBeHidden();
  await page.locator('#review-together').check();
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
  await donor;
  await expect.poll(()=>page.evaluate(()=>window.classAudioStarts.length)).toBe(1);
  await expect(page.locator('#review-feedback')).toContainText(/target HP removed|applied/,{timeout:10000});
  expect(await page.evaluate(()=>window.classAudioStarts.length)).toBe(1);
  expect(errors).toEqual([]);
});

test('Jack Frost plays one decoded native clip with its chosen Prontera art still selected',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    window.jackFrostStarts=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      window.jackFrostStarts.push(this.buffer?.duration);
      return start.apply(this,args);
    };
  });
  await page.goto('/src/skill-review.html?preset=renewal&skill=wl_jack_frost');
  await expect(page.locator('#review-name')).toHaveText('Jack Frost');
  await expect(page.locator('#review-prontera')).toBeVisible();
  const wav=page.waitForResponse(r=>r.url().endsWith('/wl_jackfrost.wav')&&r.ok());
  await page.getByRole('button',{name:'Play sound',exact:true}).click();
  await wav;
  await expect.poll(()=>page.evaluate(()=>window.jackFrostStarts.length)).toBe(1);
  expect(await page.evaluate(()=>window.jackFrostStarts[0])).toBeGreaterThan(0);
  await expect(page.locator('#review-feedback')).toContainText('Playing original sound');
});

test('new client sounds load and decode once for each exact selected skill',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    window.nativeCueStarts=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      window.nativeCueStarts.push(this.buffer?.duration);
      return start.apply(this,args);
    };
  });
  const routes=[
    ['adoramus','Adoramus','ab_adoramus.wav'],['wl_crimson_rock','Crimson Rock','crimson_r.wav'],
    ['warg_bite','Warg Bite','wug_bite.wav'],['sr_tiger_cannon','Tiger Cannon','sr_tigercannon.wav'],
    ['sr_knuckle_arrow','Knuckle Arrow','sr_knucklearrow.wav'],
  ];
  for(const [id,label,filename] of routes){
    await page.goto('/src/skill-review.html?preset=renewal&skill='+id);
    await expect(page.locator('#review-name')).toHaveText(label);
    const wav=page.waitForResponse(r=>r.url().endsWith('/'+filename)&&r.ok());
    await page.getByRole('button',{name:'Play sound',exact:true}).click();
    await wav;
    await expect.poll(()=>page.evaluate(()=>window.nativeCueStarts.length)).toBe(1);
    expect(await page.evaluate(()=>window.nativeCueStarts[0])).toBeGreaterThan(0);
    await expect(page.locator('#review-feedback')).toContainText('Playing original sound');
  }
});

test('next sourced sounds decode once from their skill gallery entries',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    window.nativeNextStarts=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      window.nativeNextStarts.push(this.buffer?.duration);
      return start.apply(this,args);
    };
  });
  const {SKILLS}=await import('../../src/data.js');
  const {default:routes}=await import('../../src/ro-combat-audio-catalog.json',{with:{type:'json'}});
  const ids=["wl_tetra_vortex","rg_banishing_point","rg_cannon_spear","rg_prestige","rg_overbrand","gc_hallucination_walk","sr_rising_dragon","sr_rampage_blaster","duple_light","epiclesis","highness_heal","unlimit","reverberation"];
  for(const id of ids){
    await page.goto('/src/skill-review.html?preset=renewal&skill='+id);
    await expect(page.locator('#review-name')).toHaveText(SKILLS[id].name);
    const wav=page.waitForResponse(r=>r.url().endsWith('/'+routes[id].samples[0].file)&&r.ok());
    await page.getByRole('button',{name:'Play sound',exact:true}).click();
    await wav;
    await expect.poll(()=>page.evaluate(()=>window.nativeNextStarts.length)).toBe(1);
    expect(await page.evaluate(()=>window.nativeNextStarts[0])).toBeGreaterThan(0);
  }
});
