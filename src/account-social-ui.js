import {GUILD_CRESTS,DEFAULT_GUILD_CREST_SVG} from './guild-crests.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(text,action,value='',kind='')=>`<button type="button" data-social-action="${action}" data-value="${esc(value)}"${kind?' class="'+kind+'"':''}>${text}</button>`;
const row=(name,detail,actions)=>`<li><span><strong>${esc(name)}</strong>${detail?` <small>${esc(detail)}</small>`:''}</span><span class="social-actions">${actions}</span></li>`;
const list=(title,items)=>items.length?`<h4>${title}</h4><ul class="social-list">${items.join('')}</ul>`:'';
const form=(id,label,placeholder,limit,action)=>`<form data-social-form="${id}" class="social-form"><input name="text" type="text" maxlength="${limit}" aria-label="${label}" placeholder="${placeholder}" autocomplete="off" required><button type="submit">${action}</button></form>`;
const region=id=>`<div data-social-region="${id}"></div>`;
const info=(title,detail)=>`<header class="social-title"><strong>${title}</strong><small>${detail}</small></header>`;
const feed=(label,region='feed')=>`<div class="social-feed" data-social-region="${region}" role="log" aria-live="polite" aria-label="${label}" tabindex="0"></div>`;
export const socialStatus=()=>'<p data-social-region="status" class="social-status" role="status"></p>';

export function socialShell(tab,{guildManagementOnly=false,friendsBroadcast=false,friendsManagementOnly=false,friendsChatOnly=false}={}){
  switch(tab){
    case 'guild':return (guildManagementOnly?info('Player Guild','Membership belongs to your account, not your adventurer roster.'):info('Guild Chat','Messages are shared with guild members.'))+region('guild');
    case 'friends': {
      const chat=info('Friends Chat',friendsBroadcast?'Send to all accepted friends. Use Whisper for one person.':'Friends Chat is not available for this account.')
        +(friendsBroadcast?feed('Friends broadcasts','friends-feed')+form('friends-broadcast','Message all friends','Message all accepted friends',200,'Send to friends'):'');
      const management=info('Friends list','Send a request using their exact account name.')
        +form('request','Friend account name','Exact account name',20,'Send request')+region('friends')
        +'<details class="social-manage"><summary>Manage blocked accounts</summary>'+form('block','Account name to block','Exact account name',20,'Block')+region('blocked')+'</details>';
      if(friendsManagementOnly)return management;
      if(friendsChatOnly)return chat+'<div class="social-controls"><button type="button" data-open-account-friends>Manage friends</button></div>';
      return (friendsBroadcast?chat:'')+management;
    }
    case 'whisper':return info('Whisper','Accepted friends only. Up to 100 messages from the last 30 days.')
      +'<label class="social-select">Friend <select aria-label="Whisper friend" data-social-select><option value="">Choose a friend</option></select></label>'
      +region('thread');
    default:return '';
  }
}

export function guildPanel(snapshot,{guildManagementOnly=false}={}){
  const guild=snapshot?.guild,invites=snapshot?.invites??[];
  if(!snapshot)return '<p class="social-empty">Loading guild…</p>';
  if(!guildManagementOnly){
    const manage='<button type="button" data-open-account-guild>Open Guild management</button>';
    if(!guild)return '<p class="social-empty">Join a guild to send and receive guild messages.</p>'+manage;
    return `<div class="social-guild-top"><strong>${esc(guild.name)}</strong>${manage}</div>`
      +feed('Guild messages')+form('guild-chat','Guild message','Message your guild',200,'Send');
  }
  if(!guild)return `<div class="guild-management-grid">
    <section class="guild-management-card" aria-label="Invitations"><h3>Invitations</h3>`
    +(invites.length?`<ul class="social-list">${invites.map(({id,guildName})=>row(guildName,'',btn('Accept','guild-accept',id)+btn('Decline','guild-decline',id))).join('')}</ul>`
      :'<p class="social-empty">No pending invitations.</p>')+`</section>
    <section class="guild-management-card" aria-label="Create a guild"><h3>Create a guild</h3>
      <p class="social-empty">Choose a unique name, then invite other player accounts.</p>
      ${form('guild-create','Guild name','New guild name',28,'Create guild')}</section></div>`;
  const owner=guild.role==='Owner',canInvite=owner&&guild.members.length<30;
  const memberRows=guild.members.map(member=>row(member.username,`${member.role}${member.isSelf?' · You':''}`,
    owner&&!member.isSelf?btn('Transfer ownership','guild-transfer',member.username):'')).join('');
  const invite=canInvite?form('guild-invite','Account name to invite','Exact account name',20,'Invite')
    :owner?'<p class="social-empty">Your guild is full.</p>':'<p class="social-empty">Only the owner can invite players.</p>';
  const leave=owner&&guild.members.length>1?'<p class="social-empty">To leave, transfer ownership to another member first.</p>'
    :btn(owner?'Disband guild':'Leave guild','guild-leave','','social-subtle');
  const crest=Object.hasOwn(GUILD_CRESTS,guild.crest)?GUILD_CRESTS[guild.crest]:['Default Guild Shield',DEFAULT_GUILD_CREST_SVG];
  const crestPicker=owner&&Object.hasOwn(guild,'crest')?`<details class="guild-management-card"><summary>Change guild crest</summary><div class="guild-medal-options">
    ${Object.entries(GUILD_CRESTS).map(([id,[name,svg]])=>`<button type="button" data-social-action="guild-crest" data-value="${id}" aria-pressed="${guild.crest===id}" ${guild.crest===id?'disabled':''}><span aria-hidden="true">${svg}</span>${esc(name)}</button>`).join('')}</div></details>`:'';
  return `<div class="social-guild-top guild-management-banner"><span class="guild-account-identity"><span class="guild-account-crest" role="img" aria-label="${esc(crest[0])}">${crest[1]}</span><span><strong>${esc(guild.name)}</strong> <small>${esc(guild.role)}</small></span></span>
      <span class="social-actions"><button type="button" data-open-guild-chat>Open Guild Chat</button></span></div>
    <div class="guild-management-grid">
      <section class="guild-management-card" aria-label="Guild members"><h3>Members <span>${guild.members.length} / 30</span></h3>
        <ul class="social-list">${memberRows}</ul></section>
      <div class="guild-management-side">
        <section class="guild-management-card" aria-label="Invite a player"><h3>Invite a player</h3>${invite}</section>
        ${crestPicker}<section class="guild-management-card" aria-label="Membership"><h3>Membership</h3>${leave}</section>
      </div>
    </div>`;
}
export function friendsPanel(data,quickWhisper){
  if(!data)return '<p class="social-empty">Loading friends…</p>';
  const incoming=list('Incoming requests',data.incoming.map(({username})=>row(username,'',btn('Accept','accept',username)+btn('Decline','decline',username))));
  const outgoing=list('Sent requests',data.outgoing.map(({username})=>row(username,'Pending',btn('Cancel','cancel',username))));
  const friends=list('Friends',data.friends.map(({username})=>row(username,'', (quickWhisper?btn('Whisper','select-whisper',username):'')+btn('Remove','remove',username)+btn('Block','block',username))));
  return incoming+friends+outgoing||'<p class="social-empty">No friends or requests yet.</p>';
}
export function blockedPanel(data){
  return list('Blocked accounts',(data?.blocked??[]).map(({username})=>row(username,'',btn('Unblock','unblock',username))));
}
export function whisperPanel(selected){
  return selected?region('history')+feed('Private messages')+form('whisper','Private message','Write a private message',500,'Send')
    :'<p class="social-empty">Choose an accepted friend to open a private conversation.</p>';
}
export function messageList(messages,username,whisper=false){
  if(!messages)return '<p class="social-empty">Loading messages…</p>';
  if(!messages.length)return '<p class="social-empty">No messages yet.</p>';
  return `<ol class="social-messages">${messages.map(msg=>{
    const from=whisper?msg.from:msg.username;
    const self=whisper?from?.toLowerCase()===username.toLowerCase():msg.isSelf;
    const date=new Date(msg.createdAt);
    const time=Number.isFinite(date.getTime())?`<time datetime="${date.toISOString()}" title="${esc(date.toLocaleString())}">${esc(date.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}))}</time>`:'';
    return `<li><div><strong>${self?'You':esc(from)}</strong>${time}</div><p>${esc(msg.text)}</p></li>`;
  }).join('')}</ol>`;
}
export const olderButton=()=>btn('Load older messages','older');
export const socialOptions=(records,selected)=>'<option value="">Choose a friend</option>'+records.map(({username})=>
  `<option value="${esc(username)}"${username===selected?' selected':''}>${esc(username)}</option>`).join('');
