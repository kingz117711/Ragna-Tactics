import {readFile,writeFile} from 'node:fs/promises';
import {MAPS} from '../../src/data.js';
const root=new URL('../../',import.meta.url);
const read=p=>readFile(new URL(p,root),'utf8');
const controller=(await read('src/map-music.js')).replace(/^export /gm,'');
const panel=(await read('src/map-music-panel.js')).replace(/^import[^\n]*\n/,'').replace(/^export /gm,'');
const offline=await read('tools/map-music/offline-panel.js');
const css='';
const maps=JSON.stringify(Object.fromEntries([...Object.values(MAPS),{id:'prontera',name:'Prontera city',roCode:'prontera'}].map(m=>
  [m.id,{id:m.id,name:m.name,roCode:m.roCode,importedSource:m.importedSource}]))).replace(/</g,'\\u003c');
const html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>Ragna Tactics · Map Music Preview</title>
<style>${css}
:root{color-scheme:dark;--panel:#172628;--border-strong:#476262}
body{background:#101a1b;color:#e8f7f4;font:16px system-ui;margin:20px}
main{max-width:460px;margin:auto}
h1{font-size:25px;margin-top:0}
p{line-height:1.45;color:#b6cecc}
select,button,input{font:inherit}
button,select{max-width:100%;padding:4px 8px;border-radius:5px;border:1px solid #567371;background:#233d3b;color:#edf8f7}
main > label{display:grid;gap:4px;margin-bottom:14px}
#preview{margin-top:10px}
#preview .bgm-panel{position:static;width:auto;padding:12px;font-size:15px;background:#152727;border:1px solid #55716d;border-radius:8px}
#preview .bgm-panel:not([hidden]){display:grid;gap:9px}
.bgm-heading,.bgm-actions,.bgm-panel label{display:flex;gap:8px;align-items:center;justify-content:space-between}
#preview .bgm-button,#preview [data-bgm-close]{display:none}
#preview .bgm-panel small{font-size:13px}
</style>
<main><h1>Ragna Tactics map music</h1>
<p>Choose your installed RagnaGo <strong>Data</strong> folder, then press Play. This offline preview uses your existing MP3s and the game's map music table. Nothing is uploaded.</p>
<label>Screen or map <select id="destination"></select></label><div id="preview"></div></main>
<script>
${controller}
${panel}
${offline}
const maps=${maps};
let prefs;
try{prefs=localStorage;}catch{}
const player=mountOfflineMapMusic(document.getElementById('preview'),{maps,storage:prefs});
const select=document.getElementById('destination');
select.add(new Option('Login screen',TITLE_MUSIC_SCENE));
for(const map of Object.values(maps))select.add(new Option(map.name,map.id));
select.onchange=()=>void player.showMap(select.value);
window.addEventListener('pagehide',()=>player.pause());
void player.showMap(select.value);
document.querySelector('[data-bgm-open]').click();
</script></html>`;
if(!process.argv[2])throw Error('Provide an output HTML path.');
await writeFile(process.argv[2],html);
