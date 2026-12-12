import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390])test('older wardrobe survives refitting and a second login at '+width,async({page,request})=>{
 test.setTimeout(95000);
 await page.setViewportSize({width,height:width===390?844:950});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('https://**',r=>r.abort());
 const faults=[];page.on('pageerror',e=>faults.push(e.message));
 const s=createGame(412);
 Object.assign(s.characters[0],{job:'guillotineCross',sex:'m',name:'Audit GX',level:99,jobLevel:40,appearance:{hairStyle:999,hairDye:0,accessories:{Head:'halo',Back:'wings'}}});
 Object.assign(s.characters[1],{job:'ranger',sex:'f',name:'Audit Ranger',level:99,jobLevel:40,appearance:{accessories:{Head:'catEars',Mouth:'flower'}}});
 const envelope=JSON.parse(encodeSave(s)), user='auditoldsaves'+width, password='LocalOnly0400-audit';
 const made=await request.post('/api/auth/register',{data:{username:user,password,email:user+'@example.invalid'}});
 expect(made.status()).toBe(201);
 const {token}=await made.json(), headers={Authorization:'Bearer '+token};
 expect((await request.put('/api/saves/1',{headers,data:{envelope}})).ok()).toBe(true);
 const modal=page.getByRole('dialog',{name:'Wardrobe'}), toolbar=page.locator('#field-hud-nav');
 const player=modal.getByLabel('Adventurer'),look=modal.locator('[data-look-name]');
 const rows=[[0,'Guillotine Cross','Face','Violet Starlight','violetStarlight'],[1,'Ranger','Back','Dragon Wing','dragonWing']];
 const login=async()=>{
  await page.locator('input[name="username"]').fill(user);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('.login-submit').click();
  await expect(page.locator('#loading')).toBeHidden({timeout:35000});
  await expect(toolbar.getByRole('button',{name:'Party',exact:true})).toBeVisible();
 };
 const open=async()=>{
  await page.locator('#tavern-button').click({timeout:15000});
  await page.locator('[data-tavern-wardrobe]').click({timeout:8000});
  await expect(modal).toBeVisible();
 };
 const select=async(index,job,slot,button)=>{
  await player.selectOption({index});await expect(look).toContainText(job);
  await modal.getByRole('button',{name:slot,exact:true}).click();
  return modal.getByRole('button',{name:button,exact:true});
 };
 const old=[[0,'Guillotine Cross','Head','Angel halo'],[1,'Ranger','Head','Cat ears']];
 async function assertOld(){
   for(const [i,job,slot,name] of old)await expect(await select(i,job,slot,name)).toHaveAttribute('aria-pressed','true');
 }
 await page.goto('/?login=1'); await login();
 await page.locator('#current-map-intel').click();
 await expect(page.locator('#modal[data-page="map-intel"]')).toBeVisible();
 await page.locator('#modal-close').click();
 await open();await assertOld();
 for(const [index,job,slot,button] of rows){
  const piece=await select(index,job,slot,button);
  const canvas=modal.getByRole('img',{name:'Live character appearance preview'});
  const before=await canvas.evaluate(c=>c.toDataURL());
  await piece.click();
  await expect.poll(()=>canvas.evaluate(c=>c.toDataURL())).not.toBe(before);
  await modal.getByRole('button',{name:'Apply look',exact:true}).click();
  await expect(modal.locator('[data-look-status]')).toContainText('Look saved');
 }
 await modal.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.getByRole('button',{name:'Back to field'}).click();
 await page.getByRole('button',{name:'Open settings'}).click();
 await page.getByRole('button',{name:'Leave game',exact:true}).click();
 await page.getByRole('button',{name:'Save & leave',exact:true}).click();
 await expect(page.locator('#login-screen')).toBeVisible({timeout:22000});
 const saved=await request.get('/api/saves/1',{headers});expect(saved.ok()).toBe(true);
 const payload=await saved.json();
 for(const [i,j,slot,b,id] of rows)expect(payload.envelope.state.characters[i].appearance.accessories[slot]).toBe(id);
 expect(payload.envelope.state.characters[0].appearance).toMatchObject({hairStyle:2,hairDye:0,accessories:{Head:'halo',Back:'wings',Face:'violetStarlight'}});
 expect(payload.envelope.state.characters[1].appearance).toMatchObject({hairStyle:2,hairDye:0,accessories:{Head:'catEars',Mouth:'flower',Back:'dragonWing'}});
 await login();await open();await assertOld();
 for(const [index,job,slot,button] of rows)await expect(await select(index,job,slot,button)).toHaveAttribute('aria-pressed','true');
 expect(faults).toEqual([]);
});
