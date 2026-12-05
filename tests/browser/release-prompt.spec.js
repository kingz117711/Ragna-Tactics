import {test,expect} from '@playwright/test';
const old='aaaaaaaaaaaaaaaaaaaa', next='bbbbbbbbbbbbbbbbbbbb';
async function setup(page,{invalidRefresh=false,signIn}={}){
  const paths=[];
  await page.route(url=>url.pathname==='/',async route=>{
    const r=await route.fetch();
    const version=new URL(route.request().url()).searchParams.get('build')===next?next:old;
    await route.fulfill({response:r,body:(await r.text()).replace('__RAGNA_RELEASE__',version)});
  });
  await page.route(url=>url.pathname==='/release.json'||url.pathname==='/release-refresh.json',async route=>{
    const {pathname}=new URL(route.request().url());paths.push(pathname);
    if(invalidRefresh&&pathname==='/release-refresh.json')return route.fulfill({status:200,contentType:'text/html',body:'<html>unavailable</html>'});
    await route.fulfill({json:{revision:next}});
  });
  await page.goto(signIn ? '/?login=1' : '/');
  if(signIn){
    await page.locator('input[name="username"]').fill(signIn.username);
    await page.locator('input[name="password"]').fill(signIn.password);
    await page.locator('.login-submit').click();
  }
  const banner=page.locator('#release-prompt');
  await expect(banner).toBeVisible();
  return {banner,paths};
}

test('available update waits for a click, saves locally and reloads into the new revision',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const {banner,paths}=await setup(page);
  const last=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).savedAt);
  const start=await last();
  await expect(banner).toContainText('A game update is ready.');
  expect(new URL(page.url()).searchParams.has('build')).toBe(false);
  expect(paths.filter(v=>v==='/release-refresh.json')).toHaveLength(0);
  await banner.getByRole('button',{name:'Save & reload',exact:true}).click();
  await expect(page).toHaveURL(new RegExp('build='+next));
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect(page.locator('.character-card').first()).toBeVisible();
  expect(await last()).toBeGreaterThanOrEqual(start);
  await expect(banner).toBeHidden();
  expect(paths.filter(v=>v==='/release-refresh.json')).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('if the release is not verified after saving, the game stays open',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const {banner}=await setup(page,{invalidRefresh:true});
  await banner.getByRole('button',{name:'Save & reload',exact:true}).click();
  await expect(banner).toContainText('Progress saved. Could not confirm the update; try again.');
  expect(new URL(page.url()).searchParams.has('build')).toBe(false);
  await expect(banner.getByRole('button',{name:'Save & reload',exact:true})).toBeEnabled();
  await banner.getByRole('button',{name:'Later',exact:true}).click();
  await expect(banner).toBeHidden();
  await expect(page.locator('.character-card').first()).toBeVisible();
});

test('signed-in update will not reload until the cloud checkpoint is acknowledged',async({page,request})=>{
  const username='ReleaseGuard11',password='release-check-88';
  const registration=await request.post('/api/auth/register',{data:{username,password,email:'releaseguard@example.invalid'}});
  expect(registration.status()).toBe(201);
  let fail=false, puts=0;
  await page.route('**/api/saves/1',route=>{
    if(route.request().method()!=='PUT')return route.continue();
    puts++;
    if(fail)return route.fulfill({status:503,json:{error:'Fixture connection lost.'}});
    return route.continue();
  });
  const {banner,paths}=await setup(page,{signIn:{username,password}});
  await expect.poll(()=>puts).toBeGreaterThan(0);
  fail=true;
  await banner.getByRole('button',{name:'Save & reload',exact:true}).click();
  await expect(banner).toContainText('the cloud did not confirm');
  await expect(banner.getByRole('button',{name:'Download backup'})).toBeVisible();
  await expect(banner.getByRole('button',{name:'Reload from browser save'})).toBeVisible();
  expect(new URL(page.url()).searchParams.has('build')).toBe(false);
  expect(paths).not.toContain('/release-refresh.json');
  fail=false;
  await banner.getByRole('button',{name:'Retry save & reload',exact:true}).click();
  await expect(page).toHaveURL(new RegExp('build='+next));
  await expect(page.locator('#login-screen')).toBeHidden();
  await expect(page.locator('.character-card')).toHaveCount(2);
  expect(paths.filter(v=>v==='/release-refresh.json')).toHaveLength(1);
});
