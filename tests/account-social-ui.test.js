import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createAccountSocial} from '../src/account-social.js';

const stamp=Date.now();
const foes=['Mallory'].map(username=>({username,createdAt:stamp}));
const snapshot={friends:[{username:'Alice',createdAt:stamp}], incoming:[{username:'Bob',createdAt:stamp}],outgoing:[],blocked:foes};
const guild={guild:{name:'Moon & <Star>',role:'Owner',members:[{username:'Dot',role:'Owner',isSelf:true},{username:'Alice',role:'Member',isSelf:false}]},invites:[]};
const messages=[{id:1,username:'Alice',text:'<img src=x onerror=bad> as plain text',createdAt:stamp-5}];
const privateMessage={id:3,from:'Alice',text:'Meet me in Juno',createdAt:stamp};
const config={username:'Dot',accountGuilds:true,accountSocial:true,visible:true};
async function settle(){for(let i=0;i<8;i++)await Promise.resolve();}
function fixture(overrides={},options={}){
  const dom=new JSDOM('<main><section id="guild" hidden></section><section id="social" hidden></section><p id="world">World is untouched</p></main>',{pretendToBeVisual:true});
  const doc=dom.window.document,calls=[];
  const caller=(name,result)=>(...args)=>{calls.push([name,...args]);return Promise.resolve(result);};
  const api={getGuild:caller('guild',guild),getGuildChat:caller('chat',{messages}),mutateGuild:caller('mutateGuild',guild),
    postGuildChat:caller('postGuildChat',{messages:[...messages,{id:2,username:'Dot',isSelf:true,text:'hello',createdAt:stamp}]}),
    getFriends:caller('friends',snapshot),mutateFriends:caller('mutateFriends',snapshot),
    getWhispers:caller('whispers',{messages:[privateMessage],nextBefore:null}),
    postWhisper:caller('postWhisper',{message:{id:4,from:'Dot',text:'I am there',createdAt:stamp+2}}),...overrides};
  const guildMount=doc.querySelector('#guild'),socialMount=doc.querySelector('#social');
  const social=createAccountSocial({api,guildMount,socialMount,document:doc,pollMs:options.pollMs??10000,guildManagementOnly:options.guildManagementOnly});
  const cleanup=()=>{social.dispose();dom.window.close();};
  dom.window.confirm=()=>true;
  const submit=(root,id,text)=>{
    const form=root.querySelector(`[data-social-form="${id}"]`),input=form.elements.text;
    input.value=text;input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
    form.requestSubmit();return input;
  };
  const choose=(name)=>{
    const select=socialMount.querySelector('select');select.value=name;
    select.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  };
  return {doc,dom,calls,guildMount,socialMount,social,cleanup,submit,choose};
}

test('unsupported, signed-out, World and minimised panels never contact different channels',async()=>{
  const f=fixture();
  try{
    for(const query of [{...config,username:'',tab:'guild'},{...config,accountGuilds:false,tab:'guild'},
      {...config,accountSocial:false,tab:'friends'},{...config,tab:'world'},{...config,tab:'guild',visible:false}]){
      f.social.sync(query);await settle();
      assert.ok(f.guildMount.hidden&&f.socialMount.hidden);
    }
    assert.deepEqual(f.calls,[]);
    assert.equal(f.doc.querySelector('#world').textContent,'World is untouched');
  }finally{f.cleanup();}
});

test('guild renders escaped content, posts only to Guild Chat, and preserves draft/focus on idempotent sync',async()=>{
  const f=fixture();
  try{
    f.social.sync({...config,tab:'guild'});await settle();
    assert.ok(!f.guildMount.hidden&&f.socialMount.hidden);
    assert.equal(f.guildMount.querySelectorAll('img').length,0);
    assert.match(f.guildMount.textContent,/<img.*as plain text/);
    assert.match(f.guildMount.textContent,/Moon & <Star>/);
    assert.ok(f.guildMount.querySelector('[data-open-account-guild]'));
    assert.equal(f.guildMount.querySelector('[data-social-action="guild-transfer"]'),null);
    const input=f.guildMount.querySelector('[aria-label="Guild message"]');input.focus();
    input.value='draft';input.dispatchEvent(new f.dom.window.Event('input',{bubbles:true}));
    f.social.sync({...config,tab:'guild'});await settle();
    assert.deepEqual(f.calls.map(c=>c[0]),['guild','chat']);
    await f.social.refresh();
    assert.equal(f.doc.activeElement,input);
    assert.equal(input.value,'draft');
    f.submit(f.guildMount,'guild-chat','hello');await settle();
    assert.deepEqual(f.calls.at(-1),['postGuildChat','hello']);
    assert.match(f.guildMount.textContent,/You.*hello/);
    assert.equal(input.value,'');
  }finally{f.cleanup();}
});

test('Friends actions are explicit and Whisper uses only accepted friends',async()=>{
  const f=fixture();
  try{
    f.social.sync({...config,tab:'friends'});await settle();
    assert.match(f.socialMount.textContent,/Incoming requestsBob/);
    f.socialMount.querySelector('[data-social-action="accept"]').click();await settle();
    assert.deepEqual(f.calls.at(-1),['mutateFriends','accept','Bob']);
    f.social.sync({...config,tab:'whisper'});await settle();
    assert.deepEqual([...f.socialMount.querySelector('select').options].map(x=>x.value),['','Alice']);
    f.choose('Alice');await settle();
    assert.match(f.socialMount.textContent,/Meet me in Juno/);
    assert.deepEqual(f.calls.at(-1),['whispers','Alice',undefined]);
    f.submit(f.socialMount,'whisper','I am there');await settle();
    assert.deepEqual(f.calls.at(-1),['postWhisper','Alice','I am there']);
    assert.match(f.socialMount.textContent,/You.*I am there/);
    f.social.sync({...config,tab:'world'});assert.doesNotMatch(f.socialMount.innerHTML,/Meet me/);
  }finally{f.cleanup();}
});

test('late account response cannot render after logout or account switch',async()=>{
  let finish;
  const f=fixture({getGuild:()=>new Promise(resolve=>{finish=resolve;})});
  try{
    f.social.sync({...config,tab:'guild'});
    f.social.sync({tab:'guild',visible:true});
    finish(guild);await settle();
    assert.ok(f.guildMount.hidden);
    assert.equal(f.guildMount.innerHTML,'');
    assert.deepEqual(f.calls,[]);
  }finally{f.cleanup();}
});

test('a revoked Whisper thread clears private messages and its draft on Friends refresh',async()=>{
  let access=true;
  const f=fixture({getFriends:async()=>access?snapshot:{...snapshot,friends:[]}});
  try{
    f.social.sync({...config,tab:'whisper'});await settle();
    f.choose('Alice');await settle();
    assert.match(f.socialMount.textContent,/Meet me in Juno/);
    access=false;
    await f.social.refresh();
    assert.ok(!f.socialMount.querySelector('[data-social-form="whisper"]'));
    assert.doesNotMatch(f.socialMount.textContent,/Meet me in Juno/);
  }finally{f.cleanup();}
});

test('hidden document clears private markup and suspends polling until foregrounded',async()=>{
  const f=fixture({}, {pollMs:15});
  try{
    f.social.sync({...config,tab:'guild'});await settle();
    Object.defineProperty(f.doc,'hidden',{configurable:true,value:true});
    f.doc.dispatchEvent(new f.dom.window.Event('visibilitychange'));
    const before=f.calls.length;
    await new Promise(resolve=>setTimeout(resolve,40));
    assert.equal(f.calls.length,before);assert.equal(f.guildMount.innerHTML,'');
    Object.defineProperty(f.doc,'hidden',{configurable:true,value:false});
    f.doc.dispatchEvent(new f.dom.window.Event('visibilitychange'));await settle();
    assert.deepEqual(f.calls.slice(-2).map(v=>v[0]),['guild','chat']);
  }finally{f.cleanup();}
});

test('removing or blocking a friend requires explicit confirmation of deletion for both accounts',async()=>{
  const f=fixture();
  const prompts=[];f.dom.window.confirm=text=>{prompts.push(text);return false;};
  try{
    f.social.sync({...config,tab:'friends'});await settle();
    for(const id of ['remove','block']){
      f.socialMount.querySelector(`[data-social-action="${id}"][data-value="Alice"]`).click();
    }
    await settle();
    assert.deepEqual(f.calls,[['friends']]);
    assert.equal(prompts.length,2);
    for(const prompt of prompts)assert.match(prompt,/permanently deletes your shared Whisper history for both accounts/);
    f.dom.window.confirm=()=>true;
    f.socialMount.querySelector('[data-social-action="block"][data-value="Alice"]').click();
    await settle();
    assert.deepEqual(f.calls.at(-1),['mutateFriends','block','Alice']);
  }finally{f.cleanup();}
});

test('a Whisper response for the previous friend cannot leak into a new selection',async()=>{
  let finish;
  const data={...snapshot,friends:[...snapshot.friends,{username:'Carol',createdAt:stamp}]};
  const f=fixture({getFriends:async()=>data,getWhispers:who=>who==='Alice'?new Promise(ok=>{finish=ok;}):
    Promise.resolve({messages:[{...privateMessage,from:'Carol',text:'Carol only'}],nextBefore:null})});
  try{
    f.social.sync({...config,tab:'whisper'});await settle();
    f.choose('Alice');await settle();
    f.choose('Carol');await settle();
    finish({messages:[privateMessage],nextBefore:null});await settle();
    assert.match(f.socialMount.textContent,/Carol only/);
    assert.doesNotMatch(f.socialMount.textContent,/Meet me in Juno/);
  }finally{f.cleanup();}
});

test('Guild invitation buttons post the numeric invite identifier expected by the Worker',async()=>{
  const f=fixture({getGuild:async()=>({guild:null,invites:[{id:501,guildName:'Stars'}]})},{guildManagementOnly:true});
  try{
    f.social.sync({...config,tab:'guild'});await settle();
    f.guildMount.querySelector('[data-social-action="guild-accept"]').click();
    await settle();
    assert.ok(f.calls.some(call=>call[0]==='mutateGuild'&&call[1]==='accept'&&call[2].inviteId===501));
    assert.equal(f.guildMount.querySelector('[aria-label="Guild message"]'),null);
    assert.ok(f.guildMount.querySelector('[data-social-action="guild-transfer"]'));
    assert.equal(f.calls.some(call=>call[0]==='chat'),false);
  }finally{f.cleanup();}
});
