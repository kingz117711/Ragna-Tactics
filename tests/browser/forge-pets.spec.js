import { test, expect } from '@playwright/test';
import { createGame } from '../../src/sim.js';
import { BOUNTIES, FORGE } from '../../src/data.js';
import { encodeSave } from '../../src/persistence.js';
import { PET_GRADES } from '../../src/pets.js';

for (const [width,height] of [[1440,900],[390,844]]) {
  test(`Forge and Incubator keep recognizable, usable controls at ${width}px`, async ({page},testInfo) => {
    await page.setViewportSize({width,height});
    const state = createGame();
    state.inventory.zeny = 100000000;
    Object.assign(state.inventory.materials,FORGE.frontier_emblem.materials);
    state.inventory.eggs.common = 2;
    await page.addInitScript(save => localStorage.setItem('ragna-tactics:save:v1',save),encodeSave(state));
    await page.goto('/?skip-login=1');
    await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    const modal=page.locator('#modal');
    await page.locator('#storage-button').click();
    const forge=modal.getByRole('region',{name:'Forge recipes'});
    const vault=modal.getByRole('complementary',{name:'Vault storage'});
    await expect(forge.getByRole('heading',{name:'Forge recipes'})).toBeVisible();
    await expect(vault.getByRole('heading',{name:'Vault storage'})).toBeVisible();
    await expect(forge.locator('.forge-station-mark img')).toHaveAttribute('src',/forge.svg$/);
    await expect(vault.locator('.forge-station-mark img')).toHaveAttribute('src',/vault.svg$/);
    await expect(forge.locator('.forge-bench-note')).toContainText(/\d+ of \d+ ready/);
    const cards=forge.locator('.forge-recipe-card');
    await expect(cards).toHaveCount(Object.keys(FORGE).length);
    const insigniaArt=forge.locator('.forge-recipe-head img[src*="/camp-icons/insignias/"]');
    const expected=Object.keys(FORGE).filter(id=>id.endsWith('_emblem')||id==='guard');
    await expect(insigniaArt).toHaveCount(expected.length);
    const paths=await insigniaArt.evaluateAll(nodes=>nodes.map(x=>x.getAttribute('src')));
    expect([...paths].sort()).toEqual(expected.map(id=>`/assets/camp-icons/insignias/${id.replace(/_emblem$/, '')}.webp`).sort());
    await expect(forge.locator('[data-forge-tier=starter]')).toContainText('Frontier insignia');
    await expect(forge.locator('[data-forge-tier=regional]')).toContainText('Basic attacks');
    await expect(forge.locator('[data-forge-tier=mastery]')).toContainText('Physical damage');
    await expect(forge.locator('[data-forge-tier=mastery]')).toContainText('Spell damage');
    await expect(forge.locator('[data-forge-tier=mastery]')).toContainText('Sustain');
    const buffs = forge.locator('[data-forge-tier=mastery] .forge-buff-tags li');
    await expect(buffs).toHaveText([
      '−15% damage taken from elite and boss basic strikes','+12% physical damage',
      '+18% skill damage against MVPs','+35% natural HP recovery in the field','+25% natural SP recovery in the field',
      '−15% damage taken from non-neutral enemy basic strikes','+12% magic damage'
    ]);
    const clock=cards.filter({hasText:'Clockwork insignia'}).first();
    await expect(clock).toContainText('−12% casting time');
    await expect(clock).toContainText('Suggested hunt:');
    await expect(cards.locator('.forge-bonus-readout')).toHaveCount(22);
    await expect(forge.locator('[data-forge-tier=starter] .forge-buff-tags li'))
      .toHaveText(['+3% physical damage','+3% magic damage']);
    await expect(forge.locator('[data-forge-tier=standard]')).toContainText('Other craftable field equipment');
    expect(new Set(paths).size).toBe(expected.length);
    const images=await page.evaluate(paths=>Promise.all(paths.map(src=>new Promise(resolve=>{
      const im=new Image();
      im.onload=()=>resolve(im.naturalWidth);
      im.onerror=()=>resolve(0);
      im.src=src;
    }))),paths);
    expect(images).toEqual(expected.map(()=>64));
    const card=cards.filter({hasText:'Frontier insignia'}).first();
    await expect(card).toContainText('Ready to forge');
    const body=modal.locator('#modal-body');
    expect(await body.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await cards.evaluateAll(rows=>rows.every(row=> {
      const edge = row.getBoundingClientRect();
      return [...row.querySelectorAll('.forge-recipe-head summary, .forge-ing-chip summary')].every(summary=>{
        const icon=summary.querySelector('.item-preview-icon,.item-preview-empty');
        const copy=summary.querySelector('.item-preview-caption');
        const glyph=summary.querySelector('.item-preview-chevron').getBoundingClientRect();
        const i=icon.getBoundingClientRect(), c=copy.getBoundingClientRect();
        return i.left>=edge.left && glyph.right<=edge.right && i.right<c.left && c.right<=glyph.left+1 &&
          i.width===(summary.closest('.forge-ing-chip') ? 21 : 34) && i.height===i.width;
      });
    }))).toBe(true);
    const ingredient=card.locator('.forge-ing-chip').first();
    await ingredient.locator('summary').click();
    await expect(ingredient.locator('.item-preview-notes')).toBeVisible();
    await ingredient.locator('summary').click();
    await modal.screenshot({path:testInfo.outputPath('forge.png'),animations:'disabled'});
    const mastery=forge.locator('[data-forge-tier=mastery]');
    await mastery.locator('h4').scrollIntoViewIfNeeded();
    await modal.screenshot({path:testInfo.outputPath('forge-mastery.png'),animations:'disabled'});
    const jump=modal.getByRole('navigation',{name:'Forge and Vault sections'});
    expect(await jump.evaluate(el=>getComputedStyle(el).position)).toBe('static');
    await body.evaluate(el=>{el.scrollTop=0;});
    const scrollStart=(await jump.boundingBox()).y;
    await body.evaluate(el=>{el.scrollTop=500;});
    expect(await body.evaluate(el=>el.scrollTop)).toBeGreaterThan(250);
    await expect.poll(async()=> (await jump.boundingBox()).y).toBeLessThan(scrollStart-250);
    await jump.getByRole('button',{name:'Vault storage'}).click();
    await expect(vault).toBeFocused();
    await expect(vault.getByRole('heading',{name:'Vault storage'})).toBeInViewport();
    await jump.getByRole('button',{name:'Forge recipes'}).click();
    await expect(forge).toBeFocused();
    await card.getByRole('button',{name:'Forge',exact:true}).click();
    await expect.poll(async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.inventory.equipment.frontier_emblem)).toBe(1);
    await expect(card).toContainText('Missing requirements');
    await expect(vault.locator('img[src$="/insignias/frontier.webp"]')).toHaveCount(1);

    await modal.locator('[data-hub-tab="pets"]').click();
    await modal.getByRole('button',{name:'Incubator',exact:true}).click();
    const incubator=modal.getByRole('region',{name:'Egg incubator'});
    await expect(incubator.locator('.pet-egg-card')).toHaveCount(4);
    const urls=await incubator.locator('.pet-egg-card img').evaluateAll(xs=>xs.map(x=>x.getAttribute('src')));
    expect(urls).toEqual(PET_GRADES.map(g=>`/assets/camp-icons/egg-${g}.svg`));
    await expect.poll(()=>incubator.locator('.pet-egg-card img').evaluateAll(xs=>xs.every(x=>x.complete&&x.naturalWidth>0))).toBe(true);
    expect(await body.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(incubator.getByRole('heading',{name:'Legendary egg'})).toBeVisible();
    await expect(incubator.getByRole('button',{name:'Hatch 1 Legendary egg'})).toBeDisabled();
    await modal.screenshot({path:testInfo.outputPath('eggs.png'),animations:'disabled'});
    await incubator.getByRole('button',{name:'Hatch 1 Common egg'}).click();
    await expect(incubator.locator('[data-egg-grade="common"]')).toContainText('1 carried');
  });
}

test('the battlefield bounty label is arrow-free before and after a completed contract', async ({page}) => {
  const state=createGame();
  state.bounties=[{id:'harvest',goal:BOUNTIES.harvest.count,kills:BOUNTIES.harvest.count}];
  await page.addInitScript(save=>localStorage.setItem('ragna-tactics:save:v1',save),encodeSave(state));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  const button=page.locator('#bounty-button');
  await expect(button).toHaveText('Claim 1 contract');
  await button.click();
  await page.locator('[data-bounty="claim"][data-id="harvest"]').click();
  await expect(button).toHaveText('Bounties');
});
