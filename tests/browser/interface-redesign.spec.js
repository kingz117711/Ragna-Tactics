import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

const publicBase=process.env.RT_REDESIGN_PUBLIC;
for(const width of [1440,1024,390,320])test(`Full redesign journeys at ${width}px`,async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width,height:width>=1000?900:844});
 const errors=[];
 page.on('pageerror',error=>{errors.push(error.message);console.log(error.stack);});
 if(!publicBase){
   await page.route('https://**',route=>route.abort());
   await page.route('**/src/sprites.js',route=>route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 }
 await page.goto((publicBase||'')+'/?hud-preview=1&hud-demo=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:45000});
 const title=page.locator('#modal-title');
 const close=async()=>{await page.locator('#modal-close').click();await expect(page.locator('#modal')).not.toBeVisible();};
 const nav=page.locator('#field-hud-nav');
 const open=async name=>{
   const b=nav.getByRole('button',{name,exact:true});
   if(await b.isVisible())await b.click();
   else{
     await nav.getByRole('button',{name:'More',exact:true}).click();
     await page.getByRole('navigation',{name:'More destinations'}).getByRole('button',{name,exact:true}).click();
   }
 };
 const local=async name=>page.locator('#modal .hud-local-tabs').getByRole('button',{name,exact:true}).click();
 const capture=async label=>{
   const overflow=await page.locator('#modal-body').evaluate(e=>e.scrollWidth-e.clientWidth);
   expect(overflow).toBeLessThan(3);
   if(process.env.RT_REDESIGN_SHOTS)await page.screenshot({path:`${process.env.RT_REDESIGN_SHOTS}/${label}-${width}.png`});
 };
 await open('World');
 await expect(title).toHaveText('World overview');
 await capture('world');
 await local('Atlas');
 await expect(title).toContainText(/Atlas/i);
 await local('Field Guide');
 await page.locator('#guide-search').fill('Poring');
 await expect(page.locator('#guide-results-count')).not.toHaveText('0 monsters');
 await local('Codex');
 await page.getByRole('button',{name:'Cards',exact:true}).last().click();
 await page.locator('#codex-index-query').fill('Poring');
 await expect(page.locator('#codex-index')).toContainText('Poring Card');
 await page.getByRole('button',{name:'Manage owned cards'}).first().click();
 await expect(title).toHaveText('Personal Bag');
 await page.getByRole('button',{name:'Album & Decks'}).click();
 await expect(title).toHaveText('Cards & album');
 await expect(page.locator('#modal-body')).toContainText(/cloud save/i);
 await close();
 await open('Party');
 await expect(title).toHaveText('Adventurers');
 await local('Pets');
 await expect(title).toHaveText('Pets & eggs');
 await expect(page.locator('[data-pet-panel]')).toHaveCount(4);
 await capture('pets');
 await close();

 await open('Camp');
 await expect(title).toHaveText('Camp merchant');
 const tile=page.locator('[data-rack-inspect]').first();
 await tile.click();
 const compare=page.getByRole('complementary',{name:'Equipment comparison'});
 await expect(compare).toContainText('Equipped by');
 await capture('merchant');
 if(width<=760){
   await compare.getByRole('button',{name:'Back to equipment'}).click();
   await expect(tile).toBeFocused();
 }
 const eligible=await page.locator('[data-rack-inspect]').all();
 for(const offer of eligible){
   await offer.click();
   if(await compare.locator('[data-shop-buy]:enabled').count())break;
   if(width<=760)await compare.getByRole('button',{name:'Back to equipment'}).click();
 }
 const buy=compare.locator('[data-shop-buy]:enabled');
 await expect(buy).toBeVisible();
 await buy.click();
 await expect(page.locator('#toast')).toContainText('added to shared storage');
 if(width<=760)await compare.getByRole('button',{name:'Back to equipment'}).click();
 await page.getByRole('button',{name:'Supplies',exact:true}).click();
 await expect(page.locator('[data-provision-row="blue_potion"]')).toBeVisible();
 await page.getByRole('button',{name:'Sell',exact:true}).click();
 await expect(page.getByRole('button',{name:'Single item',exact:true})).toHaveCount(0);
 await page.locator('[data-trade-check]:enabled').first().check();
 await page.getByRole('button',{name:'Review sale'}).click();
 await expect(page.getByRole('group',{name:'Confirm bulk sale'})).toContainText('Sell 1');
 await page.locator('[data-trade-bulk="confirm"]').click();
 await expect(page.locator('#toast')).toContainText(/Sold/);
 await local('Forge');
 await expect(title).toHaveText('Forge');
 await page.locator('#recipe-search').fill('zzzz');
 await expect(page.locator('#recipe-empty')).toBeVisible();
 await page.locator('#recipe-search').clear();
 await capture('forge');
 await page.getByRole('button',{name:'Refine',exact:true}).click();
 await expect(title).toHaveText('Forge · Refine');
 await expect(page.locator('#forge-picker-query')).toBeVisible();
 await page.getByRole('button',{name:'Enchant',exact:true}).click();
 await expect(title).toHaveText('Forge · Enchant');
 await page.locator('#forge-picker-query').fill('cotton');
 await page.locator('[data-forge-pick]').first().click();
 await expect(page.locator('.camp-forge-item-name')).toContainText('Cotton Shirt');
 await expect(page.locator('[data-forge-enchant-action]:enabled')).toHaveCount(0);
 await page.getByRole('button',{name:'Exchange',exact:true}).click();
 await expect(title).toHaveText('Forge · Exchange');
 await expect(page.getByRole('heading',{name:'Advanced ore exchange'})).toBeVisible();
 await close();
 await open('Bag');
 await expect(title).toHaveText('Personal Bag');
 const owned=page.locator('[data-bag-inspect]').first();
 if(await owned.count()){
   await owned.click();
   await expect(page.locator('#bag-item-preview')).toBeVisible();
   await capture('bag');
   if(width<=760)await page.getByRole('button',{name:'Back to bag'}).click();
 }
 await local('Supplies');
 await expect(page.locator('[data-provision-row="blue_potion"]')).toBeVisible();
 await capture('supplies');
 await local('Materials');
 await expect(title).toHaveText('Materials & relics');
 await close();
 await open('Quests');
 await expect(title).toHaveText('Bounty board');
 await page.getByRole('button',{name:'Accept hunt'}).first().click();
 await expect(page.locator('#bounty-board .redesign-bounty').first()).toContainText('Active hunt');
 await capture('bounties');
 await local('Expeditions');
 await expect(title).toHaveText('Expeditions');
 await local('MVP rewards');
 await expect(title).toHaveText('MVP rewards');
 await expect(page.locator('[data-mvp-row]')).not.toHaveCount(0);
 await close();
 await open('Guild');
 await expect(title).toHaveText('Guild');
 await expect(page.locator('#modal-body')).toContainText('Sign in to manage a player guild.');
 await close();
 expect(errors).toEqual([]);
});
