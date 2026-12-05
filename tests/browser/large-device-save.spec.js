import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createGame} from '../../src/sim.js';
import {encodeSave,decodeSave} from '../../src/persistence.js';
import {CARDS,GEAR_ITEMS} from '../../src/data.js';

test('full browser storage retains exact gear rolls across device-save sign-out and sign-in',async({page})=>{
  test.setTimeout(65000);
  const game=createGame(41), card=Object.keys(CARDS)[0];
  const gear=Array.from({length:2653},(_,i)=>{
    const itemId=['knife','rod','sword'][i%3];
    return {uid:'fixture_'+i,itemId,refine:i%11,affixes:[
      {id:'mighty',value:2+i%7},{id:'arcane',value:3+i%8},{id:'keen',value:2+i%7},
    ],...(GEAR_ITEMS[itemId].slots>0&&i%8===0?{cards:[card]}:{})};
  });
  game.inventory.gearItems=gear;
  game.inventory.gear={knife:885,rod:884,sword:884};
  const cloud=JSON.parse(encodeSave(game));
  let logoutCount=0, writeCount=0;
  await page.addInitScript(()=>{
    window.__RAGNA_API__='/api';
    if(!localStorage.getItem('fixture-space'))localStorage.setItem('fixture-space','x'.repeat(4_300_000));
  });
  const username='GuardDemo', token='fixture-token';
  await page.route('**/api/**',async route=>{
    const req=route.request(), path=new URL(req.url()).pathname;
    const reply=(json,status=200)=>route.fulfill({status,json});
    if(path==='/api/auth/login'||path==='/api/auth/me')return reply({username,token,singlePlayer:true});
    if(path==='/api/auth/logout'){logoutCount++;return reply({ok:true});}
    if(path==='/api/saves')return reply({saves:{1:{savedAt:cloud.savedAt}}});
    if(path==='/api/saves/1'&&req.method()==='GET')return reply({envelope:cloud});
    if(path==='/api/saves/1'&&req.method()==='PUT'){writeCount++;return reply({error:'Fixture refuses writes'},503);}
    return reply({},404);
  });
  const signIn=async()=>{
    await page.locator('input[name="username"]').fill(username);
    await page.locator('input[name="password"]').fill('fixture-test-only');
    await page.locator('.login-submit').click();
    await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    await expect(page.locator('#settings-button')).toBeVisible();
  };
  await page.goto('/?login=1');
  await signIn();
  await page.locator('#bounty-button').click();
  await page.locator('[data-bounty="accept"][data-id="harvest"]').click();
  await page.locator('#modal-close').click();
  await page.locator('#settings-button').click();
  await page.getByRole('button',{name:'Leave game',exact:true}).click();
  await page.getByRole('button',{name:'Save & leave',exact:true}).click();
  await expect(page.getByText('Your progress is saved on this device. Cloud saving was not confirmed.',{exact:true})).toBeVisible();
  expect(writeCount).toBeGreaterThan(0);
  expect(logoutCount).toBe(0);
  expect(await page.evaluate(()=>Object.keys(localStorage)
    .some(key=>key.startsWith('ragna-tactics:save:v1:')&&key.endsWith(':guarddemo:1')))).toBe(false);
  await page.getByRole('button',{name:'Use device save & leave',exact:true}).click();
  await expect(page.locator('#login-screen')).toBeVisible();
  expect(logoutCount).toBe(1);
  const putsBeforeLogin=writeCount;
  await signIn();
  await page.locator('#settings-button').click();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export save',exact:true}).click();
  const snapshot=decodeSave(await readFile(await (await download).path(),'utf8'));
  expect(snapshot.state.inventory.gearItems).toEqual(gear);
  expect(snapshot.state.bounties[0].id).toBe('harvest');
  expect(writeCount).toBe(putsBeforeLogin);
});
