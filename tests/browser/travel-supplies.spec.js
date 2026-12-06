import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390])test(`buy and pack shared supplies at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:844});
  const s=createGame(17);s.inventory.zeny=150000;
  await page.addInitScript(raw=>{if(!localStorage.getItem('ragna-tactics:save:v1'))localStorage.setItem('ragna-tactics:save:v1',raw);},encodeSave(s));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  if(width===390) await page.getByRole('button',{name:'Open camp merchant'}).click();
  else await page.locator('[data-action="merchant"]').click();
  const orange=page.locator('[data-provision-row="orange_potion"]');
  const nativeIcons=page.locator('[data-provision-row] img[src^="/assets/provision-icons/"]');
  await expect(nativeIcons).toHaveCount(10);
  const loaded=await nativeIcons.evaluateAll(async nodes=>{
    const icons=await Promise.all(nodes.map(async node=>{
      const image=new Image(); image.src=node.src; await image.decode();
      return [image.naturalWidth,image.naturalHeight];
    }));
    return icons;
  });
  expect(loaded).toEqual(Array.from({length:10},()=>[24,24]));
  await orange.getByRole('spinbutton').fill('100');
  await orange.getByRole('button',{name:'Buy'}).click();
  await expect(orange).toContainText('100 in shared stock');
  await page.getByRole('button',{name:'Manage travel supply'}).click();
  await expect(orange).toContainText('0 carried · 100 shared');
  await orange.getByRole('spinbutton').fill('90');
  await orange.getByRole('button',{name:'Pack'}).click();
  await expect(orange).toContainText('90 carried · 10 shared');
  await expect(page.getByRole('heading',{name:/100 \/ 100 carried/})).toBeVisible();
  await expect(orange.getByRole('button',{name:'Pack'})).toBeDisabled();
  await orange.getByRole('spinbutton').fill('30');
  await orange.getByRole('button',{name:'Return'}).click();
  await expect(orange).toContainText('60 carried · 40 shared');
  await page.reload();
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  if(width===390) await page.getByRole('button',{name:'Open camp merchant'}).click();
  else await page.locator('[data-action="merchant"]').click();
  await expect(orange).toContainText('40 in shared stock');
  expect(errors).toEqual([]);
});
