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

test('ground-target Cloud Kill shows its ignition in the same painted frame as damage',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const state=createGame(41),c=state.characters[0];
  Object.assign(c,{job:'sorcerer',jobLevel:42,level:77,skills:{so_cloud_kill:1},activeSkills:[],
    activeSkill:null,manualHotbar:['so_cloud_kill',null,null,null,null,null,null,null]});
  command(state,{type:'deploy',ids:[c.id],mapId:'meadow'});
  const victim=state.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss);
  Object.assign(victim,{x:c.x+1,y:c.y,home:{x:c.x+1,y:c.y},timer:90,stopped:90,hp:2000});
  state.maps.meadow.monsters=[victim];
  Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:60,autoBuffEnabled:false,
    tactics:{...c.tactics,autoSkill:false},autoBattle:{...c.autoBattle,enabled:false}});
  await page.addInitScript(raw=>{
    localStorage.setItem('ragna-tactics:save:v1',raw);
    // Use the regular 2D overlay over Canvas terrain so the timing check is
    // independent of the headless runner's graphics driver.
    const context=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      return /webgl/.test(kind)?null:context.call(this,kind,...args);
    };
    window.testCombatPaint={};
    let tick=0;
    const raf=window.requestAnimationFrame;
    window.requestAnimationFrame=fn=>raf.call(window,t=>{tick=t;fn(t);});
    const originals=new WeakSet(),gradient=CanvasRenderingContext2D.prototype.createRadialGradient;
    CanvasRenderingContext2D.prototype.createRadialGradient=function(...args){
      const result=gradient.call(this,...args);
      if(this.canvas.id==='battlefield')originals.add(result);
      return result;
    };
    const stop=CanvasGradient.prototype.addColorStop;
    CanvasGradient.prototype.addColorStop=function(offset,color){
      if(originals.has(this)&&color.startsWith('#f8ffb9'))window.testCombatPaint.ignition??=tick;
      return stop.call(this,offset,color);
    };
    // Production renders RO number glyphs with drawImage. Keep the text
    // fallback observable too, so a cold image doesn't turn this into a false failure.
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      if(this.canvas.id==='battlefield'&&/\/ro-digits-v1\.png$/.test(image?.src??''))
        window.testCombatPaint.damage??=tick;
      return draw.call(this,image,...args);
    };
    const text=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(value,...args){
      if(this.canvas.id==='battlefield'&&/^[0-9,]+$/.test(value))window.testCombatPaint.damage??=tick;
      return text.call(this,value,...args);
    };
  },encodeSave(state));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await expect(page.locator('#map-transition')).toBeHidden();
  await page.waitForFunction(()=>Boolean(window.__ragnaDebug?.renderer.previousFrame?.state));
  const spot=await page.evaluate(()=>{
    const r=window.__ragnaDebug.renderer;
    const actor=r.previousFrame.state.characters[0],target=r.previousFrame.state.maps.meadow.monsters[0];
    r.centerOn(actor);r.followId=actor.id;
    return r.screen(target);
  });
  await page.getByRole('button',{name:'1: Cloud Kill'}).click();
  await expect(page.locator('#manual-hint')).toContainText('Choose a point on the ground');
  await page.locator('#battlefield').click({position:spot});
  await expect.poll(()=>page.evaluate(()=>Object.keys(window.testCombatPaint).sort())).toEqual(['damage','ignition']);
  const frames=await page.evaluate(()=>window.testCombatPaint);
  expect(frames.ignition).toBe(frames.damage);
});
