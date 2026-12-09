import {test,expect} from '@playwright/test';
import {addGearToBag,command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';
import {gearStatDeltaMarkup} from '../../src/gear-stat-deltas.js';

for(const width of [1440,390])test('Bag previews main and off hand as distinct legal equips at '+width,async({page})=>{
 test.setTimeout(40000);
 const s=createGame(420), c=s.characters[0], weapon='armory_weapon_dagger_150';
 Object.assign(c,{job:'guillotineCross',level:150,jobLevel:70,attributes:{str:70,agi:65,dex:55,luk:60}});
 addGearToBag(s,weapon);
 const primary=s.inventory.gearItems.find(i=>i.itemId===weapon);
 primary.refine=17;
 expect(command(s,{type:'gear-equip',item:weapon,uid:primary.uid,slot:'weapon',ids:[c.id]})).toBeNull();
 addGearToBag(s,'knife');
 const secondary=s.inventory.gearItems.find(i=>i.itemId==='knife');
 const expected=Object.fromEntries(['weapon','offhand'].map(slot=>{
  const copy=structuredClone(s);
  expect(command(copy,{type:'gear-equip',item:'knife',uid:secondary.uid,slot,ids:[c.id]})).toBeNull();
  return [slot,gearStatDeltaMarkup(stats(c),stats(copy.characters[0]))];
 }));
 expect(expected.weapon).not.toEqual(expected.offhand);
 await page.setViewportSize({width,height:900});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await page.locator('#field-hud-nav').getByRole('button',{name:'Bag',exact:true}).click();
 await page.locator('[data-bag-slot-filter="weapon"]').click();
 await page.locator(`[data-bag-inspect="${secondary.uid}"]`).click();
 await page.locator('[data-bag-recipient]').selectOption(c.id);
 for(const slot of ['weapon','offhand']){
  const preview=page.locator(`[data-bag-gear-preview="${slot}"]`);
  await expect(preview).toBeVisible();
  expect(await preview.locator('.gear-delta').innerHTML()).toBe(expected[slot]);
 }
 await page.getByRole('button',{name:'Equip off hand',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0].gear.offhand?.itemId)).toBe('knife');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0].gear.weapon?.itemId)).toBe(weapon);
});
