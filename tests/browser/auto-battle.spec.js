import { test, expect } from '@playwright/test';
import { createGame, command } from '../../src/sim.js';
import { encodeSave } from '../../src/persistence.js';

for (const viewport of [{width:1440,height:1000}, {width:390,height:844}]) {
  test(`auto-battle configuration and skill shortcut work at ${viewport.width}px`, async ({page}) => {
    const state=createGame();
    command(state,{type:'deploy',ids:['c1'],mapId:'meadow'});
    await page.setViewportSize(viewport);
    await page.addInitScript(raw => { if (!sessionStorage.getItem('auto-seeded')) { localStorage.setItem('ragna-tactics:save:v1',raw); sessionStorage.setItem('auto-seeded','1'); } }, encodeSave(state));
    const errors=[]; page.on('pageerror', e=>errors.push(e.message));
    await page.goto('/?skip-login=1'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    await page.locator('#roster [data-character="c1"]').click();
    await expect(page.locator('[data-tactic]')).toHaveCount(0);
    await expect(page.locator('[data-hotbar]')).toHaveCount(0);
    const dock = await page.locator('.bottom-dock').boundingBox();
    for (const selector of ['#field-console', '#auto-battle', '[data-action="move"]', '[data-action="retreat"]', '[data-action="deploy"]']) {
      const box = await page.locator(selector).boundingBox();
      expect(box.y + box.height, `${selector} stays inside the bottom dock`).toBeLessThanOrEqual(dock.y + dock.height + 1);
    }
    await page.locator('#auto-battle').click();
    await expect(page.locator('#auto-popover')).toContainText('All monsters');
    await expect(page.locator('#modal')).toBeHidden();
    await expect(page.locator('#auto-battle')).not.toContainText('ON');
    await expect(page.locator('.auto-badge-elite').first()).toBeVisible();
    await page.locator('input[name="auto-target"][value="fabre"]').check();
    await expect(page.locator('[data-action="hold"], [data-action="skill"]')).toHaveCount(0);
    await expect(page.locator('#auto-range')).toHaveAttribute('max', '192');
    await page.locator('#auto-range').fill('192');
    await expect.poll(() => page.evaluate(() => window.__ragnaDebug.renderer.autoBattlePreview?.[0]?.radius)).toBe(192);
    await page.locator('#auto-range').fill('18');
    await expect.poll(() => page.evaluate(() => window.__ragnaDebug.renderer.autoBattlePreview?.[0]?.radius)).toBe(18);
    await expect(page.locator('#auto-standing .auto-standing-state')).toHaveText('Off');
    const offColor = await page.locator('#auto-standing').evaluate(button => getComputedStyle(button).borderColor);
    await page.locator('#auto-standing').click();
    await expect(page.locator('#auto-standing .auto-standing-state')).toHaveText('On');
    await expect(page.locator('#auto-standing')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.locator('#auto-standing').evaluate(button => getComputedStyle(button).borderColor)).not.toBe(offColor);
    await expect.poll(() => page.evaluate(() => window.__ragnaDebug.renderer.autoBattlePreview?.[0]?.standing)).toBe(true);
    if (viewport.width < 680) {
      const visible = await page.evaluate(() => {
        const renderer=window.__ragnaDebug.renderer, area=renderer.autoBattlePreview[0];
        const point=renderer.screen({x:area.characterX,y:area.characterY});
        const canvas=document.querySelector('#battlefield').getBoundingClientRect();
        const panel=document.querySelector('#auto-popover').getBoundingClientRect();
        return canvas.top + point.y < panel.top;
      });
      expect(visible, 'mobile range centre is not obscured by the popover').toBe(true);
    }
    await page.screenshot({path:`artifacts/auto-range-${viewport.width}.png`, animations:'disabled'});
    await expect(page.locator('#auto-range-output')).toHaveText('18 units');
    await page.locator('#auto-whole-map').check(); await expect(page.locator('#auto-range')).toBeDisabled();
    await page.screenshot({path:`artifacts/auto-battle-${viewport.width}.png`, animations:'disabled'});
    await page.locator('[data-auto-apply]').click();
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0]);
    await expect.poll(async()=> (await read()).autoBattle).toEqual({enabled:true,target:'fabre',radius:18,wholeMap:true,standing:true});
    await page.locator('#auto-battle').click(); await page.locator('#auto-enabled').uncheck(); await page.locator('[data-auto-apply]').click();
    await expect(page.locator('#auto-battle')).not.toContainText('OFF');
    await expect.poll(() => page.evaluate(() => window.__ragnaDebug.renderer.autoBattlePreview?.length)).toBe(0);
    await page.locator('[data-action="auto-skills"]').click();
    await expect(page.locator('#modal')).toContainText('Auto-Cast Combo Priority');
    await page.locator('#modal-close').click();
    await page.locator('[data-command-tab="party"]').click();
    await expect(page.locator('#tactic-select, #assignment-select, [data-tactics-key="retreatAt"]')).toHaveCount(0);
    await page.locator('summary', {hasText:'Auto potions'}).click();
    await expect(page.locator('[data-tactics-key="potionAt"]')).toBeVisible();
    await expect(page.locator('[data-tactics-key="spPotionAt"]')).toBeVisible();
    await page.locator('[data-tactics-key="spPotionAt"]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-tactics-key="spPotionAt"]')).toBeInViewport();
    await page.screenshot({path:`artifacts/auto-potions-${viewport.width}.png`, animations:'disabled'});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('#inspector [data-action="sheet"]').click();
    await expect(page.locator('#pane-party')).toBeHidden();
    await expect(page.locator('#adventurer-panel')).toBeVisible();
    await page.locator('#workspace-close').click();
    await page.reload(); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    await expect.poll(async()=> (await read()).autoBattle).toEqual({enabled:false,target:'fabre',radius:18,wholeMap:true,standing:true});
    expect(errors).toEqual([]);
  });
}

test('MVP monsters have a distinct badge in the compact target picker', async ({ page }) => {
  const state=createGame(); command(state,{type:'deploy',ids:['c1'],mapId:'meadow'});
  const monster=state.maps.meadow.monsters[0]; monster.kind='thanatos';
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1',raw), encodeSave(state));
  await page.goto('/?skip-login=1'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c1"]').click();
  await page.locator('#auto-battle').click();
  const row=page.locator('#auto-popover label').filter({has:page.locator('input[value="thanatos"]')});
  await expect(row).toContainText('Thanatos');
  await expect(row.locator('.auto-badge-mvp')).toHaveText('[MVP]');
  await row.locator('input').check(); await page.locator('[data-auto-apply]').click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0].autoBattle.target)).toBe('thanatos');
});

test('deployed command rows stay inside the dock across desktop and phone sizes', async ({page}) => {
  const state=createGame(); command(state,{type:'deploy',ids:['c1'],mapId:'meadow'});
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1',raw), encodeSave(state));
  await page.goto('/?skip-login=1'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c1"]').click();
  for (const viewport of [{width:1920,height:1080},{width:1280,height:720},{width:1024,height:600},{width:390,height:844}]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(350); // responsive frame uses a short width transition
    const dock=await page.locator('.bottom-dock').boundingBox();
    for (const selector of ['#field-console', '#auto-battle', '[data-action="move"]', '[data-action="retreat"]', '[data-action="deploy"]']) {
      const box=await page.locator(selector).boundingBox();
      expect(box.y + box.height, `${viewport.width} ${selector} within dock`).toBeLessThanOrEqual(dock.y + dock.height + 1);
      expect(box.y, `${viewport.width} ${selector} starts in dock`).toBeGreaterThanOrEqual(dock.y - 1);
    }
  }
});

test('preview follows a moving adventurer and retreat visibly casts before returning', async ({page}) => {
  const state=createGame(); command(state,{type:'deploy',ids:['c1'],mapId:'meadow'});
  state.maps.meadow.monsters=[];
  const c=state.characters[0];
  command(state,{type:'move',ids:['c1'],point:{x:c.x+18,y:c.y}});
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
  await page.goto('/?skip-login=1'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c1"]').click();
  await page.locator('#auto-battle').click();
  await page.locator('#auto-range').fill('40');
  const preview=()=>page.evaluate(()=>window.__ragnaDebug.renderer.autoBattlePreview[0]);
  await expect.poll(async()=>(await preview())?.radius).toBe(40);
  const start=await preview();
  await expect.poll(async()=>Math.hypot((await preview()).x-start.x,(await preview()).y-start.y),{timeout:5000}).toBeGreaterThan(0.5);
  await page.locator('[data-auto-cancel]').first().click();
  await page.locator('[data-action="retreat"]').click();
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0]);
  await expect.poll(async()=>(await saved()).cast?.kind).toBe('retreat');
  expect((await saved()).mapId).toBe('meadow');
  await page.screenshot({path:'artifacts/retreat-cast.png',animations:'disabled'});
  await expect.poll(async()=>(await saved()).mapId,{timeout:8000}).toBeNull();
});

test('Hunter explicitly resumes from Hold through the Auto-battle drawer', async ({page}) => {
  const state=createGame(), hunter=state.characters[0];
  Object.assign(hunter,{job:'hunter',level:25,jobLevel:9,skills:{},activeSkills:[],autoBuffEnabled:false});
  command(state,{type:'deploy',ids:[hunter.id],mapId:'meadow'});
  command(state,{type:'hold',ids:[hunter.id]});
  const mob=state.maps.meadow.monsters.find(m=>m.kind==='fabre'&&!m.isElite);
  const point={x:hunter.x+16,y:hunter.y};
  Object.assign(mob,point,{home:point,statuses:{stun:{remaining:30,potency:0,sourceId:hunter.id}}});
  state.maps.meadow.monsters=[mob];
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c1"]').click();
  await page.locator('#auto-battle').click();
  await expect(page.locator('#auto-movement-note')).toContainText('holding position');
  await expect(page.getByRole('button',{name:'Apply & resume'})).toBeVisible();
  await page.locator('#auto-standing').click();
  await expect(page.getByRole('button',{name:'Apply',exact:true})).toBeVisible();
  await page.locator('#auto-standing').click();
  await page.getByRole('button',{name:'Apply & resume'}).click();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0]);
  await expect.poll(async()=> (await read()).order).toBe('farm');
  await expect(page.locator('#auto-popover')).toBeHidden();
});
