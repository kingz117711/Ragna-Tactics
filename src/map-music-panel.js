import {createMapMusic,musicTrackId,TITLE_MUSIC_SCENE} from './map-music.js';

export function parseMapMusic(text) {
  const table=new Map();
  for(const line of text.split(/\r?\n/)){
    const m=/^\s*map\s+([a-z\d_-]+)\s+(\d{1,4}\.mp3)\s*(?:#.*)?$/i.exec(line);
    if(m)table.set(m[1].toLowerCase(),musicTrackId(m[2]));
  }
  return table;
}
export function mapMusicId(table,map) {
  if(!map)return null;
  for(const code of [map.importedSource,map.roCode,map.id]){
    if(!code)continue;
    const id=table.get(String(code).toLowerCase());
    if(id)return id;
  }
  return null;
}
export const HOSTED_MAP_MUSIC = '/map-music.json';

// Path only, no remote origins, credentials, encoded aliases or redirects
// (CSP media-src 'self' also applies to redirects of the stream request).
export function parseHostedMapMusic(manifest) {
  if(manifest?.version!==1||!Array.isArray(manifest.tracks)||manifest.tracks.length>300)return null;
  const tracks=new Map(), names=new Map(), table=new Map();
  for(const entry of manifest.tracks){
    if(!entry||typeof entry.url!=='string'||!/^\/assets\/bgm\/tracks\/[a-z0-9][a-z0-9_-]{0,79}\.mp3$/i.test(entry.url))return null;
    const id=musicTrackId(entry.id);
    if(!id||id==='0'||tracks.has(id))return null;
    tracks.set(id,entry.url);
    if(typeof entry.title==='string'&&entry.title.trim()) names.set(id,entry.title.trim().slice(0,130));
  }
  if(typeof manifest.maps!=='object'||manifest.maps===null||Array.isArray(manifest.maps))return null;
  const entries=Object.entries(manifest.maps);
  if(entries.length>2000)return null;
  for(const [code,track] of entries){
    const id=musicTrackId(track);
    if(!/^[a-z\d_@-]{1,48}$/i.test(code)||!tracks.has(id))return null;
    const lower=code.toLowerCase();
    if(table.has(lower))return null;
    table.set(lower,id);
  }
  return tracks.size?{tracks:new Map([...tracks].sort(([a],[b])=>Number(a)-Number(b))),names,table}:null;
}
export async function loadHostedMapMusic(fetchImpl) {
  const response=await fetchImpl(HOSTED_MAP_MUSIC,{mode:'same-origin',credentials:'omit',redirect:'error'});
  if(!response.ok||!/^application\/json(?:\s*;|$)/i.test(response.headers.get('Content-Type')||''))return null;
  const size=Number(response.headers.get('Content-Length'));
  if(size>256000)return null;
  const json=await response.text();
  return json.length<=256000?parseHostedMapMusic(JSON.parse(json)):null;
}
const starterTitles={'1':'Title','8':'Theme of Prontera','3':'Peaceful Forest','16':'Labyrinth'};
export async function readMusicTitle(file){
  const bytes=new Uint8Array(await file.slice(0,65536).arrayBuffer());
  if(bytes.length<10||String.fromCharCode(...bytes.slice(0,3))!=='ID3'||![3,4].includes(bytes[3]))return null;
  if(bytes[5]&0xc0)return null; // Unsynchronisation and extended headers are uncommon; keep the track number.
  const sync=(a,b)=>bytes.slice(a,b).reduce((n,v)=>n*128+(v&127),0);
  const end=Math.min(bytes.length,10+sync(6,10));
  const view=new DataView(bytes.buffer);
  for(let i=10;i+10<end;){
    const name=String.fromCharCode(...bytes.slice(i,i+4));
    const size=bytes[3]===4?sync(i+4,i+8):view.getUint32(i+4);
    if(!size||i+10+size>end)break;
    if(name==='TIT2'){
      const coding=bytes[i+10], data=bytes.slice(i+11,i+10+size);
      if(coding>3||!data.length)return null;
      const kind=['windows-1252',data[0]===254&&data[1]===255?'utf-16be':'utf-16le','utf-16be','utf-8'][coding];
      try{return new TextDecoder(kind).decode(data).replace(/\0/g,'').trim().slice(0,130)||null;}catch{return null;}
    }
    i+=10+size;
  }
  return null;
}
function preferences(storage){
  try{return JSON.parse(storage?.getItem('ragna-tactics:map-music:v1')||'{}')||{};}
  catch{return {};}
}
export function mountMapMusic(root,{maps,storage,window=globalThis,options={},online=false}){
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
