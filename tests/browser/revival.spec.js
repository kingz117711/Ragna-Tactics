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
