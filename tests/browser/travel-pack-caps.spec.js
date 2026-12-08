import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';
import {carriedSupply,setSupplyStock} from '../../src/travel-supplies.js';
for(const width of [1440,390])test('travel caps and packed stock survive Save & Leave at '+width,async({page,request})=>{
 test.setTimeout(60000);
 await page.setViewportSize({width,height:width===390?844:950});
 await page.emulateMedia({reducedMotion:'reduce'});
 const source=createGame(5);
 for(const item of ['blue_potion','windstep','fire_converter'])setSupplyStock(source.inventory,item,1000);
 const username='packs'+width+Date.now().toString(36).slice(-7),password='TravelPacksFixture123!';
 const registration=await request.post('/api/auth/register',{data:{username,password,email:username+'@example.test'}});
 expect(registration.status()).toBe(201);
 const {token}=await registration.json(),headers={Authorization:'Bearer '+token};
 expect((await request.put('/api/saves/1',{headers,data:{envelope:JSON.parse(encodeSave(source))}})).ok()).toBe(true);
 await page.goto('/?login=1');
 await page.locator('input[name=username]').fill(username);
 await page.locator('input[name=password]').fill(password);
 await page.locator('.login-submit').click();
 await expect(page.locator('#loading')).toBeHidden({timeout:35000});
 await page.locator('#bag-button').click();
 await page.locator('[data-bag-station=travel]').click();
 for(const [item,cap] of [['blue_potion',500],['windstep',50],['fire_converter',100]]){
  const row=page.locator(`[data-provision-row="${item}"]`);
  await expect(row).toContainText('0 / '+cap+' carried');
  await row.locator('[data-provision-qty]').fill(String(cap));
  await row.getByRole('button',{name:'Pack',exact:true}).click();
  await expect(row).toContainText(cap+' / '+cap+' carried');
  await expect(row.getByRole('button',{name:'Pack',exact:true})).toBeDisabled();
 }
 await page.locator('#modal-close').click();
 await page.locator('#settings-button').click();
 await page.getByRole('button',{name:'Leave game',exact:true}).click();
 await page.getByRole('button',{name:'Save & leave',exact:true}).click();
 await expect(page.locator('#login-screen')).toBeVisible();
 const saved=await (await request.get('/api/saves/1',{headers})).json();
 const current=decodeSave(JSON.stringify(saved.envelope)).state;
 for(const [item,cap] of [['blue_potion',500],['windstep',50],['fire_converter',100]])expect(carriedSupply(current.characters[0],item)).toBe(cap);
});
