import {test,expect} from '@playwright/test';

for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  test(`class reviewer renders/reroutes at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.goto('/src/skill-review.html?job=mage&skill=fire_bolt');
    await expect(page.locator('#review-name')).toHaveText('Fire Bolt');
    await expect(page.locator('#review-coverage')).toContainText('Original art');
    await expect(page.locator('#review-stage')).toHaveAttribute('data-wardrobe','mage');
    const before=await page.locator('#review-stage').evaluate(canvas=>canvas.toDataURL());
    await page.locator('#review-play').click();
    await expect(page.locator('#review-play')).toHaveText('Replay effect');
    await expect.poll(()=>page.locator('#review-stage').evaluate(canvas=>canvas.toDataURL())).not.toBe(before);
    await page.locator('#review-job').selectOption('novice');
    await page.locator('[data-review-skill="basic_skill"]').click();
    await expect(page.locator('#review-coverage')).toContainText('no standalone visual');
    await expect(page.locator('#review-play')).toBeDisabled();
    await page.locator('#review-job').selectOption('knight');
    await expect(page.locator('#review-stage')).toHaveAttribute('data-wardrobe','knight');
    await page.locator('#review-inherited').check();
    await page.locator('#review-search').fill('Magnum Break');
    await expect(page.locator('#review-list button')).toHaveCount(1);
    await expect(page.locator('#review-name')).toHaveText('Magnum Break');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}

test('routed audio fetch is opt-in and no account API is accessed',async({page})=>{
  const seen=[];
  page.on('request',request=>seen.push(request.url()));
  await page.goto('/src/skill-review.html?job=acolyte&skill=heal');
  await expect(page.locator('#review-audio')).toBeEnabled();
  expect(seen.some(url=>url.includes('/assets/ro-combat-audio/'))).toBe(false);
  const clip=page.waitForResponse(r=>r.url().includes('/assets/ro-combat-audio/_heal_effect.wav')&&r.status()===200);
  await page.locator('#review-audio').click();
  await clip;
  expect(seen.some(url=>url.includes('/api/'))).toBe(false);
});

test('approved custom look and audio play on mobile without labeling the route as original',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/src/skill-review.html?job=assassin&skill=meteor_assault');
  await expect(page.locator('#review-name')).toHaveText('Meteor Knee');
  await expect(page.locator('#review-coverage')).toContainText('Custom art');
  await expect(page.locator('#review-coverage')).toContainText('Custom sound');
  const canvas=page.locator('#review-stage');
  await expect(canvas).toHaveAttribute('data-wardrobe','assassin');
  const before=await canvas.evaluate(el=>el.toDataURL());
  await page.locator('#review-play').click();
  await expect.poll(()=>canvas.evaluate(el=>el.toDataURL())).not.toBe(before);
  const clip=page.waitForResponse(r=>r.url().includes('/assets/ro-combat-audio/custom/meteor_assault.wav')&&r.status()===200);
  await page.locator('#review-audio').click();
  await clip;
});

for(const [job,skill,width] of [['assassin','sonic_blow',390],['wizard','meteor_storm',1440],['hunter','blitz_beat',390]]){
  test(`replays real ${skill} combat separately from the asset sample`,async({page})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.setViewportSize({width,height:900});
    await page.goto(`/src/skill-review.html?job=${job}&skill=${skill}`);
    const stage=page.locator('#review-stage');
    await expect(stage).toHaveAttribute('data-wardrobe',job);
    await page.locator('#review-play').click();
    await expect(stage).toHaveAttribute('data-replay-mode','combat');
    await expect(page.locator('#review-feedback')).toContainText(/actual target HP removed/,{timeout:8000});
    await page.locator('#review-real').uncheck();
    await page.locator('#review-play').click();
    await expect(stage).toHaveAttribute('data-replay-mode','asset');
    expect(errors).toEqual([]);
  });
}

test('Thief replays Hiding state and opts in to Blind status audio without advertising a Sand Attack cast clip',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/src/skill-review.html?job=thief&skill=hiding');
  await expect(page.locator('#review-name')).toHaveText('Hiding');
  await expect(page.locator('#review-stage')).toHaveAttribute('data-wardrobe','thief');
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
  await expect(page.locator('#review-feedback')).toContainText('Hiding applied.');
  await page.locator('[data-review-skill=sand_attack]').click();
  await expect(page.locator('#review-audio')).toBeDisabled();
  await page.locator('#review-together').check();
  const status=page.waitForResponse(r=>r.url().endsWith('/_blind.wav')&&r.ok());
  await page.locator('#review-play').click();
  await status;
  await expect(page.locator('#review-feedback')).toContainText('343 actual target HP removed.');
  expect(errors).toEqual([]);
});

test('the quick review distinguishes classic Meteor Assault from the custom Meteor Knee', async({page})=>{
  await page.goto('/src/skill-review.html?job=assassin&skill=meteor_assault');
  await expect(page.locator('#review-name')).toHaveText('Meteor Knee');
  await page.getByRole('button',{name:'Classic Meteor Assault',exact:true}).click();
  await expect(page.locator('#review-name')).toHaveText('Meteor Assault');
  await expect(page.locator('#review-coverage')).toContainText('Original');
});
