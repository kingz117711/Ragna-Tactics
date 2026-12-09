import {test,expect} from '@playwright/test';
import {addGearToBag,createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

test('merchant omits late gear and earned armor equips from the Bag on mobile',async({page})=>{
  await page.setViewportSize({width:390,height:880});
  const fixture=createGame(41);
  Object.assign(fixture.characters[1],{job:'royalGuard',level:140,name:'Lyra'});
  fixture.inventory.zeny=100000;
  fixture.inventory.gearItems=[];
  fixture.inventory.gear={};
  for(const slot of ['armor','garment','footwear'])addGearToBag(fixture,`armory_set_140_guard_${slot}`);
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(fixture));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.getByRole('button',{name:'Open camp merchant'}).click();
  await expect(page.locator('[data-rack-inspect^="armory_set_"][data-rack-inspect$="_140_guard_armor"]')).toHaveCount(0);
  await expect(page.locator('#modal-body')).toContainText('Camp stock stops at Base Lv. 80');
  await page.locator('#modal [data-hub-tab="bag"]').click();
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  for (const slot of ['armor','garment','footwear']) {
    const key=`armory_set_140_guard_${slot}`;
    const item=(await save()).inventory.gearItems.find(item=>item.itemId===key);
    await page.locator(`[data-bag-inspect="${item.uid}"]`).click();
    await expect(page.locator('#bag-item-preview')).toContainText('Set: Exalted Stoneward');
    await page.locator('[data-bag-recipient]').selectOption('c2');
    await page.locator('[data-bag-equip-uid]').click();
    await expect.poll(async()=>(await save()).characters.find(c=>c.id==='c2').gear[slot]?.itemId).toBe(key);
  }
  expect((await save()).inventory.zeny).toBe(100000);
  expect(await page.locator('#modal-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.locator('#modal').getByRole('button',{name:'Close dialog'}).click();
  await page.locator('[data-open-sheet="c2"]').click();
  await page.locator('[data-workspace-page="gear"]').click();
  const activeSet=page.locator('.gear-sets-drawer .gear-set.is-active');
  await expect(activeSet).toContainText('Exalted Stoneward');
  await expect(activeSet).toContainText('Max HP +10%');
  expect(errors).toEqual([]);
});
