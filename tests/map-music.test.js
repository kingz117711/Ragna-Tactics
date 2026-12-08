import assert from 'node:assert/strict';
import test from 'node:test';
import {createMapMusic,indexLocalMusic,TITLE_MUSIC_SCENE} from '../src/map-music.js';
import {parseMapMusic,mapMusicId,readMusicTitle} from '../src/map-music-panel.js';

const file=(name,size=4)=>({name,size});
function rig(){
  const audios=[], released=[];
  let time=0,scheduled;
  const player=createMapMusic({trackFor:id=>({field:'12',split:'12',dungeon:'19',boss:'16'})[id],
    audio:()=>{
      let resolve;
      const node={paused:true,volume:0,currentTime:0,loop:false,
        play(){this.paused=false;return new Promise(r=>{resolve=r;});}, fulfill(){resolve();},
        pause(){this.paused=true;},removeAttribute(){},load(){}};
      audios.push(node);return node;
    },url:f=>'local:'+f.name,revoke:s=>released.push(s),now:()=>time,
    repeat:fn=>{scheduled=fn;return 1;},cancel:()=>{scheduled=null;},fadeMs:400});
  return {player,audios,released,advance(ms){time+=ms;scheduled?.();}};
}
test('local music table matches source map first; malformed, nonlocal and empty entries are ignored',()=>{
  const table=parseMapMusic('map prt_fild08 012.mp3\nmap prt_sewb2 19.mp3\nmap fake https://other.com/08.mp3\nmap x ../../10.mp3');
  assert.equal(mapMusicId(table,{importedSource:'prt_fild08',roCode:'prt_sewb2'}),'12');
  assert.equal(mapMusicId(table,{roCode:'PRT_SEWB2'}),'19');
  assert.equal(mapMusicId(table,{roCode:'fake'}),null);
  assert.deepEqual([...indexLocalMusic([file('019.MP3'),file('000.jpg'),file('12.mp3'),file('19.mp3'),file('8.mp3',0)]).keys()],['12','19']);
});
test('loaded tracks wait for Play, survive a same-track map switch and crossfade to the next destination', async()=>{
  const r=rig(), p=r.player;
  p.showMap('field');p.setFiles([file('12.mp3'),file('19.mp3')]);
  assert.equal(r.audios.length,0);
  const first=p.play();r.audios[0].fulfill();await first;
  assert.equal(p.snapshot().playing,'12');assert.equal(r.audios[0].loop,true);
  await p.showMap('split');assert.equal(r.audios.length,1);
  const next=p.showMap('dungeon');r.audios[1].fulfill();await next;
  assert.equal(p.snapshot().playing,'19');assert.equal(r.audios[0].paused,false);
  r.advance(200);p.setVolume(.5);
  assert.equal(r.audios[0].volume,.25);assert.equal(r.audios[1].volume,.25);
  r.advance(200);assert.equal(r.audios[1].volume,.5);assert.equal(r.audios[0].paused,true);
  assert.deepEqual(r.released,['local:12.mp3']);
  r.audios[1].currentTime=7;
  p.pause();assert.equal(p.snapshot().playing,null);
  const resumed=p.play();r.audios[1].fulfill();await resumed;
  assert.equal(r.audios[1].currentTime,7);assert.equal(r.audios.length,2);
});
test('rapid map changes discard stale play completions and playlist ignores the viewed map',async()=>{
  const r=rig(),p=r.player;
  p.showMap('field');p.setFiles([file('12.mp3'),file('19.mp3'),file('16.mp3')]);
  const old=p.play(), mid=p.showMap('dungeon'), newest=p.showMap('boss');
  r.audios[2].fulfill();await newest;r.audios[1].fulfill();r.audios[0].fulfill();await mid;await old;
  assert.equal(p.snapshot().playing,'16');assert.equal(r.audios.filter(a=>!a.paused).length,1);
  const choose=p.choose('19');r.audios[3].fulfill();await choose;r.advance(400);
  assert.equal(r.audios[3].loop,false);
  p.showMap('field');assert.equal(p.snapshot().playing,'19');
  const next=p.step(1);r.audios[4].fulfill();await next;
  assert.equal(p.snapshot().playing,'12');
  p.destroy();assert.equal(r.audios.filter(a=>!a.paused).length,0);
  assert.equal(r.released.length,5);
});
test('reads a track title from its local ID3 metadata without fetching media',async()=>{
  const title=Buffer.from([3,...Buffer.from('Test soundtrack')]);
  const frame=Buffer.alloc(10);frame.write('TIT2');frame.writeUInt32BE(title.length,4);
  const header=Buffer.from([73,68,51,3,0,0,0,0,0,frame.length+title.length]);
  assert.equal(await readMusicTitle(new Blob([header,frame,title])), 'Test soundtrack');
});
test('Title loops in either mode then restores map music or the selected playlist',async()=>{
  for(const mode of ['map','playlist']){
    const r=rig(),p=r.player;
    await p.setMode(mode);
    p.showMap(TITLE_MUSIC_SCENE);p.setFiles([file('01.mp3'),file('12.mp3'),file('19.mp3')]);
    assert.equal(p.snapshot().selected,'1');
    assert.equal(r.audios.length,0);
    const play=p.play();r.audios[0].fulfill();await play;
    assert.equal(p.snapshot().playing,'1');
    assert.equal(r.audios[0].loop,true);
    const next=p.showMap('dungeon');r.audios[1].fulfill();await next;
    assert.equal(p.snapshot().playing,mode==='map'?'19':'12');
    assert.equal(r.audios[1].loop,mode==='map');
    r.advance(400);assert.equal(r.audios[0].paused,true);
    p.destroy();
  }
});

test('online soundtrack defaults on, skips only until a map change, and never restarts unchanged music',async()=>{
  const nodes=[];
  const player=createMapMusic({followMap:true,initialEnabled:true,fadeMs:0,trackFor:id=>({field:'12',nearby:'12',dungeon:'19'})[id],
    audio:()=>{const node={paused:true,play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;},removeAttribute(){},load(){}};
      nodes.push(node);return node;}});
  player.showMap('field');
  await player.setTracks([['1','/title.mp3'],['12','/field.mp3'],['16','/next.mp3'],['19','/dungeon.mp3']]);
  assert.equal(player.snapshot().playing,'12');
  await player.showMap('nearby');
  assert.equal(nodes.length,1);
  await player.step(1);
  assert.equal(player.snapshot().playing,'16');
  assert.equal(nodes[0].paused,true);
  assert.equal(nodes[0].volume,0.28);
  await player.showMap('nearby');
  assert.equal(player.snapshot().playing,'16');
  await player.showMap('dungeon');
  assert.equal(player.snapshot().playing,'19');
  assert.equal(nodes[1].paused,true);
  player.pause();
  await player.showMap('field');
  assert.equal(nodes.length,3);
  assert.equal(player.snapshot().playing,null);
  await player.play();
  assert.equal(player.snapshot().playing,'12');
});

test('choosing a hosted song keeps map follow and mute intact',async()=>{
  const player=createMapMusic({followMap:true,initialEnabled:true,fadeMs:0,trackFor:()=>12,
    audio:()=>({paused:true,play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;},removeAttribute(){},load(){}})});
  await player.showMap(TITLE_MUSIC_SCENE);
  await player.setTracks([['1','/title.mp3'],['12','/field.mp3'],['19','/song.mp3']]);
  assert.equal(player.choose(19),false);
  assert.equal(player.snapshot().playing,'1');
  await player.showMap('field');
  assert.equal(player.choose(1),false);
  assert.equal(player.choose(99),false);
  player.pause();
  await player.choose(19);
  assert.equal(player.snapshot().selected,'19');
  assert.equal(player.snapshot().mode,'map');
  assert.equal(player.snapshot().playing,null);
  await player.play();
  assert.equal(player.snapshot().playing,'19');
  await player.showMap('another-field');
  assert.equal(player.snapshot().playing,'12');
});

test('autoplay denial does not disable soundtrack; gesture retry starts current map',async()=>{
  let allow=false;
  const nodes=[];
  const player=createMapMusic({followMap:true,initialEnabled:true,fadeMs:0,trackFor:()=>12,
    audio:()=>{const node={paused:true,play(){if(!allow)return Promise.reject(new DOMException('No activation','NotAllowedError'));
      this.paused=false;return Promise.resolve();},pause(){this.paused=true;},removeAttribute(){},load(){}};
      nodes.push(node);return node;}});
  player.showMap('field');
  await player.setTracks([['12','/field.mp3']]);
  assert.equal(player.snapshot().enabled,true);
  assert.equal(player.snapshot().blocked,true);
  assert.equal(player.snapshot().playing,null);
  allow=true;
  await player.play();
  assert.equal(player.snapshot().blocked,false);
  assert.equal(player.snapshot().playing,'12');
  assert.equal(nodes[0].paused,true);
});
