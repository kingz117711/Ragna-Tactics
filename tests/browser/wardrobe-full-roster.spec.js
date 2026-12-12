import {readFileSync} from 'node:fs';
import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';
import {JOBS,jobIsSelectable} from '../../src/data.js';
import exact from '../../src/wardrobe-fit-transfers.json' with {type:'json'};
import fits from '../../src/wardrobe-roster-fits.json' with {type:'json'};

test('full roster renders original accessories on both native bodies and checks mobile UI',async({page},info)=>{
 test.setTimeout(180_000);
 await page.setViewportSize({width:390,height:840});
 await page.emulateMedia({reducedMotion:'reduce'});
 const state=createGame(573);
 Object.assign(state.characters[0],{job:'sorcerer',sex:'m',name:'Audit Sorcerer'});
 Object.assign(state.characters[1],{job:'starEmperor',sex:'f',name:'Audit Star Emperor'});
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:encodeSave(state)});
 expect(readFileSync(new URL('../../public/_headers',import.meta.url),'utf8')).toMatch(/native-shared-\*\s+Access-Control-Allow-Origin: \*/);
 await page.route(/\/assets\/tavern-37ce29448945\/native-shared-[a-f0-9]{20}\.webp$/,async route=>{
  const response=await route.fetch();
  await route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':'*'}});
 });
 await page.goto('/?skip-login=1&tavern-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:45_000});
 await page.locator('#field-hud-nav [data-action="open-tavern"]').click();
 await page.locator('[data-tavern-wardrobe]').click();
 const dialog=page.getByRole('dialog',{name:'Wardrobe'}), canvas=dialog.getByRole('img',{name:'Live character appearance preview'});
 const png=()=>canvas.evaluate(c=>c.toDataURL());
 for(let i=0;i<2;i++){
  await dialog.getByLabel('Adventurer').selectOption({index:i});
  const options=dialog.locator('.wardrobe-options');
  for(const [slot,count] of [['Head',29],['Face',23],['Mouth',23],['Back',27]]){
   await options.getByRole('button',{name:slot,exact:true}).click();
   await expect(options.locator('[data-piece-grid] button')).toHaveCount(count);
  }
  const apply=dialog.getByRole('button',{name:'Apply look'});
  await expect(apply).toBeEnabled({timeout:20_000});
  const paint=()=>canvas.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await paint();
  const initial=await png();
  await options.getByRole('button',{name:'Dragon Wing',exact:true}).click();
  await expect(apply).toBeEnabled({timeout:20_000});
  await paint();
  expect(await png()!==initial,'The chosen Back sprite must change the rendered preview').toBe(true);
  await apply.click();
  await expect(dialog.locator('[data-look-status]')).toContainText('Look saved');
  await dialog.screenshot({path:info.outputPath(`fitting-${i}.png`)});
 }
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
 const iframe=page.locator('#tavern-map iframe').contentFrame();
 const keys=Object.entries(JOBS).filter(([k])=>jobIsSelectable(k)).flatMap(([k,v])=>['m','f'].map(s=>[
  k+':'+s, v.native<13?'classic':(exact.jobs.includes(v.native)||fits.calibrated.includes(v.native))?'restored':'established'
 ]));
 // Wait only for known local assets, using the actual sandboxed Tavern renderer.
 const report=await iframe.locator('body').evaluate(async (_,actors)=>{
  const api=globalThis.tavernNativeLook, failures=[], pieces=['dragonWing','fireRedGiant','babyGloomUnderneath','auraOfTornado'];
  for(let start=0;start<actors.length;start+=8){
   const block=actors.slice(start,start+8);
   await Promise.all(block.map(async ([key,group])=>{
    const tracks=group==='classic'?['mechanicWings','blackThunder']:pieces;
    const isolation=group==='classic'?['mechanicWings']:pieces;
    const blank=(group==='classic');
    const style=(name,accessories)=>({id:key+name,accessories,hairStyle:2,hairDye:0});
    const ready=(unit,mode,d,elapsed)=>api.frame(key,unit,mode,d,elapsed,()=>{},120);
    const wait=async (...args)=>{
     for(let i=0;i<100;i++){const result=ready(...args);if(result)return result;await new Promise(r=>setTimeout(r,60));}
     return null;
    };
    for(const [mode,d] of [['idle',0],['walk',2],['sit',4]]){
     const base=blank?null:await wait(style('bare',[]),mode,d,0);
     const before=base?.tile.toDataURL();
     for(let i=0;i<100;i++){
      const worn=ready(style('costume',tracks),mode,d,0);
      if(worn&&worn.pieces.length===tracks.length&&(blank||(before&&worn.tile.toDataURL()!==before)))break;
      if(i===99)failures.push(key+':'+mode);
      else await new Promise(r=>setTimeout(r,40));
     }
     if(!blank&&mode==='idle')for(const name of isolation){
      const layer=await wait(style(name,[name]),mode,d,0);
      if(!layer||!layer.pieces.includes(name)||layer.tile.toDataURL()===before)failures.push(key+':'+name+':pixels');
     }
    }
    const lightning=await wait(style('timed',['blackThunder']),'idle',0,0);
    if(!lightning||lightning.pieces.length!==1)failures.push(key+':blackThunder');
   }));
  }
  return {count:actors.length,failures};
 },keys);
 expect(report.count).toBe(114);
 expect(report.failures).toEqual([]);
});

test('Tavern receives and draws repaired accessories from actual saved classic and transcendent looks',async({page})=>{
 test.setTimeout(70_000);
 const state=createGame(577);
 Object.assign(state.characters[0],{job:'priest',sex:'f',name:'Priest fitting',
  appearance:{hairStyle:2,hairDye:0,accessories:{Face:'blackThunder',Back:'mechanicWings'}}});
 Object.assign(state.characters[1],{job:'lordKnight',sex:'m',name:'Knight fitting',
  appearance:{hairStyle:2,hairDye:0,accessories:{Face:'blackThunder'}}});
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(state)});
 expect(readFileSync(new URL('../../public/_headers',import.meta.url),'utf8')).toMatch(/native-shared-\*\s+Access-Control-Allow-Origin: \*/);
 await page.route(/\/assets\/tavern-37ce29448945\/native-shared-[a-f0-9]{20}\.webp$/,async route=>{
  const response=await route.fetch();
  await route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':'*'}});
 });
 await page.goto('/?skip-login=1&tavern-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30_000});
 await page.locator('#field-hud-nav [data-action="open-tavern"]').click();
 const canvas=page.locator('#tavern-map iframe').contentFrame().locator('#canvas');
 await expect(canvas).toHaveAttribute('data-native-accessories',/guest-1:blackThunder\+mechanicWings/,{timeout:25_000});
 await expect(canvas).toHaveAttribute('data-native-accessories',/guest-2:blackThunder/);
});
