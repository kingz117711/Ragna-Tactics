import {test,expect} from '@playwright/test';
import {createGame,command} from '../../src/sim.js';
import {MAPS} from '../../src/data.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';
import {clearFloorLine} from '../../src/dungeon-navigation.js';

for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
 test(`an active chase selects the nearest eligible alternative during cooldown at ${viewport.width}px`,async({page})=>{
  const state=createGame(31),[c]=state.characters,map='meadow',spot=MAPS[map].deploy;
  state.maps[map].monsters=state.maps[map].monsters.filter(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp).slice(0,3);
  const [far,middle,near]=state.maps[map].monsters;
  for(const [m,gap] of [[far,36],[middle,22],[near,21]]){
   m.x=spot.x+gap;m.y=spot.y;m.home={x:m.x,y:m.y};m.timer=1.8;
   expect(clearFloorLine(map,spot,m)).toBeTruthy();
  }
  expect(command(state,{type:'deploy',ids:[c.id],mapId:map})).toBeNull();
  expect(command(state,{type:'auto-battle',ids:[c.id],enabled:true,target:'all',radius:40,wholeMap:true,standing:false})).toBeNull();
  Object.assign(c,{x:spot.x,y:spot.y,home:{...spot},targetId:far.id,attackTimer:2,tactics:{...c.tactics,autoSkill:false}});
  const data=encodeSave(state);
  expect(decodeSave(data).state.characters[0].targetId).toBe(far.id);
  await page.setViewportSize(viewport);
  await page.route('**/api/**',r=>r.abort());
  await page.addInitScript(({data, id})=>{
    localStorage.setItem('ragna-tactics:save:v1',data);
    window.__chaseProbe=[];
    Object.defineProperty(window,'__ragnaDebug',{configurable:true,set(value){
      Object.defineProperty(window,'__ragnaDebug',{writable:true,configurable:true,value});
      const draw=value.renderer.draw;
      value.renderer.draw=function(game,...args){
        const c=game.characters.find(c=>c.id===id);
        if(c&&window.__chaseProbe.length<500)window.__chaseProbe.push({id:c.targetId,timer:c.attackTimer,order:c.order,x:c.x,y:c.y});
        return draw.call(this,game,...args);
      };
    }});
  },{data,id:c.id});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect.poll(async()=>await page.evaluate(()=>window.__chaseProbe.find(c=>c.timer>0&&c.timer<1.99)?.id)).toBe(near.id);
  const actual=await page.evaluate(()=>window.__chaseProbe.find(c=>c.timer>0&&c.timer<1.99));
  expect(actual.order).toBe('farm');
  expect(errors).toEqual([]);
 });
}
