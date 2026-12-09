import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createGame,command,stats} from '../../src/sim.js';
import {encodeSave,decodeSave} from '../../src/persistence.js';

for(const width of [1440,390]){
 test.describe(width+'px',()=>{
  test.use({viewport:{width,height:844},hasTouch:width===390});
  test('hotbar Meteor Storm lands on the chosen ground outside basic reach',async({page})=>{
   const s=createGame(71),c=s.characters[0],key='ragna-tactics:save:v1';
   Object.assign(c,{job:'wizard',level:60,jobLevel:45,skills:{fire_ball:5,meteor_storm:5},manualHotbar:['meteor_storm',null,null,null,null,null,null,null],autoBuffEnabled:false});
   expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
   c.hp=stats(c).hp;c.sp=stats(c).sp;c.order='hold';c.tactics.autoSkill=false;c.autoBattle.enabled=false;c.attackTimer=60;
   const point={x:c.x+7.25,y:c.y};
   const mob=s.maps.meadow.monsters.find(v=>!v.isElite&&!v.isMiniBoss&&!v.isFieldMvp);
   Object.assign(mob,point,{hp:2400,timer:80,statuses:{stun:{remaining:25,potency:0,sourceId:c.id}}});
   s.maps.meadow.monsters=[mob];
   const raw=encodeSave(s);expect(decodeSave(raw).state.characters[0].job).toBe('wizard');
   await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key,raw});
   await page.route('https://**',r=>r.abort());
   if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
    body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('/?skip-login=1&hud-preview=1');
   await expect(page.locator('#loading')).toBeHidden({timeout:30000});
   await expect(page.locator('#map-transition')).toBeHidden();
   const shortcut=page.locator('#manual-hotbar [data-manual-slot="0"]');
   if(width===390)await shortcut.tap();else await page.keyboard.press('1');
   await expect(page.locator('#manual-hint')).toContainText('Meteor Storm · Choose a point on the ground');
   const tap=await page.evaluate(({point,camera})=>{
    const r=window.__ragnaDebug.renderer;r.centerOn(camera);return r.screen(point);
   },{point,camera:{x:(point.x+c.x)/2,y:c.y}});
   const field=page.locator('#battlefield');
   if(width===390)await field.tap({position:tap});else await field.click({position:tap});
   await expect(shortcut.locator('.manual-slot-cooldown')).toBeVisible({timeout:15000});
   await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
   const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state,key);
   expect(saved.maps.meadow.monsters.find(m=>m.id===mob.id).hp).toBeLessThan(2400);
   expect(saved.characters[0].order).toBe('hold');
   expect(saved.characters[0].x).toBe(c.x);
   expect(errors).toEqual([]);
  });
 });
}
