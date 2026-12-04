import {test,expect} from '@playwright/test';

test('unmatched Renewal effect plays its reused class cue once during the real mobile replay',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    const play=AudioBufferSourceNode.prototype.start;
    window.classAudioStarts=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      window.classAudioStarts.push(this.buffer?.duration);
      return play.apply(this,args);
    };
  });
  const donor=page.waitForResponse(r=>r.url().endsWith('/ef_frostdiver2.wav')&&r.ok());
  await page.goto('/src/skill-review.html?preset=renewal&skill=wl_frost_misty');
  await expect(page.locator('#review-name')).toHaveText('Frost Misty');
  await expect(page.locator('#review-prontera')).toBeHidden();
  await page.locator('#review-together').check();
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
  await donor;
  await expect.poll(()=>page.evaluate(()=>window.classAudioStarts.length)).toBe(1);
  await expect(page.locator('#review-feedback')).toContainText(/target HP removed|applied/,{timeout:10000});
  expect(await page.evaluate(()=>window.classAudioStarts.length)).toBe(1);
  expect(errors).toEqual([]);
});
