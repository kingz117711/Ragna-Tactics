import {test,expect} from '@playwright/test';
const SAVE='ragna-tactics:save:v1';
for(const width of [1440,390])test('Tavern private native-room control handoff at '+width,async({page,request})=>{
 test.setTimeout(80000);
 await page.setViewportSize({width,height:width===390?844:1000});
 await page.emulateMedia({reducedMotion:width===390?'reduce':'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const roomRequests=[];page.on('request',r=>{if(/\/assets\/tavern-[a-f\d]+\//.test(r.url()))roomRequests.push(r.url());});
 await page.addInitScript(()=>{
  if(top===window)return;
  window.addEventListener('message',e=>{
   if(e.data?.channel==='ragna-tavern-roster-v1'&&e.data?.type==='roster')window.testTavernPayload=e.data;
  });
 });
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:45000});
 const open=page.getByRole('button',{name:'Tavern',exact:true});
 await expect(open).toBeHidden();
 expect(roomRequests).toEqual([]);
 const envelope=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE);
 Object.assign(envelope.state.characters[0],{job:'knight',sex:'m',name:'Tavern Knight',appearance:{hairStyle:30,hairDye:1,outfitDye:110,accessories:{Head:'halo'}}});
 Object.assign(envelope.state.characters[1],{job:'mage',sex:'f',name:'Tavern Mage',appearance:{hairStyle:34,hairDye:6,outfitDye:1}});
 envelope.savedAt=Date.now();
 const user='sceneqa'+width+Date.now().toString().slice(-5);
 const secret='TavernQaOnly123!';
 const registered=await request.post('/api/auth/register',{data:{username:user,password:secret,email:user+'@example.test'}});
 expect(registered.ok()).toBe(true);
 const {token}=await registered.json();expect(token).toBeTruthy();
 const auth={Authorization:'Bearer '+token};
 expect((await request.put('/api/saves/1',{headers:auth,data:{envelope}})).ok()).toBe(true);
 await page.goto('/?login=1');
 await page.locator('input[name="username"]').fill(user);
 await page.locator('input[name="password"]').fill(secret);
 await page.locator('.login-submit').click();
 await expect(page.locator('#loading')).toBeHidden({timeout:45000});
 await expect(page.locator('.character-card').filter({hasText:'Tavern Knight'})).toHaveCount(1);
 await expect(page.locator('#map-list + #tavern-button')).toBeVisible();
 expect(roomRequests).toEqual([]);
 await open.click();
 const iframe=page.locator('.private-tavern iframe');
 await expect(iframe).toHaveAttribute('sandbox','allow-scripts');

 const frame=page.frameLocator('.private-tavern iframe'),canvas=frame.locator('#canvas');
 const picker=page.locator('#tavern-control');
 await expect(canvas).toHaveAttribute('data-actor-ids','guest-1,guest-2',{timeout:25000});
 await expect(canvas).toHaveAttribute('data-pose','spectate');
 await expect(canvas).toHaveAttribute('data-controlled-id','');
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:30:1/);
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-2:34:6/);
 await expect(canvas).not.toHaveAttribute('data-banter',/.+/);
 await expect(picker).toBeEnabled();
 const fieldRoster=page.locator('.roster-panel > #roster');
 await expect(fieldRoster).toBeHidden();
 await expect(page.locator('.navigator-panel')).toBeHidden();
 await expect(picker).toBeVisible();
 const dock=await page.locator('.roster-panel').boundingBox(),panel=await picker.boundingBox();
 expect(panel.x).toBeGreaterThanOrEqual(dock.x);
 if(width===390){
  expect(dock.y).toBeGreaterThan(730);
  expect(panel.height).toBeGreaterThanOrEqual(44);
 }else{
  expect(dock.y).toBeLessThan(100);
  expect(dock.x).toBeGreaterThan(1100);
  const box=await canvas.boundingBox();
  await page.mouse.move(box.x+box.width*.63,box.y+box.height*.54);
  await page.mouse.down({button:'right'});
  await page.mouse.move(box.x+box.width*.63+100,box.y+box.height*.54,{steps:5});
  await page.mouse.up({button:'right'});
  await expect(canvas).toHaveAttribute('data-orbit-angle','326');
 }
 await picker.selectOption('guest-1');
 await expect(canvas).toHaveAttribute('data-controlled-id','guest-1');
 await expect(canvas).toHaveAttribute('data-controlled-name','Tavern Knight');
 await expect(canvas).toHaveAttribute('data-pose','sit');
 await expect(canvas).toHaveAttribute('data-actor-ids','guest-1,guest-2');
 await expect(canvas).toBeFocused();
 const old=await canvas.getAttribute('data-position');
 await page.keyboard.down('d');
 await expect.poll(()=>canvas.getAttribute('data-position')).not.toBe(old);
 await page.keyboard.up('d');
 await expect(canvas).not.toHaveAttribute('data-pose','sit');
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:30:1/);
 await expect(canvas).toHaveAttribute('data-native-dyes',/guest-1:110/);
 await picker.selectOption('guest-2');
 await expect(canvas).toHaveAttribute('data-controlled-id','guest-2');
 await expect(canvas).toHaveAttribute('data-controlled-name','Tavern Mage');
 await expect(canvas).toHaveAttribute('data-actor-ids','guest-1,guest-2');
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-2:34:6/);
 await picker.selectOption('');
 await expect(canvas).toHaveAttribute('data-pose','spectate');
 await expect(canvas).toHaveAttribute('data-actor-ids','guest-1,guest-2');
 if(width===1440){
  // At least one guest uses a verified two-point local wandering lane.
  await expect(canvas).toHaveAttribute('data-guest-activities',/Strolling/,{timeout:20000});
 }
 await page.screenshot({path:'artifacts/browser/tavern-scene-'+width+'.png'});
 if(width===1440){await canvas.focus();await page.keyboard.press('Escape');}
 else await page.getByRole('button',{name:'Back to field'}).click();
 await expect(picker).toBeHidden();
 await expect(fieldRoster).toBeVisible();
 await expect(open).toBeFocused();
 expect(errors).toEqual([]);
});
