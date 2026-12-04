import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

test.use({viewport:{width:1440,height:1000},actionTimeout:6500});
test('a player can read the Battle Priest guide without switching builds',async ({page})=>{
  const state=createGame(),c=state.characters[0];
  Object.assign(c,{level:115,jobLevel:49,job:'archBishop',skills:{judex:5,duple_light:3},buildId:'ab-exorcist',activeSkills:['judex'],activeSkill:'judex'});
  const key='ragna-tactics:save:v1';
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key,raw:encodeSave(state)});
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c1"]').first().click({button:'right'});
  await page.locator('[data-workspace-page="skills"]').click();
  await page.setViewportSize({width:390,height:844});
  const drawer=page.locator('.skill-tree-drawer');
  await drawer.locator('summary').first().click();
  const card=drawer.locator('[data-build="ab-duple"]').locator('..');
  const guide=card.locator('.build-guide-details');
  await guide.locator('summary').click();
  await expect(guide).toHaveAttribute('open','');
  await expect(guide).toContainText('Mace, not a ranged weapon');
  await expect(guide).toContainText('Starter training order');
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.characters[0].buildId,key)).toBe('ab-exorcist');
});
