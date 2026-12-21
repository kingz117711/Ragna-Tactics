import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {Miniflare} from 'miniflare';
import {addGearToBag,autoAllocationPlan,character,command,createGame,stats} from '../../src/sim.js';
import {defaultSkills} from '../../src/data.js';
import {encodeSave} from '../../src/persistence.js';
import {ENCHANT_MATERIAL} from '../../src/gear-enchant-rules.js';
import worker,{readStoredEnvelope} from '../../cloudflare/worker.js';
import {createOwnerTowerRuntime} from '../../cloudflare/tower/owner-runtime.js';
import {towerCloudSaveAdapter} from '../../cloudflare/tower/save-adapter.js';

const scenarios=[
 ['basic','Tower owner test uses the real browser battle and adopts its signed-in Dust receipt'],
 ['stalled','five Tower adventurers reconnect after transient battle failures and still receive one Dust receipt'],
 ['cold','Collect & continue recovers Weekly Floor 6 after the active Tower process is replaced']
];
for(const [scenario,title] of scenarios)test(title,async({page})=>{
 const stalled=scenario==='stalled',cold=scenario==='cold',five=stalled||cold;
 test.setTimeout(140000);
 const width=Number(process.env.TOWER_PILOT_WIDTH||1080);
 const serverGap=Number(process.env.TOWER_TEST_FRAME_MS||(stalled?2400:1000));
 await page.setViewportSize({width,height:width<681?844:720});
 await page.emulateMedia({reducedMotion:five?'no-preference':'reduce'});
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("synthetic pilot")}}',d1Databases:{DB:'tower-browser-pilot'}});
 const errors=[]; page.on('pageerror',e=>{if(errors.length<8)console.log('pilot pageerror:',e.stack);if(errors.length<20)errors.push(e.message);});
 try{
  const db=await mf.getD1Database('DB');
  const files=['schema.sql','registration.sql','tower/schema.sql','tower/exit.sql'];
  await db.batch(files.flatMap(f=>readFileSync(new URL('../../cloudflare/'+f,import.meta.url),'utf8')
    .replace(/^--[^\n]*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean)).map(q=>db.prepare(q)));
  const env={DB:db,MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',
    SAVE_CONFLICT_GUARD:'1',GEAR_CATALOG_V7:'1',TOWER_OWNER_LIVE_TEST:'1'};
  const account={username:'TowerBrowserPilot',email:'tower-browser-pilot@example.invalid',password:'strong synthetic password'};
  const base='https://tower-owner-test.invalid';
  const registered=await worker.fetch(new Request(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(account)}),env);
  expect(registered.status,await registered.clone().text()).toBe(201);
  const {id:owner}=await db.prepare('SELECT id FROM users WHERE username=?').bind(account.username).first();
  env.TOWER_PILOT_OWNER_ID=String(owner);env.GEAR_ENCHANT_PILOT_USER_ID=String(owner);
  const game=createGame(17),c=game.characters[0];
  c.job='ranger';c.level=150;c.jobLevel=50;Object.assign(c,defaultSkills(c.job));c.attributes=autoAllocationPlan(c);
  const bow=addGearToBag(game,'glorious_hunter_bow_1743');bow.refine=20;
  expect(command(game,{type:'gear-equip',slot:'weapon',item:bow.itemId,uid:bow.uid,ids:[c.id]})).toBeNull();
  c.tactics.autoSkill=true;c.hp=stats(c).hp;c.sp=stats(c).sp;
  if(five){
    const jobs=['runeKnight','ranger','archBishop','warlock','royalGuard'];
    game.characters=jobs.map((job,i)=>{
      if(i===1){c.id='c2';return c;}
      const characterId='c'+(i+1), unit=character(characterId,'Test '+characterId,'m');
      unit.job=job;unit.level=150;unit.jobLevel=50;Object.assign(unit,defaultSkills(job));unit.attributes=autoAllocationPlan(unit);
      unit.tactics.autoSkill=true;unit.hp=stats(unit).hp;unit.sp=stats(unit).sp;return unit;
    });
    // The recruited Ranger was formerly c1. Equipment instances are carried
    // by the character itself, and the new shared group owns no external ID.
    game.milestones.legacyRosterLimit=5;game.milestones.expeditionStep=6;
    expect(command(game,{type:'party',ids:game.characters.map(u=>u.id),name:'Test group'})).toBeNull();
  }
  const at=Date.now();
  await db.prepare('INSERT INTO saves(user_id,slot,envelope,saved_at,updated_at) VALUES(?,1,?,?,1)')
   .bind(owner,'rt-card-v7:'+encodeSave(game,at),at).run();
  if(cold)await db.prepare('INSERT INTO tower_payout_progress(owner,regular_best) VALUES(?,5)').bind(owner).run();
  let runtime,snapshot=null,now=at,pulses=0,clearReceipts=0,failed=0,evicted=false;
  env.TOWER_OWNER={idFromName:key=>key,get:id=>({async fetch(_url,request){
    expect(id).toBe('tower-v1-owner:'+owner);
    const msg=JSON.parse(request.body);
    runtime??=createOwnerTowerRuntime({db,owner,rewardSecret:'synthetic component only',clock:()=>now,
      restored:snapshot,writeCheckpoint:async record=>{snapshot=record?structuredClone(record):null;},
      saveAdapter:towerCloudSaveAdapter({readEnvelope:readStoredEnvelope,capabilities:msg.readers})});
    if(msg.action==='frame'){
      pulses++;now+=serverGap;
      if(stalled&&pulses>=4&&failed<3){
        failed++;return Response.json({ok:false,reason:'simulated interruption'},{status:503});
      }
    }else console.log('pilot RPC',msg.action);
    const out=await runtime.call(msg.action,msg.payload);
    if(msg.action==='frame'&&pulses%5===0)console.log('pilot pulse',pulses,out.frame?.phase,out.frame?.step,out.frame?.remaining);
    if(msg.action==='settle'&&out.ok&&!out.replayed)clearReceipts++;
    if(cold&&!evicted&&msg.action==='frame'&&out.frame?.phase==='cleared'){
      // Discard the actual process after the clear was acknowledged, as on
      // hosted eviction. The Durable Object persistence is tested separately.
      evicted=true;runtime=null;
    }
    return Response.json(out,{status:out.status??(out.ok?200:409)});
  }})};
  await page.route('https://**',r=>r.abort());
  await page.route('**/api/**',async r=>{
    const req=r.request(),url=new URL(req.url());
    const out=await worker.fetch(new Request(base+url.pathname.slice(4)+url.search,{method:req.method(),headers:req.headers(),
      ...(req.postData()===null?{}:{body:req.postData()})}),env);
    await r.fulfill({status:out.status,contentType:'application/json',body:await out.text()});
  });
  await page.goto('/?login=1&tower-pilot=1');
  const login=page.locator('[data-login-form]');
  await login.locator('[name=username]').fill(account.username);
  await login.locator('[name=password]').fill(account.password);
  await login.getByRole('button',{name:'Sign in'}).click();
  await expect(page.locator('#roster [data-character="c1"]')).toBeVisible({timeout:30000});
  await page.locator('[data-tower-practice]:visible').click();
  await expect(page.locator('#modal')).toContainText('Owner live test');console.log('owner lobby opened');
  await page.locator('#tower-mode').selectOption(cold?'regular':'endless');
  if(cold)await page.locator('#tower-start-floor').selectOption('6');
  if(five)await expect(page.locator('[data-tower-character]:checked')).toHaveCount(5);
  else await page.locator('[data-tower-character][value="c2"]').uncheck();
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  const controls=page.locator('#tower-live-controls');
  await expect(controls).toContainText(cold?'Challenger Tower · Floor 6':'Infinite Tower · Floor 1',{timeout:15000});console.log('tower floor rendered');
  const backdrop=page.locator('#tower-backdrop');
  await expect(backdrop).toBeVisible();
  await expect(backdrop).toHaveCSS('background-image',/-closed\.webp/);
  expect(await backdrop.evaluate(async node=>{
    const image=new Image();
    image.src=getComputedStyle(node).backgroundImage.slice(5,-2);
    await image.decode();
    return image.naturalWidth;
  })).toBe(2048);
  await controls.getByRole('button',{name:'Ready'}).click();
  if(stalled){
    const reconnect=controls.getByRole('button',{name:'Reconnect',exact:true});
    await expect(reconnect).toBeEnabled({timeout:30000});
    await expect(controls.getByRole('button',{name:'Leave Tower',exact:true})).toBeEnabled();
    await reconnect.click();
    await expect(reconnect).toBeHidden();
  }
  await expect(controls.getByRole('button',{name:'Collect & continue'})).toBeEnabled({timeout:70000});console.log('tower floor cleared');
  await expect(backdrop).toHaveCSS('background-image',/-open\.webp/);
  await controls.getByRole('button',{name:'Collect & continue'}).click();
  await expect(controls).toContainText(cold?'Challenger Tower · Floor 7':'Infinite Tower · Floor 2',{timeout:15000});
  const raw=await db.prepare('SELECT envelope FROM saves WHERE user_id=? AND slot=1').bind(owner).first();
  const after=await readStoredEnvelope(raw.envelope);
  expect(after.state.inventory.materials[ENCHANT_MATERIAL]??0).toBe(cold?0:1);
  if(cold)expect(evicted).toBe(true);
  expect(clearReceipts).toBe(1);
  expect(pulses).toBeGreaterThan(3);
  await controls.getByRole('button',{name:'Leave Tower'}).click();
  await expect(controls).toHaveCount(0);
  await expect(backdrop).toBeHidden();
  expect(errors).toEqual([]);
 }finally {await mf.dispose();}
});
