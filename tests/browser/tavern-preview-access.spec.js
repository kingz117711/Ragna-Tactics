import {test,expect} from '@playwright/test';

// Give the real app a Pages preview origin, but serve the checked-out build.
// Do not inject a session or the old tavern-preview query flag.
const preview = 'https://tavern-review.ragna-t.pages.dev';
for (const width of [320,390,844,1440]) test('Ordinary Pages preview can open and reopen Tavern at '+width,async({browser,baseURL})=>{
  test.setTimeout(80000);
  const context=await browser.newContext({
    viewport:{width,height:width===844?430:width<680?844:900},
    hasTouch:width<1000,
    reducedMotion:'reduce',
  });
  try {
    const accountCalls=[];
    const page=await context.newPage();
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if (url.origin!==preview || url.pathname.startsWith('/api/')){
        if(url.pathname.startsWith('/api/') || !['GET','HEAD'].includes(route.request().method()))
          accountCalls.push(url.pathname);
        return route.abort();
      }
      const response=await route.fetch({url:new URL(url.pathname+url.search,baseURL).href});
      return route.fulfill({response});
    });
    await page.goto(preview+'/');
    await expect(page.locator('[data-login-preview]')).toBeVisible();
    await page.locator('input[name="username"]').fill('tavernpreview');
    await page.locator('input[name="password"]').fill('preview-only-not-a-real-password');
    await page.locator('.login-submit').click();
    await expect(page.locator('.character-card').first()).toBeVisible({timeout:40000});
    const open=page.locator('#field-hud-nav').getByRole('button',{name:'Tavern',exact:true});
    const exit=page.locator('#tavern-map').getByRole('button',{name:'Back to field'});
    const room=page.frameLocator('#tavern-map iframe');
    const action=locator=>width<1000?locator.tap():locator.click();
    for(let i=0;i<2;i++){
      await expect(open).toBeInViewport();
      await action(open);
      await expect(room.locator('#canvas')).toHaveAttribute('data-painted','2',{timeout:20000});
      await expect(room.getByRole('button',{name:'Close up',exact:true})).toBeVisible();
      await expect(page.locator('[data-tavern-wardrobe]')).toBeEnabled();
      await action(exit);
      await expect(page.locator('#tavern-map iframe')).toHaveCount(0);
      await expect(open).toBeFocused();
      await expect(page.locator('#current-map-intel')).toBeVisible();
    }
    expect(accountCalls).toEqual([]);
  } finally { await context.close(); }
});
