import {test,expect} from '@playwright/test';
import {createGame,stats,autoAllocationPlan} from '../../src/sim.js';
import {defaultSkills} from '../../src/data.js';
import {encodeSave,saveKeysFor} from '../../src/persistence.js';

test('weekly tower uses the main game field, real characters, and returns them safely',async({page})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await page.locator('#field-hud-nav').getByRole('button',{name:'Quests',exact:true}).click();
  await page.locator('#modal').getByRole('button',{name:'Expeditions',exact:true}).click();
  await page.getByRole('button',{name:'Choose Tower party'}).click();
  expect(await page.locator('[data-tower-character]:checked').count()).toBeGreaterThan(0);
  await page.locator('#tower-mode').selectOption('endless');
  await expect(page.locator('#tower-mode-progress')).toContainText('Infinite best: 0');
  await page.locator('#tower-mode').selectOption('regular');
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  await expect(page.locator('#tower-live-controls')).toContainText('Floor 1');
  await expect(page.locator('#map-name')).toContainText('Vesper Basilica');
  await expect(page.locator('#tower-practice-frame')).toHaveCount(0);
  await page.locator('#tower-live-controls').getByRole('button',{name:'Ready'}).click();
  await expect(page.locator('#tower-live-controls')).toContainText('combat',{timeout:30000});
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
  await page.locator('#field-hud-nav').getByRole('button',{name:'Quests',exact:true}).click();
  await page.locator('#modal').getByRole('button',{name:'Expeditions',exact:true}).click();
  await page.getByRole('button',{name:'Choose Tower party'}).click();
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
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await page.locator('#field-hud-nav').getByRole('button',{name:'More',exact:true}).click();
  await page.getByRole('navigation',{name:'More destinations'}).getByRole('button',{name:'Quests',exact:true}).click();
  await page.locator('#modal').getByRole('button',{name:'Expeditions',exact:true}).click();
  await page.getByRole('button',{name:'Choose Tower party'}).click();
  await page.locator('#tower-mode').selectOption('endless');
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  await expect(page.locator('#tower-live-controls')).toContainText('Infinite Tower');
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
    await page.locator('#field-hud-nav').getByRole('button',{name:'Quests',exact:true}).click();
    await page.locator('#modal').getByRole('button',{name:'Expeditions',exact:true}).click();
    await page.getByRole('button',{name:'Choose Tower party'}).click();
  };
  await open();await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  const bar=page.locator('#tower-live-controls');
  await bar.getByRole('button',{name:'Ready'}).click();
  await expect(bar).toContainText('cleared',{timeout:120000});
  await bar.getByRole('button',{name:'Next floor'}).click();
  await expect(bar).toContainText('Floor 2');
  await bar.getByRole('button',{name:'Leave Tower'}).click();
  await open();await expect(page.locator('#modal-body')).toContainText('Weekly best: 1/100');
  expect(errors).toEqual([]);
});

test('restoring a save during Tower ends the old instance before replacing game state',async({page})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await page.locator('#field-hud-nav').getByRole('button',{name:'Quests',exact:true}).click();
  await page.locator('#modal').getByRole('button',{name:'Expeditions',exact:true}).click();
  await page.getByRole('button',{name:'Choose Tower party'}).click();
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  await expect(page.locator('#tower-live-controls')).toBeVisible();
  await page.locator('#import-file').setInputFiles({name:'restore.json',mimeType:'application/json',buffer:Buffer.from(encodeSave(createGame(91)))});
  await page.getByRole('button',{name:'Restore save',exact:true}).click();
  await expect(page.locator('#tower-live-controls')).toHaveCount(0);
  await expect(page.locator('#map-name')).not.toContainText('Vesper Basilica');
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('native Tower animates its 3D chamber and survives graphics context loss',async({page})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await page.locator('#field-hud-nav').getByRole('button',{name:'Quests',exact:true}).click();
  await page.locator('#modal').getByRole('button',{name:'Expeditions',exact:true}).click();
  await page.getByRole('button',{name:'Choose Tower party'}).click();
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  await page.waitForFunction(()=>window.__ragnaDebug.renderer.fieldArt.current?.towerModel,null,{timeout:90000});
  await page.waitForFunction(()=>window.__ragnaDebug.renderer.fieldArt.current?.towerNextFrame>0,null,{timeout:90000});
  await page.evaluate(()=>{
    const scene=window.__ragnaDebug.renderer.fieldArt.current;
    scene.towerGL.dispose();scene.towerNextFrame=0;
  });
  await page.waitForFunction(()=>Boolean(window.__ragnaDebug.renderer.fieldArt.current?.towerModelError),null,{timeout:30000});
  await expect(page.locator('#tower-live-controls')).toBeVisible();
  expect(errors).toEqual([]);
});
