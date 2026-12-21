import {test,expect} from '@playwright/test';
import {createGame,stats,autoAllocationPlan} from '../../src/sim.js';
import {defaultSkills} from '../../src/data.js';
import {encodeSave,saveKeysFor} from '../../src/persistence.js';

test('weekly tower uses the main game field, real characters, and returns them safely',async({page})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('https://**',route=>route.abort());
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await page.locator('[data-tower-practice]:visible').click();
  expect(await page.locator('[data-tower-character]:checked').count()).toBeGreaterThan(0);
  await page.locator('#tower-mode').selectOption('endless');
  await expect(page.locator('#tower-mode-progress')).toContainText('Infinite best: 0');
  await page.locator('#tower-mode').selectOption('regular');
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  await expect(page.locator('#tower-live-controls')).toContainText('Floor 1');
  await expect(page.locator('#map-name')).toContainText('Vesper Basilica');
  await expect(page.locator('#tower-practice-frame')).toHaveCount(0);
  await page.locator('#tower-live-controls').getByRole('button',{name:'Ready'}).click();
  await expect(page.locator('#tower-live-controls')).toHaveAttribute('data-phase','combat',{timeout:60000});
  await expect(page.locator('#tower-live-controls [data-tower-progress]')).toContainText(/Wave 1\/1.*enem(?:y|ies) left/);
  await expect(page.locator('#tower-live-controls [data-tower-next]')).toBeHidden();
  await page.locator('#tower-live-controls').getByRole('button',{name:'Leave Tower'}).click();
  await expect(page.locator('#tower-live-controls')).toHaveCount(0);
  await expect(page.locator('#map-name')).not.toContainText('Vesper Basilica');
  expect(errors).toEqual([]);
});

test('reloading during a Tower run restores a safe field checkpoint',async({page})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await page.locator('[data-tower-practice]:visible').click();
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  await expect(page.locator('#tower-live-controls')).toBeVisible();
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await expect(page.locator('#tower-live-controls')).toHaveCount(0);
  await expect(page.locator('#map-name')).not.toContainText('Vesper Basilica');
  expect(errors).toEqual([]);
});

test('Infinite Tower starts in the main view on a phone viewport',async({page})=>{
  test.setTimeout(180000);await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('https://**',route=>route.abort());
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await page.locator('[data-tower-practice]:visible').click();
  await page.locator('#tower-mode').selectOption('endless');
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  await expect(page.locator('#tower-live-controls')).toContainText('Infinite Tower');
  const positions=await page.evaluate(()=>{
    const r=id=>document.querySelector(id).getBoundingClientRect();
    const controls=r('#tower-live-controls'),field=r('.battlefield'),header=r('.topbar'),atlas=r('#expedition-sidebar'),map=r('.navigator-panel');
    return {panelTop:controls.top,panelRight:controls.right,fieldTop:field.top,headerBottom:header.bottom,atlasBottom:atlas.bottom,mapLeft:map.left};
  });
  expect(positions.panelTop).toBeGreaterThanOrEqual(Math.max(positions.fieldTop,positions.headerBottom,positions.atlasBottom));
  expect(positions.panelRight).toBeLessThanOrEqual(positions.mapLeft);

  await page.locator('#tower-live-controls').getByRole('button',{name:'Leave Tower'}).click();
  await expect(page.locator('#tower-live-controls')).toHaveCount(0);
  expect(errors).toEqual([]);
});


test('a live floor clear saves weekly progress and advances in the main game',async({page})=>{
  test.setTimeout(180000);
  const s=createGame(23);
  for(const c of s.characters){c.job='ranger';c.level=150;c.jobLevel=50;c.attributes=autoAllocationPlan(c);Object.assign(c,defaultSkills(c.job));c.hp=stats(c).hp;c.sp=stats(c).sp;}
  const key=saveKeysFor('interface-workshop-demo',1).saveKey,raw=encodeSave(s);
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key,raw});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  const open=async()=>{
    await page.locator('[data-tower-practice]:visible').click();
  };
  await open();await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  const bar=page.locator('#tower-live-controls');
  await bar.getByRole('button',{name:'Ready'}).click();
  await expect(bar).toContainText('cleared',{timeout:120000});
  await bar.getByRole('button',{name:'Next floor'}).click();
  await expect(bar).toContainText('Floor 2');
  await bar.getByRole('button',{name:'Leave Tower'}).click();
  await open();await expect(page.locator('#modal-body')).toContainText('Regular best: 1/100');
  expect(errors).toEqual([]);
});

test('restoring a save during Tower ends the old instance before replacing game state',async({page})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await page.locator('[data-tower-practice]:visible').click();
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  await expect(page.locator('#tower-live-controls')).toBeVisible();
  await page.locator('#import-file').setInputFiles({name:'restore.json',mimeType:'application/json',buffer:Buffer.from(encodeSave(createGame(91)))});
  await page.getByRole('button',{name:'Restore save',exact:true}).click();
  await expect(page.locator('#tower-live-controls')).toHaveCount(0);
  await expect(page.locator('#map-name')).not.toContainText('Vesper Basilica');
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('Tower loads authored 3D plates without creating a WebGL context for the room',async({page})=>{
  test.setTimeout(65000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:40000});
  await page.locator('[data-tower-practice]:visible').click();
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  await page.waitForFunction(()=>{
    const scene=window.__ragnaDebug.renderer.fieldArt.current;
    return scene?.towerModel?.complete&&scene.towerOpenModel?.complete;
  },null,{timeout:20000});
  const art=await page.evaluate(()=>{
    const scene=window.__ragnaDebug.renderer.fieldArt.current;
    return {closed:scene.towerModel.src,open:scene.towerOpenModel.src,hasContext:!!scene.towerGL};
  });
  expect(art.closed).toContain('vesper-closed.webp');
  expect(art.open).toContain('vesper-open.webp');
  expect(art.hasContext).toBe(false);
  await expect(page.locator('#tower-live-controls')).toBeVisible();
  expect(errors).toEqual([]);
});

test('hiding and returning to the tab pauses the same Tower instance without saving a Tower map',async({page})=>{
  test.setTimeout(65000);
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await page.locator('[data-tower-practice]:visible').click();
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  await expect(page.locator('#tower-live-controls')).toBeVisible();
  await page.waitForFunction(()=>window.__ragnaDebug.renderer.previousFrame?.state);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const controls=page.locator('#tower-live-controls');
  await expect(controls).toContainText('Floor 1');
  const hiddenTime=await page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame.state.time);
  await page.waitForTimeout(250);
  expect(await page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame.state.time)).toBe(hiddenTime);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:false,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(controls).toContainText('Floor 1');
  await controls.getByRole('button',{name:'Leave Tower'}).click();
  await expect(controls).toHaveCount(0);
  const key=saveKeysFor('interface-workshop-demo',1).saveKey;
  const snapshot=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  expect(snapshot.state.characters.every(c=>!String(c.mapId).startsWith('challenger-'))).toBeTruthy();
});

test('fallen Tower adventurers can recover at camp after leaving',async({page})=>{
  const s=createGame(351), key=saveKeysFor('interface-workshop-demo',1).saveKey;
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key,raw:encodeSave(s)});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await page.locator('[data-tower-practice]:visible').click();
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  const bar=page.locator('#tower-live-controls');
  await expect(bar).toBeVisible();
  await page.waitForFunction(()=>window.__ragnaDebug.renderer.previousFrame?.state);
  await page.evaluate(()=>{const c=window.__ragnaDebug.renderer.previousFrame.state.characters[0];c.hp=0;c.status='down';});
  await bar.getByRole('button',{name:'Leave Tower'}).click();
  const recover=page.locator('#roster [data-roster-revive="c1"]');
  await expect(recover).toHaveText('Recover at camp');
  await recover.click();
  await expect(recover).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame?.state?.characters[0].hp??0)).toBeGreaterThan(0);
});

test('Tower opens and can be left even while room textures are stalled; the camera stays fitted',async({page})=>{
  test.setTimeout(75000);
  await page.setViewportSize({width:1280,height:800});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://**',r=>r.abort());
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:40000});
  let release;
  const hold=new Promise(r=>{release=r;});
  try{
    await page.route('**/src/challenger-tower/baked/*.webp',async r=>{
      await hold;
      await r.abort().catch(()=>{});
    });
    await page.locator('[data-tower-practice]:visible').click();
    await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
    const controls=page.getByRole('region',{name:'Tower controls'});
    await expect(controls.getByRole('button',{name:'Ready',exact:true})).toBeEnabled({timeout:12000});
    await expect(page.locator('#map-transition')).toBeHidden();
    await expect(page.locator('#zoom-label')).toHaveText('Locked view');
    await expect(page.locator('#zoom-in, #zoom-out')).toHaveCount(2);
    await expect(page.locator('#zoom-in')).toBeDisabled();
    await expect(page.locator('#zoom-out')).toBeDisabled();
    const camera=()=>page.evaluate(()=>({...window.__ragnaDebug.renderer.camera}));
    const before=await camera();
    await page.locator('#battlefield').hover();
    await page.mouse.wheel(0,900);
    await page.keyboard.press('-');
    expect(await camera()).toEqual(before);
    await controls.getByRole('button',{name:'Leave Tower',exact:true}).click();
    await expect(controls).toHaveCount(0);
    await expect(page.locator('#zoom-in')).toBeEnabled();
    expect(errors).toEqual([]);
  }finally{release();}
});
