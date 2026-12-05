(() => {
  if (parent===window) return;
  const origin=new URL(document.URL).origin;
  const channel='ragna-tavern-roster-v1';
  const send=type=>parent.postMessage({channel,type},origin);
  window.addEventListener('message',event=>{
    const d=event.data;
    if(event.source!==parent||event.origin!==origin||d?.channel!==channel||!window.tavern)return;
    if(d.type==='control'&&(d.id===null||typeof d.id==='string')){
      window.tavern.selectControl(d.id);return;
    }
    if(d.type!=='roster'||!Array.isArray(d.guests))return;
    window.tavern.setRoster(d.guests.slice(0,64));
    send('roster-applied');
  });
  const canvas=document.getElementById('canvas');
  const ready=()=>canvas?.dataset.painted&&window.tavern;
  if(ready())send('ready');
  else if(canvas){
    const observer=new MutationObserver(()=>{if(ready()){observer.disconnect();send('ready');}});
    observer.observe(canvas,{attributes:true,attributeFilter:['data-painted']});
  }
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();send('exit');}
  });
})();
