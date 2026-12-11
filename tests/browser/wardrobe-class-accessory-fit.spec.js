import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';
for(const width of [1440,390])test('GX and Ranger choose, save and display a fitted accessory at '+width,async({page},info)=>{
 test.setTimeout(100_000);
 await page.setViewportSize({width,height:900});
 const s=createGame(123);
 s.characters[0].job='guillotineCross';s.characters[0].name='GX audit';s.characters[0].sex='m';
 s.characters[1].job='ranger';s.characters[1].name='Ranger audit';s.characters[1].sex='f';
 await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(s)});
 await page.goto('/?skip-login=1&tavern-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:35_000});
 await page.locator('#field-hud-nav [data-action="open-tavern"]').click();
 await page.locator('[data-tavern-wardrobe]').click();
 const m=page.getByRole('dialog',{name:'Wardrobe'});
 const opts=m.locator('.wardrobe-options');
 const a=m.locator('[data-look-apply]');
 await expect(opts.getByRole('button',{name:'Head',exact:true})).toBeVisible();
 const halo=opts.getByRole('button',{name:'Angel halo',exact:true});
 await halo.click();await expect(a).toBeEnabled();await a.click();
 await expect(m.locator('[data-look-status]')).toContainText('Look saved');
 await m.screenshot({path:info.outputPath('gx-options.png'),animations:'disabled'});
 await m.getByLabel('Adventurer').selectOption({index:1});
 await expect(m.locator('[data-look-name]')).toContainText('Ranger');
 await expect(opts.locator('[data-wardrobe-slot]:visible')).toHaveCount(3);
 const face=opts.getByRole('button',{name:'Face',exact:true});await face.click();
 const glasses=opts.getByRole('button',{name:'Glasses',exact:true});await glasses.click();
 await expect(a).toBeEnabled();await a.click();
 await expect(m.locator('[data-look-status]')).toContainText('Look saved');
 await m.screenshot({path:info.outputPath('ranger-options.png'),animations:'disabled'});
 await m.getByRole('button',{name:'Cancel',exact:true}).click();
 const tavern=page.locator('#tavern-map iframe').contentFrame();
 await expect.poll(()=>tavern.locator('body').evaluate(()=>{
  const api=globalThis.tavernNativeLook;
  if(!api)return false;
  // Compare real painted Tavern canvases in both body models and eight views;
  // a successful label by itself cannot hide a skipped accessory layer.
  const capture=r=>[r.tile.width,r.tile.height,...r.tile.getContext('2d').getImageData(30,10,90,95).data];
  for(const sex of ['m','f'])for(const motion of ['idle','walk','sit'])for(let d=0;d<8;d++){
   const key='ranger:'+sex, noop=()=>{};
   const before=api.frame(key,{id:'audit-base',accessories:[]},motion,d,0,noop);
   if(!before)return false;
   const a=capture(before);
   const after=api.frame(key,{id:'audit-worn',accessories:['halo','glasses','flower']},motion,d,0,noop);
   if(!after||after.pieces.length!==3)return false;
   const b=capture(after);
   if(a.length===b.length&&!a.some((v,i)=>v!==b[i]))return false;
  }
  return true;
 }),{timeout:25_000}).toBe(true);
});
