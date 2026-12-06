import {test,expect} from '@playwright/test';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/x/0AAAAASUVORK5CYII=','base64');

async function boot(page,{worker=false}={}){
 const s=createGame(923), c=s.characters[0];
 Object.assign(c,{job:'assassin',level:50,jobLevel:32,skills:{sonic_blow:10},activeSkills:['sonic_blow'],activeSkill:'sonic_blow'});
 expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 const raw=encodeSave(s,Date.now());
 await page.addInitScript(({raw,worker})=>{
  if (!localStorage.getItem('ragna-tactics:save:v1')) localStorage.setItem('ragna-tactics:save:v1',raw);
  if (!worker) return;
  const epoch=Date.now.bind(Date);
  let offset=0;
  Date.now=()=>epoch()+offset;
  window.qaVisibility=(hidden,newOffset=offset)=>{
    offset=newOffset;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
    document.dispatchEvent(new Event('visibilitychange'));
  };
  window.qaJobs=[];
  const WorkerNative=window.Worker;
  window.Worker=class extends WorkerNative {
    postMessage(message,options){
      window.qaJobs.push({mode:message.mode,elapsed:message.elapsed});
      return super.postMessage(message,options);
    }
  };
 },{raw,worker});
 await page.route('**/*',r=>{
   const u=r.request().url();
   if(!u.startsWith('http://127.0.0.1')||!['GET','HEAD'].includes(r.request().method()))return r.abort();
   if(/\/assets\/.*\.(png|webp)(\?|$)/.test(u))return r.fulfill({contentType:'image/png',body:PNG});
   return r.continue();
 });
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 return {errors,c};
}
test('per-character and all-character attack mute persist independently in the real settings dialog',async({page})=>{
 const {errors,c}=await boot(page);
 const open=()=>page.getByRole('button',{name:'Open settings'}).click();
 await open();
 const person=page.locator('[data-mute-character="'+c.id+'"]');
 const other=page.locator('[data-mute-character]').last();
 const all=page.getByRole('checkbox',{name:'Mute all character attacks'});
 const combat=page.getByRole('checkbox',{name:'All combat sound effects'});
 await person.check(); await expect(other).not.toBeChecked();
 await all.check(); await expect(combat).toBeChecked();
 await page.reload();
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await open();
 await expect(person).toBeChecked(); await expect(other).not.toBeChecked();
 await expect(all).toBeChecked(); await expect(combat).toBeChecked();
 await all.uncheck();
 expect(await page.evaluate(async id=>{
   const {combatAudio}=await import('/src/ro-combat-audio.js');
   return [combatAudio.isAttackMuted(id),combatAudio.isAttackMuted('other_audible'), combatAudio.isAttackMuted(null),combatAudio.muted];
 },c.id)).toEqual([true,false,false,false]);
 expect(errors).toEqual([]);
});
test('a hidden tab catches up in a real worker, records the result once, and removes the field veil',async({page})=>{
 const {errors}=await boot(page,{worker:true});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')));
 await page.evaluate(()=>qaVisibility(true));
 const before=await read();
 await page.evaluate(()=>qaVisibility(false,18000));
 await expect.poll(async()=>(await read()).savedAt).toBeGreaterThan(before.savedAt+17000);
 await expect(page.locator('#background-progress')).toHaveCount(0,{timeout:10000});
 const after=await read();
 expect(after.state.time-before.state.time).toBeGreaterThanOrEqual(17);
 expect(after.state.time-before.state.time).toBeLessThan(19);
 await page.evaluate(()=>qaVisibility(false));
 expect(await page.evaluate(()=>qaJobs)).toEqual([{mode:'active-tab',elapsed:expect.any(Number)}]);
 expect(errors).toEqual([]);
});
test('hiding the tab cancels scheduled and pending attack audio without muting non-attack cues',async({page})=>{
 await boot(page,{worker:true});
 const result=await page.evaluate(async()=>{
  const {combatAudio}=await import('/src/ro-combat-audio.js');
  window.qaSources=[];
  combatAudio.AudioContextType=class {
    state='running';
    currentTime=10;
    destination={};
    createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
    createBufferSource(){
      const source={playbackRate:{value:1},connect(){},disconnect(){},start(){},stop(){source.stopped=true;source.onended?.();}};
      window.qaSources.push(source);
      return source;
    }
    decodeAudioData(){return Promise.resolve({});}
  };
  const fake=s=>Promise.resolve(s||{});
  combatAudio.load=()=>fake();
  await combatAudio.unlock();
  await combatAudio.play('heal');
  await combatAudio.play('normal-attack',{attackActorId:'c1'});
  const sourceList=qaSources.slice();
  let release;
  const pendingSample=new Promise(r=>release=r);
  combatAudio.load=()=>pendingSample;
  const pending= combatAudio.play('fire_bolt',{attackActorId:'c1'});
  qaVisibility(true);
  qaVisibility(false);
  release({});
  const firstAttackStopped=sourceList.slice(1).every(node=>node.stopped);
  const lateAttackPlayed=await pending;
  combatAudio.context.currentTime+=1;
  const visibleAttackPlayed=await combatAudio.play('fire_bolt',{attackActorId:'c1'});
  return {nonAttackStopped:Boolean(sourceList[0]?.stopped),firstAttackStopped,lateAttackPlayed,visibleAttackPlayed};
 });
 expect(result).toEqual({nonAttackStopped:false,firstAttackStopped:true,lateAttackPlayed:false,visibleAttackPlayed:true});
});
