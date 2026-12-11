import {test,expect} from '@playwright/test';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

test('Field Supplies auto-use activates speed and elemental boosts from shared stock',async({page})=>{
  test.setTimeout(90000);
  const s=createGame(923),c=s.characters[0];
  expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
  s.maps.meadow.monsters=[];
  s.inventory.supplyStock={windstep:2,quickstrike:2,fire_converter:2};
  c.autoBattle.enabled=false; c.order='hold';
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s,Date.now()));
  await page.route('**/workers.dev/**',route=>route.abort());
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await page.locator('#roster [data-character="c1"]').click();
  const locate=page.locator('#individual-orders [data-world-character="c1"]');
  if(await locate.isVisible())await locate.click();
  await page.locator('#orders-supplies').click();
  for(const [id,name] of [['windstep','Movement Speed Potion'],['quickstrike','Attack Speed Potion'],['fire_converter','Fire Converter']]){
    const button=page.locator(`[data-orders-auto="${id}"]`);
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed','true');
    await expect(page.locator(`[data-orders-utility-item="${id}"] small`)).toContainText('Active', {timeout:10000});
  }
  await page.getByRole('button',{name:'Save Auto Potions',exact:true}).click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  expect(saved.characters[0].autoSupply).toEqual({move:'windstep',haste:'quickstrike',weapon:'fire_converter'});
  for(const id of ['windstep','quickstrike','fire_converter'])expect(saved.inventory.supplyStock[id]).toBe(1);
  expect(saved.characters[0].supplyBuffs.weapon.item).toBe('fire_converter');
});
