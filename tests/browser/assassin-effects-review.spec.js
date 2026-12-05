import {test,expect} from '@playwright/test';

for(const [job,id,width,directional] of [
  ['assassin','grimtooth',390,true],
  ['assassinCross','soul_destroyer',1440,true],
  ['assassinCross','meteor_assault_cross',1440,false],
]){
  test(`render ${id} from a real cast, with authentic target art`,async({page},testInfo)=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setViewportSize({width,height:900});
    await page.goto(`/src/skill-review.html?job=${job}&skill=${id}`);
    const stage=page.locator('#review-stage'),play=page.locator('#review-play');
    await expect(stage).toHaveAttribute('data-wardrobe',job);
    await expect(stage).toHaveAttribute('data-target-art','poring');
    await expect(page.locator('#review-coverage')).toContainText('Original art');
    const before=await stage.evaluate(c=>c.toDataURL());
    await play.click();
    await expect(stage).toHaveAttribute('data-replay-mode','combat');
    await expect(stage).toHaveAttribute('data-aim','right');
    await expect.poll(()=>stage.evaluate(c=>c.toDataURL())).not.toBe(before);
    await expect(page.locator('#review-feedback')).toContainText(/actual target HP removed/);
    const flip=page.getByLabel('Reverse aim');
    if(directional){
      await flip.check();
      await play.click();
      await expect(stage).toHaveAttribute('data-aim','left');
      await expect(page.locator('#review-feedback')).toContainText(/actual target HP removed/);
    }else await expect(flip).toBeHidden();
    expect(errors).toEqual([]);
    await page.screenshot({path:testInfo.outputPath(`${id}.png`)});
  });
}

test('the advanced class viewer shows a stand-alone basic attack',async({page})=>{
  await page.goto('/src/skill-review.html?job=guillotineCross');
  const stage=page.locator('#review-stage');
  await expect(stage).toHaveAttribute('data-wardrobe','guillotineCross');
  const idle=await stage.evaluate(c=>c.toDataURL());
  await page.getByRole('button',{name:'Preview basic attack'}).click();
  await expect(stage).toHaveAttribute('data-replay-mode','weapon');
  await expect.poll(()=>stage.evaluate(c=>c.toDataURL())).not.toBe(idle);
  await expect(page.locator('#review-feedback')).toContainText('Basic attack animation');
});
