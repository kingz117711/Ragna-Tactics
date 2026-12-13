import {test,expect} from '@playwright/test';
import {createGame,command,createFieldMvpFixture,stats} from '../../src/sim.js';
import {MAPS,MONSTERS} from '../../src/data.js';
import {clearFloorLine,snapToFloor} from '../../src/dungeon-navigation.js';
import {encodeSave} from '../../src/persistence.js';
import {FIELD_MVP_ENCOUNTERS} from '../../src/field-mvp.js';

// Start the fixture away from the arrival marker and both hitboxes. Clicking an
// occupied world gate deliberately opens the gate, rather than engaging a boss.
function setFixturePosition(c) {
  const mapId = c.mapId, zone = MAPS[mapId].zones.at(-1);
  Object.assign(c, {x:zone.x,y:zone.y,home:{x:zone.x,y:zone.y},order:'hold'});
  const near = [[6,0],[-6,0],[0,6],[0,-6],[4,4],[-4,4],[4,-4],[-4,-4]]
    .map(([dx,dy]) => snapToFloor(mapId, {x:c.x+dx,y:c.y+dy}))
    .find(p => Math.hypot(p.x-c.x,p.y-c.y) >= 4 && clearFloorLine(mapId,c,p));
  expect(near,'fixture needs a clear point beside an existing hunt').toBeTruthy();
  return near;
}
async function clickFieldMvp(page, m) {
  await page.evaluate(pos => window.__ragnaDebug.renderer.centerOn(pos), {x:m.x,y:m.y});
  let point;
  await expect.poll(async () => {
    point = await page.evaluate(id => {
      const renderer = window.__ragnaDebug.renderer, hit = renderer.hits.find(h => h.id === id);
      if (!hit) return null;
      const canvas = document.querySelector('#battlefield'), rect = canvas.getBoundingClientRect();
      for (const dy of [0,-6,6,-10,10]) for (const dx of [0,-6,6,-10,10]) {
        const x = hit.x+dx, y = hit.y+dy, clientX = rect.left+x, clientY = rect.top+y;
        if (document.elementFromPoint(clientX,clientY) === canvas && renderer.hit(x,y)?.id === id && !renderer.worldGateHit(x,y)) {
          return {x:clientX,y:clientY};
        }
      }
      return null;
    },m.id);
    return Boolean(point);
  },{timeout:10000}).toBe(true);
  await page.mouse.click(point.x,point.y);
}

test('injected prototype is drawn, manually focusable and absent from automatic target choices',async({page})=>{
  const s=createGame();command(s,{type:'deploy',ids:['c1'],mapId:'forest-ridge'});
  const c=s.characters[0];c.autoBattle.enabled=false;c.tactics.autoSkill=false;
  const map=s.maps['forest-ridge'];
  // forest-ridge no longer places a miniboss: Eddga reclaims the field, so the
  // prototype is injected through the registry instead of repurposing a slot.
  const m=createFieldMvpFixture(s,'eddga',{at:setFixturePosition(c)});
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
  await clickFieldMvp(page,m);
  await expect.poll(async()=>{
    const state=JSON.parse(await page.evaluate(()=>localStorage.getItem('ragna-tactics:save:v1'))).state;
    return state.maps['forest-ridge'].monsters.find(mob=>mob.id===m.id).mvpParticipants;
  }).toEqual(['c1']);
  expect(errors).toEqual([]);
});

test('Golden Thief Bug guest fixture stays passive until field focus and records one first clear', async ({page}) => {
  const s = createGame(), mapId = 'prontera-culvert-4f', c = s.characters[0];
  Object.assign(c,{level:40,job:'mage',jobLevel:20,skills:{fire_bolt:5}});
  c.hp=stats(c).hp; c.sp=stats(c).sp;
  c.autoBattle.enabled=false; c.tactics.autoSkill=false; c.tactics.retreatAt=0;
  expect(command(s, { type:'deploy', ids:['c1'], mapId })).toBeNull();
  const m = createFieldMvpFixture(s, 'goldenThiefBug', { at:setFixturePosition(c) });
  m.hp = 1; m.timer = 99; // Short, explicit test exercise; not normal balance.
  s.maps[mapId].monsters = [m];
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(s));
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c1"]').first().dblclick();
  await expect(page.locator('#mvp-danger')).toContainText('Golden Thief Bug roams this field');
  await expect(page.locator('#mvp-danger')).toContainText('will not attack unless you engage it');
  await clickFieldMvp(page,m);
  await expect(page.locator('#mvp-danger')).toContainText('Golden Thief Bug is down', {timeout:10000});
  await page.locator('#save-button').click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  expect(saved.mvpRewards.bosses.goldenThiefBug).toMatchObject({firstClearDone:true,attempts:1,rewardedKills:1});
  expect(saved.characters[0].mvpKills).toBe(1);
  expect(saved.characters[1].mvpKills).toBeUndefined();
});

test('live Golden Thief Bug appears for an existing guest save exactly once after returning', async ({ page }) => {
  const mapId = 'prontera-culvert-4f';
  const s = createGame(823), c = s.characters[0];
  expect(command(s, { type: 'deploy', ids: ['c1'], mapId })).toBeNull();
  c.order = 'hold'; c.autoBattle.enabled = false; c.tactics.autoSkill = false;
  c.home = { x: c.x, y: c.y };
  await page.addInitScript(raw => {
    if (!localStorage.getItem('ragna-tactics:save:v1'))
      localStorage.setItem('ragna-tactics:save:v1', raw);
  }, encodeSave(s));
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({ timeout: 20000 });
  await page.locator('#roster [data-character="c1"]').first().dblclick();
  await expect(page.locator('#mvp-danger')).toContainText('Golden Thief Bug roams this field');
  const saveAndRead = async () => {
    await page.locator('#save-button').click();
    return page.evaluate(id => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state
      .maps[id].monsters.filter(mob => mob.isFieldMvp), mapId);
  };
  const first = await saveAndRead();
  expect(first).toHaveLength(1);
  expect(first[0].hp).toBeGreaterThan(1000);
  expect(first[0].mvpParticipants).toEqual([]);
  await page.reload();
  await expect(page.locator('#loading')).toBeHidden({ timeout: 20000 });
  await page.locator('#roster [data-character="c1"]').first().dblclick();
  await expect(page.locator('#mvp-danger')).toContainText('will not attack unless you engage it');
  expect((await saveAndRead()).map(mob => mob.id)).toEqual([first[0].id]);
});

for (const enc of Object.values(FIELD_MVP_ENCOUNTERS).filter(e => e.id !== 'goldenThiefBug')) {
  test(`${enc.name} joins the field roster without automatically pulling the guest`, async ({ page }) => {
    const game = createGame(551), c = game.characters[0];
    expect(command(game, { type: 'deploy', ids: [c.id], mapId: enc.mapId })).toBeNull();
    Object.assign(c, { order: 'hold', home: { x: c.x, y: c.y } });
    c.autoBattle.enabled = false;
    await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(game));
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden({ timeout: 20000 });
    await page.locator('#roster [data-character="c1"]').first().dblclick();
    await expect(page.locator('#mvp-danger')).toContainText(`${enc.name} roams this field`);
    await expect(page.locator('#mvp-danger')).toContainText('Select the MVP to join');
    await page.locator('#save-button').click();
    const bosses = await page.evaluate(id => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state
      .maps[id].monsters.filter(m => m.isFieldMvp), enc.mapId);
    expect(bosses).toHaveLength(1);
    expect(bosses[0]).toMatchObject({ kind: enc.kind, mvpParticipants: [], targetId: null });
    expect(errors).toEqual([]);
  });
}

for (const [id, instruction] of [
  ['drake', 'Sidestep the water lane'],
  ['osiris', 'Move into the clear center or beyond the outer ring'],
  ['darkLord', 'Stun to interrupt'],
]) {
  test(`${id} announces the correct counterplay during actual combat`, async ({ page }) => {
    const enc = FIELD_MVP_ENCOUNTERS[id], game = createGame();
    const c = game.characters[0];
    c.level = Math.max(40, MONSTERS[enc.kind].level);
    c.autoBattle.enabled = false; c.tactics.autoSkill = false;
    expect(command(game, { type:'deploy', ids:[c.id], mapId:enc.mapId })).toBeNull();
    const m = createFieldMvpFixture(game, id, { at:setFixturePosition(c) });
    m.timer = 90;
    game.maps[enc.mapId].monsters = [m];
    await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(game));
    await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden({ timeout:20000 });
    await page.locator('#roster [data-character="c1"]').first().dblclick();
    await expect(page.locator('#mvp-danger')).toContainText(enc.name);
    await clickFieldMvp(page, m);
    await expect(page.locator('#mvp-danger')).toContainText(enc.warning, { timeout:12000 });
    await expect(page.locator('#mvp-danger')).toContainText(instruction);
    const control = page.getByRole('button', { name:'Move team', exact:true });
    await expect(control).toBeVisible();
    await control.click();
    await expect(control).toHaveAttribute('aria-pressed','true');
  });
}
test('dedicated expedition shows the saved cooldown instead of resetting when opened',async({page})=>{
  const s=createGame(727),id='arena';
  for(const c of s.characters){
    Object.assign(c,{job:'swordsman',jobLevel:20,level:80});
    c.hp=stats(c).hp; c.sp=stats(c).sp;
  }
  expect(command(s,{type:'deploy',ids:['c1','c2'],mapId:id})).toBeNull();
  const arena=s.maps[id];
  Object.assign(arena,{bossDefeated:true,bossFirstClear:true,bossRespawnRemaining:600,mvpDefeatCount:1});
  for(const mob of arena.monsters)Object.assign(mob,{hp:0,rewarded:true});
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c1"]').first().dblclick();
  await expect(page.locator('#boss-status')).toContainText('Expedition cleared');
  await expect(page.locator('#boss-status')).toContainText('of active play');
  await page.locator('#save-button').click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.maps.arena);
  expect(saved.bossDefeated).toBe(true);
  expect(saved.bossRespawnRemaining).toBeGreaterThan(590);
  expect(saved.mvpDefeatCount).toBe(1);
});

for(const [width,height,id] of [[320,640,'osiris'],[390,844,'drake'],[1440,900,'darkLord']]){
 test('Field MVP instructions and Move team fit the navigator at '+width,async({page})=>{
  test.setTimeout(40000);
  await page.setViewportSize({width,height});
  await page.route('https://**',r=>r.abort());
  await page.route('**/api/**',r=>r.abort());
  const enc=FIELD_MVP_ENCOUNTERS[id], game=createGame();
  const c=game.characters[0];
  c.level=Math.max(40,MONSTERS[enc.kind].level);
  c.autoBattle.enabled=false;c.tactics.autoSkill=false;
  expect(command(game,{type:'deploy',ids:[c.id],mapId:enc.mapId})).toBeNull();
  const boss=createFieldMvpFixture(game,id,{at:setFixturePosition(c)});
  boss.timer=90;
  game.maps[enc.mapId].monsters=[boss];
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(game));
  await page.goto('/?skip-login=1');
  await page.locator('#roster [data-character="c1"]').first().dblclick();
  await expect(page.locator('#map-transition')).toBeHidden({timeout:15000});
  const banner=page.locator('#mvp-danger'), map=page.locator('#current-map-intel'), minimap=page.locator('#minimap');
  await expect(banner).toContainText('It will not attack unless you engage it');
  const box=await banner.boundingBox();
  const desc=banner.locator('span:not(.mvp-danger-icon):not([data-mvp-countdown])').first();
  expect((await desc.boundingBox()).width/box.width,'warning body needs most of the banner, not its own squeezed column').toBeGreaterThan(.68);
  const safeHeight=width<700?145:105;
  expect(box.height,'do not push the minimap down the screen with wrapped text').toBeLessThan(safeHeight);
  await expect(map).toBeInViewport();
  await expect(minimap).toBeInViewport();
  // Queue the native focus order through the test fixture; actual sprite
  // picking is covered above and isn't required to measure navigator layout.
  const focus=await page.evaluate(async({mapId,id})=>{
   const {command}=await import('/src/sim.js');
   const s=window.__ragnaDebug.renderer.previousFrame.state;
   return command(s,{type:'focus',ids:['c1'],mapId,targetId:id});
  },{mapId:enc.mapId,id:boss.id});
  expect(focus).toBeNull();
  await expect(banner).toContainText(enc.warning,{timeout:12000});
  await expect(banner.locator('[data-mvp-countdown]')).toHaveText(/^\d\.\ds$/);
  const move=banner.getByRole('button',{name:'Move team',exact:true});
  await expect(move).toBeInViewport();
  const [action,actDesc,cast,mini]=await Promise.all([move.boundingBox(),desc.boundingBox(),banner.boundingBox(),minimap.boundingBox()]);
  expect(action.x).toBeGreaterThanOrEqual(cast.x);
  expect(action.x+action.width).toBeLessThanOrEqual(cast.x+cast.width+.5);
  expect(mini.y).toBeGreaterThanOrEqual(cast.y+cast.height-1);
  if(width<700){
   expect(action.y).toBeGreaterThanOrEqual(actDesc.y+actDesc.height-1);
   expect(action.height).toBeGreaterThanOrEqual(44);
  }
  await move.click();
  await expect(move).toHaveAttribute('aria-pressed','true');
  await map.click();
  await expect(page.locator('#modal[data-page="map-intel"]')).toBeVisible();
 });
}
