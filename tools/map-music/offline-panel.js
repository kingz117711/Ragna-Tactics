function mountOfflineMapMusic(root,{maps,storage,window=globalThis,options={},online=false}){
  const prefs=preferences(storage);
  root.innerHTML=`<button type="button" class="icon-button bgm-button" data-bgm-open aria-expanded="false" aria-label="Music player" title="Music player">♪</button>
  <section class="bgm-panel" data-bgm-panel aria-label="Map music player" hidden>
    <div class="bgm-heading"><strong data-bgm-title>Map music</strong><button type="button" data-bgm-close aria-label="Close music player">×</button></div>
    <small data-bgm-status role="status"></small>
    <button type="button" data-bgm-online hidden>Use online soundtrack</button>
    <button type="button" data-bgm-folder>Choose RagnaGo Data folder</button>
    <input type="file" webkitdirectory multiple data-bgm-files hidden aria-label="Select a RagnaGo Data directory">
    <div class="bgm-actions"><button type="button" data-bgm-prev aria-label="Previous track">‹</button>
      <button type="button" data-bgm-play>Play</button><button type="button" data-bgm-next aria-label="Next track">›</button></div>
    <label data-bgm-mode-row>Mode <select data-bgm-mode><option value="map">Follow Map</option><option value="playlist">Playlist</option></select></label>
    <label data-bgm-track-row hidden>Track <select data-bgm-track aria-label="Playlist track"></select></label>
    <label>Music volume <input type="range" data-bgm-volume min="0" max="100" aria-label="Music volume"></label>
    <small data-bgm-source>Local files stay on this device. Combat sounds are separate.</small>
  </section>`;
  const get=s=>root.querySelector('[data-bgm-'+s+']');
  let table=new Map(), files=new Map(), titles=new Map(), generation=0, loadNotice='', listKey='', hosted=null, loadingHosted=online, usingHosted=false;
  function titleFor(id){return titles.get(id)??starterTitles[id]??`Track ${id}`;}
  function save(data){
    try{storage?.setItem('ragna-tactics:map-music:v1',JSON.stringify({volume:data.volume,mode:data.mode}));}catch{}
  }
  function render(state){
    const id=state.playing??state.loading??state.selected, map=maps[state.mapId];
    const onTitle=state.mapId===TITLE_MUSIC_SCENE, playlist=!onTitle&&state.mode==='playlist';
    let status=loadNotice||state.error;
    if(!status){
      if(!state.count&&loadingHosted)status='Checking for the online soundtrack…';
      else if(!state.count&&online)status='Online soundtrack not available yet. You can choose a local Data folder.';
      else if(!state.count)status=onTitle?'Select the Data folder to use its title music.':'Select the Data folder to use its map soundtrack.';
      else if(!playlist&&!state.selected)status=usingHosted?('No online track for '+(map?.name??'this map')+'.'):table.size?`No mapped track for ${map?.name??'this map'}.`:'No map table found. Re-select the Data folder or use Playlist.';
      else if(!state.ids.includes(state.selected))status=`Track ${state.selected} is unavailable in this soundtrack.`;
      else status=`${state.loading?'Loading · ':''}${titleFor(id)}${onTitle?' · Login screen':state.mode==='map'&&map?' · '+map.name:''}`;
    }
    if(get('status').textContent!==status)get('status').textContent=status;
    get('online').hidden=!hosted||usingHosted;
    get('source').textContent=usingHosted?'Streaming online. Combat sounds are separate.':'Local files stay on this device. Combat sounds are separate.';
    get('play').disabled=!state.enabled&&!state.ids.includes(state.selected);
    get('play').textContent=state.enabled?'Pause':'Play';
    get('title').textContent=onTitle?'Title music':'Map music';
    get('prev').hidden=get('next').hidden=get('mode-row').hidden=onTitle;
    get('prev').disabled=get('next').disabled=!playlist||state.count<2;
    get('track-row').hidden=!playlist;
    get('mode').value=state.mode;get('volume').value=Math.round(state.volume*100);
    const key=state.ids.join(',')+'|'+titles.size;
    if(key!==listKey){
      listKey=key;const select=get('track');select.replaceChildren();
      for(const value of state.ids){const el=root.ownerDocument.createElement('option');el.value=value;el.textContent=titleFor(value);select.append(el);}
    }
    get('track').value=state.selected??'';
    if(!usingHosted&&id&&files.has(id)&&!titles.has(id)){
      titles.set(id,starterTitles[id]??`Track ${id}`);
      const token=generation;
      void readMusicTitle(files.get(id)).then(title=>{
        if(generation!==token||!title)return;
        titles.set(id,title);listKey='';render(player.snapshot());
      }).catch(()=>{});
    }
  }
  const player=createMapMusic({...options,initialMode:prefs.mode,initialVolume:prefs.volume,
    trackFor:id=>mapMusicId(table,maps[id]),onChange:render});
  function open(show){get('panel').hidden=!show;get('open').setAttribute('aria-expanded',String(show));}
  get('open').onclick=()=>open(get('panel').hidden);
  get('close').onclick=()=>{open(false);get('open').focus();};
  get('panel').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();open(false);get('open').focus();}});
  function useHosted(){
    if(!hosted)return;
    generation++;
    usingHosted=true;table=hosted.table;files=new Map();titles=new Map(hosted.names);
    loadNotice='';listKey='';player.setTracks(hosted.tracks);
  }
  get('online').onclick=useHosted;
  if(online&&typeof window.fetch==='function') {
    const started=generation;
    void loadHostedMapMusic(window.fetch.bind(window)).then(result=>{hosted=result;}).catch(()=>{}).finally(()=>{
      loadingHosted=false;
      if(hosted&&generation===started)useHosted();
      else render(player.snapshot());
    });
  }else loadingHosted=false;
  get('play').onclick=()=>player.snapshot().enabled?player.pause():void player.play();
  get('mode').onchange=e=>{void player.setMode(e.target.value);save(player.snapshot());};
  get('track').onchange=e=>{void player.choose(e.target.value);save(player.snapshot());};
  get('volume').oninput=e=>{player.setVolume(Number(e.target.value)/100);save(player.snapshot());};
  get('prev').onclick=()=>void player.step(-1);
  get('next').onclick=()=>void player.step(1);
  async function install(number, source, mapFile){
    const nextTable=mapFile?parseMapMusic(await mapFile.text()):new Map();
    if(generation!==number)return;
    usingHosted=false;table=nextTable;files=new Map(source.map(f=>[musicTrackId(f.name),f]).filter(([id,f])=>id&&f.size>0));
    titles=new Map();listKey='';loadNotice=files.size?'':'No numbered MP3 files found.';
    player.setFiles(source);
  }
  function fail(number){
    if(number===generation){loadNotice='Could not read that folder. Select RagnaGo’s Data folder.';render(player.snapshot());}
  }
  let fallbackPicker=typeof window.showDirectoryPicker!=='function';
  get('folder').onclick=async()=>{
    if(fallbackPicker){get('files').click();return;}
    let folder;
    try{folder=await window.showDirectoryPicker({mode:'read'});}
    catch(error){
      if(error?.name==='AbortError')return;
      fallbackPicker=true;
      loadNotice='Folder access was unavailable. Click Choose again to use the file picker.';
      render(player.snapshot());return;
    }
    const number=++generation;
    try{
      const bgm=await folder.getDirectoryHandle('bgm'),data=await folder.getDirectoryHandle('data');
      const input=[];
      for await(const [name,entry] of bgm.entries())if(entry.kind==='file'&&musicTrackId(name)&&/\.mp3$/i.test(name))input.push(await entry.getFile());
      const mapFile=await (await data.getFileHandle('audio.txt')).getFile();
      await install(number,input,mapFile);
    }catch{fail(number);}
  };
  get('files').onchange=async e=>{
    const list=[...e.target.files];e.target.value='';
    if(!list.length)return;
    const number=++generation;
    const audioTable=list.find(f=>/(?:^|\/)data\/audio\.txt$/i.test(f.webkitRelativePath));
    const tracks=list.filter(f=>/(?:^|\/)bgm\/[^/]+\.mp3$/i.test(f.webkitRelativePath));
    try{await install(number,tracks.length?tracks:list.filter(f=>/\.mp3$/i.test(f.name)),audioTable);}
    catch{fail(number);}
  };
  render(player.snapshot());
  return player;
}
