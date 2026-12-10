import {test,expect} from '@playwright/test';

test('all 84 new client or authored routes play decoded audio in a real browser',async({page})=>{
  test.setTimeout(55_000);
  page.on('pageerror',e=>console.error(e));
  await page.route('https://**',r=>r.abort());
  await page.route('**/new-sounds-harness',r=>r.fulfill({contentType:'text/html',body:`<button disabled>Play skill audio audit</button>
<script type="module">
import {RoCombatAudio} from '/src/ro-combat-audio.js';
import {AUTHORED_SKILL_SOUND_IDS} from '/src/authored-skill-sounds.js';
import originals from '/src/verified-client-audio-expansion.json' with {type:'json'};
const button=document.querySelector('button');
button.disabled=false;
button.onclick=async()=>{
 const a=new RoCombatAudio(),record=[],heard=[];
 const real=AudioBufferSourceNode.prototype.start;
 AudioBufferSourceNode.prototype.start=function(...args){heard.push(this.buffer.duration);return real.apply(this,args);};
 try {
  const open=await a.unlock();
  for(const id of [...Object.keys(originals),...AUTHORED_SKILL_SOUND_IDS]){
   window.currentSkill=id;
   const before=heard.length,ok=await a.play(id,{attackActorId:'audit-only'});
   record.push({id,ok,duration:heard[before]});
   a.stopAttackSources(()=>true);
   await new Promise(r=>setTimeout(r,70));
  }
  a.setAttackMutes(true,[]);
  const muted=await a.play('gc_dark_claw',{attackActorId:'audit-only'});
  window.result={open,record,muted};
 }catch(e){window.result={error:e.message};}
};
</script>`}));
  await page.goto('/new-sounds-harness');
  await page.getByRole('button',{name:'Play skill audio audit'}).click();
  await expect.poll(()=>page.evaluate(()=>Boolean(window.result)),{timeout:20000}).toBe(true);
  const r=await page.evaluate(()=>window.result);
  expect(r.error).toBeUndefined();
  expect(r.open).toBe(true);
  expect(r.record).toHaveLength(84);
  for(const x of r.record){expect(x.ok,x.id).toBe(true);expect(x.duration,x.id).toBeGreaterThan(.10);}
  expect(r.muted).toBe(false);
});
