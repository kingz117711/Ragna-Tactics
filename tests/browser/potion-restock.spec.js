import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390])test(`Restock from Field Supplies at ${width}px`,async({page})=>{
 test.setTimeout(60000);
 await page.setViewportSize({width,height:844});
 const s=createGame(23),c=s.characters[0];
 s.inventory.items.blue_potion=12;s.inventory.zeny=4000;
 expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 c.order='hold';c.autoBattle.enabled=false;c.tactics.potionAt=0;c.tactics.spPotionAt=0;
 s.maps.meadow.monsters=[];
 const fixture=encodeSave(s,Date.now());
 await page.addInitScript(raw=>{
   if(!localStorage.getItem('ragna-tactics:save:v1')||sessionStorage.getItem('restock-test-reset')){
     const fixture=JSON.parse(raw);
     fixture.savedAt=Date.now();
     localStorage.setItem('ragna-tactics:save:v1',JSON.stringify(fixture));
     sessionStorage.removeItem('restock-test-reset');
   }
 },fixture);
 await page.route('**/workers.dev/**',r=>r.abort());
 if(process.env.RT_RESTOCK_STUB_ART==='1'){
   // A thin checkout can exercise the real UI and simulation without the art pack.
   await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
     body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 }
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator('#roster [data-character="c1"]').click();
 const locate=page.locator('#individual-orders [data-world-character="c1"]');
 if(await locate.isVisible())await locate.click();
 const open=async()=>{
   await page.locator('#orders-supplies').click();
   await page.getByRole('button',{name:'Restock potions',exact:true}).click();
   await page.locator('[name=potion0]').selectOption('');
   await page.locator('[name=target1]').fill('24');
 };
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
 await open();
 const overlay=page.locator('#item-restock-dialog');
 for(const id of ['windstep','quickstrike','fire_converter','water_converter','wind_converter','earth_converter'])
   await expect(overlay.locator(`[data-restock-choice][data-item="${id}"]`)).toBeVisible();
 const slots=overlay.locator('[data-restock-slot]');
 const boundsBySlot=await slots.evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,scroll:n.scrollWidth,client:n.clientWidth};}));
 for(const slot of boundsBySlot) expect(slot.scroll).toBeLessThanOrEqual(slot.client+1);
 for(let i=1;i<boundsBySlot.length;i++) {
   expect(Math.abs(boundsBySlot[i].x-boundsBySlot[0].x)).toBeLessThan(2);
   expect(boundsBySlot[i].y).toBeGreaterThan(boundsBySlot[i-1].y);
 }
 expect(boundsBySlot[2].height).toBeLessThan(100);
 expect((await overlay.locator('[name=target1]').boundingBox()).width).toBeGreaterThanOrEqual(40);
 // Icon choices update the same real inputs used by the transactional quote.
 await overlay.getByRole('button',{name:'Orange Potion',exact:true}).click();
 await expect(overlay.locator('[name=potion0]')).toHaveValue('orange_potion');
 await overlay.locator('[data-restock-choice="0"][data-item=""]').click();
 await expect(overlay.locator('[name=potion0]')).toHaveValue('');
 const bounds=await overlay.boundingBox();
 expect(bounds.x).toBeGreaterThanOrEqual(0);
 expect(bounds.x+bounds.width).toBeLessThanOrEqual(width);
 await expect(page.getByText(/Pack 12 from shared stock · Buy 12 for 1,200 Zeny/)).toBeVisible();
 if(process.env.RT_CAMP_SHOTS)await overlay.screenshot({path:`${process.env.RT_CAMP_SHOTS}/restock-${width}.png`});
 await page.getByRole('button',{name:'Close',exact:true}).last().click();
 await expect(page.locator('#item-restock-dialog')).not.toBeVisible();
 expect((await saved()).inventory.zeny).toBe(4000);
 await page.locator('#orders-supply-form').getByRole('button',{name:'Close',exact:true}).click();
 await open();
 await page.getByRole('button',{name:'Return & restock',exact:true}).click();
 await expect(page.getByRole('button',{name:'Returning to camp…'})).toBeDisabled();
 await expect.poll(async()=>{
   const v=await saved();return [v.characters[0].mapId,v.characters[0].supplies?.blue_potion,v.inventory.zeny];
 }).toEqual([null,24,2800]);
 await expect(page.getByText('Restocked.',{exact:true})).toBeVisible();
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 const v=await saved();expect([v.characters[0].supplies.blue_potion,v.inventory.zeny]).toEqual([24,2800]);
 if(width===390){
   // Start a new disposable run to cancel after authorizing the retreat.
   await page.evaluate(()=>sessionStorage.setItem('restock-test-reset','1'));
   await page.reload({waitUntil:'domcontentloaded'});
   await expect(page.locator('#loading')).toBeHidden({timeout:30000});
   await page.locator('#roster [data-character="c1"]').click();
   if(await locate.isVisible())await locate.click();
   await open();
   await page.getByRole('button',{name:'Return & restock',exact:true}).click();
   await page.getByRole('button',{name:'Cancel purchase',exact:true}).click();
   await expect.poll(async()=>(await saved()).characters[0].mapId).toBeNull();
   const unchanged=await saved();
   expect([unchanged.characters[0].supplies?.blue_potion??0,unchanged.inventory.items.blue_potion,unchanged.inventory.zeny]).toEqual([0,12,4000]);
 }
});
