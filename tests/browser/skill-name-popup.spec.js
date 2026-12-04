import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

test.use({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
test('phone hotbar emits one readable caster pill for the committed cast',async({page})=>{
  const state=createGame(41),c=state.characters[0];
  Object.assign(c,{job:'genetic',jobLevel:42,level:77,skills:{cart_remodeling:3,cart_boost:1},
    activeSkills:[],activeSkill:null,manualHotbar:['cart_boost',null,null,null,null,null,null,null]});
  command(state,{type:'deploy',ids:[c.id],mapId:'meadow'});
  Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:60,autoBuffEnabled:false,
    tactics:{...c.tactics,autoSkill:false},autoBattle:{...c.autoBattle,enabled:false}});
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect(page.locator('#map-transition')).toBeHidden();
  await page.waitForFunction(()=>Boolean(window.__ragnaDebug?.renderer.previousFrame?.state));
  await page.evaluate(()=>{
    const renderer=window.__ragnaDebug.renderer;
    const actor=renderer.previousFrame.state.characters[0];
    renderer.centerOn(actor);renderer.followId=actor.id;
    const originalDraw=renderer.drawCombatFeedback.bind(renderer),drawText=renderer.ctx.fillText.bind(renderer.ctx);
    window.nameSamples=[];
    let frame=null;
    renderer.ctx.fillText=(...args)=>{
      if(frame&&args[0]==='Cart Boost')frame.push(args.slice(1));
      return drawText(...args);
    };
    renderer.drawCombatFeedback=(events,remainder,characters,positions)=>{
      frame=[];originalDraw(events,remainder,characters,positions);
      if(frame.length){
        const point=positions?.get('c1');
        const tagged=events.filter(e=>e.castName?.label==='Cart Boost').length;
        window.nameSamples.push({frame,point,tagged});
      }
      frame=null;
    };
  });
  const slot=page.getByRole('button',{name:'1: Cart Boost'});
  await slot.tap();
  await expect(slot.locator('.manual-slot-cooldown')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.nameSamples.length)).toBeGreaterThan(0);
  const samples=await page.evaluate(()=>window.nameSamples);
  expect(samples.every(x=>x.frame.length===1&&x.tagged===1)).toBe(true);
  const {frame:[[x,y,max]],point}=samples[0];
  expect(point).toBeTruthy();
  expect(Math.abs(x-point.x)).toBeLessThan(45);
  expect(Math.abs(y-point.y)).toBeLessThan(18);
  expect(max).toBeGreaterThan(30);expect(max).toBeLessThan(235);
});
