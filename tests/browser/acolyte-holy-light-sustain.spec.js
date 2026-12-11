import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [390,1440])test('Acolyte shows 5 SP in its real Skills sheet and casts Holy Light at '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  const s=createGame(41),[c]=s.characters;
  Object.assign(c,{job:'acolyte',jobLevel:13,level:20,skills:{holy_light:1,heal:1},sp:5,
    activeSkills:['holy_light'],activeSkill:'holy_light',
    manualHotbar:['holy_light',null,null,null,null,null,null,null]});
  expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
  Object.assign(c,{x:-82,y:-36,home:{x:-82,y:-36},hp:stats(c).hp,sp:5,order:'hold',attackTimer:60,autoBuffEnabled:false,
    tactics:{...c.tactics,autoSkill:false},autoBattle:{...c.autoBattle,enabled:false}});
  const m=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss);
  Object.assign(m,{x:-80,y:-36,home:{x:-80,y:-36},hp:3000,timer:15,statuses:{stun:{remaining:10,potency:0,sourceId:c.id}}});
  s.maps.meadow.monsters=[m];
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  await page.route('https://**',r=>r.abort());
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect(page.locator('#map-transition')).toBeHidden();
  await page.evaluate(()=>window.__ragnaDebug.renderer.centerOn({x:-81,y:-36}));
  const hotbar=page.locator('#manual-hotbar'),slot=hotbar.locator('[data-manual-slot="0"]');
  await expect(slot).toBeVisible();
  await slot.click();
  await expect(hotbar.locator('#manual-hint')).toContainText('Holy Light · Click a monster');
  const seek=()=>page.evaluate(id=>{
    const r=window.__ragnaDebug?.renderer,hit=r?.hits.find(h=>h.id===id);
    if(!hit)return null;
    const canvas=document.getElementById('battlefield'),bounds=canvas.getBoundingClientRect();
    for(const [dx,dy] of [[0,0],[0,-3],[3,0],[-3,0]]){
      const x=hit.x+dx,y=hit.y+dy;
      const clientX=bounds.left+x,clientY=bounds.top+y;
      if(r.pickActors(x,y).enemy?.id===id&&document.elementFromPoint(clientX,clientY)===canvas)return {x:clientX,y:clientY};
    }return null;
  },m.id);
  await expect.poll(async()=>Boolean(await seek())).toBe(true);
  const point=await seek();await page.mouse.click(point.x,point.y);
  await expect(slot.locator('.manual-slot-cooldown')).toBeVisible();
  await page.locator('[data-open-sheet="c1"]').click();
  await page.locator('#adventurer-panel [data-workspace-page="skills"]').click();
  await expect(page.locator('#adventurer-panel [data-combo-skill="holy_light"]')).toContainText('5 SP');
});
