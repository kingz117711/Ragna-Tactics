import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/x/0AAAAASUVORK5CYII=','base64');

async function boot(page,{worker=false,skipFirst=false,slowFirst=false}={}){
 const s=createGame(923), c=s.characters[0];
 Object.assign(c,{job:'assassin',level:50,jobLevel:32,skills:{sonic_blow:10},activeSkills:['sonic_blow'],activeSkill:'sonic_blow'});
 expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 const raw=encodeSave(s,Date.now());
 await page.addInitScript(({raw,worker,skipFirst,slowFirst})=>{
  if (!localStorage.getItem('ragna-tactics:save:v1')) localStorage.setItem('ragna-tactics:save:v1',raw);
  if (!worker) return;
  const epoch=Date.now.bind(Date);
  let offset=0, activeJobs=0, fixedEpoch=null;
  Date.now=()=>(fixedEpoch??epoch())+offset;
  window.qaFreezeEpoch=()=>{fixedEpoch=epoch();};
  window.qaVisibility=(hidden,newOffset=offset)=>{
    offset=newOffset;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
    document.dispatchEvent(new Event('visibilitychange'));
  };
  window.qaJobs=[];
  if(skipFirst||slowFirst){
    const nativeTimeout=window.setTimeout.bind(window);
    window.setTimeout=(fn,ms,...args)=>nativeTimeout(fn,ms===120000&&(skipFirst&&activeJobs===0||slowFirst&&activeJobs<=1)?(slowFirst?1100:800):ms,...args);
  }
  const WorkerNative=window.Worker;
  window.Worker=class extends WorkerNative {
    set onmessage(handler){
      let nextAt=0;
      super.onmessage=event=>{
        if(!this.qaSlow)return handler(event);
        nextAt=Math.max(performance.now(), nextAt)+180;
        setTimeout(()=>handler(event),nextAt-performance.now());
      };
    }
    postMessage(message,options){
      window.qaJobs.push({mode:message.mode,elapsed:message.elapsed});
      if(message.mode==='active-tab'&&++activeJobs===1){
        if(skipFirst)return;
        this.qaSlow=slowFirst;
      }
      return super.postMessage(message,options);
    }
  };
 },{raw,worker,skipFirst,slowFirst});
 await page.route('**/*',r=>{
   const u=r.request().url();
   if(!u.startsWith('http://127.0.0.1')||!['GET','HEAD'].includes(r.request().method()))return r.abort();
   if(process.env.RT_HUD_STUB_ART==='1'&&new URL(u).pathname==='/src/sprites.js')
     return r.fulfill({contentType:'text/javascript',body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`});
   if(/\/assets\/.*\.(png|webp)(\?|$)/.test(u))return r.fulfill({contentType:'image/png',body:PNG});
   return r.continue();
 });
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await page.evaluate(()=>{qaJobs.length=0;});
 return {errors,c};
}

test('silent Worker shows recovery without a save advance, then real retry pays the queued interval once',async({page})=>{
 const {errors}=await boot(page,{worker:true,skipFirst:true});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')));
 await page.evaluate(()=>qaVisibility(true));const before=await read();
 await page.evaluate(()=>qaVisibility(false,18000));
 await expect(page.getByRole('button',{name:'Retry catch-up'})).toBeVisible({timeout:10000});
 await expect(page.locator('#background-progress')).toHaveCount(0);
 expect((await read()).state.time).toBe(before.state.time);
 expect((await read()).savedAt).toBe(before.savedAt);
 await page.getByRole('button',{name:'Retry catch-up'}).click();
 await expect.poll(async()=>(await read()).savedAt).toBeGreaterThan(before.savedAt+17500);
 await expect(page.locator('#background-progress')).toHaveCount(0);
 const after=await read();
 const jobs=(await page.evaluate(()=>qaJobs)).filter(j=>j.mode==='active-tab');
 expect(jobs).toHaveLength(2);
 expect(jobs[1].elapsed).toBeGreaterThanOrEqual(18);
 // Under load the recovery click can happen seconds later. Compare with the
 // actual interval passed to the successful worker, not a wall-clock ceiling.
 expect(Math.abs(after.state.time-before.state.time-jobs[1].elapsed)).toBeLessThan(.5);
 expect(errors).toEqual([]);
});
test('a sub-two-second background gap resumes without a Worker or covering the field',async({page})=>{
 const {errors}=await boot(page,{worker:true});
 // Simulate exactly 800 ms of browser wall time. Real scheduling delays on
 // loaded runners can turn an 800 ms sleep into a four-second hidden gap.
 await page.evaluate(()=>{
  qaFreezeEpoch();
  qaVisibility(true,0);
  qaVisibility(false,800);
 });
 await expect(page.locator('#background-progress')).toHaveCount(0);
 expect(await page.evaluate(()=>qaJobs)).toHaveLength(0);
 await page.getByRole('button',{name:'Open settings'}).click();
 await expect(page.getByText('While you’re away')).toBeVisible();
 expect(errors).toEqual([]);
});
test('a real elapsed background interval is credited once without changing the clock',async({page})=>{
 const {errors}=await boot(page,{worker:true});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')));
 await page.evaluate(()=>qaVisibility(true));const before=await read();
 await page.waitForTimeout(2400);
 await page.evaluate(()=>qaVisibility(false));
 await expect.poll(async()=>(await read()).savedAt).toBeGreaterThan(before.savedAt+2200);
 const after=await read(),jobs=await page.evaluate(()=>qaJobs);
 expect(jobs).toHaveLength(1);
 expect(jobs[0].elapsed).toBeGreaterThanOrEqual(2.3);
 expect(Math.abs(after.state.time-before.state.time-jobs[0].elapsed)).toBeLessThan(.5);
 expect(errors).toEqual([]);
});

test('a slow but responding catch-up reports real progress and does not time out',async({page})=>{
 const {errors}=await boot(page,{worker:true,slowFirst:true});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')));
 await page.evaluate(()=>qaVisibility(true));const before=await read();
 await page.evaluate(()=>qaVisibility(false,6000));
 await expect(page.locator('#background-progress')).toContainText(/Catching up on farming… \d+%/, {timeout:10000});
 await expect.poll(async()=>(await read()).savedAt,{timeout:15000}).toBeGreaterThan(before.savedAt+5800);
 await expect(page.locator('#background-progress')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Retry catch-up'})).toHaveCount(0);
 expect(errors).toEqual([]);
});
