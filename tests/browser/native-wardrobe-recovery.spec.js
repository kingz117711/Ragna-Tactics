import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const width of [1440,390])test('the original wardrobe Back slot returns for GX and Ranger at '+width,async({page},info)=>{
 test.setTimeout(100_000);
 await page.setViewportSize({width,height:900});await page.emulateMedia({reducedMotion:'reduce'});
 const s=createGame(252);
 Object.assign(s.characters[0],{job:'guillotineCross',sex:'m',name:'Aren audit',level:99,jobLevel:40});
 Object.assign(s.characters[1],{job:'ranger',sex:'f',name:'Lyra audit',level:99,jobLevel:40});
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:encodeSave(s)});
 // The local test server does not implement Cloudflare Pages' static headers.
 // Apply only the actual production rule to the immutable public costume images.
 const rules=readFileSync(new URL('../../public/_headers',import.meta.url),'utf8');
 expect(rules).toMatch(/native-shared-\*\s+Access-Control-Allow-Origin: \*/);
 await page.route(/\/assets\/tavern-37ce29448945\/native-shared-[a-f0-9]{20}\.webp$/,async(route)=>{
  const response=await route.fetch();
  await route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':'*'}});
 });
 await page.goto('/?skip-login=1&tavern-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:35_000});
 await page.locator('#field-hud-nav [data-action="open-tavern"]').click();
 await page.locator('[data-tavern-wardrobe]').click();
 const m=page.getByRole('dialog',{name:'Wardrobe'}),opts=m.locator('.wardrobe-options'),apply=m.getByRole('button',{name:'Apply look'});
 const canvas=m.getByRole('img',{name:'Live character appearance preview'});
 const signature=()=>canvas.evaluate(c=>c.toDataURL());
 for(const [i,name] of [[0,'Guillotine Cross'],[1,'Ranger']]){
  await m.getByLabel('Adventurer').selectOption({index:i});
  await expect(m.locator('[data-look-name]')).toContainText(name);
  await expect(opts.locator('[data-wardrobe-slot]:visible')).toHaveCount(4);
  for(const [slot,count] of [['Head',29],['Face',23],['Mouth',23],['Back',27]]){
   await opts.getByRole('button',{name:slot,exact:true}).click();
   await expect(opts.locator('[data-piece-grid] button')).toHaveCount(count);
  }
  await expect(opts.locator('[data-piece-grid] button')).toHaveCount(27);
  await expect(apply).toBeEnabled();
  const before=await signature();
  const wings=opts.getByRole('button',{name:'Archangel wings',exact:true});
  await wings.click();await expect(apply).toBeEnabled();
  await expect.poll(signature).not.toEqual(before);
  const dragon=opts.getByRole('button',{name:'Dragon Wing',exact:true});
  await dragon.click();await expect(apply).toBeEnabled();
  await expect.poll(signature).not.toEqual(before);
  await m.getByRole('button',{name:'Turn character right'}).click();
  await apply.click();await expect(m.locator('[data-look-status]')).toContainText('Look saved');
  await m.screenshot({path:info.outputPath('recovered-'+i+'.png'),animations:'disabled'});
 }
 await m.getByRole('button',{name:'Cancel',exact:true}).click();
 const tavern=page.locator('#tavern-map iframe').contentFrame();
 await expect.poll(()=>tavern.locator('body').evaluate(()=>{
  const api=globalThis.tavernNativeLook;if(!api)return false;
  for(const key of ['guillotineCross:m','ranger:f'])for(const mode of ['idle','walk','sit'])for(let d=0;d<8;d++){
   const noop=()=>{},base=api.frame(key,{id:'no',accessories:[]},mode,d,0,noop);
   if(!base)return false;
   const a=base.tile.toDataURL();
   const worn=api.frame(key,{id:'yes',accessories:['dragonWing','fireRedGiant','babyGloomUnderneath','auraOfTornado']},mode,d,0,noop);
   if(!worn||worn.pieces.length!==4||worn.tile.toDataURL()===a)return false;
  }
  return true;
 }),{timeout:35_000}).toBe(true);
 await page.locator('[data-tavern-wardrobe]').click();
 await m.getByLabel('Adventurer').selectOption({index:1});await opts.getByRole('button',{name:'Back',exact:true}).click();
 await expect(opts.getByRole('button',{name:'Dragon Wing',exact:true})).toHaveAttribute('aria-pressed','true');
});
