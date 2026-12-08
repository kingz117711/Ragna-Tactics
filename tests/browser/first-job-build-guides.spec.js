import {readFileSync} from 'node:fs';
import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const [width,job,build,expected] of [
  [1440,'knight','knight-lancer','Second-job skills need 5 trained Swordsman ranks. Existing ranks count'],
  [390,'knight','knight-lancer','Second-job skills need 5 trained Swordsman ranks. Existing ranks count'],
  [1440,'mage','mage-bolts','Train now'],
  [390,'mage','mage-bolts','Train now'],
])test('the actual character Skill page shows its '+job+' build guide at '+width,async({page})=>{
  test.setTimeout(55_000);
  await page.setViewportSize({width,height:width===390?844:950});
  await page.emulateMedia({reducedMotion:'reduce'});
  // Real UI, with nonessential textures stubbed to keep browser memory small.
  await page.route(/\.(?:png|webp|jpg|avif)(?:\?|$)/i,route=>route.fulfill({contentType:'image/png',
    body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')}));
  if(process.env.RT_RESTOCK_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
    body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
  const s=createGame(111),c=s.characters[0];
  Object.assign(c,{job,level:150,jobLevel:job==='mage'?40:50,buildId:job==='mage'?build:null,skills:{},activeSkill:null,activeSkills:[]});
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(s)});
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.evaluate(()=>{window.__ragnaDebug.renderer.draw=()=>{};});
  await expect(page.locator(`#roster [data-character="${c.id}"]`)).toHaveAttribute("aria-pressed","true");
  await page.locator('#open-sheet-btn').click();
  await page.locator('[data-workspace-page="skills"]').click();
  const pane=page.locator('#workspace-content');
  await pane.getByText('Class Dependency Tree & Build Presets',{exact:true}).press('Enter');
  const card=pane.locator(`.build-guide-card:has([data-build="${build}"])`);
  await card.getByText('Player build guide',{exact:true}).press('Enter');
  await expect(card.locator('.build-guide-details')).toHaveAttribute('open','');
  await expect(card.locator('.build-guide-details')).toContainText(expected);
  if(job==='mage'){
    const now=card.getByRole('region',{name:'Train now'});
    await expect(now).toBeVisible();
    const displayed=await now.locator('ol li').allTextContents();
    const spent=displayed.reduce((n,row)=>{const [,from,to]=row.match(/Lv\. (\d+) → (\d+)/);return n+Number(to)-Number(from);},0);
    expect(spent).toBeGreaterThan(0);
    await expect(now).toContainText('Use '+spent+' of ');
  }
  const priorities=card.locator('details').filter({has:page.getByText('Long-term skill priorities (not a spending plan)',{exact:true})}).last();
  await priorities.locator('summary').click();
  await expect(priorities.locator('ol li').first()).toBeVisible();
  expect(await priorities.locator('ol li').count()).toBeGreaterThan(3);
});
