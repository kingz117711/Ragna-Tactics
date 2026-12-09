import {test,expect} from '@playwright/test';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

const key='ragna-tactics:save:v1';
test('silent login replay leaves checkpoint intact and normal retry settles once',async({page})=>{
 test.setTimeout(75000);
 const state=createGame(183);
 const id=state.characters[0].id;
 expect(command(state,{type:'deploy',ids:[id],mapId:'meadow'})).toBeNull();
 const raw=encodeSave(state,Date.now()-45_000);
 await page.route('https://**',route=>route.abort());
 await page.addInitScript(({key,raw})=>{
  const first=!localStorage.getItem(key);
  sessionStorage.removeItem('offline-test-elapsed');
  if(first){
   localStorage.setItem(key,raw);
   const timeout=window.setTimeout.bind(window);
   window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===180000?750:ms,...args);
  }
  const BrowserWorker=window.Worker;
  window.Worker=class extends BrowserWorker {
   postMessage(data){
    if(data.mode==='offline'){
     sessionStorage.setItem('offline-test-elapsed',String(data.elapsed));
     if(first)return;
    }
    super.postMessage(data);
   }
  };
 },{key,raw});
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.getByText('Could not catch up on farming. Your last saved checkpoint is unchanged.')).toBeVisible({timeout:35000});
 expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe(raw);
 const started=JSON.parse(raw);
 await page.getByRole('button',{name:'Try again'}).click();
 await expect(page.locator('#loading')).toBeHidden({timeout:35000});
 await expect(page.getByRole('heading',{name:'South Prontera'})).toBeVisible();
 const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 await expect.poll(async()=>(await read()).savedAt).toBeGreaterThan(started.savedAt+40000);
 const after=await read();
 const replayed=await page.evaluate(()=>Number(sessionStorage.getItem('offline-test-elapsed')));
 expect(replayed).toBeGreaterThan(40);
 expect(Math.abs(after.state.time-started.state.time-replayed)).toBeLessThan(1);
});

test('login replay keeps accepting progress beyond the original no-response deadline',async({page})=>{
 test.setTimeout(75000);
 const state=createGame(184);
 expect(command(state,{type:'deploy',ids:[state.characters[0].id],mapId:'meadow'})).toBeNull();
 await page.route('https://**',route=>route.abort());
 await page.addInitScript(({key,raw})=>{
   localStorage.setItem(key,raw);
   const timeout=window.setTimeout.bind(window);
   window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===180000?1200:ms,...args);
   const BrowserWorker=window.Worker;
   window.Worker=class extends BrowserWorker {
     set onmessage(handler){
       let at=performance.now();
       super.onmessage=event=>{
          at=Math.max(at,performance.now())+125;
          timeout(()=>handler(event),at-performance.now());
       };
     }
   };
 },{key,raw:encodeSave(state,Date.now()-45_000)});
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.getByText(/Catching up on farming… \d+% replayed/)).toBeVisible({timeout:35000});
 await expect(page.locator('#loading')).toBeHidden({timeout:35000});
 await expect(page.getByRole('heading',{name:'Welcome back, leader.'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Try again'})).toHaveCount(0);
});

test('a silent signed-in replay does not advance the local or cloud checkpoint',async({page})=>{
 test.setTimeout(75000);
 const state=createGame(185), username='OfflineFixture', writes=[];
 expect(command(state,{type:'deploy',ids:[state.characters[0].id],mapId:'meadow'})).toBeNull();
 const raw=encodeSave(state,Date.now()-45_000), envelope=JSON.parse(raw);
 await page.route('https://**',route=>route.abort());
 await page.route('**/api/**',async route=>{
   const req=route.request(), path=new URL(req.url()).pathname;
   const reply=(json,status=200)=>route.fulfill({status,json});
   if(req.method()==='PUT'){writes.push(path);return reply({error:'This fixture never accepts writes'},409);}
   if(path==='/api/auth/login')return reply({username,token:'disposable-test-token'});
   if(path==='/api/auth/me')return reply({username,singlePlayer:true,saveCheckpointProtocol:1,cardSaveProtocol:1,cardSaveRouteProtocol:1});
   if(path==='/api/saves')return reply({saves:{1:{savedAt:envelope.savedAt}}});
   if(path==='/api/save-protocol/v1/slots/1'||path==='/api/saves/1')return reply({envelope,checkpoint:110});
   return reply({error:'Not part of the offline fixture'},404);
 });
 await page.addInitScript(()=>{
  const timeout=window.setTimeout.bind(window);
  window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===180000?750:ms,...args);
  const BrowserWorker=window.Worker;
  window.Worker=class extends BrowserWorker {
   postMessage(data){if(data.mode!=='offline')super.postMessage(data);}
  };
 });
 await page.goto('/?login=1');
 await page.locator('[name="username"]').fill(username);
 await page.locator('[name="password"]').fill('isolated-disposable-only');
 await page.locator('.login-submit').click();
 const failure=page.getByText('Could not catch up on farming. Your last saved checkpoint is unchanged.');
 await expect(failure).toBeVisible({timeout:35000});
 const stored=()=>page.evaluate(()=>Object.values(localStorage).flatMap(v=>{
   try{const item=JSON.parse(v);return item.format==='ragna-tactics'?[item.savedAt]:[];}catch{return [];}
 }));
 expect(await stored()).toContain(envelope.savedAt);
 // The actual reload control fires pagehide; this must never stamp the old
 // incomplete replay as current. The second attempt remains deliberately silent.
 await page.getByRole('button',{name:'Try again'}).click();
 await expect(failure).toBeVisible({timeout:35000});
 expect((await stored()).every(time=>time===envelope.savedAt)).toBe(true);
 expect(writes).toEqual([]);
});
