import {test,expect} from '@playwright/test';
import {createGame,addGearToBag} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

test('GX equips a real second dagger from the Bag on a narrow screen',async({page})=>{
  await page.setViewportSize({width:1280,height:850});
  // This checks real Gear controls and persisted state, not artwork loading.
  // Avoid unrelated streamed music, but permit the actual game assets to initialize.
  await page.route('**/*',route=>route.request().resourceType()==='media'?route.abort():route.continue());
  await page.emulateMedia({reducedMotion:'reduce'});
  const s=createGame(45),c=s.characters[1];
  Object.assign(c,{job:'guillotineCross',level:150,jobLevel:60,gear:{weapon:{uid:'test-main',itemId:'armory_weapon_dagger_150',refine:0,affixes:[]}}});
  const offhand=addGearToBag(s,'armory_weapon_dagger_120');
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('[data-open-sheet="c2"]').click();
  await page.locator('[data-workspace-page="gear"]').click();
  await page.locator('#workspace-close').click();
  await page.locator('#bag-button').click();
  await page.locator('[data-bag-slot-filter="weapon"]').click();
  await page.setViewportSize({width:390,height:850});
  await page.locator(`[data-bag-inspect="${offhand.uid}"]`).click();
  await page.locator('[data-bag-recipient]').selectOption('c2');
  await page.getByRole('button',{name:'Equip off hand'}).click();
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  await expect.poll(async()=>(await save()).characters[1].gear.offhand?.uid).toBe(offhand.uid);
  expect((await save()).characters[1].gear.weapon.uid).toBe('test-main');
  await page.locator('#modal').getByRole('button',{name:'Close dialog'}).click();
  await page.setViewportSize({width:1280,height:850});
  await page.locator('[data-open-sheet="c2"]').click();
  await page.locator('[data-workspace-page="gear"]').click();
  await expect(page.locator('[data-workspace-slot="offhand"]')).toContainText('Off-hand dagger');
});
