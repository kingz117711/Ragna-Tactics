import {test,expect} from '@playwright/test';
import {createGame,command,createFieldMvpFixture} from '../../src/sim.js';
import {MONSTERS} from '../../src/data.js';
import {encodeSave} from '../../src/persistence.js';

test('injected prototype is drawn, manually focusable and absent from automatic target choices',async({page})=>{
  const s=createGame();command(s,{type:'deploy',ids:['c1'],mapId:'forest-ridge'});
  const c=s.characters[0];c.autoBattle.enabled=false;c.tactics.autoSkill=false;
  const map=s.maps['forest-ridge'];
  // forest-ridge no longer places a miniboss: Eddga reclaims the field, so the
  // prototype is injected through the registry instead of repurposing a slot.
  const m=createFieldMvpFixture(s,'eddga',{at:c});
  Object.assign(m,{hp:MONSTERS.eddgaBoss.hp,timer:99});
  map.monsters=[m];
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c1"]').first().dblclick();
  await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.mapId)).toBe('forest-ridge');
  // Simulate eventual catalog placement: the instance flag must still exclude it.
  await page.evaluate(async()=>{ (await import('/src/data.js')).PLACED_MONSTERS.push('eddgaBoss'); });
  await page.locator('#auto-battle').click();
  await expect(page.locator('input[name="auto-target"][value="eddgaBoss"]')).toHaveCount(0);
  await page.getByRole('button',{name:'Close auto-battle settings'}).click();
  await page.evaluate(pos=>window.__ragnaDebug.renderer.centerOn(pos),{x:m.x,y:m.y});
  await expect.poll(()=>page.evaluate(id=>window.__ragnaDebug.renderer.hits.some(h=>h.id===id),m.id),{timeout:10000}).toBe(true);
  const point=await page.evaluate(id=>{
    const renderer=window.__ragnaDebug.renderer,hit=renderer.hits.find(h=>h.id===id);
    const rect=document.querySelector('#battlefield').getBoundingClientRect();
    return {x:rect.left+hit.x,y:rect.top+hit.y};
  },m.id);
  await page.mouse.click(point.x,point.y);
  await expect.poll(async()=>{
    const state=JSON.parse(await page.evaluate(()=>localStorage.getItem('ragna-tactics:save:v1'))).state;
    return state.maps['forest-ridge'].monsters.find(mob=>mob.id===m.id).mvpParticipants;
  }).toEqual(['c1']);
  expect(errors).toEqual([]);
});
