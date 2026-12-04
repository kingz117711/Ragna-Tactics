import {expect,test} from '@playwright/test';

test('compares the real Prontera FX with Ragna and exports explicit picks',async({page})=>{
  await page.goto('/src/skill-review.html?job=assassin&inherited=0&skill=grimtooth');
  await expect(page.locator('#review-match')).toContainText('Assassin / Grimtooth');
  await page.getByRole('button',{name:'Play both',exact:true}).click();
  await expect(page.locator('.prontera-canvas')).toHaveAttribute('data-rendered','true',{timeout:18000});
  await expect(page.locator('.prontera-canvas')).toHaveAttribute('data-prontera-skill','grim');
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
  await page.getByRole('button',{name:'Pick Prontera',exact:true}).click();
  await page.getByRole('button',{name:'Copy my choices',exact:true}).click();
  await expect(page.locator('#review-picks')).toHaveValue('Grimtooth: Prontera Grind (Grimtooth)');
  await page.reload();
  await expect(page.getByRole('button',{name:'Pick Prontera',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.locator('#review-matches-only').check();
  await expect(page.locator('[data-review-skill="grimtooth"]')).toBeVisible();
  await expect(page.locator('[data-review-skill="meteor_assault"]')).toHaveCount(0);
});

test('Desperado replaces the transparent backdrop instead of accumulating previous frames',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    const getContext=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.startsWith('webgl')?null:getContext.call(this,type,...args);
    };
  });
  const stage=page.locator('#review-stage');
  const bStage=page.locator('.prontera-canvas');
  const backdropMatchesA=()=>page.evaluate(()=>{
    const [a,b]=document.querySelectorAll('.review-stages canvas');
    const aData=a.getContext('2d').getImageData(0,0,a.width,a.height).data;
    const bData=b.getContext('2d').getImageData(0,0,b.width,b.height).data;
    return aData.every((pixel,index)=>pixel===bData[index]);
  });
  await page.goto('/src/skill-review.html?job=rebellion&skill=gunslinger_desperado');
  await expect(page.locator('#review-name')).toHaveText('Desperado');
  await expect(stage).toHaveAttribute('data-target-art','poring');
  await expect(stage).toHaveAttribute('data-wardrobe','rebellion');
  await expect.poll(backdropMatchesA).toBe(true);

  const visibleFx=()=>bStage.evaluate(box=>{
    return [...box.querySelectorAll('canvas')].slice(1).some(layer=>{
      if(getComputedStyle(layer).visibility!=='visible')return false;
      const g=layer.getContext('2d');
      return g?.getImageData(0,0,layer.width,layer.height).data
        .some((value,index)=>index%4===3&&value>16);
    });
  });
  const both=page.getByRole('button',{name:'Play both',exact:true});
  await both.click();
  await expect(bStage).toHaveAttribute('data-rendered','true',{timeout:18000});
  await expect(bStage).toHaveAttribute('data-prontera-skill','gs_desp');
  await expect.poll(visibleFx).toBe(true);
  // Restart halfway through so any leaked backgrounds or overlay frames are
  // visible in the test, then verify the final stage is clean.
  await both.click();
  await expect(bStage).toHaveAttribute('data-rendered','true');
  await expect(bStage).toHaveAttribute('data-graphics','canvas');
  await expect.poll(visibleFx).toBe(true);
  await expect(page.locator('#review-pick-status')).toContainText('Replay finished');
  await expect.poll(backdropMatchesA).toBe(true);
  await expect.poll(visibleFx).toBe(false);

  await page.locator('#review-job').selectOption('assassin');
  await page.locator('[data-review-skill="grimtooth"]').click();
  await expect(stage).toHaveAttribute('data-wardrobe','assassin');
  await expect.poll(backdropMatchesA).toBe(true);
  await expect.poll(visibleFx).toBe(false);

  await both.click();
  await expect(bStage).toHaveAttribute('data-prontera-skill','grim');
  await expect.poll(visibleFx).toBe(true);
  await expect(page.locator('#review-pick-status')).toContainText('Replay finished');
  await expect.poll(visibleFx).toBe(false);
  await expect.poll(backdropMatchesA).toBe(true);

  // A third-job donor can paint passive aura on clear; none of its layers
  // should remain visible after the one isolated cast finishes.
  await page.locator('#review-job').selectOption('warlock');
  await page.locator('[data-review-skill="comet"]').click();
  await both.click();
  await expect(bStage).toHaveAttribute('data-prontera-skill','wl_comet');
  await expect.poll(visibleFx).toBe(true);
  await expect(page.locator('#review-pick-status')).toContainText('Replay finished');
  await expect.poll(visibleFx).toBe(false);
  await expect.poll(backdropMatchesA).toBe(true);
});
