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
   await page.route('**/map-music.json',route=>route.fulfill({json:{version:1,
     tracks:[{id:12,title:'Streamside',url:'/assets/bgm/tracks/12-test.mp3'},{id:19,title:'Underground',url:'/assets/bgm/tracks/19-test.mp3'}],
     maps:{prt_fild08:12}}}));
   await page.route('**/assets/bgm/tracks/*-test.mp3',route=>route.fulfill({
     contentType:'audio/mpeg',body:readFileSync(new URL('./fixtures/bgm-test-tone.mp3',import.meta.url))
   }));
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
 const geometry=()=>page.locator('#modal').evaluate(el=>{
   const rect=n=>{const {x,y,width,height}=n.getBoundingClientRect();return [x,y,width,height].map(Math.round);};
   return {shell:rect(el),tabs:rect(el.querySelector('.hud-local-tabs')),body:rect(el.querySelector('#modal-body'))};
 });
 const close=async()=>{await page.locator('#modal-close').click();await expect(page.locator('#modal')).not.toBeVisible();};
 const nav=page.locator('#field-hud-nav');
 for(const text of ['Supplies','Merchant','Tavern']){
   const shortcut=nav.getByRole('button',{name:text,exact:true});
   await expect(shortcut).toBeVisible();
   const b=await shortcut.boundingBox();
   expect(b.height).toBe(width<=680?24:26);
   expect(b.x+b.width).toBeLessThanOrEqual(width+1);
 }
 const main=nav.getByRole('group',{name:'Main tabs'});
 const shops=nav.getByRole('group',{name:'Shop and supplies'});
 await expect(main.getByRole('button',{name:'Supplies',exact:true})).toHaveCount(0);
 await expect(main.getByRole('button',{name:'Merchant',exact:true})).toHaveCount(0);
 const mainBox=await main.boundingBox(),shopBox=await shops.boundingBox();
 if(width>350){
   expect(shopBox.x).toBeGreaterThan(mainBox.x+mainBox.width);
   expect(Math.abs(mainBox.y-shopBox.y)).toBeLessThanOrEqual(1);
 }
 if(width>=1360){
   expect((await page.locator('.topbar').boundingBox()).height).toBe(46);
   expect((await nav.boundingBox()).width).toBeLessThan(600);
   for(const desktopWidth of [1440,1363,1280,1191]){
     await page.setViewportSize({width:desktopWidth,height:900});
     const left=await page.locator('.topbar .brand-cluster').boundingBox();
     const right=await page.locator('.topbar .top-resources').boundingBox();
     const main=await nav.getByRole('group',{name:'Main tabs'}).boundingBox();
     const shop=await nav.getByRole('group',{name:'Shop and supplies'}).boundingBox();
     expect(main.x,`brand at ${desktopWidth}px`).toBeGreaterThanOrEqual(left.x+left.width);
     expect(shop.x+shop.width,`resources at ${desktopWidth}px`).toBeLessThanOrEqual(right.x);
   }
   await page.setViewportSize({width,height:900});
 }
 const dock=page.locator('.topbar #map-music');
 await dock.getByRole('button',{name:'Music player',exact:true}).click();
 const songs=dock.getByRole('combobox',{name:'Choose a song'});
 await expect(songs).toBeEnabled();
 const nextSong=await songs.evaluate(el=>Array.from(el.options).find(opt=>opt.value&&opt.value!==el.value)?.value);
 expect(nextSong).toBeTruthy();
 await songs.selectOption(nextSong);
 await expect(dock.locator('[data-bgm-title]')).toHaveText(await songs.locator('option:checked').textContent());
 await expect(dock).toHaveAttribute('data-playing','true');
 const musicBounds=await dock.locator('[data-bgm-panel]').boundingBox();
 expect(musicBounds.x).toBeGreaterThanOrEqual(0);
 expect(musicBounds.x+musicBounds.width).toBeLessThanOrEqual(width+1);
 if(process.env.RT_REDESIGN_SHOTS)await page.screenshot({path:`${process.env.RT_REDESIGN_SHOTS}/music-${width}.png`});
 await dock.getByRole('button',{name:'Close music player'}).click();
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
   await page.locator('#modal').evaluate(async e=>{await Promise.all([e,...e.querySelectorAll('#modal-body')].flatMap(n=>n.getAnimations()).map(animation=>animation.finished.catch(()=>{})));});
   const panel=await page.locator('#modal').boundingBox();
   expect(panel.x).toBeGreaterThanOrEqual(0);
   expect(panel.x+panel.width).toBeLessThanOrEqual(width+1);
   const overflow=await page.locator('#modal-body').evaluate(e=>e.scrollWidth-e.clientWidth);
   expect(overflow).toBeLessThan(3);
   if(process.env.RT_REDESIGN_SHOTS)await page.screenshot({path:`${process.env.RT_REDESIGN_SHOTS}/${label}-${width}.png`});
 };
 if(process.env.RT_REDESIGN_SHOTS)await page.screenshot({path:`${process.env.RT_REDESIGN_SHOTS}/top-menu-${width}.png`,clip:{x:0,y:0,width,height:130}});
 await open('World');
 await expect(title).toHaveText('World overview');
 await expect(page.locator('#modal')).not.toContainText('EXPEDITION WATCH');
 await expect(nav.locator('i')).toHaveCount(0);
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
 await expect(page.locator('.codex-index-entry').filter({has:page.getByText('Poring Card',{exact:true})})).toContainText('South Prontera');
 await expect(page.locator('#codex-index')).not.toContainText(/not discovered|not for sale/i);
 await page.locator('[data-codex-index-group=all]').click();
 await page.locator('#codex-index-query').fill('Oridecon');
 await expect(page.locator('.codex-index-entry').filter({has:page.getByText('Oridecon',{exact:true})})).toContainText('Nogg Caldera 2F');
 await page.locator('#codex-index-query').fill('Poring Card');

 await page.getByRole('button',{name:'Manage owned cards'}).first().click();
 await expect(title).toHaveText('Cards');
 const cardsBounds=await geometry();
 await page.getByRole('button',{name:'Album & Decks'}).click();
 await expect(title).toHaveText('Cards & album');
 expect(await geometry()).toEqual(cardsBounds);
 await expect(page.locator('#modal-body')).toContainText(/cloud save/i);
 await close();
 await open('Party');
 await expect(title).toHaveText('Roster');
 await expect(page.locator('[data-guild-logo]')).toHaveCount(0);
 await local('Pets');
 await expect(title).toHaveText('Pets & eggs');
 await expect(page.locator('[data-pet-panel]')).toHaveCount(4);
 await capture('pets');
 await close();

 await open('Merchant');
 await expect(title).toHaveText('Camp merchant');
 await local('Enchant');
 await page.locator('#forge-picker-query').fill('knife');
 await page.locator('[data-forge-pick]').first().click();
 await expect(page.locator('.enchant-desk')).toHaveAttribute('data-pending-roll','true');
 await expect(page.getByText('Example comparison.',{exact:false})).toBeVisible();
 await expect(page.locator('[data-forge-enchant-action="accept"]')).toBeDisabled();
 await capture('enchant-comparison');
 await local('Merchant');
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
 await page.getByRole('navigation',{name:'Buy categories'}).getByRole('button',{name:'Supplies',exact:true}).click();
 await expect(page.locator('[data-provision-row="blue_potion"]')).toBeVisible();
 await page.getByRole('button',{name:'Sell',exact:true}).click();
 await expect(page.getByRole('button',{name:'Single item',exact:true})).toHaveCount(0);
 await page.locator('[data-trade-check]:enabled').first().check();
 await page.getByRole('button',{name:'Review sale'}).click();
 await expect(page.getByRole('group',{name:'Confirm bulk sale'})).toContainText('Sell 1');
 await page.locator('[data-trade-bulk="confirm"]').click();
 await expect(page.locator('#toast')).toContainText(/Sold/);
 const campBounds=await geometry();
 await local('Insignias');
 await expect(title).toHaveText('Insignias');
 expect(await geometry()).toEqual(campBounds);
 await page.locator('#recipe-search').fill('zzzz');
 await expect(page.locator('#recipe-empty')).toBeVisible();
 await page.locator('#recipe-search').clear();
 await capture('forge');
 await local('Refine');
 await expect(title).toHaveText('Refine');
 expect(await geometry()).toEqual(campBounds);
 await capture('refine');
 await expect(page.locator('#forge-picker-query')).toBeVisible();
 await local('Enchant');
 await expect(title).toHaveText('Enchant');
 expect(await geometry()).toEqual(campBounds);
 await page.locator('#forge-picker-query').fill('knife');
 await page.locator('[data-forge-pick]').first().click();
 await expect(page.locator('.affix-compare')).toBeVisible();
 await capture('enchant');
 await page.locator('#forge-picker-query').fill('cotton');
 await page.locator('[data-forge-pick]').first().click();
 await expect(page.locator('.camp-forge-item-name')).toContainText('Cotton Shirt');
 await expect(page.locator('[data-forge-enchant-action]:enabled')).toHaveCount(0);
 await local('Exchange');
 await expect(title).toHaveText('Exchange');
 expect(await geometry()).toEqual(campBounds);
 await capture('exchange');
 await expect(page.getByRole('heading',{name:'Advanced ore exchange'})).toBeVisible();
 await close();
 await open('Supplies');
 await expect(title).toHaveText('Travel supplies');
 await expect(nav.locator('[data-hub-tab=supplies]')).toHaveAttribute('aria-current','page');
 await page.getByRole('button',{name:'Open supply counter'}).click();
 await expect(title).toHaveText('Camp merchant');
 await expect(page.locator('[data-provision-shop=blue_potion]')).toBeVisible();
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
 const suppliesBounds=await geometry();
 const frameStyle=()=>page.locator('#modal').evaluate(el=>{const s=getComputedStyle(el);return [s.backgroundColor,s.backdropFilter,s.opacity];});
 const style=await frameStyle();
 expect(style[0]).not.toBe('rgba(0, 0, 0, 0)');
 expect(style[1]).toContain('blur');
 await page.evaluate(()=>{
   Object.defineProperty(document,'hidden',{configurable:true,value:true});
   window.dispatchEvent(new Event('blur'));document.dispatchEvent(new Event('visibilitychange'));
 });
 expect(await frameStyle()).toEqual(style);
 await page.evaluate(()=>{
   delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));
 });
 expect(await frameStyle()).toEqual(style);
 const blue=page.locator('[data-provision-row="blue_potion"] [data-open-restock]');
 await blue.click();
 const popup=page.getByRole('dialog',{name:'Restock Blue Potion'});
 await expect(popup).toBeVisible();
 const panel=await popup.boundingBox();
 expect(panel.x).toBeGreaterThanOrEqual(10);
 expect(panel.x+panel.width).toBeLessThanOrEqual(width-10);
 expect(panel.y).toBeGreaterThanOrEqual(10);
 if(process.env.RT_REDESIGN_SHOTS)await page.screenshot({path:`${process.env.RT_REDESIGN_SHOTS}/restock-${width}.png`});
 await expect(popup.locator('select')).toHaveCount(0);
 const target=popup.getByRole('spinbutton',{name:'Carry target'});
 await expect(target).toHaveAttribute('max','500');
 await target.fill('501');
 await expect(popup.locator('button[type=submit]')).toBeDisabled();
 await target.fill('500');
 await expect(popup.locator('[data-restock-summary]')).toContainText('500 / 500');
 await popup.getByRole('button',{name:'Close',exact:true}).click();
 await expect(blue).toBeFocused();
 await expect(title).toHaveText('Travel supplies');
 expect(await geometry()).toEqual(suppliesBounds);
 await page.locator('[data-provision-row="red_potion"] [data-open-restock]').click();
 await expect(page.getByRole('dialog',{name:'Restock Red Potion'})).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(page.locator('#item-restock-dialog')).toBeHidden();
 await blue.click();
 await target.fill('20');
 await expect(popup.locator('.restock-total')).toContainText('800 Zeny');
 await expect(popup.locator('.restock-amounts dd')).toHaveText(['12','8','20 / 500']);
 await popup.getByRole('button',{name:'Return & restock'}).click();
 await expect(popup).toContainText('Restocked.');
 await popup.getByRole('button',{name:'Close',exact:true}).click();
 await expect(page.locator('[data-provision-row="blue_potion"]')).toContainText('20 / 500 carried');
 await expect(title).toHaveText('Travel supplies');
 const boostRow=page.locator('[data-provision-row="windstep"]');
 await boostRow.locator('[data-open-restock]').click();
 const boost=page.getByRole('dialog',{name:'Restock Movement Speed Potion'});
 await expect(boost.getByRole('spinbutton',{name:'Carry target'})).toHaveAttribute('max','50');
 await boost.getByRole('spinbutton',{name:'Carry target'}).fill('2');
 await expect(boost.locator('.restock-total')).toContainText('1,300 Zeny');
 await boost.getByRole('button',{name:'Restock',exact:true}).click();
 await expect(boost.getByRole('status')).toContainText('Restocked.');
 await boost.getByRole('button',{name:'Close',exact:true}).click();
 await expect(boostRow).toContainText('2 / 50 carried');
 await expect(boostRow.getByRole('button',{name:'Use',exact:true})).toBeDisabled();
 const converter=page.locator('[data-provision-row="fire_converter"] [data-open-restock]');
 await converter.click();
 await expect(page.getByRole('dialog',{name:'Restock Fire Converter'}).getByRole('spinbutton')).toHaveAttribute('max','100');
 await page.keyboard.press('Escape');
 await expect(converter).toBeFocused();
 await local('Materials');
 await expect(title).toHaveText('Materials & relics');
 expect(await geometry()).toEqual(suppliesBounds);
 await local('Equipment');
 expect(await geometry()).toEqual(suppliesBounds);
 await close();
 await open('Quests');
 await expect(title).toHaveText('Bounty board');
 await page.getByRole('button',{name:'Accept hunt'}).first().click();
 await expect(page.locator('#bounty-board .redesign-bounty').first()).toContainText('Active hunt');
 await capture('bounties');
 const questBounds=await geometry();
 await local('Expeditions');
 await expect(title).toHaveText('Expeditions');
 expect(await geometry()).toEqual(questBounds);
 await local('MVP rewards');
 await expect(title).toHaveText('MVP rewards');
 expect(await geometry()).toEqual(questBounds);
 await expect(page.locator('[data-mvp-row]')).not.toHaveCount(0);
 await close();
 await open('Guild');
 await expect(title).toHaveText('Guild');
 await expect(page.locator('#modal-body')).toContainText('Sign in to manage a player guild.');
 await close();
 await nav.getByRole('button',{name:'Tavern',exact:true}).click();
 await expect(page.locator('#tavern-map')).toBeVisible();
 await expect(page.locator('#tavern-map iframe')).toHaveAttribute('src',/tavern-.*map-v1/);
 await expect(page.locator('#tavern-map').getByRole('button',{name:'Wardrobe'})).toBeVisible();
 await page.locator('#tavern-map').getByRole('button',{name:/return|back to field/i}).click();
 await expect(page.locator('#tavern-map')).toBeHidden();
 await expect(nav.getByRole('button',{name:'Tavern',exact:true})).toBeFocused();
 expect(errors).toEqual([]);
});
