const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
}[c]));
const message = value => `<p role="status">${esc(value)}</p>`;

export function attachAccountGuild(root, {apiBase, token, isCurrent = ()=>true} = {}) {
  if (!root) return;
  if (!token) { root.innerHTML=message('Sign in to join or create an account guild. Your adventurers and parties are separate.'); return; }
  let data=null, busy=false;
  const active=()=>root.isConnected && isCurrent();
  const submitForm = (id,label,field,placeholder,button,limit)=>`<form data-account-guild="${id}">
    <label for="account-guild-${id}">${label}</label>
    <div class="guild-name-row"><input id="account-guild-${id}" name="${field}" placeholder="${placeholder}" required maxlength="${limit}">
    <button type="submit">${button}</button></div></form>`;
  const render=()=>{
    if (!active()) return;
    const {guild,invites}=data;
    const pending=invites.map(i=>`<li><strong>${esc(i.guildName)}</strong>
      <button type="button" data-guild-action="accept" data-guild-invite="${i.id}">Accept</button>
      <button type="button" data-guild-action="decline" data-guild-invite="${i.id}">Decline</button></li>`).join('');
    if (!guild) {
      root.innerHTML=`<p>A guild connects player accounts. It does not combine adventurers or change their parties.</p>
        ${submitForm('create','Public guild name','name','Name your guild','Create guild',28)}
        <h4>Pending invitations</h4>${pending?`<ul>${pending}</ul>`:'<p>No pending invitations.</p>'}
        <p data-account-guild-status role="status"></p>`;
      return;
    }
    const owner=guild.role==='Owner';
    const members=guild.members.map(m=>`<li><strong>${esc(m.username)}</strong> · ${esc(m.role)}${m.isSelf?' (you)':''}</li>`).join('');
    const options=guild.members.filter(m=>!m.isSelf).map(m=>`<option value="${esc(m.username)}">${esc(m.username)}</option>`).join('');
    root.innerHTML=`<h4>${esc(guild.name)}</h4><p>${esc(guild.role)} · ${guild.members.length} / 30 members</p>
      <ul>${members}</ul>${owner?submitForm('invite','Player username','username','Account username','Send invite',20):''}
      ${owner&&options?`<form data-account-guild="transfer"><label for="account-guild-transfer">Transfer leadership</label>
        <select id="account-guild-transfer" name="username" required><option value="">Choose a member</option>${options}</select>
        <button type="submit">Transfer leadership</button></form>`:''}
      ${owner&&options?'<p>Transfer leadership before leaving.</p>':`<button type="button" data-guild-action="leave">${owner?'Disband empty guild':'Leave guild'}</button>`}
      <p data-account-guild-status role="status"></p>`;
  };
  const request=async payload=>{
    if (busy || !active()) return;
    busy=true;
    const status=root.querySelector('[data-account-guild-status]');
    if(status) status.textContent='Working…';
    try {
      const response=await fetch(`${apiBase}/guild`,{
        cache:'no-store',
        method:payload?'POST':'GET',
        headers:{Authorization:`Bearer ${token}`,...(payload?{'Content-Type':'application/json'}:{})},
        ...(payload?{body:JSON.stringify(payload)}:{}),
      });
      const result=await response.json();
      if(!response.ok || !Array.isArray(result.invites)) throw new Error(result.error || 'Account guilds are temporarily unavailable.');
      data=result;
      render();
      if(payload && active()) {
        const status=root.querySelector('[data-account-guild-status]');
        if(status) status.textContent=payload.action==='invite'?'Invitation sent.':'Guild updated.';
      }
    } catch(error) {
      if(!active()) return;
      if(status) status.textContent=error.message;
      else root.innerHTML=`${message('Account guilds are temporarily unavailable.')}<button type="button" data-guild-action="retry">Retry</button>`;
    } finally { busy=false; }
  };
  root.addEventListener('submit',event=>{
    const form=event.target.closest('form[data-account-guild]');
    if(!form) return;
    event.preventDefault();
    const action=form.dataset.accountGuild;
    if(action==='transfer'&&!window.confirm('Transfer ownership of this guild?')) return;
    void request({action,...Object.fromEntries(new FormData(form))});
  });
  root.addEventListener('click',event=>{
    const button=event.target.closest('[data-guild-action]');
    if(!button) return;
    const {guildAction:action,guildInvite}=button.dataset;
    if(action==='retry') { void request(); return; }
    if(action==='leave'&&!window.confirm(data.guild.role==='Owner'?'Disband this empty guild and remove its outstanding invitations?':'Leave this guild?')) return;
    void request({action,...(guildInvite?{inviteId:Number(guildInvite)}:{})});
  });
  root.innerHTML=message('Loading account guild…');
  void request();
}
