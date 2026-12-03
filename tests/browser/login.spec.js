import { test, expect } from '@playwright/test';

const secret='demo-long-pass';
async function fill(page, username, password=secret){
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
}
async function visibleGame(page){
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect(page.locator('#login-screen')).toBeHidden();
  await expect(page.locator('.character-card')).toHaveCount(2);
}

test('register validates credentials, shows the loading scene, and enters one fresh save', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?login=1');
  await expect(page.locator('#login-title')).toHaveText('Ragna Tactics');
  await expect(page.getByText(/backend URL|cloud server connected/i)).toHaveCount(0);
  await page.locator('[data-login-tab="register"]').click();
  await expect(page.locator('input[name="email"]')).toBeVisible();
  await fill(page,'short');
  await page.locator('input[name="confirm"]').fill(secret);
  await page.locator('.login-submit').click();
  await expect(page.locator('[data-login-error]')).not.toBeEmpty();
  await fill(page,'Tester11','short77');
  await page.locator('input[name="email"]').fill('demo@example.com');
  await page.locator('input[name="confirm"]').fill('short77');
  await page.locator('.login-submit').click();
  await expect(page.locator('[data-login-error]')).not.toBeEmpty();
  await fill(page,'Tester11');
  await page.locator('input[name="confirm"]').fill(secret);
  await page.locator('input[name="email"]').fill('');
  await page.locator('.login-submit').click();
  await expect(page.locator('[data-login-error]')).not.toBeEmpty();
  await page.locator('input[name="email"]').fill('demo@example.com');
  await page.route('**/api/saves',async route=>{
    await new Promise(r=>setTimeout(r,600)); await route.continue();
  });
  await page.screenshot({path:'artifacts/login-register-mobile.png'});
  await page.locator('.login-submit').click();
  await expect(page.locator('#loading')).toBeVisible();
  await expect(page.locator('#loading-text')).not.toBeEmpty();
  await page.screenshot({path:'artifacts/login-loading-mobile.png'});
  await visibleGame(page);
  await expect(page.getByText('Choose your guild')).toHaveCount(0);
  await expect(page.locator('#gm-button')).toBeHidden();
  expect(await page.evaluate(()=>localStorage.getItem('ragna-tactics:save:v1:tester11:1')!==null)).toBe(true);
  expect(await page.evaluate(()=>localStorage.getItem('ragna-tactics:save:v1:tester11:2'))).toBeNull();
});

test('a returning account selects its latest guild automatically and preserves older saved slots',async({page,request})=>{
  const signed=await request.post('/api/auth/login',{data:{username:'gmtest',password:'gmtest123'}});
  expect(signed.status()).toBe(200);
  const {token}=await signed.json(), headers={Authorization:'Bearer '+token};
  await page.goto('/?skip-login=1');
  await visibleGame(page);
  const sample=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')));
  expect(sample?.format).toBe('ragna-tactics');
  const marked1=structuredClone(sample),marked2=structuredClone(sample);
  marked1.savedAt=Date.now()-60000;marked2.savedAt=Date.now()-30000;
  marked1.state.characters[0].name='Old account save';
  marked2.state.characters[0].name='Returning hero';
  for(const [slot,envelope] of [[1,marked1],[2,marked2]])
    expect((await request.put('/api/saves/'+slot,{headers,data:{envelope}})).ok()).toBe(true);
  await page.goto('/?login=1');
  await expect(page.locator('#login-screen')).toBeVisible();
  await fill(page,'gmtest','gmtest123');
  await page.locator('.login-submit').click();
  await visibleGame(page);
  await expect(page.locator('.character-card').first()).toContainText('Returning hero');
  await expect(page.locator('#gm-button')).toBeVisible();
  await expect(page.locator('#save-status')).not.toContainText('Slot');
  const older=await request.get('/api/saves/1',{headers});
  expect((await older.json()).envelope.state.characters[0].name).toBe('Old account save');
  await page.reload();
  await visibleGame(page);
  await expect(page.locator('.character-card').first()).toContainText('Returning hero');
});

test('missing account connection does not create or overwrite a cloud save',async({page,request})=>{
  const res=await request.post('/api/auth/register',{data:{username:'Offline1',password:secret,email:'offline@example.com'}});
  expect(res.status()).toBe(201);
  const {token}=await res.json();
  await page.addInitScript(value=>localStorage.setItem('ragna-tactics:session',JSON.stringify(value)),
    {mode:'cloud',username:'Offline1',profileId:'offline1',token,slot:1});
  await page.route('**/api/saves',route=>route.abort());
  await page.goto('/?login=1');
  await expect(page.getByText('Could not check your saved game. Your progress has not been changed.')).toBeVisible();
  await expect(page.getByRole('button',{name:'Try again'})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('ragna-tactics:save:v1:offline1:1'))).toBeNull();
});

test('visual preview never submits sample credentials to the account server',async({page})=>{
  const requests=[];page.on('request',r=>{if(r.url().includes('/api/')) requests.push(r.url());});
  await page.goto('/?auth-preview=1');
  await expect(page.getByText(/preview only/i)).toBeVisible();
  await fill(page,'SamplePlayer');
  await page.locator('.login-submit').click();
  await visibleGame(page);
  expect(requests).toEqual([]);
});
