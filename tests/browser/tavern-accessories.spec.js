import {test,expect} from '@playwright/test';
const SAVE='ragna-tactics:save:v1';
for(const width of [1440,390])test('Tavern composes verified native accessories on saved avatars at '+width,async({page,request})=>{
 test.setTimeout(80000);
 await page.setViewportSize({width,height:width===390?844:1000});
 await page.emulateMedia({reducedMotion:'reduce'});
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
 Object.assign(envelope.state.characters[0],{job:'knight',sex:'m',name:'Tavern Knight',appearance:{hairStyle:30,hairDye:1,outfitDye:110,accessories:{Head:'classicHat',Face:'hexGlasses',Mouth:'orange',Back:'sorcererCape',unknown:'private'}}});
 Object.assign(envelope.state.characters[1],{job:'mage',sex:'f',name:'Tavern Mage',appearance:{hairStyle:2,hairDye:0,outfitDye:1,accessories:{Head:'classicHat'}}});
 envelope.savedAt=Date.now();
 const user='piecesqa'+width+Date.now().toString().slice(-5);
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
 await expect(canvas).toHaveAttribute('data-native-accessories',/guest-2:classicHat/);
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:30:1/);
 // A stock female guest with a saved hat keeps the genuinely original head,
 // not a different color sourced from palette 0.
 await expect(canvas).not.toHaveAttribute('data-native-hair',/guest-2:/);
 const payload=await frame.locator('body').evaluate(()=>window.testTavernPayload);
 expect(payload.guests[0].accessories).toEqual(['classicHat','hexGlasses','orange','sorcererCape']);
 expect(payload.guests[1].accessories).toEqual(['classicHat']);
 expect(payload.guests[0]).not.toHaveProperty('appearance');
 const orbit=frame.locator('#camera-orbit');
 const rotate=async degrees=>{
  await orbit.evaluate((input,n)=>{input.value=String(n);input.dispatchEvent(new Event('input'));},degrees);
  await expect(canvas).toHaveAttribute('data-orbit-angle',String(degrees));
 };
 let front=false;
 for(const degrees of [0,45,90,135,180,225,270,315]){
  await rotate(degrees);
  const draw=await canvas.getAttribute('data-native-accessories');
  expect(draw).toMatch(/guest-1:[^,]*sorcererCape/);
  if(draw.includes('guest-1:classicHat+hexGlasses+orange+sorcererCape'))front=true;
 }
 expect(front).toBe(true);
 await rotate(180);
 await page.screenshot({path:'artifacts/browser/tavern-accessories-seated-'+width+'.png'});
 await picker.selectOption('guest-1');
 await expect(canvas).toHaveAttribute('data-controlled-id','guest-1');
 await expect(canvas).toBeFocused();
 await expect(canvas).toHaveAttribute('data-pose','sit');
 await expect(canvas).toHaveAttribute('data-native-accessories',/guest-1:[^,]*sorcererCape/);
 await page.keyboard.down('a');
 await expect(canvas).toHaveAttribute('data-pose','walk');
 await expect(canvas).toHaveAttribute('data-native-accessories',/guest-1:[^,]*sorcererCape/);
 await page.keyboard.up('a');
 await expect(canvas).toHaveAttribute('data-pose','idle');
 await expect(canvas).toHaveAttribute('data-native-accessories',/guest-1:[^,]*sorcererCape/);
 await page.screenshot({path:'artifacts/browser/tavern-accessories-standing-'+width+'.png'});
 await page.getByRole('button',{name:'Wardrobe',exact:true}).click();
 const choice=page.locator('[data-look-piece="Head"]');
 await expect(choice).toHaveValue('classicHat');
 await page.locator('[data-piece-grid] [data-value="none"]').click();
 await expect(page.getByRole('button',{name:'Apply look'})).toBeEnabled();
 await page.getByRole('button',{name:'Apply look'}).click();
 await expect(page.locator('[data-look-status]')).toContainText('Look saved');
 await page.locator('#modal-close').click();
 await expect(canvas).toHaveAttribute('data-controlled-id','guest-1');
 await expect(canvas).not.toHaveAttribute('data-native-accessories',/guest-1:[^,]*classicHat/);
 await expect(canvas).toHaveAttribute('data-native-accessories',/guest-2:classicHat/);
 expect(roomRequests.filter(url=>new URL(url).pathname.endsWith('/tavern-accessory-bank-v2.js'))).toHaveLength(1);
 expect(roomRequests.some(url=>/classicHat|hexGlasses|orange|sorcererCape/.test(url))).toBe(false);
 expect(errors).toEqual([]);
});
