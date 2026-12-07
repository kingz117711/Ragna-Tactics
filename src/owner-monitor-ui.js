export const ownerMonitorMarkup = `
  <section id="owner-monitor" aria-label="Account monitoring">
    <p>Read-only registration data. Dates use Malaysia time (UTC+08:00).</p>
    <form class="settings-actions"><label>Registration day <input type="date" id="owner-monitor-day"></label>
      <button type="submit">Refresh registrations</button></form>
    <p role="status">Checking access…</p>
    <div data-monitor-results hidden>
      <div class="report-stats">
        <div class="report-stat"><strong data-monitor-total></strong><span>TOTAL RETAINED ACCOUNTS</span></div>
        <div class="report-stat"><strong data-monitor-daily></strong><span>REGISTERED ON SELECTED DAY</span></div>
      </div>
      <h3>Registrations</h3><ol data-monitor-rows></ol>
      <div class="settings-actions"><button type="button" data-monitor-next>Next page</button></div>
      <p data-login-status>Latest sign-in: Not tracked. Save activity is not a sign-in.</p>
      <section aria-label="Account detail" data-owner-detail hidden>
        <h3>Account detail</h3>
        <form class="settings-actions" data-detail-form>
          <label>Account ID <input name="account" inputmode="numeric" pattern="[1-9][0-9]{0,15}" maxlength="16" required></label>
          <label>Save slot <select name="slot"><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label>
          <button type="submit">Load account detail</button>
        </form>
        <p aria-live="polite" data-detail-status></p>
        <dl data-detail-result hidden></dl>
        <p>Roster stats come from the last cloud checkpoint, not live play.</p>
      </section>
    </div>
  </section>`;

const malaysiaTime=new Intl.DateTimeFormat('en-MY',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kuala_Lumpur'});
const number=new Intl.NumberFormat('en-MY');
const integer=value=>Number.isSafeInteger(value)&&value>=0;
export function mountOwnerMonitor({root,stillAllowed,apiBase,token}) {
  const date=root.querySelector('input'), form=root.querySelector('form'), status=root.querySelector('[role="status"]');
  const detail=root.querySelector('[data-owner-detail]'), detailForm=root.querySelector('[data-detail-form]');
  const detailStatus=root.querySelector('[data-detail-status]'), detailResult=root.querySelector('[data-detail-result]');
  const account=detailForm.elements.namedItem('account'),slot=detailForm.elements.namedItem('slot');
  let detailBusy=null;
  const clearDetail=(reset=false)=>{
    detailBusy?.abort();detailBusy=null;detailStatus.textContent='';
    detailResult.replaceChildren();detailResult.hidden=true;
    if(reset){account.value='';slot.value='1';detail.hidden=true;}
  };
  const dateValue=value=>integer(value)&&value<=8.64e15;
  function detailLine(label,value){
    const term=document.createElement('dt'),description=document.createElement('dd');
    term.textContent=label;description.textContent=value;detailResult.append(term,description);
  }
  async function loadDetail(){
    if(disposed||detail.hidden||document.hidden||!stillAllowed())return;
    clearDetail();
    const id=account.value,selectedSlot=slot.value;
    if(!/^[1-9][0-9]{0,15}$/.test(id)||!Number.isSafeInteger(Number(id))||!/^[1-3]$/.test(selectedSlot)){
      detailStatus.textContent='Enter a valid account ID and save slot.';return;
    }
    const request=new AbortController();detailBusy=request;
    detailStatus.textContent='Loading account detail…';
    try{
      const query=new URLSearchParams({id,slot:selectedSlot});
      const response=await fetch(String(apiBase).replace(/\/+$/,'')+'/owner-monitor/account?'+query.toString(),{
        headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',
        signal:AbortSignal.any([request.signal,AbortSignal.timeout(10000)]),
      });
      if(!response.ok)throw Error(response.status===404?'Not found':'Unavailable');
      const value=await response.json();
      if(disposed||detailBusy!==request||document.hidden||!stillAllowed())return;
      if(value.accountId!==Number(id)||value.slot!==Number(selectedSlot)||!dateValue(value.registeredAt)||
         !(value.checkpointAt===null||dateValue(value.checkpointAt))||
         !['none','available','unavailable'].includes(value.checkpointState))throw Error('Invalid response');
      const available=value.checkpointState==='available';
      if(available&&(!integer(value.rosterSize)||value.rosterSize<2||value.rosterSize>5||
         !integer(value.highestBaseLevel)||value.highestBaseLevel<1||value.highestBaseLevel>150))throw Error('Invalid response');
      detailLine('Account','#'+number.format(value.accountId)+' · Slot '+value.slot);
      detailLine('Registered',malaysiaTime.format(value.registeredAt));
      if(value.lastLoginState!==undefined){
        if(!['recorded','not-recorded','unavailable'].includes(value.lastLoginState)||
           !(value.lastLoginState==='recorded'?dateValue(value.lastLoginAt):value.lastLoginAt===null))throw Error('Invalid login status');
        detailLine('Latest recorded password login',value.lastLoginState==='recorded'?malaysiaTime.format(value.lastLoginAt):
          value.lastLoginState==='not-recorded'?'None recorded yet':'Unavailable');
      }
      detailLine('Last cloud checkpoint',value.checkpointAt===null
        ? (value.checkpointState==='none'?'No cloud save':'Unavailable') : malaysiaTime.format(value.checkpointAt));
      detailLine('Roster size',available?number.format(value.rosterSize):'Unavailable');
      detailLine('Highest Base Lv.',available?number.format(value.highestBaseLevel):'Unavailable');
      detailResult.hidden=false;detailStatus.textContent='Account detail loaded.';
    }catch(error){
      if(!disposed&&detailBusy===request&&stillAllowed())detailStatus.textContent=error.message==='Not found'
        ? 'Account or save slot not found.' : 'Account detail is unavailable.';
    }finally{if(detailBusy===request)detailBusy=null;}
  }
  detailForm.onsubmit=event=>{event.preventDefault();void loadDetail();};
  account.oninput=slot.onchange=()=>clearDetail();
  const results=root.querySelector('[data-monitor-results]'), rows=root.querySelector('[data-monitor-rows]');
  const next=root.querySelector('[data-monitor-next]'), total=root.querySelector('[data-monitor-total]'),daily=root.querySelector('[data-monitor-daily]');
  let busy=null,disposed=false,cursor=null;
  const clear=()=>{
    busy?.abort();busy=null;cursor=null;
    clearDetail(true);rows.replaceChildren();total.textContent='';daily.textContent='';results.hidden=true;next.hidden=true;
  };
  async function load(after=null){
    if(disposed||!stillAllowed())return;
    clear();
    const request=new AbortController();busy=request;
    status.textContent='Checking access…';
    const query=new URLSearchParams({limit:'25'});
    if(date.value)query.set('day',date.value);
    if(after!==null)query.set('after',String(after));
    try{
      const response=await fetch(String(apiBase).replace(/\/+$/,'')+'/owner-monitor/registrations?'+query.toString(),{
        headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',
        signal:AbortSignal.any([request.signal,AbortSignal.timeout(10000)]),
      });
      if(!response.ok)throw Error('Unavailable');
      const value=await response.json();
      if(disposed||busy!==request||!stillAllowed())return;
      if(value.timezone!=='Asia/Kuala_Lumpur'||!['not-tracked','latest-password-only'].includes(value.loginHistory)||
        ![value.day,value.maxDay].every(v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v))||
        !integer(value.totalRetainedAccounts)||!integer(value.registeredOnDay)||!Array.isArray(value.registrations)||
        value.registrations.length>25||value.registrations.some(row=>!integer(row.accountId)||!integer(row.registeredAt)||row.registeredAt>8.64e15)||
        !(value.nextAfter===null||integer(value.nextAfter)))throw Error('Invalid response');
      root.querySelector('[data-login-status]').textContent=value.loginHistory==='latest-password-only'
        ? 'Account detail shows the latest recorded password login, not play activity.'
        : 'Latest sign-in: Not tracked. Save activity is not a sign-in.';
      date.max=value.maxDay;date.value=value.day;
      total.textContent=number.format(value.totalRetainedAccounts);
      daily.textContent=number.format(value.registeredOnDay);
      for(const row of value.registrations){
        const item=document.createElement('li');item.textContent=`Account #${row.accountId} · ${malaysiaTime.format(row.registeredAt)}`;
        rows.append(item);
      }
      cursor=value.nextAfter;next.hidden=cursor===null;
      status.textContent=value.registrations.length?'Registrations loaded.':'No registrations on this page.';
      detail.hidden=value.detailEnabled!==true;results.hidden=false;
    }catch{
      if(!disposed&&busy===request&&stillAllowed())status.textContent='Monitoring is unavailable. Refresh to try again.';
    }finally{if(busy===request)busy=null;}
  }
  form.onsubmit=event=>{event.preventDefault();void load();};
  date.oninput=()=>{clear();status.textContent='Refresh to see registrations for this day.';};
  next.onclick=()=>{if(cursor!==null)void load(cursor);};
  const hide=()=>{clear();status.textContent='Refresh to view registrations again.';};
  const suspend=()=>{if(document.hidden)hide();};
  document.addEventListener('visibilitychange',suspend);
  window.addEventListener('pagehide',hide);
  void load();
  return ()=>{disposed=true;clear();document.removeEventListener('visibilitychange',suspend);window.removeEventListener('pagehide',hide);form.onsubmit=null;date.oninput=null;next.onclick=null;detailForm.onsubmit=null;account.oninput=null;slot.onchange=null;};
}
