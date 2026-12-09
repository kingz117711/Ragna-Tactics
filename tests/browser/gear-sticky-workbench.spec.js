import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const width of [390,1440])test('Gear search and comparison stay visible while scrolling copies at '+width+'px',async({page})=>{
 test.setTimeout(60000);
 const s=createGame(22),[c]=s.characters;
 Object.assign(c,{job:'thief',level:45,jobLevel:40});
 s.inventory.gearItems=Array.from({length:110},(_,i)=>({uid:'copy-'+i,itemId:'knife',refine:i%7,affixes:[],cards:[]}));
 s.inventory.gear={knife:110};
 await page.setViewportSize({width,height:width===390?844:950});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(({raw,key})=>localStorage.setItem(key,raw),{raw:encodeSave(s),key:SAVE_KEY});
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await page.locator(width===390?'#open-sheet-btn':'[data-open-sheet="c1"]').click();
 await page.locator('[data-workspace-page="gear"]').click();
 const shelf=page.getByRole('region',{name:'Equipment workbench'}), scroll=page.locator('#workspace-content');
 await shelf.locator('[data-gear-group="knife@weapon"]').click();
 await expect(shelf.locator('.gear-workbench-roll')).toHaveCount(16);
 for(const offset of [201,478]){
  await scroll.evaluate((el,offset)=>{
   const row=el.querySelector('.gear-workbench-searchbar');
   const y=row.getBoundingClientRect().top-el.getBoundingClientRect().top+el.scrollTop;
   el.scrollTop=Math.min(y+offset,el.scrollHeight-el.clientHeight);
  },offset);
  const layout=await scroll.evaluate(el=>{
   const viewport=el.getBoundingClientRect(), search=el.querySelector('#workspace-gear-query').getBoundingClientRect();
   const equip=el.querySelector('[data-workspace-equip]').getBoundingClientRect();
   return {searchVisible:search.top>=viewport.top&&search.bottom<viewport.bottom,
    comparisonsVisible:equip.top>=search.bottom&&equip.bottom<viewport.bottom,
    withinDrawer:search.left>=viewport.left&&equip.right<=viewport.right,
    equipmentRowsBelow:viewport.bottom-equip.bottom>80};
  });
  expect(layout).toEqual({searchVisible:true,comparisonsVisible:true,withinDrawer:true,equipmentRowsBelow:true});
 }
 await shelf.getByRole('searchbox',{name:'Search gear'}).fill('impossible item name');
 await expect(shelf.getByRole('status')).toContainText('0 matching');
 await expect(shelf.getByRole('searchbox',{name:'Search gear'})).toBeFocused();
});
