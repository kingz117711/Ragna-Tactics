import {test,expect} from '@playwright/test';
import {SKILLS} from '../../src/data.js';

test('original Blender opt-in renders distinct decoded sheets on real combat and clears',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.blenderFrames=[];
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...p){
      if(image?.src?.includes('/assets/renewal-blender/')){
        const box=[Math.max(0,Math.floor(p[4])),Math.max(0,Math.floor(p[5])),65,65];
        // Sample a strip inside the stamp rather than counting image requests.
        box[0]+=Math.floor(p[6]*.31);box[1]+=Math.floor(p[7]*.35);
        const before=this.getImageData(...box).data;
        draw.call(this,image,...p);
        const after=this.getImageData(...box).data;
        let changed=0;
        for(let i=0;i<before.length;i+=4)
          if(Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2])>10)changed++;
        window.blenderFrames.push({url:image.src,source:p.slice(0,2),dst:p.slice(4),changed});
        return;
      }
      return draw.call(this,image,...p);
    };
  });
  for(const [job,id,sheet] of [['warlock','wl_frost_misty','frost-v2'],['sorcerer','so_cloud_kill','cloud-v2'],['starEmperor','se_solar_explosion','solar-v2']]){
    await page.goto('/src/skill-review.html?preset=renewal&job='+job+'&skill='+id);
    const opt=page.getByLabel('Use original Blender FX');
    await expect(opt).toBeVisible();await expect(opt).toBeChecked();
    await page.locator('#review-play').click();
    const stage=page.locator('#review-stage');
    await expect(stage).toHaveAttribute('data-wardrobe',job);
    await expect(stage).toHaveAttribute('data-replay-mode','combat');
    await expect(stage).toHaveAttribute('data-blender-fx',id);
    await expect.poll(()=>page.evaluate(()=>new Set(window.blenderFrames.map(f=>f.source.join(','))).size)).toBeGreaterThan(2);
    const calls=await page.evaluate(()=>window.blenderFrames);
    expect(calls.every(f=>f.url.endsWith('/'+sheet+'.webp'))).toBe(true);
    expect(Math.max(...calls.map(f=>f.changed))).toBeGreaterThan(15);
    expect(calls.at(-1).dst[0]).toBeGreaterThan(sheet==='cloud-v2'?220:0);
    await expect(page.locator('#review-feedback')).toContainText('actual target HP removed');
    await expect(stage).not.toHaveAttribute('data-blender-fx',id);
  }
  await page.goto('/src/skill-review.html?preset=selected');
  await expect(page.getByLabel('Use original Blender FX')).toBeHidden();
  expect(errors).toEqual([]);
});

test('an unmatched sample defaults to Blender and lets users compare prior Tactics art',async({page})=>{
  await page.goto('/src/skill-review.html?preset=renewal&skill=gun_dust');
  const opt=page.getByLabel('Use original Blender FX');
  await expect(opt).toBeChecked();
  await expect(page.locator('#review-coverage')).toContainText('Reused class sound');
  await page.getByLabel('Replay actual combat').uncheck();
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','asset');
  await expect(page.locator('#review-stage')).toHaveAttribute('data-blender-fx','gun_dust');
  await opt.uncheck();
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).not.toHaveAttribute('data-blender-fx','gun_dust');
  await page.goto('/src/skill-review.html?preset=renewal&skill=trap_research');
  await expect(opt).toBeHidden();
});

test('all 36 unmatched active sheets decode and render through the real preview entry point',async({page})=>{
  test.setTimeout(120000);
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    window.accentHits={};
    const watch=()=>new MutationObserver(records=>{
      for(const {target} of records){
        const {blenderImpact,blenderFx,replayMode,wardrobe,targetArt}=target.dataset;
        if(blenderImpact==='impact'&&blenderFx&&replayMode==='combat')window.accentHits[blenderFx]={wardrobe,targetArt};
      }
    }).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['data-blender-impact','data-blender-fx']});
    if(document.documentElement)watch();else addEventListener('DOMContentLoaded',watch);
  });
  await page.goto('/src/skill-review.html?preset=renewal');
  const ids=await page.locator('[data-review-skill]').evaluateAll(rows=>rows
    .filter(row=>row.textContent.includes('Original Blender FX'))
    .map(row=>row.dataset.reviewSkill));
  expect(ids).toHaveLength(36);
  for(const id of ids){
    await page.locator(`[data-review-skill="${id}"]`).click();
    await page.locator('#review-play').click();
    await expect.poll(()=>page.evaluate(id=>window.accentHits[id]?.wardrobe,id),{message:id,timeout:10_000}).toBe(SKILLS[id].job);
  }
  expect(await page.evaluate(()=>window.accentHits.sre_kaute?.targetArt)).toBe('ally');
  expect(errors).toEqual([]);
});

test('direct remaining-batch link only shows the 33 newly enhanced skill cues',async({page})=>{
  await page.goto('/src/skill-review.html?preset=renewal&batch=remaining');
  await expect(page.locator('#review-renewal-summary')).toContainText('33 refreshed effects');
  await expect(page.locator('[data-review-skill]')).toHaveCount(33);
  for(const id of ['wl_frost_misty','so_cloud_kill','se_solar_explosion','wl_tetra_vortex','trap_research'])
    await expect(page.locator('[data-review-skill="'+id+'"]')).toHaveCount(0);
  await page.locator('#review-renewal-link').click();
  await expect(page.locator('[data-review-skill="wl_frost_misty"]')).toHaveCount(1);
});
