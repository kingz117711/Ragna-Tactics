import { test, expect } from '@playwright/test';
import { addGearToBag, command, createGame } from '../../src/sim.js';
import { encodeSave } from '../../src/persistence.js';

for(const width of [1440,390])test('Bag preview shows actual set changes before equipping at '+width, async ({page})=>{
  test.setTimeout(35000);
  await page.setViewportSize({width,height:880});
  await page.route('https://**',r=>r.abort());
  const game = createGame(421), c=game.characters[1];
  Object.assign(c,{job:'warlock',level:140,gear:{}});
  game.inventory.zeny=150000;
  const ring='progression_140_keenstrike_ring', pendant='progression_140_keenstrike_pendant';
  // Exercise the Bag when the matching piece occupies the pendant's usual slot.
  for(const [item,slot] of [[ring,'accessory2'],['progression_90_quickstep_ring','accessory1']]){
    expect(addGearToBag(game,item)).toBeTruthy();
    expect(command(game,{type:'gear-equip',item,slot,ids:[c.id]})).toBeNull();
  }
  expect(addGearToBag(game,pendant)).toBeTruthy();
  await page.addInitScript(raw=>{if(!localStorage.getItem('ragna-tactics:save:v1'))localStorage.setItem('ragna-tactics:save:v1',raw)},encodeSave(game));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1&hud-preview=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#field-hud-nav').getByRole('button',{name:'Bag',exact:true}).click();
  await page.locator('[data-bag-slot-filter="accessory1"]').click();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  const uid=(await read()).inventory.gearItems.find(entry=>entry.itemId===pendant).uid;
  await page.locator(`[data-bag-inspect="${uid}"]`).click();
  await expect(page.locator('#bag-item-preview')).toContainText('Skill crit chance +8%');
  await page.locator('[data-bag-recipient]').selectOption('c2');
  await expect(page.locator('#bag-equip-status')).toContainText('Accessory I · Replaces Vanguard Quickstep Ring');
  const deltas=page.locator('#bag-item-preview .gear-delta');
  await expect(deltas).toContainText('Skill crit chance +8%');
  await expect(deltas).toContainText('Crit damage +18%');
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
