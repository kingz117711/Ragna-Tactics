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
  for(const slot of ['armor','garment','footwear'])addGearToBag(fixture,`progression_140_guard_${slot}`);
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(fixture));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.getByRole('button',{name:'Open camp merchant'}).click();
  await expect(page.locator('[data-rack-inspect^="progression_"][data-rack-inspect$="_140"]')).toHaveCount(0);
  await expect(page.locator('#modal-body')).toContainText('Camp stock stops at Base Lv. 80');
  await page.locator('#modal [data-hub-tab="bag"]').click();
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  for (const slot of ['armor','garment','footwear']) {
    const key=`progression_140_guard_${slot}`;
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
  await expect(activeSet).toContainText('Max HP +29%');
  expect(errors).toEqual([]);
});

for(const width of [1440,390])test(`legacy set metadata is farm-only and filterable in the ${width}px Bag`,async({page})=>{
  await page.setViewportSize({width,height:900});
  const fixture=createGame(42);
  fixture.inventory.gearItems=[];fixture.inventory.gear={};
  addGearToBag(fixture,'black_leather_boots_2425');
  addGearToBag(fixture,'progression_140_strike_armor_elite');
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(fixture));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.getByRole('button',{name:'Open camp merchant'}).click();
  await page.locator('#modal [data-hub-tab="bag"]').click();
  const legacy=fixture.inventory.gearItems.find(item=>item.itemId==='black_leather_boots_2425');
  await page.locator(`[data-bag-inspect="${legacy.uid}"]`).click();
  const preview=page.locator('#bag-item-preview');
  await expect(preview).toContainText('Set grade');
  await expect(preview).toContainText('Tier 50');
  await expect(preview).toContainText('Field only · not sold at camp');
  await expect(preview).not.toContainText('Buy ');
  await page.locator('[data-bag-grade]').selectOption('set');
  await expect(page.locator('.bag-gear-card')).toHaveCount(1);
  await page.locator('[data-bag-source]').selectOption('field');
  await expect(page.locator('.bag-gear-card')).toHaveCount(1);
});
