import {test,expect} from '@playwright/test';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

test('roster portrait double-click follows across maps after an HP refresh',async({page})=>{
 test.setTimeout(65000);
 const s=createGame(137), [first,other]=s.characters;
 expect(command(s,{type:'deploy',mapId:'meadow',ids:[first.id]})).toBeNull();
 expect(command(s,{type:'deploy',mapId:'forest',ids:[other.id]})).toBeNull();
 for(const c of s.characters)Object.assign(c,{order:'hold',autoBattle:{...c.autoBattle,standing:true,enabled:false},tactics:{...c.tactics,autoSkill:false}});
 await page.route('**/*',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())&&!r.request().url().includes('workers.dev')?r.continue():r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s,Date.now()));
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 const card=id=>page.locator(`#roster [data-character="${id}"]`);
 const read=async()=>page.evaluate(()=>({map:window.__ragnaDebug.renderer.mapId,follow:window.__ragnaDebug.renderer.followId}));
 const start=await read();
 const target=start.map==='meadow'?other:first;
 const portrait=card(target.id).locator('.portrait img');
 await portrait.evaluate((img,id)=>{
   window.portraitBefore=img;
   document.querySelector('#roster').addEventListener('click',()=>{
     const r=window.__ragnaDebug.renderer;
     const unit=r.previousFrame.state.characters.find(c=>c.id===id);
     unit.hp=Math.max(1,Math.floor(unit.hp*.67));
     document.getElementById('select-all').click();
     window.rosterTickPreserved=img.isConnected && img===document.querySelector(`#roster [data-character="${id}"] .portrait img`);
   },{once:true,capture:true});
 },target.id);
 await portrait.dblclick({delay:70});
 await expect.poll(read).toEqual({map:target.mapId,follow:target.id});
 expect(await page.evaluate(()=>window.rosterTickPreserved)).toBe(true);
 await expect(card(target.id)).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#manual-hotbar')).toBeVisible();
 await page.evaluate(()=>{window.__ragnaDebug.renderer.camera.zoom=.83;});
 await portrait.dblclick({delay:60});
 await expect.poll(read).toEqual({map:target.mapId,follow:target.id});
 expect(await page.evaluate(()=>window.__ragnaDebug.renderer.camera.zoom)).toBeCloseTo(.83,2);

});
