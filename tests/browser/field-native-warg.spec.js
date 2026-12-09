import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';

const mapId='meadow';
const saveKey='ragna-tactics:save:v1';
async function init(page,width,{fallback=false,reduced=false}={}){
  const s=createGame(42),[c]=s.characters;
  Object.assign(c,{job:'ranger',level:95,jobLevel:45,buildId:null,skills:{warg_mastery:1,warg_strike:5},
    wargSummoned:true,activeSkills:[],activeSkill:null,manualHotbar:['warg_mastery','warg_strike',null,null,null,null,null,null],autoBuffEnabled:false});
  expect(command(s,{type:'deploy',ids:[c.id],mapId})).toBeNull();
  Object.assign(c,{x:-82,y:-36,home:{x:-82,y:-36},hp:stats(c).hp,sp:stats(c).sp,order:'hold',
    attackTimer:60,tactics:{...c.tactics,autoSkill:false},autoBattle:{...c.autoBattle,enabled:false}});
  const m=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.areaMob);
  Object.assign(m,{x:-80,y:-36,home:{x:-80,y:-36},hp:10000,timer:70,statuses:{stun:{remaining:7,potency:0,sourceId:c.id}}});
  s.maps.meadow.monsters=[m];
  const raw=encodeSave(s);
  expect(decodeSave(raw)?.state.characters[0].wargSummoned).toBe(true);
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
  await page.route('https://**',r=>r.abort());
  if(fallback)await page.route('**/assets/ro-companions/ranger-warg.webp',r=>r.abort());
  await page.addInitScript(({raw,saveKey})=>{
    if(!sessionStorage.getItem('warg-fixture')){localStorage.setItem(saveKey,raw);sessionStorage.setItem('warg-fixture','yes');}
    window.nativeWargTrace={motion:[],nativeFrames:0,fallbackFrames:0,maxPerFrame:0,frameBin:-1,frameCount:0};
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
      if(this.canvas.id==='battlefield'&&img.src?.endsWith('/ranger-warg.webp')&&args.length===8){
        const row=args[1]/136,t=window.nativeWargTrace,mode=row>=12?'attack':row>=6?'walk':'idle';
        if(t.motion.at(-1)!==mode)t.motion.push(mode);
        t.nativeFrames++;
        const bin=document.timeline.currentTime;
        t.frameCount=t.frameBin===bin?t.frameCount+1:1;t.frameBin=bin;t.maxPerFrame=Math.max(t.maxPerFrame,t.frameCount);
      }
      return draw.call(this,img,...args);
    };
  },{raw,saveKey});
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await expect(page.locator('#map-transition')).toBeHidden({timeout:12000});
  await page.locator('#roster [data-character="c1"]').dblclick();
  await page.evaluate(()=>{
    const sprites=window.__ragnaDebug.renderer.sprites,draw=sprites.monster.bind(sprites);
    sprites.monster=(canvas,monster,...args)=>{
      if(monster.kind==='wolf')window.nativeWargTrace.fallbackFrames++;
      return draw(canvas,monster,...args);
    };
  });
  return m.id;
}
const trace=page=>page.evaluate(()=>window.nativeWargTrace);
async function cast(page,skillId,targetId){
  return page.evaluate(async({skillId,targetId})=>{
    const {command}=await import('/src/sim.js');
    return command(window.__ragnaDebug.renderer.previousFrame.state,
      {type:'manual-skill',ids:['c1'],skillId,mapId:'meadow',...(targetId?{targetId}:{})});
  },{skillId,targetId});
}

for(const [width,reduced] of [[1440,false],[390,true]])test(`native Warg attacks and stays dismissed after reload at ${width}px`,async({page})=>{
  test.setTimeout(50000);
  const target=await init(page,width,{reduced});
  await expect.poll(async()=> (await trace(page)).motion).toContain('idle');
  const stateHp=()=>page.evaluate(id=>window.__ragnaDebug.renderer.previousFrame.state.maps.meadow.monsters.find(m=>m.id===id).hp,target);
  const hp=await stateHp();
  expect(await cast(page,'warg_strike',target)).toBeNull();
  await expect.poll(async()=> (await trace(page)).motion).toContain('attack');
  await expect.poll(async()=> (await trace(page)).motion.at(-1)).toBe('idle');
  expect(await stateHp()).toBeLessThan(hp);
  expect((await trace(page)).maxPerFrame).toBe(1);
  expect(await cast(page,'warg_mastery')).toBeNull();
  await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame.state.characters[0].wargSummoned)).toBe(false);
  const count=(await trace(page)).nativeFrames;
  await page.waitForFunction(()=>{window.dismissFrames=(window.dismissFrames??0)+1;return window.dismissFrames>15;});
  expect((await trace(page)).nativeFrames).toBe(count);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).state.characters[0].wargSummoned,saveKey)).toBe(false);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug?.renderer.previousFrame?.state?.characters[0]?.wargSummoned)).toBe(false);
  expect((await trace(page)).nativeFrames).toBe(0);
});

test('field uses the established wolf fallback when the Warg atlas fails to load',async({page})=>{
  test.setTimeout(45000);await init(page,390,{fallback:true});
  await expect.poll(async()=> (await trace(page)).fallbackFrames).toBeGreaterThan(0);
  expect((await trace(page)).nativeFrames).toBe(0);
});
