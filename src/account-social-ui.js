const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(text,action,value='',kind='')=>`<button type="button" data-social-action="${action}" data-value="${esc(value)}"${kind?' class="'+kind+'"':''}>${text}</button>`;
const row=(name,detail,actions)=>`<li><span><strong>${esc(name)}</strong>${detail?` <small>${esc(detail)}</small>`:''}</span><span class="social-actions">${actions}</span></li>`;
const list=(title,items)=>items.length?`<h4>${title}</h4><ul class="social-list">${items.join('')}</ul>`:'';
const form=(id,label,placeholder,limit,action)=>`<form data-social-form="${id}" class="social-form"><input name="text" type="text" maxlength="${limit}" aria-label="${label}" placeholder="${placeholder}" autocomplete="off" required><button type="submit">${action}</button></form>`;
const region=id=>`<div data-social-region="${id}"></div>`;
const info=(title,detail)=>`<header class="social-title"><strong>${title}</strong><small>${detail}</small></header>`;
const feed=label=>`<div class="social-feed" data-social-region="feed" role="log" aria-live="polite" aria-label="${label}" tabindex="0"></div>`;
export const socialStatus=()=>'<p data-social-region="status" class="social-status" role="status"></p>';

export function socialShell(tab){
  switch(tab){
    case 'guild':return info('Player Guild','For members and invited players.')+region('guild');
    case 'friends':return info('Friends','Send a request using their exact account name.')+form('request','Friend account name','Exact account name',20,'Send request')+region('friends')
      +'<details class="social-manage"><summary>Manage blocked accounts</summary>'+form('block','Account name to block','Exact account name',20,'Block')+region('blocked')+'</details>';
    case 'whisper':return info('Whisper','Accepted friends only. Up to 100 messages from the last 30 days.')
      +'<label class="social-select">Friend <select aria-label="Whisper friend" data-social-select><option value="">Choose a friend</option></select></label>'
      +region('thread');
    default:return '';
  }
}

export function guildPanel(snapshot){
  const guild=snapshot?.guild,invites=snapshot?.invites??[];
  if(!snapshot)return '<p class="social-empty">Loading guild…</p>';
  if(!guild)return `<p class="social-empty">Join a guild by accepting an invitation, or create one.</p>`
    +list('Invitations',invites.map(({id,guildName})=>row(guildName,'',btn('Accept','guild-accept',id)+btn('Decline','guild-decline',id))))
    +form('guild-create','Guild name','New guild name',28,'Create guild');
  const owner=guild.role==='Owner';
  return `<div class="social-guild-top"><span><strong>${esc(guild.name)}</strong> <small>${esc(guild.role)}</small></span>${btn('Leave guild','guild-leave','','social-subtle')}</div>`
    +feed('Guild messages')+form('guild-chat','Guild message','Message your guild',200,'Send')
    +`<details class="social-manage"><summary>Members · ${guild.members.length}</summary>
      <ul class="social-list">${guild.members.map(member=>row(member.username,`${member.role}${member.isSelf?' · You':''}`,
        owner&&!member.isSelf?btn('Transfer ownership','guild-transfer',member.username):'')).join('')}</ul>
      ${owner?form('guild-invite','Account name to invite','Exact account name',20,'Invite'):''}
    </details>`;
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
