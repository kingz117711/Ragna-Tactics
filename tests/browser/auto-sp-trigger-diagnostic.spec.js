import {test,expect} from '@playwright/test';
import {createGame,command,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';
import {setCarriedSupply} from '../../src/travel-supplies.js';
for (const width of [1440,390]) test('saving Auto SP 50% consumes carried not shared stock at '+width,async ({page})=>{
 const s=createGame(923),[c]=s.characters;
 Object.assign(c,{job:'archer',level:20,jobLevel:13,skills:{double_strafe:3},activeSkills:['double_strafe'],activeSkill:'double_strafe'});
 expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 s.inventory.items.blue_potion=40;setCarriedSupply(c,'blue_potion',120,{expanded:true});
 Object.assign(c,{sp:4,hp:stats(c).hp,order:'hold',autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,retreatAt:0,spPotionAt:0}});
 await page.setViewportSize({width,height:900});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s,Date.now()));
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await page.locator('#roster [data-character="c1"]').click();
 const locate=page.locator('#individual-orders [data-world-character="c1"]');
 if(await locate.isVisible())await locate.click();
 await page.locator('#orders-supplies').click();
 await expect(page.locator('#orders-sp-threshold')).toHaveValue('0');
 await expect(page.getByText(/carried potion can also help cast a ready attack/)).toBeVisible();
 await expect(page.getByText(/Carried SP Potions · 120 carried/)).toBeVisible();
 await page.locator('#orders-sp-threshold').fill('50');
 await page.locator('#orders-sp-priority').selectOption('blue_potion');
 await page.getByRole('button',{name:'Save Auto Potions',exact:true}).click();
 const record=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
 await expect.poll(async()=>(await record()).characters[0].tactics.spPotionAt).toBe(.5);
 // The settings write precedes the next simulation frame. Reopen the live
 // supplies panel rather than polling the one-minute autosave checkpoint.
 await expect.poll(async()=>{
  await page.locator('#orders-supplies').click();
  const text=await page.getByText(/Carried SP Potions/).textContent();
  await page.getByRole('button',{name:'Close',exact:true}).last().click();
  return Number(/(\d+) carried/.exec(text)?.[1]);
 }).toBeLessThan(120);
 expect((await record()).inventory.items.blue_potion).toBe(40);
});
