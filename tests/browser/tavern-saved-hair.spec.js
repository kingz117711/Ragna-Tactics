import {test,expect} from '@playwright/test';
const SAVE='ragna-tactics:save:v1';
for(const width of [1440,390])test('Tavern renders saved native seated hair and outfit dyes at '+width,async({page,request})=>{
 test.setTimeout(105000);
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
 Object.assign(envelope.state.characters[0],{job:'knight',sex:'m',name:'Tavern Knight',appearance:{hairStyle:30,hairDye:1,outfitDye:110,accessories:{Head:'halo'}}});
 Object.assign(envelope.state.characters[1],{job:'mage',sex:'f',name:'Tavern Mage',appearance:{hairStyle:34,hairDye:6,outfitDye:1}});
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
 await expect(page.locator('.character-card').filter({hasText:'Tavern Knight'})).toHaveCount(1,{timeout:30000});
 await expect(page.locator('#map-list + #tavern-button')).toBeVisible();
 expect(roomRequests).toEqual([]);
 await open.click();
 const iframe=page.locator('.private-tavern iframe');
 await expect(iframe).toHaveAttribute('sandbox','allow-scripts');
 const frame=page.frameLocator('.private-tavern iframe'), canvas=frame.locator('#canvas');
 await expect(canvas).toHaveAttribute('data-guest-count','2',{timeout:30000});
 await expect(page.locator('[data-tavern-status]')).toBeHidden({timeout:30000});
 await expect(frame.locator('#roster')).toContainText('Tavern Knight');
 const roomBody=frame.locator('body');
 const payload=await roomBody.evaluate(()=>window.testTavernPayload);
 expect(Object.keys(payload).sort()).toEqual(['channel','guests','type']);
 expect(payload.guests.map(g=>Object.keys(g).sort())).toEqual([['accessories','hairDye','hairStyle','id','job','name','outfitDye','sex'],['hairDye','hairStyle','id','job','name','outfitDye','sex']]);
 expect(payload.guests.map(g=>g.hairDye)).toEqual([1,6]);
 expect(payload.guests.map(g=>g.outfitDye)).toEqual([110,1]);
 await expect(canvas).toHaveAttribute('data-native-dyes',/guest-1:110/);
 await expect(canvas).toHaveAttribute('data-native-dyes',/guest-2:1/);
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:30:1/);
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-2:34:6/);
 expect(roomRequests.filter(u=>new URL(u).pathname.endsWith('/seated-hair-bank-v2.js')).length).toBe(1);
 const runtime=await roomBody.evaluate(()=>{
  const {heads,bodies}=window.tavernSeatedHairBank;
  return {
   styles:Object.keys(heads).length,
   palettes:Object.values(heads).reduce((n,h)=>n+h.dyes.filter(Boolean).length,0),
   poses:Object.values(heads).every(h=>h.tiles.length===112),
   bodies:Object.keys(bodies).length,
   bodyRows:Object.values(bodies).every(b=>Object.keys(b.rows).length>24&&b.headRefs.length===Object.keys(b.rows).length)
  };
 });
 expect(runtime).toEqual({styles:40,palettes:640,poses:true,bodies:26,bodyRows:true});
 expect(roomRequests.filter(u=>new URL(u).pathname.endsWith('/room.js')).length).toBe(1);
 const boundary=await page.locator('.battlefield').boundingBox();
 const room=await iframe.boundingBox();
 expect(room).toEqual(boundary);
 await expect(page.getByRole('region',{name:'Tavern',exact:true})).toBeVisible();
 await expect(page.locator('dialog.private-tavern')).toHaveCount(0);
 await expect(page.locator('#battlefield')).toBeHidden();
 await expect(page.locator('.navigator-panel .view-tools')).toBeHidden();
 await expect(page.locator('.command-deck')).toBeHidden();
 await expect(frame.locator('#camera-angle')).toBeHidden();
 await expect(frame.locator('#reset')).toBeHidden();
 await expect(frame.locator('#seats')).toBeHidden();
 await expect(roomBody).not.toContainText(/WASD|Return to entrance|Camera tilt|tap a floor/i);
 await expect(canvas).toBeVisible();
 const scene=await canvas.boundingBox();
 expect(scene.width).toBeGreaterThan(room.width * (width === 390 ? .9 : .6));
 expect(scene.height).toBeLessThanOrEqual(room.height + 1);
 const before=await canvas.evaluate(c=>c.toDataURL());
 const ward=page.getByRole('button',{name:'Wardrobe',exact:true});
 await ward.click();
 await expect(page.getByRole('dialog',{name:'Wardrobe'})).toBeVisible();
 await expect(page.locator('#modal-eyebrow')).toHaveText('TAVERN FITTING ROOM');
 const choose=page.locator('[data-outfit-dye]');
 await expect(choose.locator('option')).toHaveCount(10);
 await page.locator('[data-outfit-grid] [data-value="12"]').click();
 await page.locator('[data-dye-grid] [data-value="3"]').click();
 await expect(page.getByRole('button',{name:'Apply look'})).toBeEnabled();
 await page.getByRole('button',{name:'Apply look'}).click();
 await expect(page.locator('[data-look-status]')).toContainText('Look saved');
 const pickup=await page.evaluate(()=>Object.keys(localStorage).flatMap(key=>{
   if(!key.startsWith('ragna-tactics:'))return [];
   try{return JSON.parse(localStorage.getItem(key))?.state?.characters??[];}
   catch{return [];}
 }).find(c=>c.name==='Tavern Knight'&&c.appearance?.outfitDye===12)?.appearance);
 expect(pickup.outfitDye).toBe(12);
 expect(pickup.hairDye).toBe(3);
 await page.locator('#modal-close').click();
 await expect(ward).toBeFocused();
 await expect(canvas).toHaveAttribute('data-native-dyes',/guest-1:12/);
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:30:3/);
 await expect(canvas).toHaveAttribute('data-native-dyes',/guest-2:1/);
 await expect.poll(()=>canvas.evaluate(c=>c.toDataURL())).not.toBe(before);
 await page.getByRole('button',{name:'Back to field'}).click();
 await expect(open).toBeFocused();
 await expect(page.locator('#battlefield')).toBeVisible();
 await expect(page.locator('.navigator-panel .view-tools')).toBeVisible();
 await expect(page.locator('.command-deck')).toBeVisible();
 await expect(page.locator('.private-tavern iframe')).toHaveCount(0);
 await page.getByRole('button',{name:'Open settings'}).click();
 await page.getByRole('button',{name:'Leave game',exact:true}).click();
 await page.getByRole('button',{name:'Save & leave',exact:true}).click();
 await expect(page.locator('#login-screen')).toBeVisible({timeout:30000});
 const saved=await request.get('/api/saves/1',{headers:auth});
 const data=await saved.json();
 expect(data.envelope.state.characters[0].appearance.outfitDye).toBe(12);
 await page.locator('input[name="username"]').fill(user);
 await page.locator('input[name="password"]').fill(secret);
 await page.locator('.login-submit').click();
 await expect(open).toBeVisible({timeout:45000});
 await open.click();
 await expect(frame.locator('#canvas')).toHaveAttribute('data-guest-count','2',{timeout:25000});
 await expect(canvas).toHaveAttribute('data-native-dyes',/guest-1:12/);
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:30:3/);
 await page.getByRole('button',{name:'Wardrobe',exact:true}).click();
 await expect(page.locator('[data-outfit-dye]')).toHaveValue('12');
 await expect(page.locator('[data-hair-style]')).toHaveValue('30');
 await expect(page.locator('[data-hair-dye]')).toHaveValue('3');
 if(width===390){
  // Reject the optional bank on a fresh load: the room must keep native default
  // heads and saved outfit dyes rather than lose guests or block navigation.
  await page.route('**/seated-hair-bank-v2.js*',route=>route.abort());
  await page.reload();
  await expect(page.locator('#loading')).toBeHidden({timeout:45000});
  await open.click();
  await expect(canvas).toHaveAttribute('data-guest-count','2',{timeout:25000});
  await expect(canvas).toHaveAttribute('data-native-hair','');
  await expect(canvas).toHaveAttribute('data-native-dyes',/guest-1:12/);
 }
 expect(errors).toEqual([]);
});
