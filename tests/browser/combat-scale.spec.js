import {test, expect} from '@playwright/test';
import {baselineMonsterMaxHp} from '../../src/data.js';

for (const [sample, mapId, level] of [
  ['farm','orc-village',61],
  ['boss','prontera-culvert-4f',40],
]) {
  test(`combat sample ${sample} is playable and account-isolated`, async ({page}) => {
    const remote=[], errors=[];
    page.on('request',request=>{ if(request.url().includes('workers.dev') || request.url().includes('/api/saves')) remote.push(request.url()); });
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto('/?combat-sample='+sample);
    await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    await expect(page.locator('#login-screen')).toBeHidden();
    await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.mapId)).toBe(mapId);
    if(sample==='boss') {
      await expect(page.locator('#mvp-danger')).toContainText('Golden Thief Bug roams this field');
      await expect.poll(()=>page.evaluate(()=>{
        const state=JSON.parse(localStorage.getItem('ragna-tactics:save:v1:combat-lab-boss:1'));
        const boss=state.state.maps['prontera-culvert-4f'].monsters.find(m=>m.isFieldMvp);
        const hit=window.__ragnaDebug.renderer.hits.find(h=>h.id===boss.id);
        const rect=document.querySelector('#battlefield').getBoundingClientRect();
        return Boolean(hit && hit.x>0 && hit.x<rect.width && hit.y>0 && hit.y<rect.height);
      })).toBe(true);
    }
    await page.locator('#save-button').click();
    const saves=await page.evaluate(sample=>{
      const key=`ragna-tactics:save:v1:combat-lab-${sample}:1`;
      return { save:JSON.parse(localStorage.getItem(key)), original:localStorage.getItem('ragna-tactics:save:v1') };
    },sample);
    expect(saves.original).toBeNull();
    expect(saves.save.state.combatNumberRevision).toBe(1);
    expect(saves.save.state.characters.map(c=>c.level)).toEqual([level,level]);
    if(sample==='boss') {
      const boss=saves.save.state.maps[mapId].monsters.find(m=>m.isFieldMvp);
      expect(boss.hp).toBe(baselineMonsterMaxHp(boss)*2);
    }
    expect(remote).toEqual([]);
    expect(errors).toEqual([]);
  });
}
