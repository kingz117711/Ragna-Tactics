import {test,expect} from '@playwright/test';
for (const width of [1440,390]) test('Tavern fit notice appears before applying only for looks with missing assets at '+width,async({page})=>{
 await page.setViewportSize({width,height:844});
 await page.route('**/tavern-fit-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'}));
 await page.goto('/tavern-fit-fixture');
 await page.evaluate(async()=>{
   const {wardrobeMarkup,mountWardrobe}=await import('/src/wardrobe-ui.js');
   const {unfittedTavernAppearance}=await import('/src/tavern.js');
   const {JOBS}=await import('/src/data.js');
   const appearance={hairStyle:42,hairDye:18,accessories:{Head:'classicHat'}};
   const characters=[
     {id:'a',job:'assassinCross',name:'Aren',sex:'m',hp:100,appearance},
     {id:'b',job:'assassin',name:'Lyra',sex:'m',hp:100,appearance},
   ];
   document.querySelector('main').innerHTML=wardrobeMarkup(characters);
   mountWardrobe(document.querySelector('#camp-wardrobe'),{
     characters,preferred:'a',nativeFor:job=>JOBS[job].native,jobName:job=>job,tavernLimit:unfittedTavernAppearance,
     // Exercise the real wardrobe selects, button and note without decoding art.
     sprites:{hero(){},wardrobeLayer:async()=>({})},onApply:(id,look)=>{window.saved={id,look};return true;},
   });
 });
 const note=page.locator('[data-tavern-fit-note]'),button=page.getByRole('button',{name:'Apply look'});
 await expect(note).toBeVisible();
 await expect(note).toContainText('Custom hair, Classic hat');
 await expect(button).toBeEnabled();
 await button.click();
 await expect(page.locator('[data-look-status]')).toHaveText('Look saved for Aren.');
 expect(await page.evaluate(()=>saved)).toMatchObject({id:'a',look:{hairStyle:42,hairDye:18,accessories:{Head:'classicHat'}}});
 await page.getByRole('combobox',{name:'Adventurer'}).selectOption('b');
 await expect(note).toBeHidden();
});
