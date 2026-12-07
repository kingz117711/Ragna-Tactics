import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createAccountSocial} from '../src/account-social.js';
import {cloudGuild,cloudGuildAction,cloudGuildChat,cloudGuildPost} from '../src/auth.js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../cloudflare/worker.js';

const accounts=['RubyLeader','Sapphire','AmberFox','JadeWing'];

function setup(){
  const sql=new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON;');
  for(const file of ['schema','registration','guild','guild-chat','account-social']) {
    sql.exec(readFileSync(new URL(`../cloudflare/${file}.sql`,import.meta.url),'utf8'));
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
  const env={DB,ACCOUNT_GUILD_PILOT_USER_IDS:'1,2,3'};
  const call=(name,path,body)=>{
    const token='qa-session-'+(accounts.indexOf(name)+1);
    return worker.fetch(new Request('https://guild-fixture.test'+path,{headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  };

  const fetchFor=name=>async(url,init)=>{
    calls.push({name,method:init.method,path:new URL(url).pathname});
    return worker.fetch(new Request(url,init),env);
  };
  return {call,fetchFor,calls,close:()=>sql.close()};
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,15));
async function poll(read,match){
  for(let n=0;n<200;n++){
    if(match(read()))return;
    await tick();
  }
  throw Error('Condition not satisfied: '+read());
}
async function open(fx,name,management=true){
 const base='https://guild-fixture.test';
 const me=await fx.call(name,'/auth/me');const profile=await me.json();
 const dom=new JSDOM('<main id="guild" hidden></main><div id="social"></div>',{pretendToBeVisual:true});
 dom.window.confirm=()=>true;
 const doc=dom.window.document, guildMount=doc.querySelector('#guild'), socialMount=doc.querySelector('#social'), token='qa-session-'+(accounts.indexOf(name)+1);
 const fetch=fx.fetchFor(name);
 const api={getGuild:()=>cloudGuild(base,token,fetch),mutateGuild:(act,input)=>cloudGuildAction(base,token,act,input,fetch),
   getGuildChat:()=>cloudGuildChat(base,token,fetch),postGuildChat:text=>cloudGuildPost(base,token,text,fetch)};
 const pane=createAccountSocial({document:doc,guildMount,socialMount,api,guildManagementOnly:management,pollMs:7000});
 pane.sync({username:name,accountGuilds:profile.accountGuilds,tab:'guild',visible:true});
 const text=()=>guildMount.textContent;
 const wait=async re=>poll(text,s=>re.test(s));
 const submit=(operation,value)=>{
   const form=guildMount.querySelector(`[data-social-form="${operation}"]`);assert.ok(form,operation);
   const input=form.elements.text;input.value=value;
   input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));form.requestSubmit();
 };
 const click=(operation)=>{
   const button=guildMount.querySelector(`[data-social-action="${operation}"]`);
   assert.ok(button,operation);button.click();
 };
 return {guildMount,pane,text,wait,submit,click,close(){pane.dispose();dom.window.close();}};
}
test('two eligible player accounts complete the dedicated management flow, chat stays separate',async()=>{
  const fx=setup(),panes=[];
  const make=async(...args)=>{const p=await open(fx,...args);panes.push(p);return p;};
  try{
    const owner=await make('RubyLeader'), member=await make('Sapphire');
    await owner.wait(/No pending invitations/);
    owner.submit('guild-create','Oak Guard');await owner.wait(/Guild created/);
    owner.submit('guild-invite','Sapphire');await owner.wait(/Invitation sent/);
    assert.equal(fx.calls.some(c=>c.path==='/guild/chat'),false);
    await member.pane.refresh();await member.wait(/Oak Guard/);
    member.click('guild-accept');await member.wait(/Joined the guild/);
    assert.equal(member.guildMount.querySelector('[data-social-form="guild-invite"]'),null);
    await owner.pane.refresh();await owner.wait(/To leave, transfer ownership/);
    const chat=await make('Sapphire',false);
    await chat.wait(/No messages yet/);
    assert.equal(chat.guildMount.querySelector('[data-social-action="guild-transfer"]'),null);
    chat.submit('guild-chat','Greetings, Oak Guard');await chat.wait(/Greetings, Oak Guard/);
    const raw=await (await fx.call('RubyLeader','/guild/chat')).json();
    assert.equal(raw.messages[0].text,'Greetings, Oak Guard');
    owner.click('guild-transfer');await owner.wait(/Ownership transferred/);
    owner.click('guild-leave');await owner.wait(/Guild membership ended/);
    assert.equal((await fx.call('RubyLeader','/guild/chat')).status,403);
    await member.pane.refresh();await member.wait(/Disband guild/);
    member.click('guild-leave');await member.wait(/Guild membership ended/);
    assert.equal((await fx.call('Sapphire','/guild/chat')).status,403);
  }finally{for(const pane of panes)pane.close();fx.close();}
});
test('decline an invitation on eligible account; no management request when capability is off',async()=>{
 const fx=setup(),panes=[];
 try{
   await fx.call('RubyLeader','/guild',{action:'create',name:'Oak Guard'});
   assert.equal((await fx.call('RubyLeader','/guild',{action:'invite',username:'JadeWing'})).status,409);
   await fx.call('RubyLeader','/guild',{action:'invite',username:'AmberFox'});
   const amber=await open(fx,'AmberFox');panes.push(amber);await amber.wait(/Oak Guard/);
   amber.click('guild-decline');await amber.wait(/Invitation declined/);
   const disabled=await open(fx,'JadeWing');panes.push(disabled);
   assert.equal(disabled.guildMount.hidden,true);
   assert.equal(fx.calls.some(c=>c.name==='JadeWing'),false);
 }finally{for(const pane of panes)pane.close();fx.close();}
});
