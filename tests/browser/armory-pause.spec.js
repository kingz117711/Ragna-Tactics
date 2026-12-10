import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';
import worker,{readStoredEnvelope} from '../../cloudflare/worker.js';

test('legacy browser keeps its purchase and other progress when Armory pauses',async({page})=>{
  test.setTimeout(45000);
  const sql=new DatabaseSync(':memory:');
  const username='ArmoryFixture', token='armory-local-token', item='armory_weapon_sword_10';
  const env={MVP_CARD_CATALOG_V2:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',ARMORY_ACQUISITION_V1:'1',
    DB:{prepare:query=>({bind:(...args)=>({
      first:async()=>sql.prepare(query).get(...args),
      all:async()=>({results:sql.prepare(query).all(...args)}),
      run:async()=>({meta:{changes:sql.prepare(query).run(...args).changes}}),
    })})}};
  try{
    for(const file of ['schema.sql','registration.sql'])sql.exec(readFileSync(new URL('../../cloudflare/'+file,import.meta.url),'utf8'));
    sql.prepare("INSERT INTO users(id,username,password_hash,salt,created_at) VALUES (1,?,'x','x',1)").run(username);
    sql.prepare('INSERT INTO sessions VALUES(?,1,1,?)').run(token,Date.now()+1e6);
    const state=createGame(42),now=Date.now();
    state.characters[0].job='swordsman';
    state.characters[0].level=10;
    state.characters[0].name='Legacy Armory';
    state.inventory.zeny=50000;
    sql.prepare('INSERT INTO saves VALUES(1,2,?,?,10)').run(encodeSave(state,now),now);
    const writes=[];
    await page.route('**/api/**',async route=>{
      const req=route.request(),u=new URL(req.url()),method=req.method();
      if(u.pathname==='/api/auth/login')return route.fulfill({json:{username,token}});
      const response=await worker.fetch(new Request('https://local.test'+u.pathname.slice(4)+u.search,{
       method,headers:await req.allHeaders(),body:!['GET','HEAD'].includes(method)?req.postData()??undefined:undefined
      }),env);
      const body=await response.text();
      if(method==='PUT')writes.push([u.pathname,response.status,JSON.parse(body)]);
      return route.fulfill({status:response.status,contentType:'application/json',body});
    });
    await page.goto('/?login=1');
    await page.locator('input[name="username"]').fill(username);
    await page.locator('input[name="password"]').fill('fixture-only-password');
    await page.locator('.login-submit').click();
    await expect(page.locator('.character-card').filter({hasText:'Legacy Armory'})).toBeVisible({timeout:25000});
    const shop=page.locator('[data-action=merchant]');
    await shop.click();
    const offer=page.locator('[data-rack-inspect="'+item+'"]');
    await expect(offer).toBeVisible();
    await offer.click();
    await page.locator('[data-shop-buy="'+item+'"]').click();
    await expect(page.getByText('added to shared storage.',{exact:false})).toBeVisible();
    await page.locator('#modal-close').click();
    await page.locator('#bounty-button').click();
    await page.locator('[data-bounty="accept"][data-id="harvest"]').click();
    await page.locator('#modal-close').click();
    env.ARMORY_ACQUISITION_V1='0';
    await page.locator('#settings-button').click();
    await page.getByRole('button',{name:'Leave game',exact:true}).click();
    await page.getByRole('button',{name:'Save & leave',exact:true}).click();
    await expect(page.locator('#login-screen')).toBeVisible();
    expect(writes.at(-1)?.[0]).toBe('/api/save-protocol/v4/slots/2');
    expect(writes.at(-1)?.[1]).toBe(200);
    expect(writes.at(-1)?.[2].armoryCheckpoint).toBe(false);
    const r=sql.prepare('SELECT envelope FROM saves WHERE user_id=1 AND slot=2').get();
    const saved=await readStoredEnvelope(r.envelope);
    expect(saved.state.inventory.gearItems.some(g=>g.itemId===item)).toBe(true);
    expect(saved.state.bounties.some(b=>b.id==='harvest')).toBe(true);
    expect(sql.prepare('SELECT COUNT(*) as n FROM saves').get().n).toBe(1);
  }finally{sql.close();}
});
