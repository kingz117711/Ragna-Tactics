import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {JOBS} from '../../src/data.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';
const mapId='meadow';
const activeFixtures=[
  {id:'frost_nova',job:'wizard',file:'ef_frostdiver2.wav',buff:false},
  {id:'enchant_poison',job:'assassin',file:'ef_detoxication.wav',buff:true},
];
for(const width of [1440,390])test('verified sample files decode and real cast plays once at '+width,async({page})=>{
  test.setTimeout(60000);
  const {id,job,file,buff}=activeFixtures[width===1440?0:1];
  const s=createGame(42),[c]=s.characters;
  Object.assign(c,{job,level:100,jobLevel:JOBS[job].jobLevelCap||50,buildId:null,skills:{[id]:5},
    activeSkills:buff?[]:[id], activeSkill:buff?null:id,autoBuffEnabled:false,manualHotbar:[id,null,null,null,null,null,null,null]});
  expect(command(s,{type:'deploy',ids:[c.id],mapId})).toBeNull();
  Object.assign(c,{x:-82,y:-36,home:{x:-82,y:-36},hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:60,
    autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:!buff}});
  const mob=s.maps[mapId].monsters.find(v=>v.kind==='poring'&&!v.isElite&&!v.isMiniBoss&&!v.areaMob);
  Object.assign(mob,{x:-81,y:-36,home:{x:-81,y:-36},hp:10000,timer:70,statuses:{stun:{remaining:7,potency:0,sourceId:c.id}}});
  s.maps[mapId].monsters=[mob];
  const raw=encodeSave(s);
  expect(decodeSave(raw).state.characters[0].skills[id]).toBe(5);
  await page.setViewportSize({width,height:900});
  await page.route('https://**',r=>r.abort());
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),raw);
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:35000});
  await expect(page.locator('#map-transition')).toBeHidden();
  await page.evaluate(async({id,file})=>{
    const {combatAudio}=await import('/src/ro-combat-audio.js');
    const buffers=new WeakMap(), start=AudioBufferSourceNode.prototype.start;
    window.verifiedCastTrace={casts:{},starts:[], plays:[]};
    const play=combatAudio.play.bind(combatAudio);
    combatAudio.play=(cue,opts)=>{if(cue===id)window.verifiedCastTrace.plays.push({cue,opts,state:combatAudio.context?.state,paused:combatAudio.attackPlaybackPaused,muted:combatAudio.muted,volume:combatAudio.volume});return play(cue,opts);};
    AudioBufferSourceNode.prototype.start=function(at,...rest){
      if(buffers.get(this.buffer)===file)window.verifiedCastTrace.starts.push({name:file,duration:this.buffer.duration});
      return start.call(this,at,...rest);
    };
    const load=combatAudio.load.bind(combatAudio);
    combatAudio.load=async file=>{const buffer=await load(file);if(buffer)buffers.set(buffer,file);return buffer;};
    const observe=combatAudio.observe.bind(combatAudio);
    combatAudio.observe=(state,map)=>{
      for(const e of state.effects)if(e.mapId===map&&e.sound===id&&e.kind==='skill'){
        window.verifiedCastTrace.casts[e.id]=e.castName?.casterId;
      }
      return observe(state,map);
    };
  },{id,file});
  await page.locator('#roster [data-character="c1"]').click();
  const samples=['ef_frostdiver2.wav','wizard_meteor.wav','wl_jackfrost.wav','wug_strike.wav','ef_detoxication.wav','assasin_cloaking.wav','rainstorm.wav'];
  const lengths=await page.evaluate(async samples=>{
    const {combatAudio}=await import('/src/ro-combat-audio.js');
    await combatAudio.unlock();
    return Promise.all(samples.map(async f=>(await combatAudio.load(f))?.duration??0));
  },samples);
  expect(lengths.every(n=>n>0)).toBeTruthy();
  if(!buff)await page.evaluate(()=>window.__ragnaDebug.renderer.centerOn({x:-81,y:-36}));
  await page.locator('#manual-hotbar [data-manual-slot="0"]').click();
  if(!buff){
    const point=await page.evaluate(()=>{
      const renderer=window.__ragnaDebug.renderer;
      const p=renderer.screen({x:-81,y:-36});
      for(let dy=-70;dy<=25;dy+=4)for(let dx=-35;dx<=35;dx+=4){
        if(renderer.pickActors(p.x+dx,p.y+dy,'mouse').enemy){
          const box=document.getElementById('battlefield').getBoundingClientRect();
          return {x:box.x+p.x+dx,y:box.y+p.y+dy};
        }
      }
      return null;
    });
    expect(point,'the browser must pick the actual target').not.toBeNull();
    await page.mouse.click(point.x,point.y);
  }
  const trace=()=>page.evaluate(()=>window.verifiedCastTrace);
  try{await expect.poll(async()=>(await trace()).starts.map(s=>s.name),{timeout:12000}).toEqual([file]);}catch(error){console.log(JSON.stringify(await trace()));throw error;}
  expect(Object.values((await trace()).casts)).toEqual(['c1']);
});
