import {expect,test} from '@playwright/test';

test('real Sand Attack preview starts the original Blind sample only with sound enabled',async({page})=>{
  const errors=[];
  const samples=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{if(r.url().endsWith('/_blind.wav')&&r.ok())samples.push(r.url());});
  await page.addInitScript(()=>{
    window.blindPreviewSoundStarts=0;
    const nativeStart=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      ++window.blindPreviewSoundStarts;
      return nativeStart.apply(this,args);
    };
  });
  await page.goto('/src/skill-review.html?job=thief&skill=sand_attack');
  await expect(page.locator('#review-name')).toHaveText('Sand Attack');
  await expect(page.locator('#review-real')).toBeChecked();
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
  expect(samples).toHaveLength(0);
  expect(await page.evaluate(()=>window.blindPreviewSoundStarts)).toBe(0);
  await page.locator('#review-together').check();
  await page.locator('#review-play').click();
  await expect.poll(()=>samples.length).toBe(1);
  await expect.poll(()=>page.evaluate(()=>window.blindPreviewSoundStarts)).toBe(1);
  expect(errors).toEqual([]);
});
