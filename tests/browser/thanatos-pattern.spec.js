import {test,expect} from '@playwright/test';
import {createGame,command,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

function fixture(mapId){
 const s=createGame(41),ids=s.characters.map(c=>c.id);
 for(const c of s.characters){
   Object.assign(c,{job:'knight',level:150,jobLevel:30,autoBuffEnabled:false});
   c.tactics.autoSkill=false;c.autoBattle.enabled=false;
   c.hp=stats(c).hp;c.sp=stats(c).sp;
 }
 expect(command(s,{type:'party',ids})).toBeNull();
 expect(command(s,{type:'deploy',ids,mapId})).toBeNull();
 const map=s.maps[mapId],boss=map.monsters.find(m=>m.kind==='thanatos');
 boss.timer=100;map.bossTimer=3;
 for(const c of s.characters)Object.assign(c,{x:boss.x,y:boss.y,home:{x:boss.x,y:boss.y},order:'hold',targetId:boss.id});
 return encodeSave(s,Date.now());
}

for(const [width,height] of [[1440,900],[390,844]])test(`Thanatos shows move-out and ring warnings at ${width}px`,async({page})=>{
 test.setTimeout(75000);
 const mapId="thanatos-tower";
 const raw=fixture(mapId);
 await page.setViewportSize({width,height});
 // Test the warnings independently of the multi-megabyte terrain atlas.
 await page.route("**/assets/imported-maps/thanatos-tower/**",route=>route.abort());
 await page.route("**/assets/world-art/thanatos-tower/**",route=>route.abort());
 // Suppress texture decoding here: this isolates the DOM alert from GPU memory.
 await page.route(/\.(?:png|webp|jpg|avif)(?:\?|$)/i,route=>route.fulfill({contentType:'image/png',
   body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')}));
 await page.addInitScript(raw=>{const save=JSON.parse(raw);save.savedAt=Date.now()+5000;localStorage.setItem("ragna-tactics:save:v1",JSON.stringify(save));},raw);
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await page.locator('#roster [data-character="c1"]').first().dblclick({timeout:6000});
 await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.mapId)).toBe(mapId);
 const status=page.locator('#boss-status');
 await expect(status).toContainText('Soul Rupture · leave the red circle',{timeout:18000});
  // Let the real engine finish its first move and queue the next without extra test idle time.
  await page.evaluate(()=>{const map=window.__ragnaDebug.renderer.previousFrame.state.maps['thanatos-tower'];map.telegraph.remaining=.2;map.bossTimer=.6;});
 await expect(status).toContainText('Memory Seal · move inside the centre or beyond the ring',{timeout:14000});
});
