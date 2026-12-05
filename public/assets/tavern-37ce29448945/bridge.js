(() => {
  if (parent===window) return;
  const origin=new URL(document.URL).origin;
  const channel='ragna-tavern-roster-v1';
  let rosterApplied=false;
  const send=type=>parent.postMessage({channel,type},origin);
  window.addEventListener('message',event=>{
    const d=event.data;
    if(event.source!==parent||event.origin!==origin||d?.channel!==channel||
       d.type!=='roster'||!Array.isArray(d.guests)||!window.tavern) return;
    window.tavern.setRoster(d.guests.slice(0,64));
    const first=d.guests[0],outfit=document.getElementById('visitor-outfit');
    const key=first?.job+':'+first?.sex;
    if(!rosterApplied&&outfit&&Array.from(outfit.options).some(option=>option.value===key)){
      outfit.value=key;outfit.dispatchEvent(new Event('change'));
    }
    rosterApplied=true;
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
