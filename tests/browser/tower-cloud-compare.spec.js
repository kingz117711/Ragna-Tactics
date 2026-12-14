import {test,expect} from '@playwright/test';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from '../fixtures/mvp-workerd-stage.mjs';
import {command,createGame} from '../../src/sim.js';
import {encodeSave,decodeSave} from '../../src/persistence.js';

test('Cloud Compare commits the field projection during a live Tower session',async({page})=>{
  test.setTimeout(100000);
  const {Miniflare}=await import('miniflare');
  const {stage,opts,cloud}=stageSoloWorker();
  opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',SAVE_CONFLICT_GUARD:'1'};
  opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
  const mf=new Miniflare(opts);
  const base='https://tower-compare.local.invalid';
  const slot='/save-protocol/v3/slots/1?checkpoint=1&cardSaveProtocol=2&potionCarryProtocol=1&travelPackProtocol=1&skillRankSaveProtocol=1';
  const account={username:'TowerCompareTest',email:'tower-compare@example.invalid',password:'synthetic local fixture only'};
  const errors=[],traffic=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    const db=await mf.getD1Database('DB');
    for(const name of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
      const sql=readFileSync(new URL(name,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
      await db.batch(sql.split(/;\s*(?:\n|$)/).map(x=>x.trim()).filter(Boolean).map(x=>db.prepare(x)));
    }
    const auth=await mf.dispatchFetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(account)});
    expect(auth.status).toBe(201);const {token}=await auth.json();
    const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
    const initial=createGame(71);initial.inventory.zeny=600;
    initial.characters[0].name='Field state';
    expect(command(initial,{type:'deploy',ids:['c1'],mapId:'meadow'})).toBeNull();
    initial.characters[0].order='hold';
    const read=async()=>{const r=await mf.dispatchFetch(base+slot,{headers});expect(r.ok,await r.clone().text()).toBe(true);return r.json();};
    const put=async(s,expectedCheckpoint)=>{const r=await mf.dispatchFetch(base+slot,{method:'PUT',headers,body:JSON.stringify({cardSaveProtocol:2,potionCarryProtocol:1,travelPackProtocol:1,skillRankSaveProtocol:1,expectedCheckpoint,envelope:JSON.parse(encodeSave(s))})});expect(r.ok,await r.clone().text()).toBe(true);return r.json();};
    await put(initial,null);
    await page.route('https://**',r=>r.abort());
    await page.route('**/api/**',async r=>{
      const q=r.request(),url=new URL(q.url());
      const result=await mf.dispatchFetch(base+url.pathname.slice(4)+url.search,{method:q.method(),headers:q.headers(),...(q.postData()===null?{}:{body:q.postData()})});
      traffic.push([q.method(),url.pathname,result.status]);
      await r.fulfill({status:result.status,contentType:'application/json',body:await result.text()});
    });
    await page.goto('/?login=1');
    const form=page.locator('[data-login-form]');
    await form.locator('[name=username]').fill(account.username);
    await form.locator('[name=password]').fill(account.password);
    await form.getByRole('button',{name:'Sign in'}).click();
    await expect(page.locator('#roster [data-character="c1"]')).toBeVisible({timeout:30000});
    await page.locator('[data-tower-practice]:visible').click();
    await page.locator('[data-tower-character][value="c2"]').uncheck();
    await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
    await expect(page.locator('#tower-live-controls')).toBeVisible();
    const prior=await read(),remote=decodeSave(JSON.stringify(prior.envelope)).state;
    remote.inventory.zeny=900;await put(remote,prior.checkpoint);
    await page.locator('#settings-button').click();
    await page.locator('[data-modal-action="logout"]').click();
    await page.getByRole('button',{name:'Save & leave',exact:true}).click();
    await page.getByRole('button',{name:'Compare cloud and device saves'}).click();
    await expect(page.getByRole('button',{name:'Save this device to cloud'})).toBeVisible();
    await expect(page.locator('#tower-live-controls')).toBeVisible();
    await page.getByRole('button',{name:'Save this device to cloud'}).click();
    await expect.poll(async()=>(await read()).envelope.state.inventory.zeny,{timeout:14000}).toBe(600);
    const saved=decodeSave(JSON.stringify((await read()).envelope)).state;
    expect(saved.characters[0].mapId).toBe('meadow');
    expect(saved.characters[0].name).toBe('Field state');
    expect(saved.milestones.expeditionStep).toBe(0);
    expect(traffic.some(([method,path,code])=>method==='PUT'&&path.includes('/slots/')&&code===409)).toBeTruthy();
    expect(errors).toEqual([]);
  }finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
