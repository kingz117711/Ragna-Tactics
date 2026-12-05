import {test,expect} from '@playwright/test';
const SAVE='ragna-tactics:save:v1';
for(const width of [1440,390])test('Wardrobe visibly paints the pictured Novice look at '+width,async({page,request})=>{
 test.setTimeout(80000);
 await page.setViewportSize({width,height:width===390?844:1000});
 await page.emulateMedia({reducedMotion:width===390?'reduce':'no-preference'});
 if(width===1440)await page.addInitScript(()=>{
  const native=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=cb=>native(timestamp=>{
   if(cb.name==='paint'&&document.querySelector('#camp-wardrobe')&&!window.wardrobeClockTest){
    window.wardrobeClockTest=true;
    return cb(timestamp-1000);
   }
   return cb(timestamp);
  });
 });
 const paletteRequests=[];page.on('request',r=>{if(r.url().includes('outfit-dye-tables.json'))paletteRequests.push(r.url());});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack);});
 const roomRequests=[];page.on('request',r=>{if(/\/assets\/tavern-[a-f\d]+\//.test(r.url()))roomRequests.push(r.url());});
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:45000});
 const open=page.getByRole('button',{name:'Tavern',exact:true});
 await expect(open).toBeHidden();
 expect(roomRequests).toEqual([]);
 const envelope=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE);
 Object.assign(envelope.state.characters[0],{job:'novice',sex:'m',name:'Aren',appearance:{hairStyle:17,hairDye:5}});
 Object.assign(envelope.state.characters[1],{job:'mage',sex:'f',name:'Tavern Mage'});
 envelope.savedAt=Date.now();
 const user='tavernqa'+width+Date.now().toString().slice(-5);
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
 await expect(page.locator('.character-card').filter({hasText:'Aren'})).toHaveCount(1);
 await expect(page.locator('#map-list + #tavern-button')).toBeVisible();
 expect(roomRequests).toEqual([]);
 await open.click();
 const ward=page.getByRole('button',{name:'Wardrobe',exact:true});
 await ward.click();
 await expect(page.getByRole('dialog',{name:'Wardrobe'})).toBeVisible();
 await expect(page.locator('#modal-eyebrow')).toHaveText('TAVERN FITTING ROOM');

 const preview=page.locator('#camp-wardrobe canvas');
 const pixels=()=>preview.evaluate(cv=>cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.filter((alpha,index)=>index%4===3&&alpha>0).length);
 await expect(page.locator('[data-hair-style]')).toHaveValue('17');
 await expect(page.locator('[data-hair-dye]')).toHaveValue('5');
 if(width===1440)await expect.poll(()=>page.evaluate(()=>window.wardrobeClockTest)).toBe(true);
 await expect.poll(pixels,{timeout:10000}).toBeGreaterThan(400);
 expect(paletteRequests).toEqual([]);
 const outfit=page.locator('[data-outfit-dye]');
 await expect(outfit.locator('option[value="110"]')).toHaveText('Solid Charcoal');
 await outfit.selectOption('110');
 await expect.poll(()=>paletteRequests.length).toBe(1);
 await expect(page.locator('[data-hair-dye] option[value="5"]')).toHaveText('Periwinkle');
 const catalog=await (await request.get('/assets/cosmetic-wardrobe/catalog.json')).json();
 const image=catalog.assets['hair-m-24-5'].image;
 await page.route('**/assets/cosmetic-wardrobe/'+image,route=>route.abort(),{times:1});
 await page.locator('[data-hair-style]').selectOption('24');
 const retry=page.getByRole('button',{name:'Retry preview'});
 await expect(retry).toBeVisible();
 await retry.click();
 await expect(retry).toBeHidden();
 await expect(page.locator('[data-look-status]')).toContainText('Preview first');
 await expect.poll(pixels).toBeGreaterThan(400);
 await expect.poll(pixels).toBeGreaterThan(400);
 for(const stance of ['walk','attack','idle']){
   await page.locator('[data-pose]').selectOption(stance);
   await page.getByRole('button',{name:'Turn character right'}).click();
   await expect.poll(pixels).toBeGreaterThan(400);
 }
 expect(errors).toEqual([]);
});
