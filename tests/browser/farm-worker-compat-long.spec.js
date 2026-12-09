import {test,expect} from '@playwright/test';
import {createGame,character,command,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

test.skip(!process.env.RT_LONG_FARM_BROWSER_TEST,'Opt-in: the browser replays a full four-hour checkpoint');

test('signed-in five adventurers receive live progress for a full 4-hour replay',async({page})=>{
 test.setTimeout(230000);
 const s=createGame(240),mapId='biolabs-2f',username='FourHourCheck';
 s.milestones.legacyRosterLimit=5;
 for(let i=3;i<=5;i++)s.characters.push(character('c'+i,'Fixture '+i));
 for(const c of s.characters){
   Object.assign(c,{job:'guillotineCross',level:150,jobLevel:70,buildId:'gc-sustain',attributes:{str:60,agi:80,dex:50,luk:35},
    gear:{weapon:{uid:c.id+'main',itemId:'armory_weapon_dagger_150',refine:14,affixes:[],cards:[]}},
    tactics:{...c.tactics,autoSkill:false,potionAt:.40,retreatAt:0}});
   c.hp=stats(c).hp;c.sp=stats(c).sp;c.potions=80;
 }
 expect(command(s,{type:'deploy',ids:s.characters.map(c=>c.id),mapId})).toBeNull();
 const old=JSON.parse(encodeSave(s,Date.now()-14_480_000));
 let saved=old, checkpoint=110;
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**',route=>route.abort());
 await page.route('**/api/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  const reply=(json,status=200)=>route.fulfill({status,json});
  if(req.method()==='PUT'){
   const body=req.postDataJSON();
   if(body.expectedCheckpoint!==checkpoint)return reply({error:'Cloud checkpoint changed.'},409);
   saved=body.envelope;return reply({ok:true,savedAt:saved.savedAt,checkpoint:++checkpoint});
  }
  if(path==='/api/auth/login')return reply({username,token:'isolated-disposable-test-token'});
  if(path==='/api/auth/me')return reply({username,singlePlayer:true,saveCheckpointProtocol:1,cardSaveProtocol:1,cardSaveRouteProtocol:1});
  if(path==='/api/saves')return reply({saves:{1:{savedAt:saved.savedAt}}});
  if(path==='/api/save-protocol/v1/slots/1'||path==='/api/saves/1')return reply({envelope:saved,checkpoint});
  return reply({error:'Not in the offline fixture'},404);
 });
 await page.addInitScript(()=>{
  window.replay={progress:[],arrivals:[],urls:[],launches:0,report:null};
  const Native=window.Worker;
  window.Worker=class extends Native {
   constructor(url,opts){super(url,opts);window.replay.urls.push(String(url));}
   postMessage(data,...args){
    if(data.mode==='offline'){
     window.replay.launches++;
     this.addEventListener('message',({data})=>{
       if(Number.isFinite(data?.progress)){window.replay.progress.push(data.progress);window.replay.arrivals.push(performance.now());}
       if(data?.report)window.replay.report=data.report;
     });
    }
    return super.postMessage(data,...args);
   }
  };
 });
 await page.goto('/?login=1');
 await page.locator('input[name=username]').fill(username);
 await page.locator('input[name=password]').fill('unused-disposable-test-passphrase');
 const t=Date.now();
 await page.locator('.login-submit').click();
 await expect(page.getByText(/Catching up on farming… \d+% replayed/)).toBeVisible({timeout:40000});
 await expect(page.getByRole('heading',{name:'Welcome back, leader.'})).toBeVisible({timeout:190000});
 const {progress,arrivals,launches,report,urls}=await page.evaluate(()=>window.replay);
 expect(launches).toBe(1);
 expect(urls).toEqual([page.context().browser()?.browserType().name()==='webkit'?'/src/farm-worker-compat/offline-worker.js':'/src/offline-worker.js']);
 expect(progress.length).toBeGreaterThan(10);
 expect(progress.every((x,i)=>x>=0&&x<=1&&(!i||x>=progress[i-1]))).toBe(true);
 expect(report).toMatchObject({seconds:14400,capped:true});
 expect(report.kills).toBeGreaterThan(0);
 expect(errors).toEqual([]);
 const workerMs=Date.now()-t;
 await page.getByRole('button',{name:/Continue adventure/}).click();
 await page.locator('#settings-button').click();
 await page.getByRole('button',{name:'Leave game',exact:true}).click();
 await page.getByRole('button',{name:'Save & leave',exact:true}).click();
 await expect(page.locator('#login-screen')).toBeVisible();
 expect(saved.state.time).toBeGreaterThanOrEqual(14400);
 expect(saved.state.time).toBeLessThan(14520);
 expect(checkpoint).toBeGreaterThan(110);
 const longestGapMs=Math.round(Math.max(...arrivals.slice(1).map((x,i)=>x-arrivals[i])));
 console.log(JSON.stringify({browser:page.context().browser()?.browserType().name(),wallMs:workerMs,longestGapMs,progressEvents:progress.length,seconds:report.seconds,kills:report.kills,zeny:report.zeny,savedSeconds:saved.state.time}));
});
