import { test, expect } from '@playwright/test';
import { createGame, command, tick } from '../../src/sim.js';
import { encodeSave } from '../../src/persistence.js';

test('native fallen sprite can be selected and revived with the party control', async ({page}) => {
  const state=createGame();
  command(state,{type:'deploy',ids:['c1'],mapId:'meadow'});
  state.maps.meadow.monsters=[];
  state.characters[0].hp=0; tick(state);
  const start={x:state.characters[0].x,y:state.characters[0].y};
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.sprites.assets.has('fallen-0-m'))).toBe(true);
  await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.hits.some(h=>h.id==='c1'&&h.hero))).toBe(true);
  const hit=await page.evaluate(()=>window.__ragnaDebug.renderer.hits.find(h=>h.id==='c1'));
  const box=await page.locator('#battlefield').boundingBox();
  await page.mouse.click(box.x+hit.x,box.y+hit.y);
  await expect(page.locator('#roster [data-character="c1"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('[data-command-tab="party"]').click();
  await page.locator('[data-action="revive"]').click();
  await expect(page.locator('#roster [data-character="c1"]')).not.toContainText('Defeated');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0]);
  expect(saved.hp).toBeGreaterThan(0); expect(saved.mapId).toBe('meadow');
  expect({x:saved.x,y:saved.y}).toEqual(start);
  expect(errors).toEqual([]);
});

test('mobile roster offers a timed recall and then free camp recovery', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  const state=createGame();
  assertReady(command(state,{type:'deploy',ids:['c1'],mapId:'meadow'}));
  state.maps.meadow.monsters=[];
  state.characters[0].hp=0; tick(state);
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect(page.locator('#field-recovery')).toContainText('Adventurer down');
  const trigger=page.locator('#roster [data-open-recovery="c1"]');
  await expect(trigger).toBeVisible();
  await trigger.click();
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Recovery for Aren');
  await expect(page.getByRole('button',{name:/Revive here/})).toBeVisible();
  await page.getByRole('button',{name:/Recall to camp/}).click();
  await expect(page.getByRole('dialog')).toContainText('Returning to camp');
  await expect(page.getByRole('button',{name:/Recover at camp · Free/})).toBeVisible({timeout:8000});
  await page.getByRole('button',{name:/Recover at camp · Free/}).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(trigger).toBeHidden();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0]);
  expect(saved.mapId).toBeNull();
  expect(saved.hp).toBeGreaterThan(0);
});

test('visible field Recovery casts a targeted teammate Resurrection',async ({page})=>{
  const state=createGame(), priest=state.characters[0], ally=state.characters[1];
  Object.assign(priest,{job:'priest',jobLevel:10,skills:{heal:1,resurrection:1},activeSkills:['heal'],activeSkill:'heal'});
  priest.tactics.autoSkill=false; priest.sp=60;
  assertReady(command(state,{type:'party',ids:['c1','c2']}));
  assertReady(command(state,{type:'deploy',ids:['c1'],mapId:'meadow'}));
  state.maps.meadow.monsters=[];
  Object.assign(ally,{x:priest.x,y:priest.y,hp:0,status:'down'});
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#field-recovery [data-open-recovery="c2"]').click();
  await page.getByRole('button',{name:/Resurrect with Aren · 40 SP/}).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters);
  expect(saved[1].hp).toBeGreaterThan(0);
  expect(saved[1].mapId).toBe('meadow');
  expect(saved[0].resurrectionReadyAt).toBeGreaterThan(40);
});

function assertReady(error) { expect(error).toBeNull(); }
