import {test,expect} from '@playwright/test';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for (const width of [1440,390]) test(`Orders supply controls at ${width}px`,async ({page})=>{
  test.setTimeout(120000);
  await page.setViewportSize({width,height:900});
  const s=createGame(923), c=s.characters[0],ids=[c.id];
  expect(command(s,{type:'deploy',ids,mapId:'meadow'})).toBeNull();
  s.inventory.items.blue_potion=9;
  if (process.env.ORDERS_UTILITY==='1') {
    c.supplies={blue_potion:4};
    s.inventory.supplyStock={fire_converter:2,windstep:2,quickstrike:1};
  }
  c.autoBattle={...c.autoBattle,enabled:false};
  c.order='hold';
  const fixture=encodeSave(s,Date.now());
  await page.addInitScript(raw=>{if(!localStorage.getItem('ragna-tactics:save:v1'))localStorage.setItem('ragna-tactics:save:v1',raw);},fixture);
  await page.route('**/workers.dev/**',r=>r.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.locator(`#roster [data-character="${c.id}"]`).click();
  const locate = page.locator(`#individual-orders [data-world-character="${c.id}"]`);
  if (await locate.isVisible()) await locate.click();
  await expect(page.locator('#orders-supplies')).toBeVisible();
  expect(await page.evaluate(()=>{
    const btn=document.getElementById('orders-supplies');
    const a=btn.getBoundingClientRect(), b=btn.previousElementSibling.getBoundingClientRect();
    return a.left>=b.right && a.right<=window.innerWidth;
  })).toBe(true);
  await page.locator('#orders-supplies').click();
  const hp=page.locator('#orders-hp-threshold'), sp=page.locator('#orders-sp-threshold');
  await expect(hp).toBeVisible();
  const record=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  if (process.env.ORDERS_UTILITY==='1'){
    await expect(page.locator('[data-orders-utility]')).toBeVisible();
    await page.getByRole('button',{name:'Use Fire Converter',exact:true}).click();
    await expect.poll(async()=>(await record()).inventory.supplyStock.fire_converter).toBe(1);
    await expect(page.getByRole('button',{name:'Use Fire Converter',exact:true})).toBeDisabled();
    await page.getByRole('button',{name:'Use Movement Speed Potion',exact:true}).click();
    await expect.poll(async()=>(await record()).inventory.supplyStock.windstep).toBe(1);
    await page.getByRole('button',{name:'Use Attack Speed Potion',exact:true}).click();
    await expect.poll(async()=>(await record()).inventory.supplyStock.quickstrike ?? 0).toBe(0);
  } else await expect(page.getByText(/Shared Blue Potions · 9 available/)).toBeVisible();
  await hp.fill('70');
  await sp.fill('25');
  if (process.env.ORDERS_UTILITY==='1'){
    await page.locator('#orders-hp-priority').selectOption('white_potion');
    await page.locator('#orders-sp-priority').selectOption('blue_potion');
  }
  await page.getByRole('button',{name:'Save Auto Potions',exact:true}).click();
  await expect.poll(async()=>{
    const {characters}=await record();
    return [characters[0].tactics.potionAt,characters[0].tactics.spPotionAt,characters[1].tactics.spPotionAt];
  }).toEqual([.7,.25,0]);
  if(process.env.ORDERS_UTILITY==='1'){
    const saved=await record();
    expect(saved.characters[0].potionPriority).toEqual({hp:'white_potion',sp:'blue_potion'});
    expect(saved.characters[1].potionPriority).toBeUndefined();
  }
  await expect(page.locator('#modal')).not.toBeVisible();
  expect(errors).toEqual([]);
});
