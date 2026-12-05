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
  let releaseSave, releaseSprites, releaseMap;
  const savesPending=new Promise(resolve=>{releaseSave=resolve;});
  const spritesPending=new Promise(resolve=>{releaseSprites=resolve;});
  const mapPending=new Promise(resolve=>{releaseMap=resolve;});
  await page.route('**/api/saves',async route=>{await savesPending;await route.continue();});
  await page.route('**/assets/index.json',async route=>{await spritesPending;await route.continue();});
  await page.route('**/imported-maps/meadow/scene.json',async route=>{await mapPending;await route.continue();});
  try {
    await page.screenshot({path:'artifacts/login-register-mobile.png'});
    await page.locator('.login-submit').click();
    const progress=page.getByRole('progressbar',{name:'Game loading progress'});
    await expect(progress).toBeVisible();
    await expect(progress).toHaveJSProperty('value',0);
    const track=page.locator('#loading .login-route-track');
    await expect(track).toHaveCSS('--route-progress','0%');
    releaseSave();
    await expect(progress).toHaveJSProperty('value',25);
    await expect(page.locator('#loading [data-loading-percent]')).toHaveText('25%');
    await expect(track).toHaveCSS('--route-progress','25%');
    releaseSprites();
    await expect(progress).toHaveJSProperty('value',75);
    await expect(track).toHaveCSS('--route-progress','75%');
    expect(await track.evaluate(node=>{
      const unfinished=getComputedStyle(node);
      const completed=getComputedStyle(node,'::after');
      return completed.color!==unfinished.color&&completed.backgroundSize===unfinished.backgroundSize;
    })).toBe(true);
    await page.screenshot({path:'artifacts/login-loading-mobile.png'});
    releaseMap();
    await visibleGame(page);
    await expect(progress).toBeHidden();
  } finally { releaseSave(); releaseSprites(); releaseMap(); }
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
  await page.addInitScript(value=>sessionStorage.setItem('ragna-tactics:session',JSON.stringify(value)),
    {mode:'cloud',username:'Offline1',profileId:'offline1',token,slot:1});
  await page.route('**/api/saves',route=>route.abort());
  await page.goto('/?login=1');
  await expect(page.getByText('Could not check your saved game. Your progress has not been changed.')).toBeVisible();
  await expect(page.getByRole('button',{name:'Try again'})).toBeVisible();
  await expect(page.locator('#loading progress')).toBeHidden();
  await expect(page.locator('#loading .login-route-track')).toHaveCSS('--route-progress','0%');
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

test('complete Field Journal portrait fits on desktop and small phones', async ({page})=>{
  for (const [width,height] of [[1366,768],[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    await page.goto('/?login=1');
    const portrait=page.locator('.journal-portrait img');
    await expect(portrait).toBeVisible();
    const dims=await portrait.evaluate(async image=>{
      await image.decode();
      const screen=document.querySelector('#login-screen');
      const box=image.getBoundingClientRect();
      return {width:image.naturalWidth,height:image.naturalHeight,ratio:box.width/box.height,
        horizontalOverflow:screen.scrollWidth>screen.clientWidth};
    });
    expect([dims.width,dims.height]).toEqual([536,899]);
    expect(dims.ratio).toBeCloseTo(536/899,2);
    expect(dims.horizontalOverflow).toBe(false);
  }
});

test('Poring faces into its direction of travel', async ({page})=>{
  await page.goto('/?login=1');
  await fill(page,'gmtest','gmtest123');
  let release;
  const latch=new Promise(resolve=>{release=resolve;});
  await page.route('**/api/saves',async route=>{await latch;await route.continue();});
  try {
    await page.locator('.login-submit').click();
    const poring=page.locator('#loading .login-poring');
    await expect(poring).toBeVisible();
    const directions=await poring.evaluate(sprite=>{
      const travel=sprite.closest('.login-poring-travel');
      const movement=travel.getAnimations().find(animation=>animation.animationName==='journal-route');
      const facing=sprite.getAnimations().find(animation=>animation.animationName==='journal-facing');
      for(const animation of [movement,facing]) animation.pause();
      return [400,1400,3000,4000].map(time=>{
        movement.currentTime=time; facing.currentTime=time;
        return {x:new DOMMatrixReadOnly(getComputedStyle(travel).transform).m41,
          orientation:new DOMMatrixReadOnly(getComputedStyle(sprite).transform).a};
      });
    });
    expect(directions.map(value=>value.orientation)).toEqual([-1,-1,1,1]);
    expect(directions[1].x).toBeGreaterThan(directions[0].x);
    expect(directions[3].x).toBeLessThan(directions[2].x);
  } finally { release(); }
});

test('switching account servers does not send old tokens or reuse old save keys',async({page})=>{
  const requests=[];
  // The production CSP permits its configured Worker. Permit only the mock
  // test equivalent here; the localhost dev server otherwise uses 'self'.
  await page.route('**/?login=1',async route=>{
    const response=await route.fetch();
    const headers=response.headers();
    headers['content-security-policy']=headers['content-security-policy'].replace("connect-src 'self'","connect-src 'self' https://accounts.example.test");
    await route.fulfill({response,headers});
  });
  await page.addInitScript(()=>{
    window.__RAGNA_API__='https://accounts.example.test';
    sessionStorage.setItem('ragna-tactics:session',JSON.stringify({
      mode:'cloud', username:'Traveler', profileId:'traveler', token:'previous-server-token',slot:1,
      accountRealm:'https://previous.example.test'
    }));
    localStorage.setItem('ragna-tactics:save:v1:traveler:1','keep-old-local-save');
  });
  await page.route('https://accounts.example.test/**',async route=>{
    const r=route.request(),name=new URL(r.url()).pathname;
    if(r.method()!=='OPTIONS') requests.push({name,token:r.headers().authorization});
    const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Allow-Methods':'GET, POST, PUT, OPTIONS'};
    if(r.method()==='OPTIONS') return route.fulfill({status:204,headers:cors});
    const json=name==='/auth/login'?{username:'Traveler',token:'current-server-token',isGm:false}:
      name==='/auth/me'?{username:'Traveler',isGm:false,singlePlayer:true}:name==='/saves'?{saves:{}}:{ok:true};
    return route.fulfill({json,headers:cors});
  });
  await page.goto('/?login=1');
  await expect(page.getByText('Please sign in on the current account server.')).toBeVisible();
  expect(requests).toEqual([]);
  await fill(page,'Traveler');
  await page.locator('.login-submit').click();
  await visibleGame(page);
  expect(requests.some(row=>row.token?.includes('previous-server-token'))).toBe(false);
  expect(requests.some(row=>row.token?.includes('current-server-token'))).toBe(true);
  const cache=await page.evaluate(()=>({
    old:localStorage.getItem('ragna-tactics:save:v1:traveler:1'),
    keys:Object.keys(localStorage).filter(key=>key.includes(':save:v1:realm:'))
  }));
  expect(cache.old).toBe('keep-old-local-save');
  expect(cache.keys).toHaveLength(1);
});


test('legacy persistent credentials are ignored, reload stays signed in and a fresh tab requires sign-in',async({page,context})=>{
  await page.addInitScript(()=>{
    if(localStorage.getItem('session-regression-seeded'))return;
    localStorage.setItem('session-regression-seeded','true');
    localStorage.setItem('ragna-tactics:session',JSON.stringify({
      mode:'cloud',username:'Traveler',profileId:'traveler',token:'legacy-test-bearer',slot:1
    }));
    localStorage.setItem('ragna-tactics:save:v1:traveler:1','existing checkpoint sentinel');
  });
  const credentials=[];
  page.on('request',r=>{const auth=r.headers().authorization;if(auth)credentials.push(auth);});
  await page.goto('/?login=1');
  await expect(page.locator('#login-screen')).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('ragna-tactics:session'))).toBeNull();
  expect(credentials).toEqual([]);
  await fill(page,'gmtest','gmtest123');
  await page.locator('.login-submit').click();
  await visibleGame(page);
  expect(await page.evaluate(()=>Boolean(sessionStorage.getItem('ragna-tactics:session')))).toBe(true);
  expect(await page.evaluate(()=>localStorage.getItem('ragna-tactics:session'))).toBeNull();
  expect(credentials).not.toContain('Bearer legacy-test-bearer');
  await page.reload();
  await visibleGame(page);
  const fresh=await context.newPage();
  await fresh.goto('/?login=1');
  await expect(fresh.locator('#login-screen')).toBeVisible();
  expect(await fresh.evaluate(()=>sessionStorage.getItem('ragna-tactics:session'))).toBeNull();
  expect(await fresh.evaluate(()=>localStorage.getItem('ragna-tactics:save:v1:traveler:1'))).toBe('existing checkpoint sentinel');
  await fresh.close();
});
