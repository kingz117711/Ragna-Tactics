import {createMapMusic,musicTrackId,TITLE_MUSIC_SCENE,TITLE_MUSIC_TRACK} from './map-music.js';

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
export function mountMapMusic(root,{maps,storage,window=globalThis,options={}}){
  const prefs=preferences(storage);
  root.classList.add('soundtrack-widget');
  root.innerHTML=`<div class="soundtrack-dock">
    <button type="button" class="soundtrack-quick" data-bgm-quick aria-label="Mute music" title="Mute music"><span data-bgm-quick-icon aria-hidden="true">♫</span></button>
    <button type="button" class="soundtrack-open" data-bgm-open aria-expanded="false" aria-controls="soundtrack-player" aria-label="Music player" title="Music player">
      <span class="soundtrack-open-copy"><strong>Music</strong><small data-bgm-dock-track>Online soundtrack</small></span><span class="soundtrack-chevron" aria-hidden="true">⌄</span>
    </button>
  </div>
  <section id="soundtrack-player" class="bgm-panel soundtrack-player" data-bgm-panel aria-label="Online music player" hidden>
    <header class="soundtrack-hero"><div class="soundtrack-disc" aria-hidden="true">♫</div>
      <div class="soundtrack-head-copy"><small class="soundtrack-kicker">Ragna Tactics · Online</small><strong data-bgm-title>Soundtrack</strong><small data-bgm-scene></small></div>
      <button type="button" data-bgm-close class="soundtrack-close" aria-label="Close music player">×</button>
    </header>
    <small class="soundtrack-status" data-bgm-status role="status"></small>
    <div class="soundtrack-transport">
      <button type="button" data-bgm-play>Mute</button>
      <button type="button" data-bgm-next aria-label="Next track">Next track <span aria-hidden="true">›</span></button>
      <button type="button" data-bgm-retry hidden>Retry</button>
    </div>
    <label class="soundtrack-track"><span>Choose a song</span><select data-bgm-track><option value="" disabled>Choose a song</option></select></label>
    <label class="soundtrack-level"><span>Volume</span><input type="range" data-bgm-volume min="0" max="100" aria-label="Music volume"><output data-bgm-percent>28%</output></label>
  </section>`;
  const get=s=>root.querySelector('[data-bgm-'+s+']');
  const picker=get('track');
  let catalog=null, requesting=false, unavailable=false, muted=prefs.muted===true;
  const titleFor=id=>catalog?.names.get(id)??starterTitles[id]??'Track '+id;
  const write=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
  function render(state){
    const id=state.playing??state.loading??state.selected;
    const onTitle=state.mapId===TITLE_MUSIC_SCENE;
    const title=id&&catalog?.tracks.has(id)?titleFor(id):'Online soundtrack';
    const scene=onTitle?'Title screen':maps[state.mapId]?.name??'Follows your map';
    const label=muted?'Unmute music':'Mute music';
    root.dataset.playing=String(!!state.playing);
    root.dataset.muted=String(muted);
    get('quick-icon').classList.toggle('is-muted',muted);
    get('quick').setAttribute('aria-label',label);
    get('quick').title=label;
    write(get('dock-track'),title);
    write(get('title'),title);
    write(get('scene'),scene);
    const status=muted?'Music muted':state.error||(requesting?'Connecting to online soundtrack…':unavailable?'Soundtrack could not load. Try again.':
      state.blocked?'Starts with your next tap or keypress.':state.loading?'Loading track…':state.playing?'Playing online':
      !catalog?.tracks.has(state.selected)?'No track for this screen or map.':'Waiting to play…');
    write(get('status'),status);
    write(get('play'),muted?'Unmute':'Mute');
    get('retry').hidden=muted||(!unavailable&&!state.error);
    get('next').hidden=onTitle;
    get('next').disabled=state.count<3;
    picker.closest('label').hidden=onTitle;
    picker.disabled=picker.options.length<2;
    const selected=state.selected;
    const value=selected&&selected!==TITLE_MUSIC_TRACK&&catalog?.tracks.has(selected)?selected:'';
    if(picker.value!==value)picker.value=value;
    const volume=Math.round(state.volume*100);
    get('volume').value=volume;
    write(get('percent'),volume+'%');
  }
  const player=createMapMusic({...options,followMap:true,initialEnabled:!muted,fadeMs:0,initialVolume:prefs.volume,
    trackFor:id=>catalog?mapMusicId(catalog.table,maps[id]??(id==='prontera-square'?{id:'prontera'}:null)):null,onChange:render});
  function save(){
    const {volume}=player.snapshot();
    try{storage?.setItem('ragna-tactics:map-music:v1',JSON.stringify({volume,muted}));}catch{}
  }
  async function connect(){
    if(requesting||catalog)return;
    requesting=true;unavailable=false;render(player.snapshot());
    try{catalog=await loadHostedMapMusic(window.fetch.bind(window));}catch{}
    requesting=false;unavailable=!catalog;
    if(catalog){
      for(const id of catalog.tracks.keys()){
        if(id===TITLE_MUSIC_TRACK)continue;
        const option=root.ownerDocument.createElement('option');
        option.value=id;option.textContent=titleFor(id);picker.append(option);
      }
      void player.setTracks(catalog.tracks);
    }else render(player.snapshot());
  }
  function open(show,focus=false){
    get('panel').hidden=!show;get('open').setAttribute('aria-expanded',String(show));
    if(focus)get(show?'close':'open').focus({preventScroll:true});
  }
  function toggle(){
    muted=!muted;save();
    if(muted)player.pause();
    else if(unavailable){void connect();void player.play();}
    else void player.play();
  }
  // Media autoplay policy can reject the initial play() without changing the
  // user's preference. Retry directly within a real activation, never on a timer.
  const resumeFromGesture=e=>{
    if(!e.isTrusted||muted||!player.snapshot().blocked)return;
    if(e.type==='keydown'&&(e.repeat||['Escape','Shift','Control','Alt','Meta','Tab'].includes(e.key)))return;
    if(e.target?.closest?.('[data-bgm-quick],[data-bgm-play],[data-bgm-next],[data-bgm-track]'))return;
    void player.play();
  };
  root.ownerDocument.addEventListener('click',resumeFromGesture,true);
  root.ownerDocument.addEventListener('keydown',resumeFromGesture,true);
  window.addEventListener('pagehide',()=>player.pause());
  window.addEventListener('pageshow',e=>{if(e.persisted&&!muted)void player.play();});
  get('open').onclick=e=>open(get('panel').hidden,e.detail===0);
  get('close').onclick=()=>open(false,true);
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!get('panel').hidden){e.preventDefault();e.stopPropagation();open(false,true);}});
  root.ownerDocument.addEventListener('pointerdown',e=>{if(!get('panel').hidden&&!root.contains(e.target))open(false);});
  player.closePanel=()=>open(false);
  get('quick').onclick=get('play').onclick=()=>void toggle();
  get('retry').onclick=()=>void (unavailable?connect():player.play());
  get('volume').oninput=e=>{player.setVolume(Number(e.target.value)/100);save();};
  get('next').onclick=()=>void player.step(1);
  picker.onchange=()=>void player.choose(picker.value);
  void connect();
  return player;
}
