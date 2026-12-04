import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [390,1280])test('actual field draws Frost Misty and emits a local cast cue at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:844});
  const state=createGame(41),c=state.characters[0];
  Object.assign(c,{job:'warlock',jobLevel:42,level:77,skills:{wl_summon_water_ball:1,wl_frost_misty:1},activeSkills:[],
    activeSkill:null,manualHotbar:['wl_frost_misty',null,null,null,null,null,null,null]});
  command(state,{type:'deploy',ids:[c.id],mapId:'meadow'});
  const victim=state.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss);
  expect(victim).toBeTruthy();
  Object.assign(victim,{x:c.x+1,y:c.y,home:{x:c.x+1,y:c.y},timer:90,stopped:90});
  Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:60,autoBuffEnabled:false,
    tactics:{...c.tactics,autoSkill:false},autoBattle:{...c.autoBattle,enabled:false}});
  await page.addInitScript(raw=>{
    localStorage.setItem('ragna-tactics:save:v1',raw);
    window.realFieldSheets=[];
    const ordinary=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      if(this.canvas.id==='battlefield'&&image?.src?.endsWith('/frost-v2.webp'))window.realFieldSheets.push(args);
      return ordinary.call(this,image,...args);
    };
  },encodeSave(state));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await expect(page.locator('#map-transition')).toBeHidden();
  await page.waitForFunction(()=>Boolean(window.__ragnaDebug?.renderer.previousFrame?.state));
  await page.evaluate(()=>{
    const renderer=window.__ragnaDebug.renderer;
    const actor=renderer.previousFrame.state.characters[0];
    renderer.centerOn(actor);renderer.followId=actor.id;
  });
  const slot=page.getByRole('button',{name:'1: Frost Misty'});
  await slot.click();
  await expect(slot.locator('.manual-slot-cooldown')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.realFieldSheets.length)).toBeGreaterThan(1);
  const cue=await page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame.state.effects.find(e=>e.renewalFxId==='wl_frost_misty'));
  expect(cue.sound).toBe('wl_frost_misty');
  expect(cue.renewalTarget).toEqual({x:cue.castName.x,y:cue.castName.y});
});
