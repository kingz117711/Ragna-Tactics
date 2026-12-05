import {test,expect} from '@playwright/test';

for(const width of [1440,390])test(`merged FX are selectable and replay from the gallery at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  const errors=[],accountRequests=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{if(/\/(api|auth)\//.test(request.url()))accountRequests.push(request.url());});
  const stage=page.locator('#review-stage'), name=page.locator('#review-name');
  const play=page.locator('#review-play'), feedback=page.locator('#review-feedback');
  const pick=async id=>{await page.locator(`[data-review-skill="${id}"]`).click();await expect(stage).not.toHaveAttribute('data-replay-mode','combat');};
  await page.goto('/src/skill-review.html?job=guillotineCross&skill=venom_impression');
  await expect(name).toHaveText('Venom Impression');
  await expect(stage).toHaveAttribute('data-wardrobe','guillotineCross');
  await play.click();
  await expect(stage).toHaveAttribute('data-replay-mode','combat');
  await expect(feedback).toContainText('Poison Vulnerable applied. No direct damage.');
  await pick('dark_illusion');
  await play.click();
  await expect(stage).toHaveAttribute('data-replay-mode','combat');
  await expect(feedback).toContainText('actual target HP removed.');

  await page.locator('#review-job').selectOption('genetic');
  await expect(stage).toHaveAttribute('data-wardrobe','genetic');
  await pick('cart_remodeling');
  await expect(page.locator('#review-coverage')).toContainText('Passive');
  await expect(play).toBeDisabled();
  for(const [id,label] of [['cart_tornado','Cart Tornado'],['cart_boost','Cart Boost']]){
    await pick(id);
    await expect(name).toHaveText(label);
    await expect(page.locator('#review-coverage')).toContainText('Custom art');
    const before=await stage.evaluate(canvas=>canvas.toDataURL());
    await play.click();
    await expect(stage).toHaveAttribute('data-replay-mode','asset');
    await expect.poll(()=>stage.evaluate(canvas=>canvas.toDataURL())).not.toBe(before);
  }

  await page.locator('#review-job').selectOption('minstrel');
  await expect(stage).toHaveAttribute('data-wardrobe','minstrel');
  await pick('echo_song');
  await expect(page.locator('#review-description')).toContainText('no standalone visual');
  await expect(page.locator('#review-coverage')).toContainText('Synthesized');
  await expect(page.locator('#review-coverage')).toContainText('Custom art');
  const clip=page.waitForResponse(r=>r.url().endsWith('/synthesized/echo_song.wav')&&r.ok());
  await page.locator('#review-audio').click();
  await clip;
  await expect(page.locator('#review-feedback')).toContainText('Playing synthesized sound');
  await pick('severe_rainstorm');
  await play.click();
  await expect(stage).toHaveAttribute('data-replay-mode','combat');
  await expect(feedback).toContainText('actual target HP removed.');

  await page.locator('#review-job').selectOption('wanderer');
  await expect(stage).toHaveAttribute('data-wardrobe','wanderer');
  await pick('severe_rainstorm');
  await expect(name).toHaveText('Severe Rainstorm');
  await pick('swing_dance');
  const before=await stage.evaluate(canvas=>canvas.toDataURL());
  await play.click();
  await expect(stage).toHaveAttribute('data-replay-mode','combat');
  await expect.poll(()=>stage.evaluate(canvas=>canvas.toDataURL())).not.toBe(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(accountRequests).toEqual([]);
  expect(errors).toEqual([]);
});
