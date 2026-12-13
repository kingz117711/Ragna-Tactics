import {chromium,test,expect} from '@playwright/test';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

const key='ragna-tactics:save:v1';
test('silent login worker recovers in this tab and settles exactly once',async({page})=>{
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
   window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===12000||ms===180000?750:ms,...args);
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
 const started=JSON.parse(raw);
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

test('both signed-in replay routes failing never advance local or cloud checkpoint',async({page})=>{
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
  window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===12000||ms===180000?750:ms,...args);
  const BrowserWorker=window.Worker, clone=window.structuredClone;
  let stalled;
  window.Worker=class extends BrowserWorker {
   postMessage(data){if(data.mode==='offline'){stalled=true;return;}super.postMessage(data);}
  };
  window.structuredClone=(input,...args)=>{
   if(stalled&&input?.maps?.meadow&&input?.characters)throw new DOMException('Isolated replay clone failure','DataCloneError');
   return clone(input,...args);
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

test('a fresh browser with a blocked Worker opens the older cloud save, never the other browser’s local copy',async({browser,baseURL})=>{
 test.setTimeout(75000);
 const state=createGame(186), username='OfflineFixture';
 expect(command(state,{type:'deploy',ids:[state.characters[0].id],mapId:'meadow'})).toBeNull();
 const cloud=JSON.parse(encodeSave(state,Date.now()-50_000)), prior=JSON.parse(encodeSave(state,Date.now()));
 prior.state.characters[0].name='Brave local only';
 const alternate=browser.browserType().name()==='webkit'&&process.env.PLAYWRIGHT_CHROMIUM_PATH
  ?await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH}):null;
 const brave=await (alternate||browser).newContext(), safari=await browser.newContext();
 try{
  // Use different storage partitions like Brave and Safari. Give only the
  // first browser the newer, device-only copy. These never hit production.
  await brave.addInitScript(({key,prior})=>localStorage.setItem(key,JSON.stringify(prior)),{key,prior});
  const first=await brave.newPage();
  await first.route('**/__brave-local-checkpoint',r=>r.fulfill({contentType:'text/html',body:'<title>Isolated local checkpoint</title>'}));
  await first.goto(baseURL+'/__brave-local-checkpoint');
  expect(await first.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.characters[0].name,key)).toBe('Brave local only');
  const page=await safari.newPage(), writes=[];
  await page.route('https://**',route=>route.abort());
  await page.route('**/api/**',async route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   const reply=(json,status=200)=>route.fulfill({status,json});
   if(req.method()==='PUT'){
    const body=req.postDataJSON();
    writes.push(body);
    return reply({checkpoint:111});
   }
   if(path==='/api/auth/login')return reply({username,token:'disposable-test-token'});
   if(path==='/api/auth/me')return reply({username,singlePlayer:true,saveCheckpointProtocol:1,cardSaveProtocol:1,cardSaveRouteProtocol:1});
   if(path==='/api/saves')return reply({saves:{1:{savedAt:cloud.savedAt}}});
   if(path==='/api/save-protocol/v1/slots/1'||path==='/api/saves/1')return reply({envelope:cloud,checkpoint:110});
   return reply({error:'Not part of the offline fixture'},404);
  });
  await page.addInitScript(()=>{
   const NativeWorker=window.Worker;
   window.Worker=class extends NativeWorker {
    postMessage(data,...args){
     if(data.mode==='offline'){
      setTimeout(()=>this.dispatchEvent(new Event('error',{cancelable:true})),0);
      return;
     }
     super.postMessage(data,...args);
    }
   };
  });
  await page.goto(baseURL+'/?login=1');
  await page.locator('[name="username"]').fill(username);
  await page.locator('[name="password"]').fill('isolated-disposable-only');
  await page.locator('.login-submit').click();
  await expect(page.getByRole('heading',{name:'Welcome back, leader.'})).toBeVisible({timeout:35000});
  await expect(page.locator('#loading')).toBeHidden();
  const stored=()=>page.evaluate(()=>Object.values(localStorage).flatMap(v=>{
   try{const item=JSON.parse(v);return item.format==='ragna-tactics'?[item]:[];}catch{return [];}
  }));
  await expect.poll(async()=>Math.max(0,...(await stored()).map(x=>x.state.time))).toBeGreaterThan(45);
  const newest=(await stored()).sort((a,b)=>b.savedAt-a.savedAt)[0];
  expect(newest.state.characters[0].name).toBe(cloud.state.characters[0].name);
  expect(newest.state.time).toBeLessThan(90);
  expect(writes.every(body=>body.expectedCheckpoint===110||body.expectedCheckpoint===111)).toBe(true);
  expect(await first.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.characters[0].name,key)).toBe('Brave local only');
 }finally{await Promise.all([brave.close(),safari.close()]);await alternate?.close();}
});

test('offline replay starts while startup artwork is still waiting and saves once', async ({page}) => {
 await page.setViewportSize({width:390,height:844});
 test.setTimeout(75000);
 const state=createGame(901);
 expect(command(state,{type:'deploy',ids:[state.characters[0].id],mapId:'meadow'})).toBeNull();
 const raw=encodeSave(state,Date.now()-43_000);
 await page.route('https://**',route=>route.abort());
 let finishArt;
 const releaseArt=new Promise(resolve=>{finishArt=resolve;});
 await page.route('**/assets/index.json*',async route=>{await releaseArt;await route.continue();});
 await page.addInitScript(({key,raw})=>{
   localStorage.setItem(key,raw);
   const NativeWorker=window.Worker;
   window.Worker=class extends NativeWorker {
     postMessage(data,...args){
       if(data.mode==='offline')sessionStorage.setItem('overlap-elapsed',String(data.elapsed));
       return super.postMessage(data,...args);
     }
   };
 },{key,raw});
 const initial=JSON.parse(raw);
 try{
   await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
   await expect.poll(()=>page.evaluate(()=>Number(sessionStorage.getItem('overlap-elapsed'))),{timeout:12000}).toBeGreaterThan(40);
   await expect(page.locator('#loading')).toBeVisible();
   expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).savedAt,key)).toBe(initial.savedAt);
 }finally{finishArt();}
 await expect(page.locator('#loading')).toBeHidden({timeout:35000});
 await expect(page.getByRole('heading',{name:'Welcome back, leader.'})).toBeVisible();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).savedAt,key)).toBeGreaterThan(initial.savedAt+40000);
 const after=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 const elapsed=await page.evaluate(()=>Number(sessionStorage.getItem('overlap-elapsed')));
 expect(Math.abs(after.state.time-initial.state.time-elapsed)).toBeLessThan(1);
});

test('artwork failure leaves a completed offline computation uncommitted', async ({page}) => {
 test.setTimeout(75000);
 const state=createGame(903);
 expect(command(state,{type:'deploy',ids:[state.characters[0].id],mapId:'meadow'})).toBeNull();
 const raw=encodeSave(state,Date.now()-43_000), initial=JSON.parse(raw);
 await page.route('https://**',route=>route.abort());
 let rejectArt;
 const artwork=new Promise(resolve=>{rejectArt=resolve;});
 await page.route('**/assets/index.json*',async route=>{await artwork;await route.abort();});
 await page.addInitScript(({key,raw})=>{
   localStorage.setItem(key,raw);
   const NativeWorker=window.Worker;
   window.Worker=class extends NativeWorker {
     set onmessage(handler){
       super.onmessage=event=>{
         if(event.data?.state&&event.data?.report)sessionStorage.setItem('isolated-replay-result','done');
         handler(event);
       };
     }
   };
 },{key,raw});
 try{
   await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
   await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('isolated-replay-result')),{timeout:12000}).toBe('done');
   expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).savedAt,key)).toBe(initial.savedAt);
 }finally{rejectArt();}
 await expect(page.getByRole('button',{name:'Try again'})).toBeVisible({timeout:12000});
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(raw);
 await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(raw);
});
