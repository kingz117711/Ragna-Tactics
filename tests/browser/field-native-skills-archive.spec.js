import {test,expect} from '@playwright/test';

for(const width of [1440,390])test(`Original Rebellion, Warlock and Ninja cues decode and play at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.route('https://**',r=>r.abort());
  // A same-origin harness gives the real adapter a browser gesture without
  // opening a game save. The simulation test separately verifies cast events.
  await page.route('**/audio-harness',r=>r.fulfill({contentType:'text/html',body:
    '<button>Play verified field sounds</button><script type="module">'+
    'import {combatAudio} from "/src/ro-combat-audio.js";'+
    'document.querySelector("button").onclick=async()=>{'+
    'const opened=await combatAudio.unlock();'+
    'const ids=["rl_crimson_marker","rl_dragon_tail","wl_frost_misty","nj_wind_blade","nj_ice_spear","wl_earth_strain"];'+
    'const buffers=await Promise.all(["RL_C_MARKER.wav","RL_D_TAIL.wav","WL_FROSTMISTY.wav","NjWindBlade.wav","ef_icearrow1.wav","ef_icearrow2.wav","ef_icearrow3.wav","wizard_earthspike.wav"].map(f=>combatAudio.load(f)));'+
    'const plays=await Promise.all(ids.map(id=>combatAudio.play(id,{attackActorId:"c1"})));'+
    'window.result={opened,plays,durations:buffers.map(b=>b?.duration)};'+
    '};</script>'}));
  await page.goto('/audio-harness');
  await page.getByRole('button',{name:'Play verified field sounds'}).click();
  await expect.poll(()=>page.evaluate(()=>window.result)).toMatchObject({opened:true,plays:[true,true,true,true,true,true]});
  const {durations}=await page.evaluate(()=>window.result);
  expect(durations.every(seconds=>seconds>0)).toBe(true);
});
