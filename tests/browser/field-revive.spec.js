import {test,expect} from '@playwright/test';
import {createGame, command, tick} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const width of [1440,390])test('Revive now is reachable from the battlefield roster at '+width,async({page})=>{
  test.setTimeout(60000);
  await page.setViewportSize({width,height:width===390?844:950});
  await page.emulateMedia({reducedMotion:'reduce'});
  const state=createGame(23),[c,ally]=state.characters;
  if(command(state,{type:'deploy',ids:[c.id,ally.id],mapId:'meadow'})) throw new Error('fixture deployment failed');
  for(const map of Object.values(state.maps))map.monsters=[];
  for(const unit of [c,ally]){unit.hp=0;unit.status='down';}
  tick(state);
  await page.addInitScript(({saveKey,raw})=>localStorage.setItem(saveKey,raw),{saveKey:SAVE_KEY,raw:encodeSave(state)});
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  const row=page.locator(`[data-roster-row="${c.id}"]`);
  await expect(row).toContainText('Defeated');
  const revive=row.getByRole('button',{name:`Revive ${c.name} now`});
  await expect(revive).toBeInViewport();
  await expect(revive).toHaveAttribute('title','Revive at the map entrance');
  await expect(row.locator('[data-roster-revive-timer]')).toContainText(/Auto-revive in (10:00|9:[0-5][0-9])/);
  if(width===1440){await revive.focus(); await revive.press('Enter');}
  else {await revive.click();}
  await expect(revive).toBeHidden();
  await expect(row).not.toContainText('Defeated');
  await expect(page.getByText('Revived at the map entrance.',{exact:true})).toBeVisible();
  await expect(page.locator(`[data-roster-row="${ally.id}"]`)).toContainText('Defeated');
  if(width===1440) await expect(row.locator('.character-card')).toBeFocused();
});
