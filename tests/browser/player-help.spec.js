import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createGame } from '../../src/sim.js';
import { encodeSave, SAVE_KEY } from '../../src/persistence.js';

test.use({hasTouch:true});
for(const width of [390,1440]) test('player handbook opens only through navigation at '+width,async({page})=>{
  const origin=new URL(test.info().project.use.baseURL).origin;
  await page.setViewportSize({width,height:width===390?844:950});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(/\.(?:png|webp|jpg|avif)$/i.test(url.pathname))return route.fulfill({contentType:'image/png',
      body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')});
    return route.continue();
  });
  if(process.env.RT_HANDBOOK_STUB_ART==='1'){
    // A source-only checkout can still use the real dialog and navigation.
    await page.route('**/src/sprites.js',route=>route.fulfill({contentType:'text/javascript',
      body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
  }
  const fixture=createGame(88);
  await page.addInitScript(({key,raw})=>{localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:encodeSave(fixture)});
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:22000});
  await page.evaluate(()=>{window.__ragnaDebug.renderer.draw=()=>{};});
  const dialog=page.locator('#modal');
  await expect(dialog).toBeHidden();
  const opener=page.locator(width===390?'#settings-button':'#guide-button');
  const open=async locator=>width===390?locator.tap():locator.click();
  await open(opener);
  await open(dialog.getByRole('button',{name:'Start Here',exact:true}));
  await expect(dialog).toHaveAccessibleName('Start Here');
  const tabs=dialog.getByRole('navigation',{name:'Hub sections'});
  await expect(tabs.getByRole('button',{name:'Start Here'})).toHaveAttribute('aria-current','page');
  const first=dialog.locator('.player-help details').first();
  await expect(first).toHaveAttribute('open','');
  await expect(first).toContainText('Novice Job Lv. 10');
  const body=dialog.locator('#modal-body');
  expect(await body.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
  const refine=dialog.locator('details').filter({hasText:'Gear and Refining'});
  await open(refine.locator('summary'));
  await expect(refine).toHaveAttribute('open','');
  await expect(refine).toContainText('+10, +14 or +17');
  const field=dialog.locator('details').filter({hasText:'Pick a field and fight MVPs'});
  await open(field.locator('summary'));
  await expect(field).toContainText('3.5%');
  await expect(field).toContainText('Raccoon Leaf');
  await expect(field).toContainText('Soul Rupture');
  await expect(field).toContainText('Crucible Ring party tip');
  const saves=dialog.locator('details').filter({hasText:'Save and switch devices'});
  await open(saves.locator('summary'));
  await expect(saves).toContainText('Leave game');
  await expect(dialog.getByRole('button',{name:'Close dialog'})).toBeInViewport();
  await open(tabs.getByRole('button',{name:'World Atlas'}));
  await expect(dialog).not.toHaveAccessibleName('Start Here');
  await dialog.locator('#atlas-search').fill('raccoon leaf');
  await expect(dialog.locator('[data-route-specialty="forest-bamboo"]')).toContainText('Elder Hollow');
  await open(tabs.getByRole('button',{name:'Field Guide'}));
  await dialog.locator('#guide-search').fill('raccoon leaf');
  await expect(dialog.locator('[data-guide-route="forest-bamboo"]')).toContainText('Smokie');
  await open(dialog.getByRole('button',{name:'Gear progression & farming routes',exact:true}));
  const progression=dialog.locator('[data-help-progression]');
  await expect(progression).toHaveAttribute('open','');
  await expect(progression.locator('summary')).toBeFocused();
  await expect(progression).toContainText('Base Lv. 80');
  await expect(progression).toContainText('Equip at Lv. 90');
  await expect(progression).toContainText('Equip at Lv. 115');
  await expect(progression).toContainText('Equip at Lv. 140');
  await expect(progression).toContainText('burning through SP potions');
  expect(await body.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
  await open(progression.getByRole('button',{name:'Open Camp Merchant'}));
  await expect(dialog.getByRole('navigation',{name:'Hub sections'}).getByRole('button',{name:'Merchant'})).toHaveAttribute('aria-current','page');
  await open(dialog.getByRole('button',{name:'Close dialog'}));
  await open(opener);
  if(width===390)await open(dialog.getByRole('button',{name:'Start Here',exact:true}));
  await open(dialog.getByRole('navigation',{name:'Hub sections'}).getByRole('button',{name:'Field Guide',exact:true}));
  await open(dialog.getByRole('button',{name:'Gear progression & farming routes',exact:true}));
  await open(progression.getByRole('button',{name:'View Kiel Highland Plateau',exact:false}));
  await expect(page.locator('#map-name')).toHaveText('Kiel Highland Plateau');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});
