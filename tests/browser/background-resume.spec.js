import {expect,test} from '@playwright/test';
import {command,createGame,advance} from '../../src/sim.js';
import {encodeSave,decodeSave} from '../../src/persistence.js';

const key='ragna-tactics:save:v1';
const checkpoint=page=>page.evaluate(k=>localStorage.getItem(k),key);
const fieldPixels=page=>page.locator('#battlefield').evaluate(canvas=>canvas.toDataURL());
async function visible(page,shown) {
  await page.evaluate(value=>{
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>!value});
    document.dispatchEvent(new Event('visibilitychange'));
  },shown);
}
async function boot(page) {
  const game=createGame(2341);
  assertDeploy(game);
  await page.addInitScript(({raw,k})=>{
    if (!localStorage.getItem(k)) localStorage.setItem(k,raw);
    const BrowserWorker=window.Worker, clone=window.structuredClone;
    window.structuredClone=(input,...args)=>{
      if(window.failResumeCloneArmed&&input?.maps?.meadow&&input?.characters){
        window.failResumeCloneArmed=false;
        throw new DOMException('Injected catch-up clone failure','DataCloneError');
      }
      return clone(input,...args);
    };
    window.Worker=class extends BrowserWorker {
      constructor(url,options) {
        if (String(url).includes('offline-worker') && window.failNextResumeWorker) {
          window.failNextResumeWorker=false;
          window.failResumeCloneArmed=!!window.failNextResumeFallback;
          window.failNextResumeFallback=false;
          throw new Error('Injected worker constructor failure');
        }
        super(url,options);
      }
      postMessage(message,...args) {
        if (message.mode==='active-tab') {
          (window.resumeRequests??=[]).push(message.elapsed);
          if (window.pauseResumeWorker) {
            window.pauseResumeWorker=false;
            window.releaseResumeWorker=()=>super.postMessage(message,...args);
            return;
          }
        }
        return super.postMessage(message,...args);
      }
    };
  },{raw:encodeSave(game),k:key});
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect(page.locator('#save-status')).toContainText('Saved');
}
function assertDeploy(game) {
  expect(command(game,{type:'deploy',ids:['c1','c2'],mapId:'meadow'})).toBeNull();
}

test('switching away again during an active worker settles both intervals once without an offline popup',async({page,browserName})=>{
  await boot(page);
  await visible(page,false);
  const beforeRaw=await checkpoint(page), before=JSON.parse(beforeRaw);
  // Headless WebKit can return blank canvas readbacks; its timing and save
  // assertions still exercise the actual compatibility Worker.
  const frozen=browserName==='chromium'?await fieldPixels(page):null;
  await page.evaluate(()=>{window.pauseResumeWorker=true});
  await page.clock.setFixedTime(new Date(before.savedAt+12_000));
  await visible(page,true);
  await expect.poll(()=>page.evaluate(()=>Boolean(window.releaseResumeWorker))).toBe(true);
  await expect(page.locator('.battlefield #background-progress [role=status]')).toHaveText('Catching up on farming…');
  if(frozen!==null)expect(await fieldPixels(page)).toBe(frozen);
  expect(await checkpoint(page)).toBe(beforeRaw);
  await page.clock.setFixedTime(new Date(before.savedAt+20_000));
  await visible(page,false);
  await page.clock.setFixedTime(new Date(before.savedAt+40_000));
  await visible(page,true);
  const started=Date.now();
  await page.evaluate(()=>window.releaseResumeWorker());
  const expected=decodeSave(beforeRaw,before.savedAt).state;
  advance(expected,12,{effects:false,activeTabCatchup:true});
  advance(expected,20,{effects:false,activeTabCatchup:true});
  await expect.poll(async()=>JSON.parse(await checkpoint(page)).savedAt,{timeout:15000}).toBe(before.savedAt+40_000);
  await expect(page.locator('#background-progress')).toHaveCount(0);
  await expect(page.locator('#modal')).toBeHidden();
  const after=JSON.parse(await checkpoint(page)).state;
  expect(after.time).toBeCloseTo(expected.time,6);
  expect(after.inventory.zeny).toBe(expected.inventory.zeny);
  expect(after.milestones.enemiesDefeated).toBe(expected.milestones.enemiesDefeated);
  expect(after.inventory.cards).toEqual(expected.inventory.cards);
  expect(after.characters.map(c=>[c.exp,c.jobExp,c.level,c.jobLevel]))
    .toEqual(expected.characters.map(c=>[c.exp,c.jobExp,c.level,c.jobLevel]));
  expect(await page.evaluate(()=>window.resumeRequests)).toEqual([12,20]);
  if(frozen!==null)expect(await fieldPixels(page)).not.toBe(frozen);
  console.info('32s two-batch worker resume (eight visible seconds excluded) after release:',Date.now()-started,'ms');
});

test('both replay routes failing leaves the saved timestamp unchanged until Retry earns the unpaid time',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await boot(page);
  await visible(page,false);
  const beforeRaw=await checkpoint(page),before=JSON.parse(beforeRaw);
  await page.evaluate(()=>{window.failNextResumeWorker=true;window.failNextResumeFallback=true});
  await page.clock.setFixedTime(new Date(before.savedAt+18_000));
  await visible(page,true);
  const retry=page.getByRole('button',{name:'Retry catch-up'});
  await expect(retry).toBeVisible();
  await page.clock.setFixedTime(new Date(before.savedAt+24_000));
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  expect(await checkpoint(page)).toBe(beforeRaw);
  await retry.click();
  await expect(page.locator('#loading')).toBeHidden();
  await expect.poll(async()=>JSON.parse(await checkpoint(page)).savedAt,{timeout:15000}).toBe(before.savedAt+24_000);
  await expect(page.locator('#background-progress')).toHaveCount(0);
  expect(JSON.parse(await checkpoint(page)).state.time-before.state.time).toBeCloseTo(18,6);
  expect(await page.evaluate(()=>window.resumeRequests)).toEqual([18]);
  await expect(page.locator('#modal')).toBeHidden();
});

test('a quick tab return does not show a farming veil or start a worker',async({page})=>{
  await boot(page);
  await visible(page,false);
  const before=JSON.parse(await checkpoint(page));
  await page.clock.setFixedTime(new Date(before.savedAt+700));
  await visible(page,true);
  await expect.poll(async()=>JSON.parse(await checkpoint(page)).savedAt).toBe(before.savedAt+700);
  await expect(page.locator('#background-progress')).toHaveCount(0);
  expect(await page.evaluate(()=>window.resumeRequests??[])).toEqual([]);
});

test('a blocked Worker automatically catches up the active tab once',async({page})=>{
 await boot(page);
 await visible(page,false);
 const beforeRaw=await checkpoint(page),before=JSON.parse(beforeRaw);
 await page.evaluate(()=>{window.failNextResumeWorker=true;});
 await page.clock.setFixedTime(new Date(before.savedAt+18_000));
 await visible(page,true);
 await expect.poll(async()=>JSON.parse(await checkpoint(page)).savedAt,{timeout:15000}).toBe(before.savedAt+18_000);
 expect(JSON.parse(await checkpoint(page)).state.time-before.state.time).toBeCloseTo(18,6);
 await expect(page.getByRole('button',{name:'Retry catch-up'})).toHaveCount(0);
 await expect(page.locator('#modal')).toBeHidden();
 expect(await page.evaluate(()=>window.resumeRequests??[])).toEqual([]);
});

test('closing the tab with unpaid replay preserves the prior save; reload settles once',async({page})=>{
  await boot(page);
  await visible(page,false);
  const raw=await checkpoint(page), before=JSON.parse(raw);
  await page.evaluate(()=>{window.pauseResumeWorker=true;});
  await page.clock.setFixedTime(new Date(before.savedAt+18_000));
  await visible(page,true);
  await expect.poll(()=>page.evaluate(()=>window.resumeRequests)).toEqual([18]);
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  expect(await checkpoint(page)).toBe(raw);
  await page.reload();
  await expect(page.locator('#loading')).toBeHidden({timeout:20_000});
  const result=JSON.parse(await checkpoint(page));
  expect(result.savedAt).toBe(before.savedAt+18_000);
  const expected=decodeSave(raw,before.savedAt).state;
  expect(result.state.time-before.state.time).toBeCloseTo(18,6);
  expect(result.state.time).toBeGreaterThan(expected.time);
  expect(await page.evaluate(()=>window.resumeRequests??[])).toEqual([]);
});
