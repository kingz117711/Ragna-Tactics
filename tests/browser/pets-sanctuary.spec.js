import { expect,test } from '@playwright/test';
import { createGame } from '../../src/sim.js';
import { encodeSave } from '../../src/persistence.js';

for(const viewport of [{width:1440,height:950},{width:390,height:844}]) test(`pet sanctuary previews normal actions at ${viewport.width}px`,async({page},info)=>{
  await page.setViewportSize(viewport);
  const state=createGame();
  state.characters[0].pet={uid:'p90',species:'poring',grade:'rare'};
  state.inventory.eggs.common=2;
  state.inventory.pets=['fabre','willow','scorpion','peco'].map((species,i)=>({uid:'p'+(101+i),species,grade:'common'}));
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#pets-button').click();
  const app=page.locator('.pet-sanctuary');
  await expect(app.locator('.sanctuary-hero')).toContainText('1 of 2 adventurers bonded');
  await expect(app.getByRole('region',{name:'Bonded companions'})).toContainText('Rare Poring');
  await page.screenshot({path:info.outputPath('companions.png')});

  await app.getByRole('button',{name:'Kennel',exact:true}).focus();
  await page.keyboard.press('Enter');
  await expect(app.getByRole('button',{name:'Kennel',exact:true})).toBeFocused();
  await app.getByRole('button',{name:'Willow Common'}).click();
  const selected=app.getByRole('article',{name:'Selected companion'});
  await expect(selected).toContainText('Common Willow');
  await expect(selected).toContainText('returns safely to the kennel');
  await app.getByLabel('Filter by grade').selectOption('rare');
  await expect(app).toContainText('No companions match this grade');
  await app.getByLabel('Filter by grade').selectOption('all');
  await expect(app).toContainText('Common Willow');
  await page.screenshot({path:info.outputPath('kennel.png')});

  await app.getByRole('button',{name:'Incubator',exact:true}).click();
  await expect(app.getByRole('list',{name:'Common egg hatch odds'})).toContainText('80%');
  await expect(app.getByRole('list',{name:'Legendary egg hatch odds'})).toContainText('50%');
  await app.getByRole('button',{name:'Hatch 1 Common egg'}).click();
  await expect(app.locator('.sanctuary-hero')).toContainText('1 egg');

  await app.getByRole('button',{name:'Fusion',exact:true}).click();
  await expect(app.getByRole('button',{name:'Fuse 3 Common pets'})).toBeHidden();
  await app.getByText('Review companions').first().click();
  await expect(app.locator('.sanctuary-fusion-detail ol').first()).toHaveText('FabreWillowScorpion');
  await app.getByRole('button',{name:'Fuse 3 Common pets'}).click();
  await expect(app.locator('.sanctuary-hero')).toContainText('3 in kennel');
  await expect(app.getByRole('button',{name:'Fuse 3 Common pets'})).toHaveCount(0);
  expect(await app.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});
