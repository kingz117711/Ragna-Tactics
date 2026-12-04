import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';
const key='ragna-tactics:save:v1';
async function boot(page,job,skills,slots,gear){
 const s=createGame(89),c=s.characters[0];
 Object.assign(c,{job,level:82,jobLevel:48,skills,manualHotbar:[...slots,...Array(8-slots.length).fill(null)]});
 if(gear)c.gear.weapon=gear;
 command(s,{type:'deploy',mapId:'meadow',ids:[c.id]});
 Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:500,
  tactics:{...c.tactics,autoSkill:false},autoBuffEnabled:false,autoBattle:{...c.autoBattle,enabled:false}});
 const mob=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss);
 Object.assign(mob,{x:c.x+1,y:c.y,home:{x:c.x+1,y:c.y},hp:3000,timer:80,statuses:{stun:{remaining:25,potency:0,sourceId:c.id}}});
 s.maps.meadow.monsters=[mob];
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key,raw:encodeSave(s)});
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:20000});
 await expect(page.locator('#map-transition')).toBeHidden();
 await expect(page.locator('#manual-hotbar')).toBeVisible();
 return mob.id;
}
const save=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).state,key);
test('Mechanic can use Axe Tornado from the original desktop hotbar without selecting a target',async({page})=>{
 const mobId=await boot(page,'mechanic',{axe_mastery:1,axe_tornado:1},['axe_tornado'],
  {uid:'g800',itemId:'axe_1301',refine:0,affixes:[],cards:[]});
 const button=page.getByRole('button',{name:'1: Axe Tornado'});
 await expect(button).toBeEnabled();
 await page.keyboard.press('1');
 await expect(button.locator('.manual-slot-cooldown')).toBeVisible();
 expect((await save(page)).maps.meadow.monsters.find(m=>m.id===mobId).hp).toBeLessThan(3000);
});
test.describe('Geneticist phone hotbar',()=>{
 test.use({viewport:{width:390,height:844},hasTouch:true});
 test('tapping Cart Boost starts the real self buff and a separate visible cooldown',async({page})=>{
  await boot(page,'genetic',{cart_remodeling:3,cart_boost:1},['cart_boost']);
  const button=page.getByRole('button',{name:'1: Cart Boost'});
  await button.tap();
  await expect(button.locator('.manual-slot-cooldown')).toBeVisible();
  const c=(await save(page)).characters[0];
  expect(c.skillTimers.cart_boost).toBeGreaterThan(10);
  expect(c.buffAtk).toBe(0);
 });
});
