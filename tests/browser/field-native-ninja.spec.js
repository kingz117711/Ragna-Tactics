import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {JOBS} from '../../src/data.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';

const cases=[
  {id:'ninja_kunai',job:'ninja',files:['ninjaKunai.wav']},
  {id:'ko_kunai_explosion',job:'kagerou',files:['ninjaKunai.wav','kunaiExplosionImpact.wav'],prontera:true},
  {id:'ko_kunai_splash',job:'kagerou',files:['swirlingPetal.wav'],manualSelf:true},
  {id:'ko_swirling_petal',job:'oboro',files:['swirlingPetal.wav'],weapon:'paradise_ninja_punishment_shuriken_650010',prontera:true},
  {id:'ninja_sixteenth_night',job:'oboro',files:['sixteenthNight.wav'],buff:true},
];
const mapId='meadow';
async function exercise(page,config,width,muted=false){
  const {id,job,files,weapon,prontera,buff,manualSelf}=config;
  const state=createGame(42),[c]=state.characters;
  Object.assign(c,{job,level:130,jobLevel:JOBS[job].jobLevelCap||50,buildId:null,skills:{[id]:5},activeSkills:buff?[]:[id],activeSkill:buff?null:id,autoBuffEnabled:false,
    manualHotbar:[id,null,null,null,null,null,null,null]});
  if(weapon)c.gear.weapon={uid:'field-test-weapon',itemId:weapon,refine:0};
  expect(command(state,{type:'deploy',ids:[c.id],mapId})).toBeNull();
  Object.assign(c,{x:-82,y:-36,home:{x:-82,y:-36},hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:60,
    autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:!buff&&!manualSelf}});
  const m=state.maps[mapId].monsters.find(v=>v.kind==='poring'&&!v.isElite&&!v.isMiniBoss&&!v.areaMob);
  Object.assign(m,{x:-80,y:-36,home:{x:-80,y:-36},hp:10000,timer:70,statuses:{stun:{remaining:7,potency:0,sourceId:c.id}}});
  state.maps[mapId].monsters=[m];
  await page.setViewportSize({width,height:900});
  await page.route('https://**',r=>r.abort());
  const raw=encodeSave(state);
  expect(decodeSave(raw)?.state?.characters[0]?.skills?.[id]).toBe(5);
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),raw);
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await expect(page.locator('#map-transition')).toBeHidden({timeout:10000});
  await page.evaluate(async({id,files})=>{
    const {combatAudio}=await import('/src/ro-combat-audio.js');
    const buffers=new WeakMap(), start=AudioBufferSourceNode.prototype.start;
    window.ninjaProof={casts:{},starts:[]};
    AudioBufferSourceNode.prototype.start=function(at,...rest){
      const name=buffers.get(this.buffer);
      if(name&&files.includes(name))window.ninjaProof.starts.push({name,at,duration:this.buffer.duration});
      return start.call(this,at,...rest);
    };
    const load=combatAudio.load.bind(combatAudio);
    combatAudio.load=async file=>{
      const buffer=await load(file);
      if(buffer)buffers.set(buffer,file);
      return buffer;
    };
    const observe=combatAudio.observe.bind(combatAudio);
    combatAudio.observe=(s,map)=>{
      for(const e of s.effects)if(e.mapId===map&&e.sound===id&&e.kind==='skill'){
        window.ninjaProof.casts[e.id]={name:e.castName?.label,actor:e.attackAudioActorId??null,art:e.pronteraFxId??null};
      }
      return observe(s,map);
    };
  },{id,files});
  if(muted){
    await page.getByRole('button',{name:'Open settings'}).click();
    await page.getByRole('checkbox',{name:'Mute Aren'}).check();
    await page.locator('#modal-close').click();
  }
  await page.locator('#roster [data-character="c1"]').click();
  await expect.poll(async()=>page.evaluate(async()=> {
    const {combatAudio}=await import('/src/ro-combat-audio.js');
    return combatAudio.context?.state;
  })).toBe('running');
  if(buff||manualSelf)await page.locator('#manual-hotbar [data-manual-slot="0"]').click();
  else{
    await page.locator('#auto-battle').click();
    await page.locator('#auto-enabled').check();
    await page.locator('[data-auto-apply]').click();
    await page.keyboard.press('r');
  }
  const trace=()=>page.evaluate(()=>window.ninjaProof);
  await expect.poll(async()=>Object.values((await trace()).casts).length).toBe(1);
  if(muted&&!buff){
    // Keep this test in the normal render loop across the whole scheduled audio window.
    await page.waitForFunction(()=>{window.ninjaMuteFrames=(window.ninjaMuteFrames??0)+1;return window.ninjaMuteFrames>=34;});
    expect((await trace()).starts).toEqual([]);
  }else await expect.poll(async()=> (await trace()).starts.map(e=>e.name)).toEqual(files);
  const got=await trace();
  expect(Object.values(got.casts)[0]).toMatchObject({actor:buff?null:'c1',art:prontera?id:null});
  expect(got.starts.every(e=>e.duration>0)).toBe(true);
  if(id==='ko_kunai_explosion'&&!muted)expect(got.starts[1].at-got.starts[0].at).toBeCloseTo(.43,2);
}

for(const width of [1440,390])for(const c of cases)test(`${c.id} field sound at ${width}px`,async({page})=>{
  test.setTimeout(50000);await exercise(page,c,width);
});
test('muting the caster suppresses both kunai explosion clips',async({page})=>{
  test.setTimeout(50000);await exercise(page,cases[1],390,true);
});
test('muting attacks does not silence the Sixteenth Night buff',async({page})=>{
  test.setTimeout(50000);await exercise(page,cases.find(entry=>entry.id==='ninja_sixteenth_night'),390,true);
});
