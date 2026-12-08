// Hosted URLs stream directly; locally selected files only use blob URLs.
// No game saves or combat sound buses are involved.
export const TITLE_MUSIC_SCENE='login-title';
export const TITLE_MUSIC_TRACK='1'; // RagnaGo bgm/01.mp3 (Title)
export function musicTrackId(value) {
  const match=/^(\d{1,4})(?:\.mp3)?$/i.exec(String(value??'').trim());
  return match ? String(Number(match[1])) : null;
}
export function indexLocalMusic(files) {
  const tracks = new Map();
  for (const file of files) {
    const id=/\.mp3$/i.test(file.name) && musicTrackId(file.name);
    if (id && file.size>0 && !tracks.has(id)) tracks.set(id,file);
  }
  return new Map([...tracks].sort(([a],[b])=>Number(a)-Number(b)));
}
export function createMapMusic({
  audio=()=>new Audio(),
  url=file=>URL.createObjectURL(file), revoke=src=>URL.revokeObjectURL(src),
  now=()=>performance.now(), repeat=(fn)=>setInterval(fn,32), cancel=clearInterval,
  trackFor=()=>null, onChange=()=>{}, initialVolume=.28, initialMode='map',
  fadeMs=450, followMap=false, initialEnabled=false,
}={}) {
  let tracks=new Map(), mapId=null, mode=initialMode==='playlist'?'playlist':'map';
  let volume=Number.isFinite(initialVolume)?Math.max(0,Math.min(1,initialVolume)):.28;
  let playlistId=null, active=null, fading=null, pending=null, timer=null, version=0, enabled=initialEnabled, error='', blocked=false, manualId=null;
  const titleScene=()=>mapId===TITLE_MUSIC_SCENE;
  const loops=()=>titleScene()||mode==='map';
  const currentId=()=>titleScene()?TITLE_MUSIC_TRACK:followMap?(manualId??musicTrackId(trackFor(mapId))):mode==='map'?musicTrackId(trackFor(mapId)):playlistId;
  const trackList=()=>[...tracks.keys()];
  const snapshot=()=>({mapId,mode,volume,count:tracks.size,selected:currentId(),
    playing:enabled&&!active?.node.paused?active?.id??null:null,loading:pending?.id??null,enabled,error,blocked,ids:trackList()});
  const emit=()=>onChange(snapshot());
  const dispose=slot=>{
    if(!slot)return;
    slot.node.pause(); slot.node.onended=null; slot.node.onerror=null;
    slot.node.removeAttribute('src'); slot.node.load(); if(slot.local)revoke(slot.src);
  };
  const mix=()=>{
    for(const slot of [active,fading,pending])if(slot)slot.node.volume=volume*slot.gain;
  };
  function stopFade(){
    if(timer!==null){cancel(timer);timer=null;}
    if(fading){dispose(fading);fading=null;}
    if(active){active.gain=1;mix();}
  }
  function clear(){
    version++;
    stopFade();dispose(pending);pending=null;dispose(active);active=null;
  }
  function fade(previous){
    stopFade();fading=previous;
    if(!previous||fadeMs<=0){stopFade();return;}
    const start=now();
    active.gain=0;mix();
    timer=repeat(()=>{
      const f=Math.max(0,Math.min(1,(now()-start)/fadeMs));
      active.gain=f;fading.gain=1-f;mix();
      if(f>=1)stopFade();
    });
  }
  function playFailure(reason){
    blocked=followMap&&reason?.name==='NotAllowedError';
    if(!blocked){error='Could not play this track. Try again.';if(!followMap)enabled=false;}
  }
  async function refresh(){
    const id=currentId();
    if(!enabled){emit();return false;}
    if(!tracks.has(id)){clear();emit();return false;}
    if(active?.id===id){
      if(pending){version++;dispose(pending);pending=null;}
      const incumbent=active;
      incumbent.node.loop=loops();
      if(incumbent.node.paused){
        const request=++version;
        try{await incumbent.node.play();}
        catch(reason){if(version===request)playFailure(reason);}
        if(version!==request)return false;
      }
      emit();return enabled;
    }
    if(pending?.id===id){pending.node.loop=loops();emit();return false;}
    const request=++version;
    dispose(pending);pending=null;error='';blocked=false;
    const source=tracks.get(id), local=typeof source!=='string';
    const node=audio(), src=local?url(source):source;
    const slot={node,src,id,gain:0,local};
    pending=slot;
    node.preload='auto';node.loop=loops();node.volume=0;node.src=src;
    node.onended=()=>{if(active===slot&&!loops()&&enabled)void step(1);};
    node.onerror=()=>{
      if(active!==slot)return;
      clear();if(!followMap)enabled=false;error='This MP3 could not play. Choose another track.';emit();
    };
    emit();
    try {await node.play();}
    catch(reason) {
      if(version!==request)return false;
      dispose(slot);pending=null;playFailure(reason);
      if(!followMap)active?.node.pause();
      emit();return false;
    }
    if(version!==request)return false;
    pending=null;
    const previous=active;
    active=slot;node.loop=loops();
    if(previous?.node.paused){dispose(previous);fade(null);}else fade(previous);
    emit();return true;
  }
  function setTracks(entries){
    clear();error='';tracks=new Map(entries);
    const mapped=musicTrackId(trackFor(mapId));
    playlistId=tracks.has(mapped)?mapped:trackList().find(id=>id!==TITLE_MUSIC_TRACK)??trackList()[0]??null;
    if(followMap)return refresh();
    enabled=false;emit();
  }
  function step(direction) {
    const ids=followMap?trackList().filter(id=>id!==TITLE_MUSIC_TRACK):trackList();
    if(!ids.length||followMap&&titleScene())return false;
    const current=ids.indexOf(followMap?currentId():playlistId);
    if(followMap){manualId=ids[(current+direction+ids.length)%ids.length];return refresh();}
    playlistId=ids[(Math.max(0,current)+direction+ids.length)%ids.length];
    return refresh();
  }
  return {snapshot,setFiles(files){setTracks(indexLocalMusic(files));},setTracks,showMap(id){if(id===mapId)return;const wasTitle=titleScene();mapId=id;manualId=null;if(followMap||wasTitle||loops())return refresh();emit();},
    setMode(value){mode=value==='playlist'?'playlist':'map';
      if(mode==='playlist'&&!playlistId)playlistId=active?.id??trackList()[0]??null;
      return refresh();
    },
    choose(id){const track=musicTrackId(id); if(!tracks.has(track))return false;
      if(followMap){
        if(titleScene()||track===TITLE_MUSIC_TRACK)return false;
        manualId=track;return refresh();
      }
      playlistId=track;mode='playlist';return refresh();},
    resync:refresh, play(){enabled=true;error='';blocked=false;return refresh();},
    pause(){enabled=false;blocked=false;error='';version++;stopFade();dispose(pending);pending=null;active?.node.pause();emit();},
    setVolume(v){if(Number.isFinite(v)){volume=Math.max(0,Math.min(1,v));mix();emit();}},
    step, destroy(){enabled=false;clear();tracks.clear();}};
}
