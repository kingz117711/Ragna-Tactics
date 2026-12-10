import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390])test('Sonic Blow plays the original two-part audio once on the battlefield at '+width,async({page})=>{
  test.setTimeout(45000);
  const state=createGame(1),[c]=state.characters;
  Object.assign(c,{job:'assassin',level:70,jobLevel:45,skills:{sonic_blow:10},activeSkills:['sonic_blow'],activeSkill:'sonic_blow',autoBuffEnabled:false});
  expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
  Object.assign(c,{x:-81,y:-36,home:{x:-81,y:-36},hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:60,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:true}});
  const m=state.maps.meadow.monsters.find(v=>v.kind==='poring'&&!v.isElite&&!v.isMiniBoss&&!v.areaMob);
  Object.assign(m,{x:-80,y:-36,home:{x:-80,y:-36},hp:10000,timer:70,statuses:{stun:{remaining:7,potency:0,sourceId:c.id}}});
  state.maps.meadow.monsters=[m];
  await page.setViewportSize({width,height:900});
  await page.route('https://**',r=>r.abort());
  await page.addInitScript(raw=>{
    localStorage.setItem('ragna-tactics:save:v1',raw);
    window.nativeStarts=[];
    window.sonicPaint=[];
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      // Inspect only the real RO digit atlas on the live battlefield.
      if(image.src?.endsWith('/ro-digits-v1.png')&&args.length===8&&[22,44].includes(args[1]))
        window.sonicPaint.push({row:args[1],time:performance.now(),lane:this.getTransform().e});
      return draw.call(this,image,...args);
    };
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      window.nativeStarts.push({duration:this.buffer?.duration});
      return start.apply(this,args);
    };
  },encodeSave(state));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await expect(page.locator('#map-transition')).toBeHidden({timeout:10000});
  await page.evaluate(async()=>{
    const {combatAudio}=await import('/src/ro-combat-audio.js');
    window.fieldNativeCues=[];
    const play=combatAudio.play.bind(combatAudio);
    combatAudio.play=async(id,options)=>{
      const result=await play(id,options);
      if(id==='sonic_blow')window.fieldNativeCues.push([id,result,options.attackActorId]);
      return result;
    };
  });
  const skills=['ef_stonecurse.wav','assasin_sonicblow.wav'].map(file=>page.waitForResponse(r=>r.url().endsWith('/'+file)&&r.ok(),{timeout:12000}));
  await page.locator('#roster [data-character="c1"]').click();
  await page.locator('#auto-battle').click();
  await page.locator('#auto-enabled').check();
  await page.locator('[data-auto-apply]').click();
  await page.keyboard.press('r');
  await Promise.all(skills);
  await expect.poll(()=>page.evaluate(()=>window.fieldNativeCues)).toEqual([['sonic_blow',true,'c1']]);
  await expect.poll(()=>page.evaluate(()=>window.nativeStarts.filter(a=>a.duration>0).length)).toBe(2);
  await expect.poll(()=>page.evaluate(()=>window.sonicPaint.some(e=>e.row===44))).toBe(true);
  const paint=await page.evaluate(()=>window.sonicPaint);
  const first=paint.find(e=>e.row===22);
  const total=paint.find(e=>e.row===44);
  expect(first).toBeDefined();
  expect(total.time-first.time).toBeGreaterThan(300);
  const lanes=paint.filter(e=>e.row===22&&e.time<total.time).map(e=>e.lane);
  expect(Math.max(...lanes)-Math.min(...lanes)).toBeGreaterThan(35);
});
