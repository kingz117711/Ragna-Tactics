import test from 'node:test';
import assert from 'node:assert/strict';
import {loadHostedMapMusic,mapMusicId,parseHostedMapMusic} from '../src/map-music-panel.js';

const valid=()=>({version:1,tracks:[
  {id:'01',title:'Title',url:'/assets/bgm/tracks/title-v1.mp3'},
  {id:12,url:'/assets/bgm/tracks/12.mp3'}], maps:{prt_fild08:'12'}});
test('online parsing normalizes and matches authoritative source codes',()=>{
  const {tracks,names,table}=parseHostedMapMusic(valid());
  assert.equal(tracks.get('1'),'/assets/bgm/tracks/title-v1.mp3');
  assert.equal(names.get('1'),'Title');
  assert.equal(mapMusicId(table,{importedSource:'prt_fild08',roCode:'prt_fild08e'}),'12');
  assert.equal(mapMusicId(table,{roCode:'unknown'}),null);
});
test('online streaming rejects unsafe paths, bad versions and ambiguous mappings',()=>{
  for(const url of ['https://somewhere.com/x.mp3','//origin/assets/bgm/tracks/1.mp3','/assets/bgm/tracks/%2e%2e/x.mp3','/assets/bgm/tracks/../x.mp3','/assets/bgm/tracks/x.mp3?q=1','/assets/bgm/tracks/x.mp3#f','data:audio/mp3,','/assets/bgm/tracks/a/b.mp3']){
    const m=valid();m.tracks[0].url=url;assert.equal(parseHostedMapMusic(m),null,url);
  }
  assert.equal(parseHostedMapMusic({...valid(),version:2}),null);
  assert.equal(parseHostedMapMusic({...valid(),maps:{prt_fild08:7}}),null);
  assert.equal(parseHostedMapMusic({...valid(),maps:{prt_fild08:12,PRT_FILD08:1}}),null);
  assert.equal(parseHostedMapMusic({version:1,tracks:[],maps:{}}),null);
});
test('hosted manifest ignores HTML fallback and rejects redirects and credentials',async()=>{
  const result=await loadHostedMapMusic((path,options)=>{
    assert.equal(path,'/map-music.json');
    assert.deepEqual(options,{mode:'same-origin',credentials:'omit',redirect:'error'});
    return new Response(JSON.stringify(valid()),{headers:{'Content-Type':'application/json; charset=utf-8'}});
  });
  assert.equal(result.tracks.size,2);
  assert.equal(await loadHostedMapMusic(()=>new Response('<p>game shell</p>',{headers:{'Content-Type':'text/html'}})),null);
});
