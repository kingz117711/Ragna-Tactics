import {test,expect} from '@playwright/test';
import {command,createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const width of [1440,390])test('Payon shows the larger resident population and readable map UI at '+width,async({page})=>{
 const s=createGame(41),[c]=s.characters;
 c.autoBattle.enabled=false;
 c.tactics.autoSkill=false;
 expect(command(s,{type:'deploy',ids:[c.id],mapId:'forest'})).toBeNull();
 c.order='hold';
 await page.setViewportSize({width,height:900});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(s)});
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.getByRole("button",{name:/Payon \d+ destinations/}).click();
 await page.locator('[data-map="forest"]').click();
 await expect(page.getByText(/84 enemies in the field/)).toBeVisible();
 await page.getByRole('button',{name:'Map Data'}).click();
 const modal=page.getByRole('dialog');
 await expect(modal.getByRole('heading',{name:'Payon Forest',exact:true})).toBeVisible();
 await expect(modal.getByRole('button',{name:/Willow Lv/}).first()).toBeVisible();
 await expect(modal.getByRole('button',{name:/Vagabond Wolf Lv/})).toBeVisible();
});
