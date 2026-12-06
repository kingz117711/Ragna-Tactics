import {test,expect} from '@playwright/test';
import { gunzipSync } from 'node:zlib';
const warned=page=>page.evaluate(()=>{
  const event=new Event('beforeunload',{cancelable:true});
  window.dispatchEvent(event);
  return event.defaultPrevented;
});
const openGame=async page=>{
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect(page.locator('.character-card')).toHaveCount(2);
};
async function acceptHunt(page) {
  await page.locator('#bounty-button').click();
  await page.locator('[data-bounty="accept"][data-id="harvest"]').click();
  await expect(page.locator('[data-bounty-progress="harvest"]')).toContainText('0 /');
  await page.locator('#modal-close').click();
}
test('older cloud responses cannot dismiss a newer progress warning; latest ack clears native warning',async({page,request})=>{
  const username='SaveGuard11',password='guard-example-88';
  const registration=await request.post('/api/auth/register',{data:{username,password,email:'saveguard@example.invalid'}});
  expect(registration.status()).toBe(201);
  const initial=[];
  let release;
  const held=new Promise(r=>{release=r;});
  await page.route('**/api/saves/1',async route=>{
    if(route.request().method()!=='PUT')return route.continue();
    initial.push(route.request().postDataJSON().envelope);
    if(initial.length===1) await held;
    return route.continue();
  });
  await page.goto('/?login=1');
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('.login-submit').click();
  await openGame(page);
  await expect.poll(()=>initial.length).toBe(1);
  expect(await warned(page)).toBe(false); // Time alone is not progress.
  await acceptHunt(page);
  expect(await warned(page)).toBe(true);
  // A tab-hide signal only makes a local checkpoint and never shows a prompt.
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  expect(initial).toHaveLength(1);
  const oldResponse=page.waitForResponse(r=>r.url().endsWith('/api/saves/1')&&r.request().method()==='PUT');
  release(); await oldResponse;
  await expect(page.locator('#save-status')).toContainText('sync pending');
  expect(await warned(page)).toBe(true);
  const dialog=page.waitForEvent('dialog');
  await page.close({runBeforeUnload:true});
  const native=await dialog;
  expect(native.type()).toBe('beforeunload');
  await native.dismiss();
  const newResponse=page.waitForResponse(r=>r.url().endsWith('/api/saves/1')&&r.request().method()==='PUT');
  await expect(page.locator('#save-button')).toHaveCount(0);
  await page.locator('#settings-button').click();
  await expect(page.getByRole('button',{name:'Save now',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Leave game',exact:true}).click();
  await page.getByRole('button',{name:'Save & leave',exact:true}).click();
  expect((await newResponse).ok()).toBe(true);
  await expect(page.locator('#login-screen')).toBeVisible();
  await expect.poll(()=>warned(page)).toBe(false);
  expect(initial[0].state.bounties).toEqual([]);
  expect(initial[1].state.bounties.at(0).id).toBe('harvest');
});

test('local preview progress never installs a cloud close warning',async({page})=>{
  await page.goto('/?skip-login=1');
  await openGame(page);
  await acceptHunt(page);
  expect(await warned(page)).toBe(false);
});

test('confirmed compressed saves clear the unsynced warning and preserve progress', async ({page, request}) => {
  const username = 'PackedSave11', password = 'compressed-example-88';
  const registered = await request.post('/api/auth/register', {data: {username, password, email:'compressed@example.invalid'}});
  expect(registered.status()).toBe(201);
  const { token } = await registered.json();
  const accepted = [];
  await page.route(/\/api\/auth\/me(?:\?|$)/, async route => {
    const response = await route.fetch();
    await route.fulfill({response, json: {...await response.json(), saveCodec:'gzip-v1'}});
  });
  await page.route('**/api/saves/1', async route => {
    if (route.request().method() !== 'PUT') return route.continue();
    const { codec, data } = route.request().postDataJSON();
    expect(codec).toBe('gzip-v1');
    const envelope = JSON.parse(gunzipSync(Buffer.from(data, 'base64')).toString('utf8'));
    const response = await route.fetch({postData: {envelope}});
    expect(response.ok()).toBe(true);
    accepted.push(envelope);
    await route.fulfill({response});
  });
  await page.goto('/?login=1');
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('.login-submit').click();
  await openGame(page);
  await expect.poll(() => accepted.length).toBe(1);
  await acceptHunt(page);
  expect(await warned(page)).toBe(true);
  const response = page.waitForResponse(r => r.url().endsWith('/api/saves/1') && r.request().method() === 'PUT');
  await expect(page.locator('#save-button')).toHaveCount(0);
  await page.locator('#settings-button').click();
  await expect(page.getByRole('button',{name:'Save now',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Leave game',exact:true}).click();
  await page.getByRole('button',{name:'Save & leave',exact:true}).click();
  expect((await response).ok()).toBe(true);
  await expect.poll(() => warned(page)).toBe(false);
  expect(accepted[1].state.bounties.at(0).id).toBe('harvest');
  const saved = await request.get('/api/saves/1', {headers: {Authorization: `Bearer ${token}`}});
  expect((await saved.json()).envelope).toEqual(accepted[1]);
});

test('a device with only its previous checkpoint restores progress at the real game entry',async({page})=>{
  const {createGame}=await import('../../src/sim.js');
  const {encodeSave}=await import('../../src/persistence.js');
  const game=createGame(88);
  game.characters[0].name='Recovered Aster';
  game.inventory.zeny=4321;
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:backup:v1',raw),encodeSave(game));
  await page.goto('/?skip-login=1');
  await openGame(page);
  await expect(page.locator('.character-card').filter({hasText:'Recovered Aster'})).toHaveCount(1);
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.inventory.zeny)).toBe(4321);
});

test('cloud recovery ignores a corrupt local timestamp and opens the newer valid checkpoint on mobile',async({page})=>{
  const {createGame}=await import('../../src/sim.js');
  const {encodeSave,saveKeysFor}=await import('../../src/persistence.js');
  await page.setViewportSize({width:390,height:844});
  const username='RecoveryPilot', game=createGame(91);
  game.characters[0].name='Local Backup';
  const now=Date.now(), backup=encodeSave(game,now-30000);
  const corrupt=JSON.parse(encodeSave(game,now-1000));
  corrupt.state.characters[0].level=0;
  game.characters[0].name='Recovered Cloud';
  const remote=JSON.parse(encodeSave(game,now-20000));
  const keys=saveKeysFor(username,1);
  await page.addInitScript(({keys,corrupt,backup})=>{
    localStorage.setItem(keys.saveKey,corrupt);
    localStorage.setItem(keys.backupKey,backup);
  },{keys,corrupt:JSON.stringify(corrupt),backup});
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    const method=route.request().method();
    const ok=json=>route.fulfill({json});
    if(path==='/api/auth/login')return ok({username,token:'mock-token'});
    if(path==='/api/auth/me')return ok({username,singlePlayer:true});
    if(path==='/api/saves')return ok({saves:{1:{savedAt:remote.savedAt}}});
    if(path==='/api/saves/1')return ok(method==='GET'?{envelope:remote}:{ok:true});
    return route.fulfill({status:404,json:{error:'fixture-only'}});
  });
  await page.goto('/?login=1');
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill('fixture-checkpoint-55');
  await page.locator('.login-submit').click();
  await openGame(page);
  await expect(page.locator('.character-card').filter({hasText:'Recovered Cloud'})).toHaveCount(1);
  await expect.poll(()=>page.evaluate(id=>JSON.parse(localStorage.getItem(id)).state.characters[0].name,keys.saveKey)).toBe('Recovered Cloud');
});
