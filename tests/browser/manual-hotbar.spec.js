import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

const key='ragna-tactics:save:v1';
async function boot(page){
  const s=createGame(41),[actor,friend]=s.characters;
  Object.assign(actor,{job:'mage',jobLevel:25,level:34,skills:{fire_bolt:1,fire_wall:1,sight:1},
    activeSkills:['fire_bolt'],activeSkill:'fire_bolt',
    manualHotbar:['fire_bolt',null,null,null,'fire_wall',null,null,null]});
  command(s,{type:'deploy',ids:[actor.id,friend.id],mapId:'meadow'});
  for(const c of s.characters){
    c.hp=stats(c).hp;c.sp=stats(c).sp;c.order='hold';c.attackTimer=60;c.autoBuffEnabled=false;
    c.tactics={...c.tactics,autoSkill:false};c.autoBattle={...c.autoBattle,enabled:false};
  }
  const mob=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss);
  Object.assign(mob,{x:actor.x+2,y:actor.y-1,hp:3000,timer:80,statuses:{stun:{remaining:25,potency:0,sourceId:actor.id}}});
  s.maps.meadow.monsters=[mob];
  await page.addInitScript(({raw,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{raw:encodeSave(s),key});
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect(page.locator('#map-transition')).toBeHidden();
  await expect(page.locator('#manual-major')).toBeVisible();
  return {mobId:mob.id,friendId:friend.id,casterId:actor.id};
}
const game=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state,key);
const seek=(page,id)=>page.evaluate(id=>{
  const r=window.__ragnaDebug?.renderer,hit=r?.hits.find(h=>h.id===id);
  if(!hit)return null;
  for(const [dx,dy] of [[0,0],[0,-3],[0,3],[-3,0],[3,0],[-4,-4],[4,4]]){
    const x=hit.x+dx,y=hit.y+dy;
    if(r.pickActors(x,y).enemy?.id===id)return {x,y};
  }
  return null;
},id);

test('1–4 and F1–F4 use manual slots, aim precisely, and leave companions alone',async({page})=>{
  const {mobId,friendId,casterId}=await boot(page);
  const bar=page.locator('#manual-hotbar'),hint=bar.locator('#manual-hint');
  await expect(bar.locator('#manual-major button')).toHaveCount(4);
  await expect(bar.locator('#manual-extra')).toBeHidden();
  await page.keyboard.press('F1');
  await expect(hint).toContainText('Fire Wall · Choose a point on the ground');
  await page.keyboard.press('Escape');
  await expect(hint).toBeHidden();
  await page.keyboard.press('1');
  await expect(hint).toContainText('Fire Bolt · Click a monster');
  await expect.poll(async()=>Boolean(await seek(page,mobId))).toBe(true);
  const point=await seek(page,mobId);
  await page.locator('#battlefield').click({position:point});
  await expect(hint).toContainText(/Casting Fire Bolt|Target: Poring/);
  await expect(bar.locator('[data-manual-slot="0"] .manual-slot-cooldown')).toBeVisible({timeout:10000});
  await page.locator('#save-button').click();
  const saved=await game(page);
  expect(saved.maps.meadow.monsters.find(m=>m.id===mobId).hp).toBeLessThan(3000);
  expect(saved.characters.find(c=>c.id===friendId).order).toBe('hold');
  expect(saved.characters.find(c=>c.id===casterId).order).toBe('hold');
  await expect(hint).toHaveText('Target: Poring');
});

test.describe('phone shortcut bar',()=>{
  test.use({viewport:{width:390,height:844},hasTouch:true});
  test('extra row expands upward and custom bindings survive reloading',async({page},testInfo)=>{
    await boot(page);
    const bar=page.locator('#manual-hotbar'),main=bar.locator('#manual-major');
    const y=(await main.boundingBox()).y;
    await bar.getByRole('button',{name:'Show F1–F4'}).tap();
    const extra=bar.locator('#manual-extra');
    await expect(extra).toBeVisible();
    await expect(extra.getByRole('button')).toHaveCount(4);
    expect((await extra.boundingBox()).y).toBeLessThan(y);
    expect((await main.boundingBox()).y).toBe(y);
    await extra.getByRole('button',{name:'F2: Empty, assign skill'}).tap();
    await expect(page.getByRole('heading',{name:'Manual skill shortcuts'})).toBeVisible();
    await page.locator('#manual-bind-5').selectOption('sight');
    await page.locator('#modal-close').tap();
    await expect(extra.getByRole('button',{name:'F2: Sight'})).toBeVisible();
    await extra.getByRole('button',{name:'F2: Sight'}).tap();
    await expect(extra.locator('[data-manual-slot="5"] .manual-slot-cooldown')).toBeVisible();
    const saved=await game(page);
    expect(saved.characters[0].manualHotbar[5]).toBe('sight');
    expect(saved.characters[0].activeSkills).toEqual(['fire_bolt']);
    await page.screenshot({path:testInfo.outputPath('phone-hotbar.png')});
    await page.reload();
    await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    await bar.getByRole('button',{name:'Show F1–F4'}).tap();
    await expect(extra.getByRole('button',{name:'F2: Sight'})).toBeVisible();
  });
});

for(const width of [1440,390])test(`the transparent Quick Skill dock stays anchored through all three modes at ${width}px`,async({page},testInfo)=>{
  await page.setViewportSize({width,height:900});
  await boot(page);
  const bar=page.locator('#manual-hotbar'),base=bar.locator('.manual-bar');
  const dock=page.locator('.bottom-dock .command-deck');
  await expect(dock.locator('#manual-hotbar')).toBeVisible();
  const deck=await dock.boundingBox();
  const before=await base.boundingBox();
  expect(Math.abs(deck.x+deck.width-before.x-before.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(deck.y-before.y-before.height)).toBeLessThanOrEqual(1);
  expect(before.width).toBeLessThanOrEqual(278);
  await expect(base).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  await expect(base).toHaveCSS('background-image','none');
  await expect(base).toHaveCSS('backdrop-filter','none');
  await page.locator('#theme-toggle').evaluate(e=>e.click());
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await expect(base).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  expect(await base.boundingBox()).toEqual(before);
  const extra=bar.locator('#manual-extra-shell');
  await expect(extra).toHaveAttribute('inert','');
  const observed=await page.evaluate(async()=>{
    const shelf=document.getElementById('manual-extra-shell');
    document.getElementById('manual-expand').click();
    // CSS transition objects report the actual duration, not a scripted delay.
    await new Promise(requestAnimationFrame);
    const grid=shelf.getAnimations().find(a=>a.transitionProperty==='grid-template-rows');
    return {duration:grid?.effect.getTiming().duration, open:!shelf.inert,
      delta:new DOMMatrixReadOnly(getComputedStyle(shelf).transform).m42};
  });
  expect(observed.duration).toBeGreaterThanOrEqual(400);
  expect(observed.open).toBe(true);
  expect(observed.delta).toBeGreaterThan(0);
  await expect.poll(()=>extra.evaluate(e=>e.getAnimations().length)).toBe(0);
  expect(await base.boundingBox()).toEqual(before);
  expect((await extra.boundingBox()).y).toBeLessThan(before.y);
  await page.screenshot({path:testInfo.outputPath('hotbar-right-expanded.png')});

  await page.emulateMedia({reducedMotion:'reduce'});
  await bar.getByRole('button',{name:'Hide Quick Skill'}).click();
  await expect(bar).toHaveAttribute('data-mode','hidden');
  await expect(extra).toBeHidden();
  await expect(extra).toHaveAttribute('inert','');
  await expect(bar.locator('#manual-major')).toBeHidden();
  await expect(bar.getByRole('button',{name:'Edit skills'})).toHaveCount(0);
  const restore=bar.getByRole('button',{name:'Show Quick Skill'});
  await expect(restore).toBeFocused();
  await expect(restore).toBeVisible();
  expect((await restore.boundingBox()).width).toBeLessThan(before.width/2);
  await page.keyboard.press('F1');
  await expect(bar.locator('#manual-hint')).toContainText('Fire Wall · Choose a point on the ground');
  await page.keyboard.press('Escape');
  await expect(bar.locator('#manual-hint')).toBeHidden();
  expect(await extra.evaluate(e=>e.getAnimations().length)).toBe(0);
  await restore.click();
  await expect(bar).toHaveAttribute('data-mode','compact');
  await expect(bar.locator('#manual-major')).toBeVisible();
  await expect(extra).toBeHidden();
  expect(await base.boundingBox()).toEqual(before);
});
