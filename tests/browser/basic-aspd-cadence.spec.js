import {test,expect} from '@playwright/test';
import {createGame,command,stats} from '../../src/sim.js';
import {SAVE_KEY,encodeSave} from '../../src/persistence.js';

test('the actual field canvas restarts the visible Thief basic animation at 192 ASPD',async({page})=>{
  test.setTimeout(50_000);
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  const state=createGame(21),c=state.characters[0];
  Object.assign(c,{job:'thief',level:150,attributes:{agi:119},skills:{},activeSkill:null,activeSkills:[],autoBuffEnabled:false});
  c.tactics.autoSkill=false;
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  expect(stats(c).aspd).toBe(192);
  expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
  await page.addInitScript(({key,save})=>localStorage.setItem(key,save),{key:SAVE_KEY,save:encodeSave(state)});
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.waitForFunction(()=>Boolean(window.__ragnaDebug?.renderer?.previousFrame?.state));
  await page.evaluate(()=>{
    const r=window.__ragnaDebug.renderer,s=r.previousFrame.state,actor=s.characters[0],map=s.maps.meadow;
    const target=map.monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
    map.monsters=[target];
    Object.assign(target,{hp:1e8,timer:1e7,targetId:null});
    Object.assign(actor,{order:'focus',targetId:target.id,x:target.x,y:target.y,home:{x:target.x,y:target.y},
      attackTimer:0,attackFlash:0,cast:null});
    r.centerOn(actor);r.followId=actor.id;
    const draw=r.sprites.hero.bind(r.sprites), frames=[];
    r.sprites.hero=(...args)=>{
      const painted=draw(...args);
      if(args[1]===actor&&args[3]==='attack'&&painted&&frames.at(-1)?.swing!==actor.attackSwing){
        const data=r.animations.get(actor.id);
        frames.push({swing:actor.attackSwing,placed:data.swungAt,ms:args[2]});
      }
      return painted;
    };
    window.aspdFrames=frames;
  });
  await expect.poll(()=>page.evaluate(()=>window.aspdFrames.length),{timeout:10000}).toBeGreaterThanOrEqual(16);
  const frames=await page.evaluate(()=>window.aspdFrames);
  expect(frames.every((frame,index)=>index===0||frame.placed>frames[index-1].placed)).toBe(true);
  expect(frames.slice(1).filter(frame=>frame.ms<34).length).toBeGreaterThan(12);
});
