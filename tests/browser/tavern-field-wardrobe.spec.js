import {test,expect} from '@playwright/test';
import {createGame,command,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390])test('Tavern Wardrobe changes a deployed adventurer without recalling them at '+width,async({page,request})=>{
  test.setTimeout(70_000);
  await page.setViewportSize({width,height:width===390?844:950});
  await page.emulateMedia({reducedMotion:'reduce'});
  const state=createGame(34),[fallen,active]=state.characters;
  Object.assign(active,{name:'Field Knight',job:'knight',level:99,sex:'m'});
  active.hp=stats(active).hp;active.sp=stats(active).sp;
  expect(command(state,{type:'deploy',ids:[fallen.id,active.id],mapId:'meadow'})).toBeNull();
  Object.assign(fallen,{hp:0,status:'down',name:'Fallen Aren'});
  // Keep the check deterministic; the game may repopulate, but a Knight at this level stays alive.
  const user='wardq'+width+Date.now().toString(36).slice(-6);
  const password='WardrobeQaOnly123!';
  const register=await request.post('/api/auth/register',{data:{username:user,password,email:user+'@example.test'}});
  expect(register.ok()).toBe(true);
  const {token}=await register.json(),headers={Authorization:'Bearer '+token};
  expect((await request.put('/api/saves/1',{headers,data:{envelope:JSON.parse(encodeSave(state))}})).ok()).toBe(true);
  await page.goto('/?login=1');
  await page.locator('input[name=username]').fill(user);
  await page.locator('input[name=password]').fill(password);
  await page.locator('.login-submit').click();
  await expect(page.locator('#loading')).toBeHidden({timeout:35000});
  // Explicitly leave the fallen adventurer as the active field selection.
  await page.locator(`#roster [data-character="${fallen.id}"]`).click();
  await page.getByRole('button',{name:'Tavern',exact:true}).click();
  const openWardrobe=page.getByRole('button',{name:'Wardrobe',exact:true});
  await openWardrobe.click();
  const dialog=page.getByRole('dialog',{name:'Wardrobe'});
  const c=dialog.getByRole('combobox',{name:'Adventurer',exact:true});
  await expect(c).toHaveValue(active.id);
  await expect(dialog.locator('[data-look-status]')).toContainText('without leaving the field');
  await dialog.getByRole('button',{name:'Solid Charcoal',exact:true}).click();
  const apply=dialog.getByRole('button',{name:'Apply look'});
  await expect(apply).toBeEnabled();
  await apply.click();
  await expect(dialog.locator('[data-look-status]')).toContainText('Look saved for Field Knight.');
  const saved=await page.evaluate(id=>Object.keys(localStorage).flatMap(k=>{
    try{return JSON.parse(localStorage.getItem(k))?.state?.characters??[];}catch{return [];}
  }).find(unit=>unit.id===id&&unit.name==='Field Knight'),active.id);
  expect(saved.mapId).toBe('meadow');
  expect(saved.appearance.outfitDye).toBe(110);
  await page.locator('#modal-close').click();
  await expect(openWardrobe).toBeFocused();
  // Direct user-control choice takes precedence over the field selection fallback.
  const controlled=page.locator('#tavern-control');
  await expect(controlled).toBeEnabled({timeout:20000});
  await controlled.selectOption({label:'Fallen Aren'});
  await openWardrobe.click();
  await expect(c).toHaveValue(fallen.id);
  await expect(dialog.locator('[data-look-status]')).toContainText('Revive this adventurer on the field');
  await expect(apply).toBeDisabled();
});
