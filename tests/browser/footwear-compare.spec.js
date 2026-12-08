import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createGame,addGearToBag} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390])test(`Fleet boots show movement, not ASPD, in the gear comparison at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('https://**',r=>r.abort());
 await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
  body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 const s=createGame(65),c=s.characters[0];Object.assign(c,{level:150});
 const item=addGearToBag(s,'progression_140_ranged_footwear',[{id:'fleet_footwear',value:9}]);
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator('#roster [data-character="c1"]').first().click({button:'right'});
 await page.locator('[data-workspace-page="gear"]').click();
 await page.locator('[data-gear-bag-mode="all"]').click();
 await page.locator('#workspace-gear-query').fill('Farstrider Boots');
 await page.locator('[data-gear-group*="progression_140_ranged_footwear"]').click();
 await page.locator(`[data-gear-roll="${item.uid}"]`).click();
 const compare=page.getByRole('region',{name:'Compare selected equipment'});
 await expect(compare).toContainText('Footwear walk speed +50%');
 await compare.getByText('Compare item details').click();
 await expect(compare).toContainText('Fleet +9% walk speed');
 await expect(compare).toContainText('Walk speed +45%');
});
