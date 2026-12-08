import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390,320])test(`Field HUD preview at ${width}px`,async({page})=>{
 test.setTimeout(60000);
 await page.setViewportSize({width,height:width===1440?900:844});
 const state=createGame(23), [c,other]=state.characters;
 state.inventory.items.blue_potion=12;
 state.inventory.zeny=4000;
 c.tactics.spPotionAt=0;
 c.autoBattle.enabled=false;
 expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 c.sp=0;
 state.maps.meadow.monsters=[];
 await page.route('https://**',r=>r.abort());
 if(process.env.RT_HUD_STUB_ART==='1'){
   await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
     body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 }
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
 await page.goto('/?skip-login=1&hud-preview=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 const nav=page.locator('#field-hud-nav');
 const labels=await nav.locator('button:visible').evaluateAll(nodes=>nodes.map(n=>n.lastChild.textContent));
 expect(labels).toEqual(width===1440?['World','Party','Bag','Camp','Quests','Guild','Supplies','Merchant']:['World','Party','Bag','More','Supplies','Merchant']);
 for(const b of await nav.locator('button:visible').all()){
   const box=await b.boundingBox();
   expect(box.x).toBeGreaterThanOrEqual(0);
   expect(box.x+box.width).toBeLessThanOrEqual(width+1);
 }
 if(width<1000){
   await nav.getByRole('button',{name:'More'}).click();
   await expect(page.getByRole('navigation',{name:'More destinations'}).getByRole('button',{name:'Camp'})).toBeVisible();
   await page.getByRole('navigation',{name:'More destinations'}).getByRole('button',{name:'Guild'}).click();
 }else await nav.getByRole('button',{name:'Guild'}).click();
 await expect(page.locator('#modal-title')).toHaveText('Guild');
 await expect(page.getByText('Sign in to manage a player guild.')).toBeVisible();
 await page.locator('#modal-close').click();
 await expect(page.locator('#modal')).not.toBeVisible();
 await nav.getByRole('button',{name:'World'}).click();
 const worldTabs=page.getByRole('navigation',{name:'World sections'});
 await expect(worldTabs.getByRole('button',{name:'Overview'})).toHaveAttribute('aria-current','page');
 await expect(worldTabs.getByRole('button',{name:'Atlas'})).toBeVisible();
 await expect(worldTabs.getByRole('button',{name:'Pets'})).toHaveCount(0);
 await page.locator('#modal-close').click();
 await expect(page.locator('#modal')).not.toBeVisible();
 await page.locator(`#roster [data-character="${other.id}"]`).click();
 const badge=page.getByRole('button',{name:`Low SP on ${c.name}: open potion restock`});
 await expect(badge).toBeVisible();
 if(process.env.RT_HUD_SHOTS)await page.screenshot({path:`${process.env.RT_HUD_SHOTS}/hud-${width}.png`});
 await badge.click();
 const quote=page.locator('#potion-restock-form');
 await expect(page.locator('#modal-eyebrow')).toContainText(c.name);
 await expect(quote).toContainText('Pack 12 from shared stock · Buy 8 for 800 Zeny');
 await expect(quote.getByRole('button',{name:'Return & restock'})).toBeEnabled();
 if(process.env.RT_HUD_SHOTS)await page.screenshot({path:`${process.env.RT_HUD_SHOTS}/quote-${width}.png`});
 await quote.getByRole('button',{name:'Return & restock'}).click();
 await expect(quote).toContainText('Restocked.');
 await quote.getByRole('button',{name:'Resume this hunt'}).click();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
 await expect.poll(async()=>{
   const s=await saved();
   return [s.characters[0].mapId,s.characters[1].mapId,s.characters[0].supplies.blue_potion,s.inventory.zeny];
 }).toEqual(['meadow',null,20,3200]);
});

test('review link has disposable progress without changing the normal HUD',async({page})=>{
 test.setTimeout(60000);
 if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 await page.route('https://**',r=>r.abort());
 await page.goto('/?hud-preview=1&hud-demo=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.getByRole('button',{name:/Low SP on/})).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.locator('#field-hud-nav [data-hub-tab="world"]').click();
 await page.getByRole('navigation',{name:'World sections'}).getByRole('button',{name:'Field Guide'}).click();
 await expect(page.locator('#modal')).toBeVisible();
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('#world-button')).toBeVisible();
 await expect(page.locator('#field-hud-nav')).toBeHidden();
});

test('the production hostname defaults to the reviewed toolbar without entering preview',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'webdriver',{get:()=>false}));
 await page.route('https://**',route=>route.abort());
 // Keep every request local. Supply the canonical hostname just to the layout decision.
 await page.route('**/src/app.js',route=>{
   const original=readFileSync(new URL('../../src/app.js',import.meta.url),'utf8');
   const body=original.replace('isProductionPagesHost(location.hostname)',"isProductionPagesHost('ragna-t.pages.dev')");
   expect(body).not.toBe(original);
   return route.fulfill({contentType:'text/javascript',body});
 });
 await page.goto('/');
 await expect(page.locator('html')).toHaveAttribute('data-hud-preview','true');
 await expect(page.locator('#login-screen')).toBeVisible();
 await expect(page.locator('#field-hud-nav .hud-shop-cluster button')).toHaveText(['Supplies','Merchant']);
 await page.goto('/?hud-preview=0');
 await expect(page.locator('#login-screen')).toBeVisible();
 await expect(page.locator('html')).not.toHaveAttribute('data-hud-preview','true');
});
