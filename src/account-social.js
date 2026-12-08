// Private account surfaces. No calls until /auth/me advertises support for
// this account, and polling only while its panel is open and foregrounded.
import {socialShell,socialStatus,guildPanel,friendsPanel,blockedPanel,whisperPanel,messageList,olderButton,socialOptions} from './account-social-ui.js';

const PERIOD=12000;
const sameName=(a,b)=>a?.toLowerCase()===b?.toLowerCase();
const keyOf=e=>e.id;
const mergeMessages=(a,b)=>[...new Map([...a,...b].map(message=>[keyOf(message),message])).values()]
  .sort((x,y)=>x.createdAt-y.createdAt||String(x.id).localeCompare(String(y.id),undefined,{numeric:true}));
const prompts={
  'guild-leave':'Leave this guild? You will lose access to its chat.',
  'guild-transfer':'Transfer guild ownership to this member? You will become a regular member.',
  remove:'Remove this friend? This permanently deletes your shared Whisper history for both accounts.',
  block:'Block this account? This removes your friendship and permanently deletes your shared Whisper history for both accounts.',
};
const failures={
  guild:'Guild is unavailable right now. Try again shortly.',
  friends:'Friends is unavailable right now. Try again shortly.',
  whisper:'This private conversation is unavailable.',
};

export function createAccountSocial({api,guildMount,socialMount,onOpenWhisper,guildManagementOnly=false,friendsManagementOnly=false,friendsChatOnly=false,document:doc=globalThis.document,pollMs=PERIOD}){
  if(!guildMount||!socialMount)throw Error('Account social mounts are required');
  const view=doc.defaultView,state={username:'',guild:false,social:false,friendsBroadcast:false,tab:'world',visible:false};
  const mounts=new Set([guildMount,socialMount]);
  let epoch=0,active='',mount=null,timer=null,inFlight=0,action=null;
  let guild=null,friends=null,messages=null,whispers=null,broadcasts=null,broadcastError=false,selected='',nextBefore=null;
  let drafts=new Map(),painted=new WeakMap();
  for(const node of mounts){node.classList.add('account-social');node.hidden=true;}
  const isCurrent=token=>token===epoch&&!!active;
  const visible=()=>state.visible&&!doc.hidden;
  const cap=tab=>state.username&&(tab==='guild'?state.guild:['friends','whisper'].includes(tab)&&state.social);
  const getForm=id=>mount?.querySelector(`[data-social-form="${id}"]`);
  const region=id=>mount?.querySelector(`[data-social-region="${id}"]`);
  const status=text=>{const node=region('status');if(node&&node.textContent!==text)node.textContent=text;};
  function paint(node,html,{scroll=false,prepend=false}={}){
    if(!node||painted.get(node)===html)return;
    const focus=doc.activeElement,focusForm=focus?.closest?.('[data-social-form]');
    const focusKey=node.contains(focus)&&focus?.dataset?.socialAction?[focus.dataset.socialAction,focus.dataset.value]:null;
    const open=[...node.querySelectorAll('details')].map(el=>el.open);
    const y=node.scrollTop,delta=node.scrollHeight,nearEnd=delta-y-node.clientHeight<48;
    node.innerHTML=html;painted.set(node,html);
    node.querySelectorAll('details').forEach((el,i)=>{el.open=!!open[i];});
    if(focusForm&&node.contains(focusForm)===false&&!focus.isConnected){
      const input=getForm(focusForm.dataset.socialForm)?.elements.text;
      if(input){input.value=drafts.get(draftKey(focusForm.dataset.socialForm))??'';input.focus({preventScroll:true});}
    }
    if(focusKey){
      const button=[...node.querySelectorAll('[data-social-action]')].find(x=>x.dataset.socialAction===focusKey[0]&&x.dataset.value===focusKey[1]);
      button?.focus({preventScroll:true});
    }
    if(scroll)node.scrollTop=prepend?y+node.scrollHeight-delta:nearEnd?node.scrollHeight:y;
  }
  const draftKey=id=>id==='whisper'?`whisper:${selected.toLowerCase()}`:id;
  function restoreDrafts(){
    mount?.querySelectorAll('[data-social-form]').forEach(form=>{
      const input=form.elements.text,key=draftKey(form.dataset.socialForm);
      if(input&&input!==doc.activeElement&&drafts.has(key))input.value=drafts.get(key);
    });
  }
  function render(prepend=false){
    if(!mount)return;
    if(active==='guild'){
      paint(region('guild'),guildPanel(guild,{guildManagementOnly}));
      if(!guildManagementOnly&&guild?.guild)paint(region('feed'),messageList(messages,state.username),{scroll:true});
    }else if(active==='friends'){
      if(state.friendsBroadcast)paint(region('friends-feed'),broadcastError
        ?'<p class="social-empty">Could not load Friends Chat.</p>':messageList(broadcasts,state.username),{scroll:true});
      paint(region('friends'),friendsPanel(friends,!!onOpenWhisper));
      paint(region('blocked'),blockedPanel(friends));
    }else if(active==='whisper'){
      const select=mount.querySelector('[data-social-select]');
      paint(select,socialOptions(friends?.friends??[],selected));
      select.disabled=!friends?.friends.length;
      if(select.value!==selected)select.value=selected;
      paint(region('thread'),whisperPanel(selected));
      if(selected){
        paint(region('history'),nextBefore==null?'':olderButton());
        paint(region('feed'),messageList(whispers,state.username,true),{scroll:true,prepend});
      }
    }
    restoreDrafts();
  }
  function clearThread(clearDraft=false){
    if(clearDraft&&selected)drafts.delete(draftKey('whisper'));
    selected='';whispers=null;nextBefore=null;
  }
  function setFriends(snapshot){
    friends=snapshot;
    if(selected&&!friends.friends.some(r=>sameName(r.username,selected)))clearThread(true);
  }
  function setGuild(snapshot){
    const old=guild?.guild?.name??null,next=snapshot.guild?.name??null;
    if(old!==next){messages=null;drafts.delete('guild-chat');}
    guild=snapshot;
  }
  async function updateWhispers(token,older=false){
    if(!selected||!friends?.friends.some(r=>sameName(r.username,selected)))return;
    const who=selected, before=older?nextBefore:null;
    try{
      const data=await api.getWhispers(who,before??undefined);
      if(!isCurrent(token)||active!=='whisper'||who!==selected)return;
      // If an older page was loaded, keep it while appending the latest page.
      // The server is the access check; failures remove stale private history.
      const hadOlder=whispers&&whispers.length>30;
      if(older||!hadOlder)nextBefore=data.nextBefore;
      whispers=older||hadOlder?mergeMessages(whispers??[],data.messages):data.messages;
      if(whispers.length>100)whispers=whispers.slice(-100);
      render(older);
    }catch{
      if(!isCurrent(token)||who!==selected)return;
      whispers=[];nextBefore=null;render();throw Error(failures.whisper);
    }
  }
  async function updateBroadcasts(token){
    if(active!=='friends'||!state.friendsBroadcast||friendsManagementOnly)return;
    try{
      const data=await api.getFriendsBroadcast();
      if(!isCurrent(token)||active!=='friends')return;
      broadcasts=data.messages;broadcastError=false;
    }catch{
      if(!isCurrent(token))return;
      broadcasts=null;broadcastError=true;
    }
  }
  async function refresh(){
    if(!active||!visible()||inFlight||action)return;
    const token=epoch,tab=active;
    inFlight=token;
    try{
      if(tab==='guild'){
        const snapshot=await api.getGuild();
        if(!isCurrent(token))return;
        setGuild(snapshot);render();
        if(!guildManagementOnly&&guild.guild){
          const result=await api.getGuildChat();
          if(!isCurrent(token))return;
          messages=result.messages;
        }
      }else if(tab==='friends'&&friendsChatOnly){
        await updateBroadcasts(token);
      }else{
        const snapshot=await api.getFriends();
        if(!isCurrent(token))return;
        setFriends(snapshot);render();
        if(tab==='whisper')await updateWhispers(token);
        if(tab==='friends')await updateBroadcasts(token);
      }
      if(isCurrent(token)){render();if(!action&&region('status')?.dataset.readError==='y'){status('');delete region('status').dataset.readError;}}
    }catch{
      if(isCurrent(token)){
        if(tab==='guild'){guild=null;messages=null;paint(region('guild'),'<p class="social-empty">Could not load this guild.</p>');}
        else if(tab==='friends'){friends=null;broadcasts=null;broadcastError=true;render();paint(region('friends'),'<p class="social-empty">Could not load friends.</p>');}
        else{friends=null;clearThread(true);render();}
        status(failures[tab]);region('status').dataset.readError='y';
      }
    }finally{if(inFlight===token)inFlight=0;}
  }
  function schedule(){
    if(timer!==null)view.clearInterval(timer);
    timer=active&&visible()?view.setInterval(refresh,pollMs):null;
  }
  function remember(e){
    const form=e.target.closest?.('[data-social-form]');
    if(form&&form.contains(e.target)&&e.target.name==='text')drafts.set(draftKey(form.dataset.socialForm),e.target.value);
  }
  async function perform(id,value,form){
    if(!active||!visible()||action)return;
    if(active==='friends'&&(friendsManagementOnly&&id==='friends-broadcast'||friendsChatOnly&&id!=='friends-broadcast'))return;
    if(id==='friends-broadcast'&&(active!=='friends'||!state.friendsBroadcast))return;
    if(active==='guild'&&(guildManagementOnly ? !id.startsWith('guild-')||id==='guild-chat' : id!=='guild-chat'))return;
    const token=++epoch;inFlight=0;action=token;
    const shell=mount; shell.setAttribute('aria-busy','true');status('');
    const input=form?.elements.text;
    try{
      if(id==='guild-chat'){
        if(!guild?.guild)return;
        const result=await api.postGuildChat(value);
        if(isCurrent(token))messages=result.messages;
      }else if(id.startsWith('guild-')){
        const operation=id.slice(6),data=operation==='create'?{name:value}:operation==='crest'?{crest:value}:['invite','transfer'].includes(operation)?{username:value}:
          ['accept','decline'].includes(operation)?{inviteId:Number(value)}:{};
        const snapshot=await api.mutateGuild(operation,data);
        if(!isCurrent(token))return;
        setGuild(snapshot);
      }else if(id==='friends-broadcast'){
        const result=await api.postFriendsBroadcast(value);
        if(!isCurrent(token))return;
        broadcasts=result.messages;broadcastError=false;
      }else if(id==='whisper'){
        const who=selected;
        if(!who||!friends?.friends.some(f=>sameName(f.username,who)))return;
        const result=await api.postWhisper(who,value);
        if(isCurrent(token)&&who===selected)whispers=mergeMessages(whispers??[],[result.message]).slice(-100);
      }else if(id==='older'){
        await updateWhispers(token,true);
        return;
      }else{
        const snapshot=await api.mutateFriends(id,value);
        if(!isCurrent(token))return;
        setFriends(snapshot);
        if(id==='remove'||id==='block'){
          drafts.delete(`whisper:${String(value).toLowerCase()}`);
          broadcasts=null;render(); // do not leave revoked history on screen
          await updateBroadcasts(token);
        }
      }
      if(!isCurrent(token))return;
      if(form&&input?.value.trim()===String(value).trim()){
        input.value='';drafts.delete(draftKey(id));
      }
      render();
      status({request:'Friend request sent.',accept:'Friend accepted.',decline:'Request declined.',cancel:'Request cancelled.',remove:'Removed.',block:'Account blocked.',unblock:'Account unblocked.', 'friends-broadcast':'Sent to friends.',
        'guild-create':'Guild created.', 'guild-invite':'Invitation sent.', 'guild-accept':'Joined the guild.', 'guild-decline':'Invitation declined.',
        'guild-crest':'Guild crest updated.', 'guild-transfer':'Ownership transferred.', 'guild-leave':'Guild membership ended.'}[id]??'');
    }catch(error){
      if(!isCurrent(token))return;
      if(id==='whisper'){whispers=[];nextBefore=null;render();}
      if(id==='guild-chat'){messages=[];render();}
      if(id==='friends-broadcast'&&error?.status===404){broadcasts=null;broadcastError=true;render();}
      // HTTP error messages are inserted as text, never markup.
      status(id==='whisper'?failures.whisper:error?.message||failures[active]);
    }finally{
      if(action===token){action=null;shell.removeAttribute('aria-busy');}
    }
  }
  function chooseWhisper(name){
    ++epoch;inFlight=0;action=null;mount?.removeAttribute('aria-busy');
    selected=friends?.friends.find(f=>sameName(f.username,name))?.username??'';
    whispers=null;nextBefore=null;
    if(active==='whisper'){painted.delete(region('thread'));region('thread').replaceChildren();render();status('');void refresh();}
  }
  function clicked(e){
    const button=e.target.closest?.('[data-social-action]');
    if(!button||!mount?.contains(button))return;
    const {socialAction:id,value}=button.dataset;
    if(id==='select-whisper'){chooseWhisper(value);onOpenWhisper?.();return;}
    if(id==='older'&&nextBefore==null)return;
    const prompt=id==='guild-leave'&&guild?.guild?.role==='Owner'&&guild.guild.members.length===1
      ?'Disband this guild? Its membership and guild chat will be removed.':prompts[id];
    if(prompt&&!view.confirm(prompt))return;
    void perform(id,value);
  }
  function submitted(e){
    const form=e.target.closest?.('[data-social-form]');
    if(!form||!mount?.contains(form))return;
    e.preventDefault();
    if(!form.reportValidity())return;
    const value=form.elements.text.value.trim();
    if(!value){status('Enter a value first.');return;}
    const id=form.dataset.socialForm;
    if(prompts[id]&&!view.confirm(prompts[id]))return;
    void perform(id,value,form);
  }
  function changed(e){if(e.target.matches?.('[data-social-select]'))chooseWhisper(e.target.value);}
  function resetPane(next){
    ++epoch;inFlight=0;action=null;
    if(mount){mount.replaceChildren();mount.removeAttribute('aria-busy');mount.hidden=true;}
    messages=null;whispers=null;broadcasts=null;broadcastError=false;nextBefore=null;
    active=next;
    mount=next==='guild'?guildMount:next?socialMount:null;
    if(mount){
      mount.hidden=false;mount.innerHTML=socialShell(active,{guildManagementOnly,friendsBroadcast:state.friendsBroadcast,friendsManagementOnly,friendsChatOnly})+socialStatus();
      render();
    }
    schedule();void refresh();
  }
  function sync({username='',accountGuilds=false,accountSocial=false,friendsBroadcast=false,tab='world',visible:show=false}={}){
    const swapped=state.username!==username||state.guild!==(accountGuilds===true)||state.social!==(accountSocial===true)||state.friendsBroadcast!==(friendsBroadcast===true);
    Object.assign(state,{username,guild:accountGuilds===true,social:accountSocial===true,friendsBroadcast:friendsBroadcast===true,tab,visible:show===true});
    if(swapped){
      guild=null;friends=null;clearThread(true);drafts.clear();painted=new WeakMap();
    }
    const next=cap(tab)&&visible()?tab:'';
    if(swapped||active!==next)resetPane(next);
  }
  const onVisibility=()=>sync({username:state.username,accountGuilds:state.guild,accountSocial:state.social,friendsBroadcast:state.friendsBroadcast,tab:state.tab,visible:state.visible});
  for(const node of mounts){
    node.addEventListener('input',remember);node.addEventListener('change',changed);
    node.addEventListener('click',clicked);node.addEventListener('submit',submitted);
  }
  doc.addEventListener('visibilitychange',onVisibility);
  return {sync,refresh,dispose(){
    resetPane('');
    for(const node of mounts){
      node.removeEventListener('input',remember);node.removeEventListener('change',changed);
      node.removeEventListener('click',clicked);node.removeEventListener('submit',submitted);
    }
    doc.removeEventListener('visibilitychange',onVisibility);
  }};
}
