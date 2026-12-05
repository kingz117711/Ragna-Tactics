import { test, expect } from '@playwright/test';
import { command, createGame } from '../../src/sim.js';
import { encodeSave } from '../../src/persistence.js';

test('Camp sells genuine accessory pairs; Bag and character sheet explain and activate them', async ({page})=>{
  await page.setViewportSize({width:390,height:880});
  const game = createGame(421), c=game.characters[1];
  Object.assign(c,{job:'warlock',level:140,gear:{}});
  game.inventory.zeny=150000;
  const ring='progression_140_keenstrike_ring', pendant='progression_140_keenstrike_pendant';
  // Exercise the Bag when the matching piece occupies the pendant's usual slot.
  for(const [item,slot] of [[ring,'accessory2'],['progression_90_quickstep_ring','accessory1']]){
    expect(command(game,{type:'gear-buy',item,id:c.id})).toBeNull();
    expect(command(game,{type:'gear-equip',item,slot,ids:[c.id]})).toBeNull();
  }
  await page.addInitScript(raw=>{if(!localStorage.getItem('ragna-tactics:save:v1'))localStorage.setItem('ragna-tactics:save:v1',raw)},encodeSave(game));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.getByRole('button',{name:'Open camp merchant'}).click();
  await page.getByRole('button',{name:'Accessories',exact:true}).click();
  const shopPreview=page.locator('#rack-item-preview');
  await page.locator('[data-rack-inspect="progression_140_quickstep_ring"]').click();
  await expect(shopPreview).toContainText('Attack interval −8%');
  await page.locator('[data-rack-inspect="progression_140_spellburst_pendant"]').click();
  await expect(shopPreview).toContainText('Magic damage +13%');
  await expect(shopPreview).not.toContainText('MATK +13%');
  await expect(page.locator(`[data-rack-inspect="${ring}"]`)).toHaveCount(1);
  await page.locator(`[data-rack-inspect="${pendant}"]`).click();
  await expect(shopPreview).toContainText('Set: Exalted Keenstrike — needs Exalted Keenstrike Ring (either accessory slot)');
  await expect(shopPreview).toContainText('Basic crit chance +8% · Skill crit chance +8% · Critical damage +18%');
  await expect.poll(()=>shopPreview.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  await page.locator(`[data-shop-buy="${pendant}"]`).click();
  await page.locator('#modal [data-hub-tab="bag"]').click();
  await page.locator('[data-bag-slot-filter="accessory1"]').click();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  const uid=(await read()).inventory.gearItems.find(entry=>entry.itemId===pendant).uid;
  await page.locator(`[data-bag-inspect="${uid}"]`).click();
  await expect(page.locator('#bag-item-preview')).toContainText('Skill crit chance +8%');
  await page.locator('[data-bag-recipient]').selectOption('c2');
  await expect(page.locator('#bag-equip-status')).toContainText('Accessory I · Replaces Vanguard Quickstep Ring');
  await page.locator('[data-bag-equip-uid]').click();
  await expect.poll(async()=>Object.values((await read()).characters.find(ch=>ch.id==='c2').gear).map(entry=>entry.itemId).sort()).toEqual([ring,pendant].sort());
  expect(await page.locator('#modal-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.locator('#modal').getByRole('button',{name:'Close dialog'}).click();
  await page.locator('[data-open-sheet="c2"]').click();
  await page.locator('[data-workspace-page="gear"]').click();
  const active=page.locator('.gear-sets-drawer .gear-set.is-active');
  await expect(active).toContainText('Exalted Keenstrike');
  await expect(active).toContainText('Critical damage +18%');
  expect(errors).toEqual([]);
});
