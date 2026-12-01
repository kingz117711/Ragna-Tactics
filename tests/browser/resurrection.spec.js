import { test, expect } from '@playwright/test';
import { createGame, command, stats } from '../../src/sim.js';
import { encodeSave } from '../../src/persistence.js';

test('Acolyte can learn Resurrection with its native icon and automatic-use explanation', async ({page}) => {
  const s=createGame(), c=s.characters[0];
  Object.assign(c,{job:'acolyte',jobLevel:10,skills:{heal:1},activeSkill:'heal',activeSkills:['heal']});
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c1"]').click({button:'right'});
  await page.locator('[data-workspace-page="skills"]').click();
  const row=page.locator('.skill-row[data-skill="resurrection"]');
  await expect(row).toContainText('Automatically revive');
  await expect(row.locator('img')).toHaveAttribute('src','/assets/skill-icons/all_resurrection.png');
  await row.locator('[data-workspace-learn="resurrection"]').click();
  await expect(row).toContainText('R1/1');
  await expect(page.locator('.combo-planner').first()).toContainText('even without a combo slot');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0]);
  expect(saved.skills.resurrection).toBe(1); expect(errors).toEqual([]);
});

test('learned Resurrection automatically raises a fallen party member on the field', async ({page}) => {
  const s=createGame(), [healer,ally]=s.characters;
  Object.assign(healer,{job:'acolyte',jobLevel:10,skills:{heal:1,resurrection:1},activeSkill:'heal',activeSkills:['heal']});
  command(s,{type:'party',ids:['c1','c2']}); command(s,{type:'deploy',ids:['c1'],mapId:'meadow'});
  s.maps.meadow.monsters=[]; healer.sp=stats(healer).sp;
  ally.x=healer.x; ally.y=healer.y; ally.hp=0; ally.status='down';
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect(page.locator('#roster [data-character="c2"]')).not.toContainText('Defeated',{timeout:10000});
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  expect(saved.characters[1].hp).toBeGreaterThan(0);
  expect(saved.characters[0].resurrectionReadyAt).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
