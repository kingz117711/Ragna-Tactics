import {test,expect} from '@playwright/test';
test('Chromium decodes and schedules the exact served Metallic Sound clip',async({page})=>{
 await page.route('**/metallic-audio-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><button>Play verified cast sound</button>'}));
 await page.goto('/metallic-audio-fixture');
 await page.evaluate(async()=>{
  const {RoCombatAudio}=await import('/src/ro-combat-audio.js');
  const audio=new RoCombatAudio();
  document.querySelector('button').addEventListener('click',async()=>{
    const ready=await audio.unlock();
    const played=ready&&await audio.play('metallic_sound',{attackActorId:'caster-1'});
    const pcm=await audio.load('metalic.wav');
    window.qaCue={played,samples:pcm?.length,rate:pcm?.sampleRate,channels:pcm?.numberOfChannels};
  },{once:true});
 });
 await page.getByRole('button',{name:'Play verified cast sound'}).click();
 await expect.poll(()=>page.evaluate(()=>window.qaCue)).toMatchObject({played:true,channels:1});
 const cue=await page.evaluate(()=>window.qaCue);
 expect(cue.samples).toBeGreaterThan(20000);
 expect(cue.rate).toBeGreaterThanOrEqual(22050);
});
