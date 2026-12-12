import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const width of [1440,390])test('an invalid old hairstyle no longer erases the equipped GX halo at '+width,async({page})=>{
 test.setTimeout(70_000);
 const state=createGame(193);
 const c=state.characters[0];
 Object.assign(c,{job:'guillotineCross',sex:'m',appearance:{hairStyle:999,hairDye:0,accessories:{Head:'halo',Back:'wings'}}});
 await page.setViewportSize({width,height:900});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:encodeSave(state)});
 await page.goto('/?skip-login=1&tavern-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30_000});
 await page.locator('#field-hud-nav [data-action="open-tavern"]').click();
 await page.locator('[data-tavern-wardrobe]').click();
 const m=page.getByRole('dialog',{name:'Wardrobe'});
 await expect(m.locator('[data-look-name]')).toContainText('Guillotine Cross');
 await expect(m.getByRole('button',{name:'Angel halo',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(m.getByRole('button',{name:'Apply look',exact:true})).toBeEnabled();
});
