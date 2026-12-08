import {test,expect} from '@playwright/test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../../cloudflare/worker.js';

const accounts=['RubyLeader','Sapphire','AmberFox','JadeWing'];
const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64');

function setup(envOverrides={}){
  const sql=new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON;');
  for(const file of ['schema','registration','guild','guild-profiles','guild-chat','account-social']) {
    sql.exec(readFileSync(new URL(`../../cloudflare/${file}.sql`,import.meta.url),'utf8'));
  }
  const epoch=Date.now();
  accounts.forEach((name,i)=>{
    sql.prepare('INSERT INTO users(id,username,password_hash,salt,created_at) VALUES(?,?,?,?,?)').run(i+1,name,'fixture-only','fixture-only',epoch);
    sql.prepare('INSERT INTO sessions(token,user_id,created_at,expires_at) VALUES(?,?,?,?)').run('qa-session-'+(i+1),i+1,epoch,epoch+3_600_000);
  });
  const DB={
    prepare(query){
      const statement=sql.prepare(query);
      const bind=(...parameters)=>({
        bind,
        first:async()=>statement.get(...parameters)??null,
        all:async()=>({results:statement.all(...parameters)}),
        run:async()=>({meta:{changes:statement.run(...parameters).changes}}),
        invoke:()=>/^\s*SELECT\b/i.test(query)?{results:statement.all(...parameters)}:{meta:{changes:statement.run(...parameters).changes}},
      });
      return bind();
    },
    async batch(rows){
      sql.exec('BEGIN');
      try {const result=rows.map(r=>r.invoke());sql.exec('COMMIT');return result;}
      catch (error){sql.exec('ROLLBACK');throw error;}
    },
  };
  const calls=[];
  const env={DB,ACCOUNT_GUILD_PILOT_USER_IDS:'1,2,3',...envOverrides};
  const call=(name,path,body)=>{
    const token='qa-session-'+(accounts.indexOf(name)+1);
    return worker.fetch(new Request('https://guild-fixture.test'+path,{headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  };
  async function visit(browser,baseURL,name,width){
    const context=await browser.newContext({viewport:{width,height:900},baseURL});
    const page=await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(({username,token})=>{
      // This is an account-dialog test. Do not run the unrelated battlefield rasterizer.
      const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=callback=>callback.name==='frame'?0:raf(callback);
      sessionStorage.setItem('ragna-tactics:session',JSON.stringify({mode:'cloud',username,profileId:username.toLowerCase(),token,slot:1}));
    },{username:name,token:'qa-session-'+(accounts.indexOf(name)+1)});
    await page.route('**/*',async r=>{
      const request=r.request(), url=new URL(request.url());
      if(url.origin!==new URL(baseURL).origin)return r.abort();
      if(url.pathname.startsWith('/api/')){
        const path=url.pathname.slice(4),method=request.method();
        calls.push({name,method,path});
        const response=await worker.fetch(new Request('https://guild-fixture.test'+path+url.search,{
          method,headers:request.headers(),
          ...(request.postData()===null?{}:{body:request.postData()}),
        }),env);
        const payload=await response.text();

        return r.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:payload});
      }
      if(process.env.RT_REDESIGN_ART_STUB==='1'&&url.pathname==='/src/sprites.js'){
        return r.fulfill({contentType:'text/javascript',body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};Sprites.prototype.monsterPortrait=function(){return '';};
`});
      }
      if(/\.(?:png|webp|jpe?g)$/i.test(url.pathname)){
        return r.fulfill({contentType:'image/png',body:pixel});
      }
      return r.continue();
    });
    await page.goto('/?login=1'+(process.env.RT_GUILD_REDESIGN==='1'?'&hud-preview=1':''),{waitUntil:'domcontentloaded'});
    await expect(page.locator('#loading')).toBeHidden({timeout:35_000});
    await expect(page.locator('#login-screen')).toBeHidden();
    await expect(page.locator('#roster [data-character]').first()).toBeVisible();
    return {context,page,errors};
  }
  return {visit,call,calls,close:()=>sql.close()};
}

async function openJournalGuild(page){
  if(process.env.RT_GUILD_REDESIGN==='1'){
    const nav=page.locator('#field-hud-nav');
    const guild=nav.getByRole('button',{name:'Guild',exact:true});
    if(await guild.isVisible())await guild.click();
    else{
      await nav.getByRole('button',{name:'More',exact:true}).click();
      await page.getByRole('navigation',{name:'More destinations'}).getByRole('button',{name:'Guild',exact:true}).click();
    }
    await expect(page.getByRole('dialog',{name:'Guild',exact:true})).toBeVisible();
    return page.locator('#guild-management');
  }
  const roster=page.locator('#guild-button');
  if(!await roster.isVisible()){
    // The public Journal entry is the same from any hub tab.
    const world=page.locator('#world-button');
    await world.click();
  }else await roster.click();
  await page.locator('[data-hub-tab="account-guild"]').click();
  await expect(page.getByRole('dialog',{name:'Guild',exact:true})).toBeVisible();
  return page.locator('#guild-management');
}

test('Guild management entry through the game on desktop and phone',async({browser,baseURL})=>{
  test.setTimeout(135_000);
  const fx=setup();let account;
  try{
    account=await fx.visit(browser,baseURL,'RubyLeader',1440);
    const owner=await openJournalGuild(account.page);
    await owner.getByRole('textbox',{name:'Guild name',exact:true}).fill('Oak Guard');
    await owner.getByRole('button',{name:'Create guild',exact:true}).click();
    await expect(owner.getByRole('status')).toHaveText('Guild created.');
    await owner.getByText('Change guild crest',{exact:true}).click();
    await owner.getByRole('button',{name:'Rune Blade',exact:true}).click();
    await expect(owner.getByRole('status')).toHaveText('Guild crest updated.');
    await expect(owner.getByRole('img',{name:'Rune Blade'})).toBeVisible();
    await owner.getByRole('textbox',{name:'Account name to invite'}).fill('Sapphire');
    await owner.getByRole('button',{name:'Invite',exact:true}).click();
    await expect(owner.getByRole('status')).toHaveText('Invitation sent.');
    await expect(owner.getByRole('log')).toHaveCount(0);
    expect(fx.calls.some(c=>c.path==='/guild/chat')).toBe(false);
    expect(account.errors).toEqual([]);
    await account.context.close();account=null;
    account=await fx.visit(browser,baseURL,'Sapphire',390);
    const invited=await openJournalGuild(account.page);
    await expect(invited.getByText('Oak Guard',{exact:true})).toBeVisible();
    if(process.env.RT_GUILD_REDESIGN==='1'){
      await expect(account.page.locator('.hud-local-tabs [data-hub-tab="account-guild"]')).toHaveAttribute('aria-current','page');
    }else{
    const journal=account.page.getByRole('navigation',{name:'Hub sections'});
    await expect(journal.getByRole('button',{name:'Start Here'})).toBeVisible();
    await expect(journal.getByRole('button',{name:'Guild',exact:true})).toHaveAttribute('aria-current','page');
    expect(await journal.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    }

    await invited.getByRole('button',{name:'Accept',exact:true}).click();
    await expect(invited.getByRole('status')).toHaveText('Joined the guild.');
    expect(await invited.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    expect((await (await fx.call('Sapphire','/guild')).json()).guild.members.map(m=>m.username)).toEqual(['RubyLeader','Sapphire']);
    await expect(invited.getByRole('button',{name:'Transfer ownership'})).toHaveCount(0);
    await expect(invited.getByRole('img',{name:'Rune Blade'})).toBeVisible();
    await expect(invited.getByText('Change guild crest')).toHaveCount(0);
    expect((await fx.call('Sapphire','/guild',{action:'crest',crest:'slot-3'})).status).toBe(403);
    await invited.getByRole('button',{name:'Open Guild Chat'}).click();
    await expect(account.page.locator('#modal')).toBeHidden();
    const chat=account.page.locator('#account-guild-mount');
    await expect(chat.getByRole('log',{name:'Guild messages'})).toBeVisible();
    await expect(chat.getByRole('button',{name:'Open Guild management'})).toBeVisible();
    await expect(chat.getByRole('button',{name:'Invite',exact:true})).toHaveCount(0);
    expect(account.errors).toEqual([]);
  }finally{await account?.context.close();fx.close();}
});


test('nonpilot account keeps Start Here and Friends management without new chat capabilities',async({browser,baseURL})=>{
  test.setTimeout(90000);
  const fx=setup({ACCOUNT_SOCIAL_ROLLOUT:'public'});let account;
  try{
    account=await fx.visit(browser,baseURL,'JadeWing',390);
    const roster=account.page.locator('#guild-button');
    await (await roster.isVisible()?roster:account.page.locator('#world-button')).click();
    const journal=account.page.getByRole('navigation',{name:'Hub sections'});
    await expect(journal.getByRole('button',{name:'Guild',exact:true})).toHaveCount(0);
    await journal.getByRole('button',{name:'Start Here'}).click();
    await expect(account.page.getByRole('dialog',{name:'Start Here',exact:true})).toBeVisible();
    await account.page.locator('#modal-close').click();
    await expect(account.page.locator('#modal')).toBeHidden();
    const restore=account.page.locator('#chat-restore');
    if(await restore.isVisible())await restore.click();
    await account.page.locator('[data-chat-tab="friends"]').click();
    const contacts=account.page.locator('#account-social-mount');
    await expect(contacts.getByRole('textbox',{name:'Friend account name'})).toBeVisible();
    await expect(contacts.getByRole('textbox',{name:'Message all friends'})).toHaveCount(0);
    expect(fx.calls.some(c=>c.path==='/social/friends/chat'||c.path==='/guild')).toBe(false);
    expect(account.errors).toEqual([]);
  }finally{await account?.context.close();fx.close();}
});
