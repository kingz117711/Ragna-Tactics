import { test, expect, chromium } from '@playwright/test';
import { worldChatHarness } from '../helpers/world-chat-worker.js';

test('the original chat panel exchanges World posts across two accounts without touching their saved chat', async ({browser, baseURL}) => {
  const backend = worldChatHarness();
  const a = await backend.register('demonz'), b = await backend.register('Poring22');
  backend.sqlite.prepare("UPDATE users SET is_gm=1 WHERE username='demonz'").run();
  const contexts = [];
  const requestLog = [];
  const phoneBrowser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined});
  async function open(instance, username, viewport) {
    const context = await instance.newContext({baseURL, viewport});
    contexts.push(context);
    await context.route('**/api/**', async route => {
      const req = route.request(), url = new URL(req.url());
      const response = await backend.call(url.pathname.slice(4) + url.search, {
        method:req.method(), headers:await req.allHeaders(), body:req.postData() ?? undefined,
      });
      const body = await response.text();
      if (url.pathname.endsWith('/world-chat')) requestLog.push([username,req.method(),response.status,body]);
      await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body});
    });
    const page = await context.newPage();
    page.on('pageerror', error=>requestLog.push([username,'PAGE',error.message]));
    await page.goto('/?login=1');
    await page.locator('input[name="username"]').fill(username);
    await page.locator('input[name="password"]').fill('disposable-only-28');
    await page.locator('.login-submit').click();
    await expect(page.locator('.character-card')).toHaveCount(2,{timeout:20_000});
    if (await page.locator('#chat-restore').isVisible()) await page.locator('#chat-restore').click();
    await expect(page.locator('#chat-channel-status')).toContainText('Live ·');
    return page;
  }
  try {
    const one = await open(browser,'demonz', {width:1440,height:900});
    const two = await open(phoneBrowser,'Poring22', {width:390,height:844});
    const text = 'Trade party? <b>World test</b>';
    await one.locator('#chat-text').fill(text);
    const post = one.waitForResponse(r=>r.url().endsWith('/world-chat')&&r.request().method()==='POST', {timeout:6000});
    await one.locator('#chat-send').click();
    const response = await post;
    expect(response.status(), await response.text()).toBe(201);
    await expect(one.locator('#chat-log')).toContainText(text);
    await two.bringToFront();
    expect(await two.evaluate(()=>document.visibilityState)).toBe('visible');
    await expect(two.locator('#chat-log')).toContainText(text,{timeout:18_000});
    await expect(two.locator('.chat-gm')).toHaveText('[GM] Demonz');
    await expect(two.locator('#chat-log b').filter({hasText:'World test'})).toHaveCount(0);
    await two.locator('#chat-text').fill('Got it on phone size.');
    await two.locator('#chat-send').click();
    await expect(two.locator('#chat-log')).toContainText('Got it on phone size.');
    await one.bringToFront();
    await expect(one.locator('#chat-log')).toContainText('Got it on phone size.',{timeout:18_000});
    await two.bringToFront();
    await two.locator('[data-chat-tab="whisper"]').click();
    await expect(two.locator('#chat-channel-status')).toBeHidden();
    await expect(two.locator('#chat-whisper-to')).toBeVisible();
    expect((await (await backend.call('/world-chat',{token:a.token})).json()).messages).toHaveLength(2);
    for (const token of [a.token,b.token]) {
      const get = await backend.call('/saves/1',{token});
      expect(get.status).toBe(200);
      expect((await get.json()).envelope.state.chat).toEqual([]);
    }
  } catch (error) {
    console.log('World Chat test request log', JSON.stringify(requestLog));
    throw error;
  } finally {
    for (const context of contexts) await context.close();
    await phoneBrowser.close();
  }
});
