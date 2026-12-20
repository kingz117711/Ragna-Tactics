import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {decodeSave,encodeSave,SAVE_KEY} from '../../src/persistence.js';

async function boot(page){
 await page.route('https://**',r=>r.abort());await page.route('**/api/**',r=>r.abort());
 const s=createGame(153),[c]=s.characters;
 Object.assign(c,{job:'archer',level:35,jobLevel:30,skills:{double_strafe:3,improve_concentration:2},activeSkills:[],activeSkill:null,autoBuffs:[],autoBuffEnabled:false});
 const raw=encodeSave(s);
 expect(decodeSave(raw).state.characters[0].skills.improve_concentration).toBe(2);
 await page.addInitScript(({raw,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw)},{raw,key:SAVE_KEY});
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await page.locator('[data-open-sheet="c1"]').click();
 await page.locator('[data-workspace-page="skills"]').click();
 return page.locator('#adventurer-panel');
}

for(const surface of ['workspace','full skill sheet'])test('keyboard can open, assign and close slots on the '+surface,async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let root=await boot(page);
 if(surface==='full skill sheet'){
  await root.getByRole('button',{name:'Full skill sheet'}).click();root=page.getByRole('dialog');
 }
 const combo=root.locator('[data-select-combo-slot="0"]'),buff=root.locator('[data-select-buff-slot="0"]');
 const fire=root.locator('[data-assign-combo-slot="0"][data-skill="double_strafe"]');
 const aura=root.locator('[data-assign-buff-slot="0"][data-skill="improve_concentration"]');
 await combo.focus();await page.keyboard.press('Enter');
 await expect(fire).toBeVisible();
 await expect(root.locator('[data-assign-combo-slot="0"]').first()).toBeFocused();
 await fire.press('Enter');
 await expect(combo).toBeFocused();await expect(combo).toHaveAttribute('aria-expanded','false');
 await expect(combo).toContainText('Double Strafe');
 await buff.focus();await page.keyboard.press('Space');
 await expect(aura).toBeFocused();
 await expect(buff).toHaveAttribute('aria-expanded','true');
 await page.keyboard.press('Shift+Tab');
 const close=root.locator('.slot-picker-tray.is-buff').getByRole('button',{name:'Close'});
 await expect(close).toBeFocused();await page.keyboard.press('Enter');
 await expect(buff).toBeFocused();
 await expect(aura).toHaveCount(0);
 await page.keyboard.press('Enter');await expect(aura).toBeFocused();await page.keyboard.press('Space');
 await expect(buff).toBeFocused();await expect(buff).toContainText('Improve Concentration');
 await expect(buff).toHaveAttribute('aria-expanded','false');
 const actors=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.characters,SAVE_KEY);
 expect(actors[0]).toMatchObject({activeSkills:['double_strafe'],autoBuffs:['improve_concentration'],autoBuffEnabled:false,skills:{double_strafe:3,improve_concentration:2}});
 expect(actors.slice(1).every(c=>!c.autoBuffs?.includes('improve_concentration'))).toBe(true);
 expect(errors).toEqual([]);
});

test.describe('touch skill slots',()=>{
 test.use({viewport:{width:390,height:844},hasTouch:true});
 test('tap still assigns one buff and keeps it after reopening',async({page})=>{
  const root=await boot(page);
  const buff=root.locator('[data-select-buff-slot="0"]');
  await buff.tap();
  const option=root.locator('[data-assign-buff-slot="0"][data-skill="improve_concentration"]');
  await expect(option).toBeVisible();await option.tap();await expect(buff).toContainText('Improve Concentration');
  await page.reload();await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.locator('[data-open-sheet="c1"]').tap();
  await page.locator('[data-workspace-page="skills"]').tap();
  await expect(buff).toContainText('Improve Concentration');
  await expect(root.locator('[data-buff-toggle]')).not.toBeChecked();
  await expect(root.locator('.slot-picker-tray')).toHaveCount(0);
 });
});
